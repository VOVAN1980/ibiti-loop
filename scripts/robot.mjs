// The clearing day by itself: finds the groups that agreed on a day, waits for it,
// clears their circles, then pays what the firms set money aside for.
//
//   node robot.mjs                    works until you stop it
//   node robot.mjs --seconds 120      works for two minutes
//   node robot.mjs --only C...,C...   only the groups with these tokens
//                                     (without it also the groups of all earlier test runs; many of
//                                     their wallets are empty, so "cannot pay" is the right answer)
//   node robot.mjs --log file.json    where to write what it did, target/robot/log.json by default
//   node robot.mjs --memory f.json    what it knows about the groups, target/robot/memory.json by default
//
// Stop it and start it again whenever you like: it goes on from its memory. Keep that
// file. Stellar's servers forget events after seven days, so without it the program
// finds only the groups and bills of the last week. If it misses a bill, it says so.
//
// It needs no page, no secret and no rights. It learns everything from Stellar and
// pays the network fees from a new test account. The contract checks every step.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scValToNative } from '@stellar/stellar-sdk'
import { Testnet, UNIT } from './live.mjs'
import { findGroups, look, readWith, robot } from './day.mjs'
import { solve } from './solve.mjs'
readWith(scValToNative)

const root = fileURLToPath(new URL('../', import.meta.url))
const option = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : process.argv[i + 1] }
const only = option('only')?.split(','), file = resolve(root, option('log') ?? 'target/robot/log.json'), memoryFile = resolve(root, option('memory') ?? 'target/robot/memory.json')
const end = option('seconds') ? Date.now() + Number(option('seconds')) * 1000 : Infinity
const net = new Testnet(JSON.parse(readFileSync(resolve(root, 'deployments/testnet.json'), 'utf8')))
const dollars = units => '$' + (Number(units / (UNIT / 100n)) / 100).toLocaleString('en-US')
const short = firm => firm.slice(0, 4) + '…' + firm.slice(-4)

const kept = name => existsSync(name) ? JSON.parse(readFileSync(name, 'utf8')) : {}
/**
 * First a new file, then the name: a power cut leaves the old one whole. If a virus
 * scanner or a backup holds the file at this moment, the next round tries again.
 */
function keep(name, data) {
  try {
    mkdirSync(dirname(name), { recursive: true })
    writeFileSync(name + '.new', JSON.stringify(data, null, 1) + '\n')
    renameSync(name + '.new', name)
    return true
  } catch (error) {
    console.log(`could not save ${name} now (${error.code}), trying again soon`)
    return false
  }
}

/** Two copies may work at once, but not with the same memory file. */
const lock = memoryFile + '.lock', alive = pid => { try { return process.kill(pid, 0) } catch (error) { return error.code === 'EPERM' } }
if (existsSync(lock) && alive(Number(readFileSync(lock, 'utf8')))) {
  console.log(`Another copy works with ${memoryFile}. Stop it, or give this one its own --memory and --log.`)
  process.exit(1)
}
mkdirSync(dirname(lock), { recursive: true })
writeFileSync(lock, String(process.pid))
process.on('exit', () => rmSync(lock, { force: true }))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0))
const memory = kept(memoryFile), before = kept(file)
const history = before.contract === net.deployment.contract ? before.history : [], groups = {}, started = history.length
let saved = true
const save = () => { saved = keep(file, { contract: net.deployment.contract, history, groups }) }
let remembered = JSON.stringify(memory)
function remember() {
  if (!saved) save()
  const now = JSON.stringify(memory)
  if (now !== remembered && keep(memoryFile, memory)) remembered = now
}
function tell(name, data) {
  const at = new Date().toISOString(), asset = data.group.asset
  const lines = {
    planned: () => `found ${data.loops.length} circle(s)`,
    cleared: () => `cleared ${dollars(data.off)} of debt, no money moved: ${data.tx}`,
    paid: () => `paid ${data.bills.map(b => `${dollars(b.open)} ${short(b.debtor)} -> ${short(b.creditor)}`).join(', ')}: ${data.tx}`,
    unpaid: () => `cannot pay ${data.bills.length > 3 ? `${data.bills.length} bills, ${dollars(data.bills.reduce((sum, b) => sum + b.open, 0n))} in all` : data.bills.map(b => `${dollars(b.open)} ${short(b.debtor)} -> ${short(b.creditor)}`).join(', ')}: not enough money or permission. The debt stays`,
    refused: () => `refused by the contract (${data.code ?? data.reason}), looking again`,
    unknown: () => `bills are missing in my memory: the debts of ${data.firms.map(short).join(', ')} do not add up`,
    trouble: () => `trouble: ${data.reason}`,
  }
  console.log(`${at.slice(11, 19)}  ${short(asset)}  ${lines[name]()}`)
  history.push({ at, group: asset, what: name, ...(data.tx && { tx: data.tx }),
    ...(name === 'cleared' && { off: Number(data.off / (UNIT / 100n)) / 100, circles: data.loops.length }),
    ...(name === 'paid' && { payments: data.bills.map(b => ({ bill: b.id, amount: Number(b.open / (UNIT / 100n)) / 100 })) }),
    ...(name === 'unpaid' && { bills: data.bills.map(b => b.id) }), ...(name === 'refused' && { code: data.code }), ...(name === 'trouble' && { reason: data.reason }), ...(name === 'unknown' && { firms: data.firms }) })
  save()
}

const [key] = await net.accounts(1), mine = async () => (await findGroups(net, memory)).filter(g => !only || only.includes(g.asset))
const known = Object.values(memory.seen ?? {}).filter(g => g.agreed).length, gaps = memory.gaps ?? 0
console.log(`The program works${known ? `, it remembers ${known} group(s)` : ''}. Fees from ${key.publicKey()}`)
await mine().catch(error => console.log(`The network does not answer yet (${error.message}), going on`))
if ((memory.gaps ?? 0) > gaps) console.log('It was off for more than a week. Bills written down in between may be missing, it will say so.')
remember()
await robot(net, key, mine, solve, tell, () => Date.now() > end, 3000, remember)

// Who still owes whom, how much, until when.
if (!only) console.log('Time is up. Writing down who still owes whom in every group, this takes two to three minutes')
for (const group of await mine()) {
  const { bills } = await look(net, group)
  if (!only && bills.every(b => b.open === 0n)) continue
  groups[group.asset] = bills.map(b => ({ bill: b.id, debtor: b.debtor, creditor: b.creditor, was: dollars(b.amount), left: dollars(b.open), due: new Date(b.due * 1000).toISOString() }))
}
save()
remember()
const now = history.slice(started)
console.log(`Done. ${now.filter(h => h.what === 'cleared').length} clearing(s), ${now.filter(h => h.what === 'paid').length} payment(s). Saved in ${file}`)
