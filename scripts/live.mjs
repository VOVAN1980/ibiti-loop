// A live IBITI Loop round on Stellar Testnet, for the browser and for Node.
//
// The visitor needs no wallet. The page creates throwaway keys in memory, the
// public testnet faucet funds them, and nothing survives a reload.
import {
  Account, Address, Contract, Keypair, Operation, TransactionBuilder, authorizeEntry, inspectAuthEntry, nativeToScVal, rpc,
  scValToNative, xdr,
} from '@stellar/stellar-sdk'

export const UNIT = 10_000_000n // seven decimals
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const unhex = text => Uint8Array.from(text.match(/../g), b => parseInt(b, 16))
const random = () => crypto.getRandomValues(new Uint8Array(32))
const u32 = v => nativeToScVal(v, { type: 'u32' })
const u64 = v => nativeToScVal(v, { type: 'u64' })
const i128 = v => nativeToScVal(v, { type: 'i128' })
const addr = v => new Address(v).toScVal()
const sleep = ms => new Promise(r => setTimeout(r, ms))
/** Public servers are busy at times. Asks up to five times before giving up. */
async function patient(request) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request()
    } catch (error) {
      if (attempt === 5) throw error instanceof Error ? error : Error(error?.message ?? String(error))
      await sleep(700 * attempt)
    }
  }
}

export const idList = ids => nativeToScVal(ids.map(id => nativeToScVal(unhex(id))))

export class Refused extends Error {
  constructor(message) {
    super(message)
    this.code = Number(/Error\(Contract, #(\d+)\)/.exec(message)?.[1] ?? NaN)
  }
}

export class Testnet {
  /** `deployment` is deployments/testnet.json. */
  constructor(deployment) {
    this.deployment = deployment
    // A request that hangs is given up after 15 seconds and asked again.
    this.server = new rpc.Server(deployment.rpc, { timeout: 15_000 })
    this.loop = new Contract(deployment.contract)
    this.round = new Contract(deployment.round)
  }

  link(hash) {
    return `https://stellar.expert/explorer/testnet/tx/${hash}`
  }

  /** New accounts from the faucet, in parallel. */
  async accounts(n) {
    return Promise.all(Array.from({ length: n }, async () => {
      const key = Keypair.random()
      await patient(async () => {
        try {
          await this.server.fundAddress(key.publicKey())
        } catch (error) {
          // The faucet did its work, only its answer was late or lost.
          if (!/already funded/.test(error?.message)) throw error
        }
        await this.server.getAccount(key.publicKey())
      })
      return key
    }))
  }

  build(account, operation) {
    return new TransactionBuilder(account, { fee: '10000', networkPassphrase: this.deployment.passphrase })
      .addOperation(operation).setTimeout(1800).build() // generous, for computers whose clock is slow
  }

  async simulate(tx) {
    const sim = await patient(() => this.server.simulateTransaction(tx))
    if (rpc.Api.isSimulationError(sim)) throw new Refused(sim.error)
    return sim
  }

  /** Simulates and adds the resources. Takes the next sequence number of `account`. */
  async prepare(account, operation) {
    const tx = this.build(account, operation)
    return rpc.assembleTransaction(tx, await this.simulate(tx)).build()
  }

  /** Signs, sends and waits. Returns the network's answer, successful or not. */
  async send(key, tx) {
    tx.sign(key)
    const hash = hex(tx.hash())
    let sent
    for (let attempt = 1; attempt <= 6; attempt++) {
      sent = await patient(() => this.server.sendTransaction(tx))
      if (sent.status === 'PENDING' || sent.status === 'DUPLICATE') break
      // An earlier copy may have arrived although its answer was lost.
      if ((await patient(() => this.server.getTransaction(hash))).status !== 'NOT_FOUND') {
        sent = { status: 'DUPLICATE', hash }
        break
      }
      if (sent.status !== 'TRY_AGAIN_LATER') break
      await sleep(1500)
    }
    if (sent.status !== 'PENDING' && sent.status !== 'DUPLICATE') throw Error('Network did not accept: ' + sent.status)
    let done
    for (let i = 0; i < 80 && (!done || done.status === 'NOT_FOUND'); i++) {
      await sleep(500)
      done = await patient(() => this.server.getTransaction(sent.hash))
    }
    if (done.status === 'NOT_FOUND') throw Error('No answer from the network: ' + sent.hash)
    return { ok: done.status === 'SUCCESS', hash: sent.hash, value: done.returnValue && scValToNative(done.returnValue), done }
  }

  async must(key, tx) {
    const result = await this.send(key, tx)
    if (!result.ok) throw Error('Transaction failed: ' + this.link(result.hash))
    return result
  }

  /**
   * Registers invoices in one transaction, signed once by each firm.
   * `bills`: [{ debtor, creditor, amount, due }], positions in `firms`, bigint amounts.
   */
  async open(payer, account, firms, bills, asset = this.deployment.demoAsset) {
    const expires = BigInt(Math.floor(Date.now() / 1000) + 30 * 86_400)
    const field = (name, val) => [nativeToScVal(name, { type: 'symbol' }), val]
    const args = [
      addr(this.deployment.contract), addr(asset), u64(expires),
      nativeToScVal(firms.map(f => addr(f.publicKey()))),
      nativeToScVal(bills.map(b => map([
        field('amount', i128(b.amount)), field('creditor', u32(b.creditor)), field('debtor', u32(b.debtor)),
        field('doc_hash', nativeToScVal(random())), field('due', u64(b.due)),
      ]))),
    ]
    const call = auth => Operation.invokeContractFunction({
      contract: this.deployment.round, function: 'open', args, ...(auth && { auth }),
    })
    // A copy of the account, so that asking does not use up a sequence number.
    const draft = await this.simulate(this.build(copy(account), call()))
    const until = draft.latestLedger + 60
    const byAddress = Object.fromEntries(firms.map(f => [f.publicKey(), f]))
    const signed = await Promise.all(draft.result.auth.map(entry =>
      authorizeEntry(entry, byAddress[inspectAuthEntry(entry).address], until, this.deployment.passphrase)))
    const result = await this.must(payer, await this.prepare(account, call(signed)))
    return { hash: result.hash, ids: result.value.map(hex) }
  }

  /** Open amounts as the ledger has them now. */
  async openAmounts(account, ids) {
    const sim = await this.simulate(this.build(copy(account), this.loop.call('invoices', idList(ids))))
    return scValToNative(sim.result.retval).map(invoice => invoice.open)
  }

  settle(ids) {
    return this.loop.call('settle', idList(ids))
  }
}

const copy = account => new Account(account.accountId(), account.sequenceNumber())
const map = entries => xdr.ScVal.scvMap(entries.map(([key, val]) => new xdr.ScMapEntry({ key, val })))

/**
 * The whole story for one visitor. `onStep(name, data)` is called as each step
 * finishes: accounts, opened, netted, refused. Amounts are in whole dollars.
 */
export async function liveRound(deployment, onStep = () => {}) {
  const started = Date.now()
  const net = new Testnet(deployment)
  const step = (name, data) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })

  const [payer, ...firms] = await net.accounts(4)
  const account = await patient(() => net.server.getAccount(payer.publicKey()))
  step('accounts', { firms: firms.map(f => f.publicKey()) })

  const amounts = [1000n, 980n, 970n]
  const due = BigInt(Math.floor(Date.now() / 1000) - 86_400)
  const { hash, ids } = await net.open(payer, account, firms,
    amounts.map((amount, i) => ({ debtor: i, creditor: (i + 1) % 3, amount: amount * UNIT, due })))
  step('opened', { tx: net.link(hash), ids, open: amounts.map(Number) })

  // Both are prepared while the loop is still valid. The second one is what a
  // cheat, or a double click, would send.
  const [first, second] = await Promise.all([1, 2].map(() => net.prepare(account, net.settle(ids))))
  const netted = await net.must(payer, first)
  const open = (await net.openAmounts(account, ids)).map(x => Number(x / UNIT))
  step('netted', { tx: net.link(netted.hash), cut: Number(netted.value / UNIT), open })

  const repeat = await net.send(payer, second)
  if (repeat.ok) throw Error('The contract netted the same loop twice')
  const code = contractError(repeat.done)
  if (code !== 5) throw Error('The second netting failed for another reason: ' + net.link(repeat.hash))
  step('refused', { tx: net.link(repeat.hash), code })
  return { ids, open, code }
}

/** The contract's own error number, read from the failed transaction. */
function contractError(done) {
  const text = JSON.stringify(done.diagnosticEventsXdr ?? [], (_, v) => typeof v === 'bigint' ? String(v) : v)
  return Number(/"error":\{"contract":(\d+)\}/.exec(text)?.[1] ?? NaN)
}
