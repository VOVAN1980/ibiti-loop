// Runs IBITI Loop on Stellar Testnet with throwaway accounts.
//
//   node testnet.mjs deploy    uploads the contract, writes deployments/testnet.json
//   node testnet.mjs cafe      three firms, two attacks, then the rest paid in cash
//   node testnet.mjs early     money due today against a debt due in half a year
//   node testnet.mjs ring30    30 firms in one loop
//   node testnet.mjs batch30   10 loops of 3 firms in one transaction
//   node testnet.mjs round     uploads the helper that signs a group up in one go
//   node testnet.mjs live      what a visitor's button does, timed
//   node testnet.mjs network30 30 firms, 96 uneven invoices, 42 overlapping loops
//   node testnet.mjs ledger    reads the four runs back from Stellar, sends nothing
//   node testnet.mjs renew     pays both contracts' storage for the longest time allowed
//
// Every key is random, lives only in memory and is dropped at the end. The
// contract has no owner, so nothing is lost with the deployer key.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import {
  Account, Address, Asset, BASE_FEE, Contract, Keypair, Networks, Operation, SorobanDataBuilder,
  TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk'
import { Refused, Testnet, idList, liveRound } from './live.mjs'

const server = new rpc.Server('https://soroban-testnet.stellar.org')
const network = Networks.TESTNET
const root = new URL('../', import.meta.url)
const file = name => new URL(name, root)
const load = name => JSON.parse(readFileSync(file(name), 'utf8'))
const save = (name, data) => writeFileSync(file(name), JSON.stringify(data, null, 2) + '\n')
const explorer = hash => `https://stellar.expert/explorer/testnet/tx/${hash}`

const UNIT = 10_000_000n // seven decimals, as every Stellar asset
const u32 = v => nativeToScVal(v, { type: 'u32' })
const u64 = v => nativeToScVal(v, { type: 'u64' })
const i128 = v => nativeToScVal(v, { type: 'i128' })
const id32 = v => nativeToScVal(Buffer.from(v, 'hex'))
const list = ids => nativeToScVal(ids.map(id32))
const addr = v => new Address(v).toScVal()

// ---- Transactions ----------------------------------------------------------

async function build(key, operations) {
  const account = await server.getAccount(key.publicKey())
  const builder = new TransactionBuilder(account, { fee: String(Number(BASE_FEE) * 100), networkPassphrase: network })
  for (const operation of [operations].flat()) builder.addOperation(operation)
  return builder.setTimeout(120).build()
}

async function submit(key, tx) {
  tx.sign(key)
  let sent = await server.sendTransaction(tx)
  for (let i = 0; sent.status === 'TRY_AGAIN_LATER' && i < 5; i++) {
    await new Promise(r => setTimeout(r, 3000))
    sent = await server.sendTransaction(tx)
  }
  if (sent.status !== 'PENDING' && sent.status !== 'DUPLICATE') {
    throw Error('not accepted by the network: ' + JSON.stringify(sent))
  }
  const done = await server.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1000 })
  return { ...done, hash: sent.hash }
}

async function must(key, tx) {
  const done = await submit(key, tx)
  if (done.status !== 'SUCCESS') throw Error(`${done.status} ${explorer(done.hash)}`)
  return done
}

const classic = async (key, operations) => must(key, await build(key, operations))
const soroban = async (key, operation) => must(key, await server.prepareTransaction(await build(key, operation)))

let loop // Contract
const call = (name, ...args) => loop.call(name, ...args)
const invoke = async (key, name, ...args) => {
  const done = await soroban(key, call(name, ...args))
  return { hash: done.hash, value: done.returnValue && scValToNative(done.returnValue) }
}

/** Reads a view function without sending a transaction. */
async function view(key, name, ...args) {
  const sim = await server.simulateTransaction(await build(key, call(name, ...args)))
  if (rpc.Api.isSimulationError(sim)) throw Error(sim.error)
  return scValToNative(sim.result.retval)
}

/** The error number the contract answers with in a simulation, or null. */
async function refusal(key, name, ...args) {
  const sim = await server.simulateTransaction(await build(key, call(name, ...args)))
  return rpc.Api.isSimulationError(sim) ? Number(/Error\(Contract, #(\d+)\)/.exec(sim.error)?.[1]) : null
}

// ---- Accounts --------------------------------------------------------------

async function funded() {
  const key = Keypair.random()
  await server.fundAddress(key.publicKey())
  return key
}

async function firms(payer, n) {
  const keys = Array.from({ length: n }, () => Keypair.random())
  await classic(payer, keys.map(k => Operation.createAccount({ destination: k.publicKey(), startingBalance: '50' })))
  return keys
}

// ---- Commands --------------------------------------------------------------

async function upload(name) {
  const wasm = readFileSync(file(`target/wasm/${name}.wasm`))
  const deployer = await funded()
  const uploaded = await soroban(deployer, Operation.uploadContractWasm({ wasm }))
  const wasmHash = Buffer.from(scValToNative(uploaded.returnValue))
  const created = await soroban(deployer, Operation.createCustomContract({
    address: new Address(deployer.publicKey()), wasmHash, salt: randomBytes(32),
  }))
  return {
    contract: scValToNative(created.returnValue),
    wasmHash: wasmHash.toString('hex'),
    transactions: { upload: uploaded.hash, create: created.hash },
  }
}

async function deploy() {
  const { contract, wasmHash, transactions } = await upload('ibiti_loop')
  mkdirSync(file('deployments/'), { recursive: true })
  save('deployments/testnet.json', {
    network: 'testnet',
    passphrase: network,
    rpc: 'https://soroban-testnet.stellar.org',
    contract,
    wasmHash,
    deployed: new Date().toISOString(),
    transactions,
  })
  console.log(readFileSync(file('deployments/testnet.json'), 'utf8'))
}

/** A demo dollar for one run, and its token contract. */
async function demoDollar() {
  const issuer = await funded()
  const asset = new Asset('DEMOUSD', issuer.publicKey())
  await soroban(issuer, Operation.createStellarAssetContract({ asset }))
  return { issuer, asset, id: asset.contractId(network) }
}

/** Turns a file of /check or /web into confirmed invoices on the ledger. */
async function register(source, keyOf, token) {
  const due = BigInt(Math.floor(Date.now() / 1000) - 86_400) // due yesterday
  const expires = due + 30n * 86_400n
  await Promise.all(Object.values(keyOf).map(k =>
    invoke(k, 'allow', addr(k.publicKey()), addr(token), u64(0n), u64(expires))))
  const rows = await Promise.all(source.before.map(async r => {
    const amount = BigInt(r.remaining) * UNIT
    const { value, hash } = await invoke(keyOf[r.creditor], 'propose',
      addr(keyOf[r.creditor].publicKey()), addr(keyOf[r.debtor].publicKey()), addr(token),
      i128(amount), u64(due), nativeToScVal(randomBytes(32)))
    return { ...r, invoice: Buffer.from(value).toString('hex'), amount, due, proposed: hash }
  }))
  return rows
}

const accept = r => [id32(r.invoice), i128(r.amount), u64(r.due)]

/** Writes the ledger state after netting next to the reference, for check.mjs. */
async function snapshot(name, source, rows, payer) {
  const after = []
  for (let i = 0; i < rows.length; i += 48) {
    for (const { open } of await view(payer, 'invoices', list(rows.slice(i, i + 48).map(r => r.invoice)))) {
      if (open % UNIT) throw Error('fraction')
      after.push({ ...source.before[after.length], remaining: String(open / UNIT) })
    }
  }
  mkdirSync(file('target/testnet/'), { recursive: true })
  save(`target/testnet/${name}.json`, { before: source.before, plan: source.plan, after, principalTransfers: [] })
}

function finish(name, rows, report) {
  mkdirSync(file('deployments/runs/'), { recursive: true })
  const data = {
    contract: loop.contractId(),
    ...report,
    invoices: Object.fromEntries(rows.map(r => [r.id, r.invoice])),
  }
  save(`deployments/runs/${name}.json`, data)
  console.log(name, JSON.stringify({ ...data, invoices: undefined }, null, 2))
}

function cost(tx, done) {
  const { resources } = tx.toEnvelope().v1.tx.ext.sorobanData
  return {
    instructions: Number(resources.instructions),
    readWriteEntries: resources.footprint.readWrite.length,
    readOnlyEntries: resources.footprint.readOnly.length,
    writeBytes: Number(resources.writeBytes),
    feeXlm: Number(done.resultXdr.feeCharged) / 1e7,
  }
}

async function settle(payer, name, arg) {
  const tx = await server.prepareTransaction(await build(payer, call(name, arg)))
  const done = await must(payer, tx)
  return { tx: explorer(done.hash), ...cost(tx, done) }
}

async function reference(name) {
  const source = load(name === 'ring30' ? 'check/ring30.json' : 'web/batch30.json')
  const [payer, dollar] = await Promise.all([funded(), demoDollar()])
  const names = [...new Set(source.before.map(r => r.debtor))]
  const keys = await firms(payer, names.length)
  const keyOf = Object.fromEntries(names.map((n, i) => [n, keys[i]]))
  const rows = await register(source, keyOf, dollar.id)
  await Promise.all(rows.map(r => invoke(keyOf[r.debtor], 'accept', ...accept(r))))
  const idOf = Object.fromEntries(rows.map(r => [r.id, r.invoice]))
  const loops = (source.loops ?? [rows.map(r => r.id)]).map(l => l.map(id => idOf[id]))
  const settled = source.loops
    ? await settle(payer, 'settle_batch', nativeToScVal(loops.map(list)))
    : await settle(payer, 'settle', list(loops[0]))
  await snapshot(name, source, rows, payer)
  finish(name, rows, { asset: dollar.id, firms: names.length, settled })
}

/**
 * Sends a call the contract must refuse, so that the refusal is on the ledger
 * and not only in a simulation. `like` is a valid call by the same signer that
 * touches the same entries; its resources are reused.
 */
async function attack(key, name, args, like) {
  const error = await refusal(key, name, ...args)
  if (error === null) throw Error(name + ' was not refused')
  const sim = await server.simulateTransaction(await build(key, call(name, ...like)))
  if (rpc.Api.isSimulationError(sim)) throw Error(sim.error)
  // The transaction signature also authorizes the call, so the altered call is
  // correctly signed. Only the contract's own check stands in its way.
  const auth = sim.result.auth.map(entry => {
    entry.rootInvocation.function.contractFn.args = args
    return entry
  })
  const operation = Operation.invokeContractFunction({ contract: loop.contractId(), function: name, args, auth })
  const account = await server.getAccount(key.publicKey())
  const tx = new TransactionBuilder(account, {
    fee: String(BigInt(sim.minResourceFee) * 2n + 100_000n), networkPassphrase: network,
  }).addOperation(operation).setSorobanData(sim.transactionData.build()).setTimeout(120).build()
  const done = await submit(key, tx)
  if (done.status !== 'FAILED') throw Error(`expected a refusal: ${explorer(done.hash)}`)
  return { tx: explorer(done.hash), contractError: error }
}

async function cafe() {
  const source = load('check/cafe.json')
  const [payer, second, dollar] = await Promise.all([funded(), funded(), demoDollar()])
  const names = source.before.map(r => r.debtor)
  const keys = await firms(payer, 3)
  const keyOf = Object.fromEntries(names.map((n, i) => [n, keys[i]]))
  const rows = await register(source, keyOf, dollar.id)

  // Attack 1: the debtor is asked to sign $100 more than the invoice says.
  const [first] = rows
  const altered = await attack(keyOf[first.debtor], 'accept',
    [id32(first.invoice), i128(first.amount + 100n * UNIT), u64(first.due)], accept(first))
  await Promise.all(rows.map(async r => {
    r.accepted = (await invoke(keyOf[r.debtor], 'accept', ...accept(r))).hash
  }))

  // Attack 2: the same loop is prepared twice while it is still valid.
  const ids = list(rows.map(r => r.invoice))
  const repeat = await server.prepareTransaction(await build(second, call('settle', ids)))
  const settled = await settle(payer, 'settle', ids)
  const again = await submit(second, repeat)
  if (again.status !== 'FAILED') throw Error('netted twice: ' + explorer(again.hash))
  const repeated = { tx: explorer(again.hash), contractError: await refusal(second, 'settle', ids) }
  await snapshot('cafe', source, rows, payer)

  // The remaining $40 of debt needs $30 of cash.
  await Promise.all(keys.map(k => classic(k, Operation.changeTrust({ asset: dollar.asset }))))
  await classic(dollar.issuer, Operation.payment({
    destination: keyOf.Cafe.publicKey(), asset: dollar.asset, amount: '30',
  }))
  const pay = (r, amount) => invoke(keyOf[r.debtor], 'pay', id32(r.invoice), i128(amount * UNIT))
  const cash = [await pay(rows[0], 30n), await pay(rows[1], 10n)].map(x => explorer(x.hash))
  const open = await Promise.all(rows.map(async r => String((await view(payer, 'invoice', id32(r.invoice))).open)))
  if (open.some(x => x !== '0')) throw Error('debt left: ' + open)

  finish('cafe', rows, {
    asset: dollar.id,
    firms: Object.fromEntries(names.map(n => [n, keyOf[n].publicKey()])),
    proposed: rows.map(r => explorer(r.proposed)),
    accepted: rows.map(r => explorer(r.accepted)),
    settled,
    refusedAlteredAmount: altered,
    refusedSecondNetting: repeated,
    remainderPaidInCash: cash,
  })
}

/** The helper contract, and one demo dollar for all visitors. */
async function round() {
  const [helper, dollar] = await Promise.all([upload('ibiti_round'), demoDollar()])
  save('deployments/testnet.json', {
    ...load('deployments/testnet.json'),
    round: helper.contract,
    roundWasmHash: helper.wasmHash,
    roundTransactions: helper.transactions,
    demoAsset: dollar.id,
  })
  console.log(readFileSync(file('deployments/testnet.json'), 'utf8'))
}

/** The round of the page's button. The page also plays this recording. */
async function live() {
  const deployment = load('deployments/testnet.json'), steps = {}
  await liveRound(deployment, (name, data) => {
    steps[name] = data
    console.log(name, JSON.stringify(data))
  })
  mkdirSync(file('deployments/runs/'), { recursive: true })
  save('deployments/runs/live.json', { contract: deployment.contract, steps })
}

/** The uneven synthetic network: overlapping loops, netted in the solver's order. */
async function overlapping() {
  const source = load('web/network30.json')
  const net = new Testnet(load('deployments/testnet.json'))
  const payer = await funded()
  const names = [...new Set(source.before.flatMap(r => [r.debtor, r.creditor]))]
  const keys = await firms(payer, names.length)
  const account = await server.getAccount(payer.publicKey())

  // The file has its own date, by which every invoice is due. Move all due dates
  // by the same number of days, so that they are due today as well.
  const days = Math.max(0, Math.ceil((Number(source.now) - Date.now() / 1000) / 86_400))
  const shift = BigInt(days * 86_400)

  // Each group of invoices is one transaction, signed only by the firms in it.
  const idOf = {}
  const opened = []
  for (let i = 0; i < source.before.length; i += 12) {
    const part = source.before.slice(i, i + 12)
    const here = [...new Set(part.flatMap(r => [r.debtor, r.creditor]))]
    const { hash, ids } = await net.open(payer, account, here.map(n => keys[names.indexOf(n)]), part.map(r => ({
      debtor: here.indexOf(r.debtor), creditor: here.indexOf(r.creditor),
      amount: BigInt(r.remaining) * UNIT, due: BigInt(r.due) - shift,
    })))
    part.forEach((r, k) => { idOf[r.id] = ids[k] })
    opened.push(explorer(hash))
  }

  // As many loops per transaction as the network's limits allow.
  const settled = []
  const cuts = []
  for (let at = 0, size = source.loops.length; at < source.loops.length;) {
    const loops = source.loops.slice(at, at + size)
    const operation = loop.call('settle_batch', nativeToScVal(loops.map(l => idList(l.map(id => idOf[id])))))
    let tx
    try {
      tx = await net.prepare(new Account(payer.publicKey(), account.sequenceNumber()), operation)
      const { instructions } = tx.toEnvelope().v1.tx.ext.sorobanData.resources
      if (Number(instructions) > 90_000_000) throw new Refused('close to the limit')
    } catch (error) {
      if (!(error instanceof Refused) || size === 1) throw error
      size = Math.ceil(size / 2)
      continue
    }
    account.incrementSequenceNumber()
    const done = await net.must(payer, tx)
    settled.push({ tx: explorer(done.hash), loops: loops.length, ...cost(tx, done.done) })
    cuts.push(...done.value)
    at += loops.length
  }
  cuts.forEach((cut, i) => { if (cut !== BigInt(source.cuts[i]) * UNIT) throw Error('loop ' + i + ' differs from the plan') })

  const rows = source.before.map(r => ({ ...r, invoice: idOf[r.id] }))
  await snapshot('network30', source, rows, payer)
  finish('network30', rows, { asset: net.deployment.demoAsset, firms: names.length, dueDatesMovedBackDays: days, opened, settled })
}

/**
 * The rule about time. The partner owes me 10,000 today, I owe the partner
 * 10,000 in half a year. The netting is prepared while I allow a shift of 180
 * days and sent after I took that back, so the refusal is on the ledger.
 */
async function early() {
  const net = new Testnet(load('deployments/testnet.json'))
  const [payer, me, partner] = await Promise.all([funded(), funded(), funded()])
  const account = await server.getAccount(payer.publicKey())
  const day = 86_400n, now = BigInt(Math.floor(Date.now() / 1000)), amount = 10_000n * UNIT
  const { hash, ids } = await net.open(payer, account, [me, partner], [
    { debtor: 1, creditor: 0, amount, due: now - day },
    { debtor: 0, creditor: 1, amount, due: now + 180n * day },
  ])
  const permit = shift => invoke(me, 'allow', addr(me.publicKey()), addr(net.deployment.demoAsset), u64(shift), u64(now + 30n * day))
  await permit(200n * day)
  const prepared = await net.prepare(account, net.settle(ids))
  await permit(0n)
  const refused = await net.send(payer, prepared)
  const error = await refusal(payer, 'settle', idList(ids))
  if (refused.ok || error !== 14) throw Error('expected a refusal for the dates: ' + error)
  mkdirSync(file('deployments/runs/'), { recursive: true })
  save('deployments/runs/early.json', {
    contract: loop.contractId(), owedToMeToday: 10_000, iOweIn180Days: 10_000,
    registered: explorer(hash), refusedEarlyNetting: { tx: explorer(refused.hash), contractError: error },
  })
  console.log(readFileSync(file('deployments/runs/early.json'), 'utf8'))
}

/**
 * Asks the contract itself for every invoice of the four recorded runs. Nothing
 * is signed or sent. The café shows 0, because its last $40 was paid afterwards.
 */
async function ledger() {
  const net = new Testnet(load('deployments/testnet.json'))
  const nobody = new Account(Keypair.random().publicKey(), '0')
  for (const name of ['cafe', 'ring30', 'batch30', 'network30']) {
    const ids = Object.values(load(`deployments/runs/${name}.json`).invoices)
    let before = 0n, now = 0n
    for (let i = 0; i < ids.length; i += 48) {
      const sim = await net.simulate(net.build(nobody, net.loop.call('invoices', list(ids.slice(i, i + 48)))))
      for (const { amount, open } of scValToNative(sim.result.retval)) {
        before += amount
        now += open
      }
    }
    const dollars = x => '$' + (x / UNIT).toLocaleString('en-US')
    console.log(`${name.padEnd(10)} ${String(ids.length).padStart(3)} invoices   before ${dollars(before).padStart(9)}   open now ${dollars(now).padStart(8)}`)
  }
}

/** Anyone may pay the storage rent of a contract. Without it the network archives the contract. */
async function renew() {
  const deployment = load('deployments/testnet.json')
  const keys = [[deployment.contract, deployment.wasmHash], [deployment.round, deployment.roundWasmHash]].flatMap(([id, hash]) => [
    new Contract(id).getFootprint(),
    xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: Buffer.from(hash, 'hex') })),
  ])
  const payer = await funded()
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: '100000', networkPassphrase: network })
    .addOperation(Operation.extendFootprintTtl({ extendTo: 3_110_399 }))
    .setSorobanData(new SorobanDataBuilder().setReadOnly(keys).build()).setTimeout(120).build()
  const done = await must(payer, await server.prepareTransaction(tx))
  const { entries, latestLedger } = await server.getLedgerEntries(...keys)
  for (const entry of entries) {
    const days = Math.floor((entry.liveUntilLedgerSeq - latestLedger) * 5 / 86_400)
    console.log(`paid until ledger ${entry.liveUntilLedgerSeq}, about ${days} days`)
  }
  console.log(explorer(done.hash))
}

const commands = { ledger, renew, deploy, round, early, live, network30: overlapping, cafe, ring30: () => reference('ring30'), batch30: () => reference('batch30') }
const command = commands[process.argv[2]]
if (!command) throw Error('use one of: ' + Object.keys(commands).join(', '))
if (process.argv[2] !== 'deploy') loop = new Contract(load('deployments/testnet.json').contract)
await command()
