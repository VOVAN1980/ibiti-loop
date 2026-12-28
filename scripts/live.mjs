// A live IBITI Loop round on Stellar Testnet, for the browser and for Node.
//
// The visitor needs no wallet. The page creates throwaway keys in memory, the
// public testnet faucet funds them, and nothing survives a reload.
import {
  Account, Address, Asset, Contract, Keypair, Operation, SorobanDataBuilder, TransactionBuilder, authorizeEntry, inspectAuthEntry,
  nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk'

export const UNIT = 10_000_000n // seven decimals
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const unhex = text => Uint8Array.from(text.match(/../g), b => parseInt(b, 16))
const random = () => crypto.getRandomValues(new Uint8Array(32))
const u32 = v => nativeToScVal(v, { type: 'u32' })
const u64 = v => nativeToScVal(v, { type: 'u64' })
const i128 = v => nativeToScVal(v, { type: 'i128' })
const addr = v => new Address(v).toScVal()
const u64Max = 2n ** 64n - 1n
/** Netting at any time, for rounds without an agreed day. */
const ANY_TIME = { first: 0n, every: 0n, length: u64Max }
export const sleep = ms => new Promise(r => setTimeout(r, ms))
/** Public servers are busy at times. Asks up to five times before giving up. */
export async function patient(request) {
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

/** A reason to stop that the page explains to the owner of a wallet. */
const because = reason => Object.assign(Error('Wallet round stopped: ' + reason), { wallet: reason })

export class Testnet {
  /** `deployment` is deployments/testnet.json. */
  constructor(deployment) {
    this.deployment = deployment
    // A request that hangs is given up after 15 seconds and asked again.
    this.server = new rpc.Server(deployment.rpc, { timeout: 15_000 })
    this.loop = new Contract(deployment.contract)
    this.round = new Contract(deployment.round)
    this.finisher = deployment.finish
  }

  link(hash) {
    return `https://stellar.expert/explorer/testnet/tx/${hash}`
  }

  accountLink(id) {
    return `https://stellar.expert/explorer/testnet/account/${id}`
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

  /** An address of the visitor that is new here, or almost empty, gets free test money. */
  async awaken(address) {
    const balance = () => this.server.getAccountEntry(address).then(entry => BigInt(entry.balance), () => 0n)
    if (await balance() >= 10n * UNIT) return
    await patient(async () => {
      await this.server.fundAddress(address).catch(error => { if (!/already/.test(error?.message)) throw error })
      await this.server.getAccount(address)
    })
    if (await balance() < 4n * UNIT) throw because('poor')
  }

  build(account, ...operations) {
    const builder = new TransactionBuilder(account, { fee: '10000', networkPassphrase: this.deployment.passphrase })
    for (const operation of operations) builder.addOperation(operation)
    return builder.setTimeout(1800).build() // generous, for computers whose clock is slow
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

  /**
   * Signs with a key of this page, or asks the visitor's wallet. A wallet's
   * answer is accepted only if it is this very transaction, signed by its address.
   */
  async signed(key, tx) {
    if (!key.approve) {
      tx.sign(key)
      return tx
    }
    if (BigInt(tx.fee) > 5n * UNIT) throw because('fee') // a round costs less than one XLM
    const text = await key.approve(tx.toXDR())
    const owner = Keypair.fromPublicKey(key.publicKey())
    try {
      const answer = TransactionBuilder.fromXDR(text, this.deployment.passphrase)
      if (hex(answer.hash()) === hex(tx.hash()) && answer.signatures.some(s => owner.verify(tx.hash(), s.signature))) return answer
    } catch {
      // Not a transaction at all.
    }
    throw because('other')
  }

  /** Signs, sends and waits. Returns the network's answer, successful or not. */
  async send(key, unsigned) {
    const tx = await this.signed(key, unsigned)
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
    if (sent.status !== 'PENDING' && sent.status !== 'DUPLICATE') {
      const reason = { txBadAuth: 'signers', txBadAuthExtra: 'signers', txBadSeq: 'busy', txInsufficientBalance: 'poor', txTooLate: 'late' }[sent.errorResult?.result?.type]
      throw key.approve && reason ? because(reason) : Error('Network did not accept: ' + sent.status)
    }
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
   * The permission to net them ends after `seconds`, and holds only on `days`:
   * { first, every, length } in unix seconds.
   */
  async open(payer, account, firms, bills, asset = this.deployment.demoAsset, seconds = 30 * 86_400, days = ANY_TIME) {
    const expires = BigInt(Math.floor(Date.now() / 1000) + seconds)
    const field = (name, val) => [nativeToScVal(name, { type: 'symbol' }), val]
    const args = [
      addr(this.deployment.contract), addr(asset), u64(expires),
      map([field('every', u64(days.every)), field('first', u64(days.first)), field('length', u64(days.length))]),
      nativeToScVal(firms.map(f => addr(f.publicKey()))),
      nativeToScVal(bills.map(b => map([
        field('amount', i128(b.amount)), field('creditor', u32(b.creditor)), field('debtor', u32(b.debtor)),
        field('doc_hash', nativeToScVal(random())), field('due', u64(b.due)),
      ]))),
    ]
    const result = await this.together(payer, account, firms, this.deployment.round, 'open', args)
    return { hash: result.hash, ids: result.value.map(hex) }
  }

  /** One transaction of `payer` that several firms sign, each once and only what concerns it. */
  async together(payer, account, firms, contract, name, args) {
    const call = auth => Operation.invokeContractFunction({ contract, function: name, args, ...(auth && { auth }) })
    // A copy of the account, so that asking does not use up a sequence number.
    const draft = await this.simulate(this.build(copy(account), call()))
    // Five minutes, or half an hour when somebody has to read a wallet first.
    const until = draft.latestLedger + (payer.approve ? 360 : 60)
    const byAddress = Object.fromEntries(firms.map(f => [f.publicKey(), f]))
    const signed = await Promise.all((draft.result.auth ?? []).map(entry =>
      authorizeEntry(entry, byAddress[inspectAuthEntry(entry).address], until, this.deployment.passphrase)))
    return this.must(payer, await this.prepare(account, call(signed)))
  }

  /**
   * Nets the loops and pays what is left, all in one transaction or not at all.
   * `loops`: [{ ids, amount }], `payments`: [{ debtor, id, amount }], `debtor`
   * is a position in `firms`. Those who pay sign all of these amounts.
   */
  async finish(payer, account, firms, loops, payments) {
    return this.together(payer, account, firms, this.finisher, 'finish', this.plan(firms, loops, payments))
  }

  /** Nets the loops only if each takes off exactly its `amount`. Needs no signature. */
  clear(loops) {
    return new Contract(this.finisher).call('finish', ...this.plan([], loops, []))
  }

  plan(firms, loops, payments) {
    const field = (name, val) => [nativeToScVal(name, { type: 'symbol' }), val]
    return [
      addr(this.deployment.contract),
      nativeToScVal(loops.map(l => map([field('amount', i128(l.amount)), field('ids', idList(l.ids))]))),
      nativeToScVal(payments.map(p => map([
        field('amount', i128(p.amount)), field('debtor', addr(firms[p.debtor].publicKey())), field('id', nativeToScVal(unhex(p.id))),
      ]))),
    ]
  }

  /** Open amounts as the ledger has them now. */
  async openAmounts(account, ids) {
    const sim = await this.simulate(this.build(copy(account), this.loop.call('invoices', idList(ids))))
    return scValToNative(sim.result.retval).map(invoice => invoice.open)
  }

  settle(ids) {
    return this.loop.call('settle', idList(ids))
  }

  /** Pays what is left of invoices from money their debtors set aside. Needs no signature of theirs. */
  collect(ids) {
    return this.loop.call('collect', idList(ids))
  }

  /** `firm` sets money aside: the contract may pay its debts up to `limit`, for about a day. */
  async approve(firm, asset, limit) {
    const [account, { sequence }] = await patient(() => Promise.all([this.server.getAccount(firm.publicKey()), this.server.getLatestLedger()]))
    return this.must(firm, await this.prepare(account, new Contract(asset).call('approve',
      addr(firm.publicKey()), addr(this.deployment.contract), i128(limit), u32(sequence + 17_280))))
  }

  revoke(firm, asset) {
    return this.loop.call('revoke', addr(firm.publicKey()), addr(asset))
  }

  /** Asks the contract without sending anything. */
  async read(name, ...args) {
    const nobody = new Account('GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', '0')
    return scValToNative((await this.simulate(this.build(nobody, this.loop.call(name, ...args)))).result.retval)
  }

  /** Permissions and totals of many firms, read as they are stored. */
  async firms(firms, asset) {
    const consents = {}, positions = {}
    for (let i = 0; i < firms.length; i += 100) {
      const keys = firms.slice(i, i + 100).flatMap(firm => ['Consent', 'Position'].map(kind => this.stored(nativeToScVal(kind, { type: 'symbol' }), addr(firm), addr(asset))))
      const { entries } = await patient(() => this.server.getLedgerEntries(...keys))
      for (const { val: { contractData } } of entries) {
        const [kind, firm] = scValToNative(contractData.key)
        ;(kind === 'Consent' ? consents : positions)[firm] = scValToNative(contractData.val)
      }
    }
    return { consents, positions }
  }

  stored(...key) {
    return xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
      contract: this.loop.address().toScAddress(), key: nativeToScVal(key), durability: xdr.ContractDataDurability.persistent,
    }))
  }

  invoices(ids) {
    return this.read('invoices', idList(ids))
  }

  /** Forgives a part of a debt. Only the one who waits for the money may do it. */
  writeOff(id, amount) {
    return this.loop.call('write_off', nativeToScVal(unhex(id)), i128(amount))
  }

  /** `firm` lets its money be used up to `days` earlier than it is freed from its own debt. */
  allow(firm, asset, days) {
    const seconds = BigInt(days) * 86_400n, expires = BigInt(Math.floor(Date.now() / 1000)) + 30n * 86_400n
    return this.loop.call('allow', addr(firm.publicKey()), addr(asset), u64(seconds), u64(expires))
  }

  /**
   * A netting, or another `operation`, that the contract will refuse. Simulation answers with the error
   * only, so the entries it reads are listed here by hand. That way the refusal
   * itself is written on the ledger and has a receipt.
   */
  doomed(account, ids, firms, asset = this.deployment.demoAsset, operation = this.settle(ids), more = { read: [], write: [] }) {
    const entry = (...key) => this.stored(...key)
    const name = text => nativeToScVal(text, { type: 'symbol' })
    const each = kind => firms.map(f => entry(name(kind), addr(f.publicKey()), addr(asset)))
    const code = xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: unhex(this.deployment.wasmHash) }))
    const data = new SorobanDataBuilder()
      .setReadOnly([this.loop.getFootprint(), code, ...each('Consent'), ...more.read])
      .setReadWrite([...ids.map(id => entry(name('Invoice'), nativeToScVal(unhex(id)))), ...each('Position'), ...more.write])
      .setResources(10_000_000, 60_000, 10_000).setResourceFee(5_000_000).build()
    return new TransactionBuilder(account, { fee: '10000', networkPassphrase: this.deployment.passphrase })
      .addOperation(operation).setSorobanData(data).setTimeout(1800).build()
  }

  /** An automatic payment that the token will refuse: `firms[0]` has too little money or allowed too little. `dollar` as below. */
  short(account, id, firms, dollar) {
    const token = new Contract(dollar.id), symbol = text => nativeToScVal(text, { type: 'symbol' })
    const allowance = nativeToScVal([symbol('Allowance'), map([[symbol('from'), addr(firms[0].publicKey())], [symbol('spender'), addr(this.deployment.contract)]])])
    return this.doomed(account, [id], firms, dollar.id, this.collect([id]), {
      read: [token.getFootprint()],
      write: [
        ...firms.map(f => xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId: Keypair.fromPublicKey(f.publicKey()).xdrAccountId(), asset: dollar.asset.toTrustLineXDRObject() }))),
        xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract: token.address().toScAddress(), key: allowance, durability: xdr.ContractDataDurability.temporary })),
      ],
    })
  }

  /** The demo dollar of one visitor. Its id is known before it exists. */
  dollar(issuer) {
    const asset = new Asset('DEMOUSD', issuer.publicKey())
    return { asset, id: asset.contractId(this.deployment.passphrase) }
  }

  /** Creates the demo dollar, lets every firm of this page hold it and gives firm i `cash[i]`. A wallet has said yes before. */
  async issue(issuer, asset, firms, cash) {
    const account = await patient(() => this.server.getAccount(issuer.publicKey()))
    await this.must(issuer, await this.prepare(account, Operation.createStellarAssetContract({ asset })))
    const tx = this.build(account,
      ...firms.filter(f => !f.approve).map(f => Operation.changeTrust({ asset, source: f.publicKey() })),
      ...firms.flatMap((f, i) => cash[i] ? Operation.payment({ asset, amount: String(cash[i]), destination: f.publicKey() }) : []))
    tx.sign(...firms.filter(f => !f.approve))
    await this.must(issuer, tx)
  }

  /**
   * What each firm has in its wallet, in whole dollars, as the ledger has it. A server may
   * be a moment behind: if it is not `expected`, it is asked again for some seconds. The
   * answer is always the one of the ledger, also if it stays different.
   */
  async cash(firms, asset, expected) {
    for (let attempt = 1; ; attempt++) {
      const purses = await Promise.all(firms.map(async f => Number(BigInt((await patient(() => this.server.getTrustline(f.publicKey(), asset))).balance) / UNIT)))
      if (attempt === 8 || purses.join() === expected.join()) return purses
      await sleep(1000)
    }
  }

  /** The debtor pays an invoice, or what is left of it, in the demo dollar. */
  async pay(debtor, id, amount) {
    const account = await patient(() => this.server.getAccount(debtor.publicKey()))
    return this.must(debtor, await this.prepare(account, this.loop.call('pay', nativeToScVal(unhex(id)), i128(amount))))
  }
}

const copy = account => new Account(account.accountId(), account.sequenceNumber())
const map = entries => xdr.ScVal.scvMap(entries.map(([key, val]) => new xdr.ScMapEntry({ key, val })))

/**
 * The whole story for one visitor. `onStep(name, data)` is called as each step
 * finishes: accounts, opened, netted, paid, even, refused. Whole dollars.
 *
 * With a `wallet` the visitor is Anna: { publicKey(), approve(xdr) }. She signs
 * three transactions: to hold the demo dollar, to confirm the bills, to pay.
 * The page plays everybody else.
 *
 * With a `phone` Anna's key stays in the page, but it signs only after a tap:
 * `phone.confirm('bills')`, `phone.confirm('clear')` and `phone.confirm('pay')`.
 * Anybody may clear a circle, so this time Anna sends that transaction.
 * `phone.balance(cents)` gets her money as the ledger has it.
 */
export async function liveRound(deployment, onStep = () => {}, wallet = null, phone = null) {
  const started = Date.now()
  const net = new Testnet(deployment)
  const step = (name, data) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const whole = amounts => amounts.map(x => Number(x / UNIT))

  // The payer sends the shared transactions. It is none of the three firms.
  const [[payer, issuer, ...others]] = await Promise.all([net.accounts(wallet ? 4 : 5), wallet && net.awaken(wallet.publicKey())])
  const firms = wallet ? [wallet, ...others] : others
  const account = await patient(() => net.server.getAccount(payer.publicKey()))
  step('accounts', { firms: firms.map(f => f.publicKey()), account: net.accountLink(firms[0].publicKey()) })

  const dollar = net.dollar(issuer)
  let hers = null
  if (wallet) {
    hers = await patient(() => net.server.getAccount(wallet.publicKey()))
    await net.must(wallet, net.build(hers, Operation.changeTrust({ asset: dollar.asset, limit: '1000' })))
  }
  // Anna's $30 are prepared in the background, they are needed at the end. The
  // owner of a wallet gets them only after confirming the bills.
  const prepare = () => net.issue(issuer, dollar.asset, firms, [30]).then(() => null, error => error)
  let cash = wallet ? null : prepare()
  const look = async () => {
    const { balance } = await patient(() => net.server.getTrustline(firms[0].publicKey(), dollar.asset))
    phone.balance(Number(BigInt(balance) * 100n / UNIT))
  }
  // A failure here comes back when the cash is needed.
  if (phone) cash = cash.then(async failure => failure ?? look().then(() => null, error => error))

  const amounts = [1000n, 980n, 970n]
  const due = BigInt(Math.floor(Date.now() / 1000) - 86_400)
  await phone?.confirm('bills')
  const { hash, ids } = await net.open(wallet ?? payer, hers ?? account, firms,
    amounts.map((amount, i) => ({ debtor: i, creditor: (i + 1) % 3, amount: amount * UNIT, due })), dollar.id, wallet || phone ? 3600 : undefined)
  cash ??= prepare()
  step('opened', { tx: net.link(hash), ids, open: amounts.map(Number) })

  // Both are prepared while the loop is still valid. The second one is what a
  // cheat, or a double click, would send.
  const first = phone ? null : await net.prepare(account, net.settle(ids)), second = await net.prepare(account, net.settle(ids))
  await phone?.confirm('clear')
  const netted = phone ?
    await net.must(firms[0], await net.prepare(await patient(() => net.server.getAccount(firms[0].publicKey())), net.settle(ids))) :
    await net.must(payer, first)
  step('netted', {
    tx: net.link(netted.hash), cut: Number(netted.value / UNIT), open: whole(await net.openAmounts(account, ids)),
  })

  // $30 of cash closes the last $40 of debt: it is used twice.
  const failure = await cash
  if (failure) throw failure
  await phone?.confirm('pay')
  const paid = await net.pay(firms[0], ids[0], 30n * UNIT)
  if (phone) await look()
  step('paid', { tx: net.link(paid.hash) })
  const even = await net.pay(firms[1], ids[1], 10n * UNIT)
  const open = whole(await net.openAmounts(account, ids))
  step('even', { tx: net.link(even.hash), open })

  const repeat = await net.send(payer, second)
  if (repeat.ok) throw Error('The contract netted the same loop twice')
  const code = contractError(repeat.done)
  if (code !== 5) throw Error('The second netting failed for another reason: ' + net.link(repeat.hash))
  step('refused', { tx: net.link(repeat.hash), code })
  return { ids, open, code }
}

/**
 * A visitor's own bills, from debts to "everybody is even" in one transaction.
 * All amounts are whole cents. `bills`: [{ debtor, creditor, amount }] with
 * positions among the firms, `loops`: positions in `bills`, in order, `cuts`:
 * what each loop takes off, `payments`: [{ bill, amount }] for what the loops
 * leave, `cash`: what each firm owes on balance. Only amounts and new accounts
 * reach the network, never a name.
 */
export async function ownBills(deployment, { bills, loops, cuts, payments, cash }, onStep = () => {}) {
  const started = Date.now()
  const net = new Testnet(deployment)
  const step = (name, data) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const CENT = UNIT / 100n, units = cents => BigInt(cents) * CENT

  const [payer, issuer, ...firms] = await net.accounts(cash.length + 2)
  const account = await patient(() => net.server.getAccount(payer.publicKey()))
  step('accounts', { account: net.accountLink(firms[0].publicKey()) })

  // The cash is prepared in the background, it is needed at the end.
  const dollar = net.dollar(issuer)
  const ready = net.issue(issuer, dollar.asset, firms, cash.map(c => c && (c / 100).toFixed(2))).then(() => null, error => error)

  const due = BigInt(Math.floor(Date.now() / 1000) - 86_400)
  const { hash, ids } = await net.open(payer, account, firms, bills.map(b => ({ ...b, amount: units(b.amount), due })), dollar.id)
  step('opened', { tx: net.link(hash), ids })

  const failure = await ready
  if (failure) throw failure
  const done = await net.finish(payer, account, firms,
    loops.map((loop, i) => ({ ids: loop.map(b => ids[b]), amount: units(cuts[i]) })),
    payments.map(p => ({ debtor: bills[p.bill].debtor, id: ids[p.bill], amount: units(p.amount) })))
  // From here on the debts are cleared, whatever happens to our last question.
  const amounts = await net.openAmounts(account, ids).catch(error => { throw Object.assign(error, { tx: net.link(done.hash) }) })
  const open = amounts.map(x => Number(x / CENT))
  step('even', { tx: net.link(done.hash), open })
  return { ids, open }
}

/**
 * Time is money. John owes Jessica today, Jessica owes John in half a year.
 * John wants to call it even. The contract refuses, until Jessica agrees.
 */
export async function dates(deployment, onStep = () => {}) {
  const started = Date.now()
  const net = new Testnet(deployment)
  const step = (name, data) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const day = 86_400, now = Math.floor(Date.now() / 1000), amount = 500n * UNIT

  const [john, jessica] = await net.accounts(2)
  const account = await patient(() => net.server.getAccount(john.publicKey()))
  const { hash, ids } = await net.open(john, account, [john, jessica], [
    { debtor: 0, creditor: 1, amount, due: BigInt(now - day) },
    { debtor: 1, creditor: 0, amount, due: BigInt(now + 180 * day) },
  ])
  step('opened', { tx: net.link(hash) })

  const refused = await net.send(john, net.doomed(account, ids, [john, jessica]))
  const code = refused.ok ? 0 : contractError(refused.done)
  if (code !== 14) throw Error('Expected a refusal for the dates: ' + net.link(refused.hash))
  step('refused', { tx: net.link(refused.hash), code })

  const hers = await patient(() => net.server.getAccount(jessica.publicKey()))
  const agreed = await net.must(jessica, await net.prepare(hers, net.allow(jessica, deployment.demoAsset, 200)))
  step('agreed', { tx: net.link(agreed.hash) })

  const done = await net.must(john, await net.prepare(account, net.settle(ids)))
  const open = (await net.openAmounts(account, ids)).map(x => Number(x / UNIT))
  step('netted', { tx: net.link(done.hash), open })
  return { ids, open, code }
}

/**
 * John does not want to pay. He owes Jessica today, she owes him in summer, and
 * he asks to cancel both. Refused. So he pays her, and she pays her rent.
 *
 * With `shift` Jessica has signed that her money may be netted against debts due up
 * to so many days later. Then the same request goes through, and no money moves.
 */
export async function rent(deployment, onStep = () => {}, { shift = 0 } = {}) {
  const started = Date.now()
  const net = new Testnet(deployment)
  const step = (name, data) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const day = 86_400, now = Math.floor(Date.now() / 1000), amount = 500n * UNIT

  const [payer, issuer, john, jessica, landlord] = await net.accounts(5)
  const account = await patient(() => net.server.getAccount(payer.publicKey()))
  const dollar = net.dollar(issuer)
  // John's $500 are prepared in the background, he needs them after the refusal.
  const ready = net.issue(issuer, dollar.asset, [john, jessica, landlord], [500]).then(() => null, error => error)
  const { hash, ids } = await net.open(payer, account, [john, jessica], [
    { debtor: 0, creditor: 1, amount, due: BigInt(now - day) },
    { debtor: 1, creditor: 0, amount, due: BigInt(now + 180 * day) },
  ], dollar.id)
  step('opened', { tx: net.link(hash) })
  const purses = async expected => {
    const failure = await ready
    if (failure) throw failure
    return net.cash([john, jessica], dollar.asset, expected)
  }

  if (shift) {
    const hers = await patient(() => net.server.getAccount(jessica.publicKey()))
    const agreed = await net.must(jessica, await net.prepare(hers, net.allow(jessica, dollar.id, shift)))
    step('agreed', { tx: net.link(agreed.hash), cash: await purses([500, 0]) })
    const netted = await net.must(payer, await net.prepare(account, net.settle(ids)))
    const open = (await net.openAmounts(account, ids)).map(x => Number(x / UNIT)), cash = await purses([500, 0])
    step('netted', { tx: net.link(netted.hash), open, cash })
    return { ids, open, cash }
  }

  const refused = await net.send(payer, net.doomed(account, ids, [john, jessica], dollar.id))
  const code = refused.ok ? 0 : contractError(refused.done)
  if (code !== 14) throw Error('Expected a refusal for the dates: ' + net.link(refused.hash))
  step('refused', { tx: net.link(refused.hash), code, cash: await purses([500, 0]) })

  const paid = await net.pay(john, ids[0], amount)
  const open = (await net.openAmounts(account, ids)).map(x => Number(x / UNIT))
  step('paid', { tx: net.link(paid.hash), open, cash: await purses([0, 500]) })

  const hers = await patient(() => net.server.getAccount(jessica.publicKey()))
  const done = await net.must(jessica, net.build(hers, Operation.payment({ asset: dollar.asset, amount: '500', destination: landlord.publicKey() })))
  step('rent', { tx: net.link(done.hash), cash: await purses([0, 0]) })
  return { ids, open, code }
}

/** The contract's own error number, read from the failed transaction. */
export function contractError(done) {
  const text = JSON.stringify(done.diagnosticEventsXdr ?? [], (_, v) => typeof v === 'bigint' ? String(v) : v)
  return Number(/"error":\{"contract":(\d+)\}/.exec(text)?.[1] ?? NaN)
}
