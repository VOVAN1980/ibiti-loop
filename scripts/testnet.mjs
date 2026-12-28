// Runs IBITI Loop on Stellar Testnet with throwaway accounts.
//
//   node testnet.mjs deploy    uploads the contract, writes deployments/testnet.json
//   node testnet.mjs cafe      three firms, two attacks, then the rest paid in cash
//   node testnet.mjs early     money due today against a debt due in half a year: refused, then allowed
//   node testnet.mjs ring30    30 firms in one loop
//   node testnet.mjs batch30   10 loops of 3 firms in one transaction
//   node testnet.mjs round     uploads the helper that signs a group up in one go
//   node testnet.mjs finish    uploads the helper that nets and pays the rest in one go
//   node testnet.mjs group     five bills of four firms: loops and leftovers in one transaction
//   node testnet.mjs forgive   somebody who owes tries to forgive the debt herself: refused
//   node testnet.mjs auto      the agreed day: eight cases, cleared and paid by robot.mjs, a program of its own
//   node testnet.mjs many      104 firms, 8 independent circles, one currency; the program is stopped and started again
//   node testnet.mjs terms     the visitor's choices: Anna without money, with a low limit, without permission, and a later date Jessica accepts
//   node testnet.mjs live      what a visitor's button does, timed
//   node testnet.mjs network30 30 firms, 96 uneven invoices, 42 overlapping loops
//   node testnet.mjs ledger    reads our five recorded runs back from Stellar, sends nothing
//   node testnet.mjs download  saves the contract from Stellar to target/onchain/
//   node testnet.mjs renew     pays the storage of all three contracts for the longest time allowed
//
// Runs are saved in target/runs/. Add --record to replace our evidence in
// deployments/runs/, which the page shows.
//
// Every key is random, lives only in memory and is dropped at the end. The
// contract has no owner, so nothing is lost with the deployer key.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import {
  Account, Address, Asset, BASE_FEE, Contract, Keypair, Networks, Operation, SorobanDataBuilder,
  TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Refused, Testnet, contractError, dates, idList, liveRound, ownBills, rent, sleep } from './live.mjs'
import { foundGroup, liveDay, look, planLoops, readWith, tick } from './day.mjs'
import { solve } from './solve.mjs'

const server = new rpc.Server('https://soroban-testnet.stellar.org')
const network = Networks.TESTNET
const root = new URL('../', import.meta.url)
const file = name => new URL(name, root)
const load = name => JSON.parse(readFileSync(file(name), 'utf8'))
const runs = process.argv.includes('--record') ? 'deployments/runs/' : 'target/runs/'
const say = text => console.log(text)
function record(name, data) {
  mkdirSync(file(runs), { recursive: true })
  save(`${runs}${name}.json`, data)
  say(`Saved in ${runs}${name}.json`)
}
const expect = (what, got, wanted) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted)) throw Error(`${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(wanted)}`)
}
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
  record(name, {
    contract: loop.contractId(),
    ...report,
    invoices: Object.fromEntries(rows.map(r => [r.id, r.invoice])),
  })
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
  say(`${names.length} firms, ${rows.length} invoices, netted in one transaction: ${settled.tx}`)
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
  say('Making test accounts and a demo dollar. The whole run takes about a minute.')
  const [payer, second, dollar] = await Promise.all([funded(), funded(), demoDollar()])
  const names = source.before.map(r => r.debtor)
  const keys = await firms(payer, 3)
  const keyOf = Object.fromEntries(names.map((n, i) => [n, keys[i]]))
  const rows = await register(source, keyOf, dollar.id)

  say('Three bills are in: Anna owes $1,000, Jessica owes $980, John owes $970.')

  // Attack 1: the debtor is asked to sign $100 more than the invoice says.
  const [first] = rows
  const altered = await attack(keyOf[first.debtor], 'accept',
    [id32(first.invoice), i128(first.amount + 100n * UNIT), u64(first.due)], accept(first))
  await Promise.all(rows.map(async r => {
    r.accepted = (await invoke(keyOf[r.debtor], 'accept', ...accept(r))).hash
  }))

  say(`Cheat 1: Anna signs for $1,100 instead of $1,000. REFUSED, error ${altered.contractError}: ${altered.tx}`)

  // Attack 2: the same loop is prepared twice while it is still valid.
  const ids = list(rows.map(r => r.invoice))
  const repeat = await server.prepareTransaction(await build(second, call('settle', ids)))
  const settled = await settle(payer, 'settle', ids)
  const again = await submit(second, repeat)
  if (again.status !== 'FAILED') throw Error('netted twice: ' + explorer(again.hash))
  const repeated = { tx: explorer(again.hash), contractError: await refusal(second, 'settle', ids) }
  await snapshot('cafe', source, rows, payer)
  say(`$970 came off every bill. $2,950 of debt became $40: ${settled.tx}`)
  say(`Cheat 2: the same bills again. REFUSED, error ${repeated.contractError}: ${repeated.tx}`)

  // The remaining $40 of debt needs $30 of cash.
  await Promise.all(keys.map(k => classic(k, Operation.changeTrust({ asset: dollar.asset }))))
  await classic(dollar.issuer, Operation.payment({
    destination: keyOf.Cafe.publicKey(), asset: dollar.asset, amount: '30',
  }))
  const pay = (r, amount) => invoke(keyOf[r.debtor], 'pay', id32(r.invoice), i128(amount * UNIT))
  const cash = [await pay(rows[0], 30n), await pay(rows[1], 10n)].map(x => explorer(x.hash))
  const open = await Promise.all(rows.map(async r => String((await view(payer, 'invoice', id32(r.invoice))).open)))
  if (open.some(x => x !== '0')) throw Error('debt left: ' + open)
  say(`Anna paid Jessica $30: ${cash[0]}`)
  say(`Jessica paid John $10: ${cash[1]}`)
  say('Everybody is even.')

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

/** Jessica owes John $500 in summer and tries to forgive the debt herself. */
async function forgive() {
  const net = new Testnet(load('deployments/testnet.json'))
  const [john, jessica] = await net.accounts(2)
  const account = await server.getAccount(jessica.publicKey())
  const amount = 500n * UNIT, due = BigInt(Math.floor(Date.now() / 1000) + 180 * 86_400)
  const { hash, ids } = await net.open(jessica, account, [john, jessica], [{ debtor: 1, creditor: 0, amount, due }])
  say(`1. Jessica owes John $500 in summer, both signed: ${explorer(hash)}`)
  const refused = await net.send(jessica, net.doomed(account, ids, [john, jessica], undefined, net.writeOff(ids[0], amount)))
  const [open] = await net.openAmounts(account, ids)
  if (refused.ok || open !== amount) throw Error('the debt is gone')
  say(`2. She tries to forgive it herself. REFUSED, only John could: ${explorer(refused.hash)}`)
  say(`3. She still owes $${open / UNIT}.`)
  record('forgive', {
    contract: net.deployment.contract, registered: explorer(hash), refusedForgiving: { tx: explorer(refused.hash) }, stillOwed: Number(open / UNIT),
  })
}

async function finisher() {
  const helper = await upload('ibiti_finish')
  save('deployments/testnet.json', {
    ...load('deployments/testnet.json'),
    finish: helper.contract,
    finishWasmHash: helper.wasmHash,
    finishTransactions: helper.transactions,
  })
  console.log(readFileSync(file('deployments/testnet.json'), 'utf8'))
}

/** The example of the page's form: two circles that share a bill, then $120 of cash. */
async function group() {
  const names = ['Baker', 'Farmer', 'Mechanic', 'Tailor']
  const bills = [[0, 1, 300], [1, 2, 380], [2, 0, 400], [2, 3, 100], [3, 1, 80]]
    .map(([debtor, creditor, dollars]) => ({ debtor, creditor, amount: dollars * 100 }))
  const plan = {
    bills, loops: [[0, 1, 2], [1, 3, 4]], cuts: [30_000, 8_000],
    payments: [{ bill: 2, amount: 10_000 }, { bill: 3, amount: 2_000 }], cash: [0, 0, 12_000, 0],
  }
  const deployment = load('deployments/testnet.json'), steps = {}
  const lines = {
    accounts: d => `1. Four new test accounts. ${names[0]}: ${d.account}`,
    opened: d => `2. Five bills, $1,260 of debt: ${d.tx}`,
    even: d => `3. One transaction: $300 and $80 off the two circles, and the Mechanic pays the last $120. Left: ${d.open.map(x => '$' + x / 100).join(', ')}: ${d.tx}`,
  }
  await ownBills(deployment, plan, (name, data) => {
    steps[name] = data
    say(lines[name](data))
  })
  record('group', {
    contract: deployment.contract, finish: deployment.finish, note: 'amounts in cents', names, ...plan,
    invoices: Object.fromEntries(steps.opened.ids.map((id, i) => [`${names[bills[i].debtor]} -> ${names[bills[i].creditor]}`, id])), steps,
  })
}

/** The round of the page's button. With --record the page plays it as its recording. */
async function live() {
  const deployment = load('deployments/testnet.json'), steps = {}
  const lines = {
    accounts: d => `1. Anna, Jessica and John have new test accounts. Anna: ${d.account}`,
    opened: d => `2. Three bills are in: $1,000, $980 and $970. Each firm signed once: ${d.tx}`,
    netted: d => `3. $970 came off every bill. Left: ${d.open.map(x => '$' + x).join(', ')}: ${d.tx}`,
    paid: d => `4. Anna paid Jessica $30: ${d.tx}`,
    even: d => `5. Jessica paid John $10. Everybody is even: ${d.tx}`,
    refused: d => `6. A cheat sent the same bills again. REFUSED, error ${d.code}: ${d.tx}`,
  }
  await liveRound(deployment, (name, data) => {
    steps[name] = data
    say(lines[name](data))
  })
  say(`All good. Finished in ${Math.round(steps.refused.seconds)} seconds.`)
  record('live', { contract: deployment.contract, steps })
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
 * The agreed day, eight cases. The groups are founded here. Then robot.mjs runs as a
 * program of its own: no page, no key of a firm, no plan. It learns everything from Stellar.
 */
async function auto() {
  readWith(scValToNative)
  const net = new Testnet(load('deployments/testnet.json')), DAY = 3, LENGTH = 40, CENT = UNIT / 100n
  const now = async () => Number((await server.getLatestLedger()).closeTime)
  const until = async time => { while (await now() < time) await sleep(1000) }
  const left = async g => (await net.invoices(g.group.ids)).map(i => Number(i.open / CENT) / 100)
  const program = (...options) => new Promise((resolve, reject) => {
    const log = `target/robot/auto-${randomBytes(4).toString('hex')}.json`
    const child = spawn(process.execPath, [fileURLToPath(new URL('robot.mjs', import.meta.url)), '--log', log, '--memory', memory, ...options.map(String)], { stdio: 'inherit' })
    child.on('exit', code => code === 0 ? resolve(load(log)) : reject(Error('robot.mjs ended with ' + code)))
  }), memory = `target/robot/memory-${randomBytes(4).toString('hex')}.json`
  /** A transaction the contract refuses, with its receipt. */
  const refused = async (what, g, tx, wanted) => {
    const sent = await net.send(g.payer, tx)
    if (sent.ok) throw Error(what + ' was not refused: ' + explorer(sent.hash))
    const code = contractError(sent.done)
    expect(what, code, wanted)
    say(`${what}. REFUSED, error ${code}: ${explorer(sent.hash)}`)
    return { tx: explorer(sent.hash), contractError: code }
  }
  const fresh = async key => server.getAccount(key.publicKey())
  const directly = async g => net.doomed(await fresh(g.payer), g.group.ids.slice(0, 3), g.keys, g.group.asset)

  // One owes two $300 by 1 January, two owes three $39 by the 7th, three owes one $50 by the
  // 12th, the clearing day. A "day" lasts three seconds here, the clearing day 40.
  const circle = [[0, 1, 300, 1], [1, 2, 39, 7], [2, 0, 50, 12]].map(([debtor, creditor, dollars, day]) => ({ debtor, creditor, amount: dollars * 100, due: day * DAY }))
  const summer = { debtor: 1, creditor: 0, amount: 300_000, due: 180 * 86_400 }
  const days = time => ({ start: time + 30, first: time + 30 + 12 * DAY, every: 3600, length: LENGTH })
  const found = (name, bills, cash) => foundGroup(net, { bills, cash: cash.map(c => c * 100), limits: [30_000, 30_000, 30_000], days })
    .then(g => { say(`${name}. Bills, day and permissions signed: ${explorer(g.opened)}`); return g })
  say('Five groups of three new firms. The whole run takes about three minutes.')
  const [due, none, revoked, changed, poor] = await Promise.all([
    found('A, a circle, and a debt of next summer', [...circle, summer], [250, 0, 11]),
    found('B, no circle', circle.slice(0, 2), [300, 0, 0]),
    found('C, one firm will take its permission back', circle, [0, 0, 0]),
    found('D, a bill will change at the last moment', circle, [0, 0, 0]),
    found('E, not enough money for the rest', circle, [100, 0, 0]),
  ])
  const signed = Object.fromEntries(Object.entries({ due, none, revoked, changed, poor }).map(([k, g]) => [k, explorer(g.opened)]))

  // Somebody calls the contract directly, past our program, before the day.
  const tooEarly = await refused('Before the agreed day', due, await directly(due), 18)
  const second = revoked.keys[1]
  const takenBack = await net.must(second, await net.prepare(await fresh(second), net.revoke(second, revoked.group.asset)))

  const last = Math.max(...[due, none, revoked, poor].map(g => g.days.first)) + LENGTH
  const work = program('--only', [due, none, revoked, poor].map(g => g.group.asset).join(), '--seconds', last - await now() + 45)

  const afterRevoking = until(revoked.days.first).then(async () => refused('On the day, but a permission was taken back', revoked, await directly(revoked), 13))
  // The plan is ready, then a creditor forgives $20 of a bill. The old plan must not go through.
  const lateChange = until(changed.days.first).then(async () => {
    const plan = planLoops(await look(net, changed.group), solve)
    expect('the plan', plan.map(l => Number(l.amount / CENT)), [3900])
    const old = await net.prepare(await fresh(changed.payer), net.clear(plan))
    const creditor = changed.keys[0]
    await net.must(creditor, await net.prepare(await fresh(creditor), net.writeOff(changed.group.ids[2], 20n * UNIT)))
    const answer = await refused('A bill changed after the plan was made', changed, old, 1)
    let again
    await tick(net, changed.payer, changed.group, solve, (name, data) => { if (name === 'cleared') again = data })
    return { ...answer, newPlan: again.tx }
  })
  const [early, late, log] = await Promise.all([afterRevoking, lateChange, work])

  const twice = await refused('The same circle once more', due, await directly(due), 5)
  const repeated = await program('--only', due.group.asset, '--seconds', 15)
  expect('a second start of the program', repeated.history, [])
  const rest = { due: await left(due), none: await left(none), revoked: await left(revoked), changed: await left(changed), poor: await left(poor) }
  expect('what is left', rest, { due: [0, 0, 0, 3000], none: [0, 0], revoked: [300, 39, 50], changed: [270, 9, 0], poor: [261, 0, 11] })
  const did = (g, what) => log.history.filter(h => h.group === g.group.asset && h.what === what)
  expect('circles cleared', [due, none, revoked, poor].map(g => did(g, 'cleared').length), [1, 0, 0, 1])
  expect('debts without money', [due, none, poor].map(g => did(g, 'unpaid').flatMap(h => h.bills).length), [0, 0, 2])
  say('All eight cases ended as they should.')
  record('auto', {
    contract: net.deployment.contract, finish: net.deployment.finish, note: 'dollars; bills: one owes two 300, two owes three 39, three owes one 50', signed,
    dayCame: { cleared: did(due, 'cleared')[0], paid: did(due, 'paid') },
    beforeTheDay: tooEarly,
    noCircle: { cleared: 0, paid: did(none, 'paid') },
    permissionTakenBack: { revoked: explorer(takenBack.hash), ...early },
    billChanged: late,
    notEnoughMoney: { cleared: did(poor, 'cleared')[0], unpaidBills: did(poor, 'unpaid').flatMap(h => h.bills).length },
    startedAgain: { ...twice, programDid: repeated.history.length },
    withoutBrowser: 'robot.mjs ran as a process of its own, without any key of a firm',
    leftAtTheEnd: rest,
    invoices: Object.fromEntries(Object.entries({ due, none, revoked, changed, poor }).flatMap(([k, g]) => g.group.ids.map((id, i) => [k + (i + 1), id]))),
  })
}

/**
 * What only shows in long work: 104 firms with one currency, more circles than fit into
 * one transaction, and a program that is stopped before the day and started again, with
 * nothing but its memory file.
 */
async function many() {
  readWith(scValToNative)
  const net = new Testnet(load('deployments/testnet.json')), CIRCLES = 8, SIZE = 13, LENGTH = 90, mark = randomBytes(4).toString('hex')
  const files = ['--log', `target/robot/many-${mark}.json`, '--memory', `target/robot/many-memory-${mark}.json`]
  const dollar = await demoDollar(), payers = await net.accounts(CIRCLES)
  const groups = await Promise.all(payers.map(payer => firms(payer, SIZE)))
  const start = Number((await server.getLatestLedger()).closeTime), days = { first: start + 60, every: 86_400, length: LENGTH }
  // In circle n the first bill is $60+n, every other one $10 more than the bill before it.
  const rounds = await Promise.all(payers.map(async (payer, c) => net.open(payer, await server.getAccount(payer.publicKey()), groups[c],
    groups[c].map((_, k) => ({ debtor: k, creditor: (k + 1) % SIZE, amount: BigInt(60 + c + 10 * k) * UNIT, due: BigInt(start) })), dollar.id, 86_400, days)))
  const ids = rounds.flatMap(r => r.ids), opened = rounds.map(r => explorer(r.hash)), all = CIRCLES * SIZE
  say(`${all} firms, ${CIRCLES} circles that have nothing to do with each other, one currency. The first one: ${opened[0]}`)
  const open = async () => {
    let sum = 0n
    for (let i = 0; i < all; i += 48) for (const invoice of await net.invoices(ids.slice(i, i + 48))) sum += invoice.open
    return sum / UNIT
  }
  const before = await open()
  const program = (...options) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('robot.mjs', import.meta.url)), ...files, '--only', dollar.id, ...options.map(String)], { stdio: 'inherit' })
    child.on('exit', code => code === 0 ? resolve(load(files[1])) : reject(Error('robot.mjs ended with ' + code)))
  })
  await program('--seconds', 1)
  // The second start may read only what is new. The bills are older than its cursor, so it knows them from the file alone.
  const memory = load(files[3]), bills = (await server.getLatestLedger()).sequence
  if (memory.seen[dollar.id]?.ids.length !== ids.length) throw Error('the memory is not complete')
  say(`Stopped before the day. Its memory: ${ids.length} bills, read up to ledger ${Number(BigInt(memory.cursor.split('-')[0]) >> 32n)} of ${bills}. Now it starts again.`)
  const { history } = await program('--seconds', days.first + 45 - Number((await server.getLatestLedger()).closeTime))
  const cleared = history.filter(h => h.what === 'cleared'), left = await open()
  const wanted = BigInt(SIZE) * Array.from({ length: CIRCLES }, (_, n) => BigInt(60 + n)).reduce((a, b) => a + b)
  if (before - left !== wanted || cleared.reduce((s, h) => s + h.circles, 0) !== CIRCLES) throw Error(`cleared ${before - left} instead of ${wanted}`)
  say(`$${before} -> $${left}. All ${CIRCLES} circles are gone, in ${cleared.length} transactions.`)
  record('many', { contract: net.deployment.contract, asset: dollar.id, firms: all, circles: CIRCLES, opened, stoppedAndStartedAgain: true, before: Number(before), left: Number(left), cleared,
    invoices: Object.fromEntries(ids.map((id, i) => [`circle ${Math.floor(i / SIZE) + 1}, bill ${i % SIZE + 1}`, id])) })
}

/** The rule about time, the same round as on the page. */
async function early() {
  const deployment = load('deployments/testnet.json'), steps = {}
  const lines = {
    opened: d => `1. John owes Jessica $500 today. She owes him $500 in half a year: ${d.tx}`,
    refused: d => `2. John tries to cancel the two. REFUSED, error ${d.code}: ${d.tx}`,
    agreed: d => `3. Jessica signs: up to 200 days are fine with me: ${d.tx}`,
    netted: d => `4. John tries again. Left: ${d.open.map(x => '$' + x).join(', ')}: ${d.tx}`,
  }
  await dates(deployment, (name, data) => {
    steps[name] = data
    say(lines[name](data))
  })
  record('early', {
    contract: deployment.contract, owedToJessicaToday: 500, sheOwesIn180Days: 500, registered: steps.opened.tx,
    refusedEarlyNetting: { tx: steps.refused.tx, contractError: steps.refused.code }, sheAgreed: steps.agreed.tx, netted: steps.netted.tx,
  })
}

/** What a visitor may choose on the page, each choice once: funds, limit, permission and a later due date. */
async function terms() {
  const deployment = load('deployments/testnet.json'), found = {}
  const month = async (name, choice, open, cash, code) => {
    const steps = {}
    await liveDay(deployment, (step, data) => { steps[step] = data }, solve, scValToNative, choice)
    const last = steps.paid ?? steps.unpaid
    expect(name, [steps.refused.cash, steps.cleared.open, last.open, last.cash, last.code], [[choice.cash, 0, 0], [30, 10, 0, 500], open, cash, code])
    found[name] = { ...choice, startingCash: steps.refused.cash, opened: steps.opened.tx, early: steps.refused.tx, cleared: steps.cleared.tx, last: last.tx, contractError: code ?? null, open, cash }
    say(`${name}: $2,910 netted, then ${code ? 'the payment was refused, error ' + code + '. $30 and $10 stay debts' : '$30 and $10 paid'}. Wallets: ${cash.map(c => '$' + c).join(', ')}. ${last.tx}`)
  }
  const shift = async () => {
    const steps = {}
    await rent(deployment, (step, data) => { steps[step] = data }, { shift: 200 })
    expect('shift', [steps.agreed.cash, steps.netted.open, steps.netted.cash], [[500, 0], [0, 0], [500, 0]])
    found.shiftAllowed = { shiftDays: 200, opened: steps.opened.tx, agreed: steps.agreed.tx, netted: steps.netted.tx, open: [0, 0], cash: [500, 0] }
    say(`shiftAllowed: Jessica accepts a debt due up to 200 days later, both $500 netted. ${steps.netted.tx}`)
  }
  await Promise.all([
    month('asPlanned', { cash: 30, limit: 100 }, [0, 0, 0, 500], [0, 20, 10]),
    month('noMoney', { cash: 0, limit: 100 }, [30, 10, 0, 500], [0, 0, 0], 10),
    month('lowLimit', { cash: 30, limit: 20 }, [30, 10, 0, 500], [30, 0, 0], 9),
    month('noPermission', { cash: 30, limit: 0 }, [30, 10, 0, 500], [30, 0, 0], 9),
    shift(),
  ])
  record('terms', found)
  say('All five choices ended as they should.')
}

/**
 * Asks the contract itself for every invoice of the four recorded runs. Nothing
 * is signed or sent.
 */
async function ledger() {
  const net = new Testnet(load('deployments/testnet.json'))
  const nobody = new Account(Keypair.random().publicKey(), '0')
  const table = { cafe: [2950n, 0n], ring30: [34350n, 4350n], batch30: [34350n, 4350n], network30: [139528n, 64691n], group: [1260n, 0n] }
  for (const [name, expected] of Object.entries(table)) {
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
    if (before !== expected[0] * UNIT || now !== expected[1] * UNIT) throw Error(`${name} differs: ${dollars(before)} -> ${dollars(now)}`)
    const note = { cafe: ' ($40 after the netting, then paid with $30 of cash)', group: ' ($120 of cash paid the rest, in the same transaction)' }[name] ?? ''
    say(`${name.padEnd(10)} ${String(ids.length).padStart(3)} invoices  ${dollars(before)} -> ${dollars(now)}  OK${note}`)
  }
  say('All five runs on Stellar match the README.')
}

/** The compiled contract as it is on Stellar, for `LOOP_WASM=... cargo test`. */
async function download() {
  const { contract, wasmHash } = load('deployments/testnet.json')
  const wasm = await server.getContractWasmByContractId(contract)
  const hash = createHash('sha256').update(wasm).digest('hex')
  if (hash !== wasmHash) throw Error('another contract: ' + hash)
  mkdirSync(file('target/onchain/'), { recursive: true })
  writeFileSync(file('target/onchain/ibiti_loop.wasm'), wasm)
  say(`target/onchain/ibiti_loop.wasm, SHA-256 ${hash}`)
}

/** Anyone may pay the storage rent of a contract. Without it the network archives the contract. */
async function renew() {
  const deployment = load('deployments/testnet.json')
  const keys = [[deployment.contract, deployment.wasmHash], [deployment.round, deployment.roundWasmHash], [deployment.finish, deployment.finishWasmHash]].flatMap(([id, hash]) => [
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

const commands = { ledger, download, renew, deploy, round, finish: finisher, group, forgive, early, auto, many, terms, live, network30: overlapping, cafe, ring30: () => reference('ring30'), batch30: () => reference('batch30') }
const command = commands[process.argv[2]]
if (!command) throw Error('use one of: ' + Object.keys(commands).join(', '))
if (process.argv[2] !== 'deploy') loop = new Contract(load('deployments/testnet.json').contract)
try {
  await command()
} catch (error) {
  console.error('Stopped: ' + error.message)
  console.error('Testnet is a public network and busy at times. If this looks like the network, please run the command again.')
  process.exit(1)
}
