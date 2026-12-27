// The clearing day by itself: finds the groups that agreed on a day, waits for it,
// clears their circles, then pays what the firms set money aside for.
//
//   node robot.mjs                    works until you stop it
//   node robot.mjs --seconds 120      works for two minutes
//   node robot.mjs --only C...,C...   only the groups with these tokens
//   node robot.mjs --log file.json    where to write what it did, target/robot/log.json by default
//
// It needs no page, no secret and no rights. It learns everything from Stellar and
// pays the network fees from a new test account. The contract checks every step.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { scValToNative } from '@stellar/stellar-sdk'
import { Testnet, UNIT } from './live.mjs'
import { findGroups, look, readWith, robot } from './day.mjs'
import { solve } from './solve.mjs'
readWith(scValToNative)

const root = fileURLToPath(new URL('../', import.meta.url))
const option = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : process.argv[i + 1] }
const only = option('only')?.split(','), file = resolve(root, option('log') ?? 'target/robot/log.json')
const end = option('seconds') ? Date.now() + Number(option('seconds')) * 1000 : Infinity
const net = new Testnet(JSON.parse(readFileSync(resolve(root, 'deployments/testnet.json'), 'utf8')))
const dollars = units => '$' + (Number(units / (UNIT / 100n)) / 100).toLocaleString('en-US')
const short = firm => firm.slice(0, 4) + '…' + firm.slice(-4)

const history = [], groups = {}
function save() {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ history, groups }, null, 2) + '\n')
}
function tell(name, data) {
  const at = new Date().toISOString(), asset = data.group.asset
  const lines = {
    planned: () => `found ${data.loops.length} circle(s)`,
    cleared: () => `cleared ${dollars(data.off)} of debt, no money moved: ${data.tx}`,
    paid: () => `paid ${data.bills.map(b => `${dollars(b.open)} ${short(b.debtor)} -> ${short(b.creditor)}`).join(', ')}: ${data.tx}`,
    unpaid: () => `cannot pay ${dollars(data.bill.open)} ${short(data.bill.debtor)} -> ${short(data.bill.creditor)}: not enough money or permission. The debt stays`,
    refused: () => `refused by the contract (${data.code ?? data.reason}), looking again`,
    trouble: () => `trouble: ${data.reason}`,
  }
  console.log(`${at.slice(11, 19)}  ${short(asset)}  ${lines[name]()}`)
  history.push({ at, group: asset, what: name, ...(data.tx && { tx: data.tx }),
    ...(name === 'cleared' && { off: Number(data.off / (UNIT / 100n)) / 100, circles: data.loops.length }),
    ...(name === 'paid' && { payments: data.bills.map(b => ({ bill: b.id, amount: Number(b.open / (UNIT / 100n)) / 100 })) }),
    ...(name === 'unpaid' && { bill: data.bill.id }), ...(name === 'refused' && { code: data.code }), ...(name === 'trouble' && { reason: data.reason }) })
  save()
}

const [key] = await net.accounts(1), memory = {}
console.log(`The program works. Fees from ${key.publicKey()}`)
await robot(net, key, async () => (await findGroups(net, memory)).filter(g => !only || only.includes(g.asset)), solve, tell, () => Date.now() > end)

// Who still owes whom, how much, until when.
for (const group of (await findGroups(net, memory)).filter(g => !only || only.includes(g.asset))) {
  const { bills } = await look(net, group)
  groups[group.asset] = bills.map(b => ({ bill: b.id, debtor: b.debtor, creditor: b.creditor, was: dollars(b.amount), left: dollars(b.open), due: new Date(b.due * 1000).toISOString() }))
}
save()
console.log(`Done. ${history.filter(h => h.what === 'cleared').length} clearing(s), ${history.filter(h => h.what === 'paid').length} payment(s). Saved in ${file}`)
