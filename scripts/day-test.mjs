// The program of the clearing day, without a network. The rules must give the
// same answers as the contract: contracts/loop/src/test.rs uses the same numbers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { Refused } from './live.mjs'
import { clearingDay, findGroups, isClearingDay, lastDayEnded, nextBatch, nextMoment, planLoops, planPayments, readWith, robot, tick, unknownDebts } from './day.mjs'
const solve = vm.runInNewContext(readFileSync(new URL('../web/solver.js', import.meta.url), 'utf8') + ';solveNetwork')

const DAY = 86_400, january = d => 1_798_761_600 + (d - 1) * DAY // 1 January 2027, 00:00
const twelfth = { first: january(12), every: 30 * DAY, length: DAY }
const bill = (id, debtor, creditor, open, due, status = 1) => ({ id, debtor, creditor, open: BigInt(open), due, status, since: 0 })
const agreed = (firms, days = twelfth, expires = january(365)) => Object.fromEntries(firms.map(f => [f, { days, expires, since: 0 }]))
const bills = [bill('1', 'Vasya', 'Katya', 300, january(1)), bill('2', 'Katya', 'Petya', 39, january(7)), bill('3', 'Petya', 'Vasya', 50, january(12))]
const consents = agreed(['Vasya', 'Katya', 'Petya', 'Kolya', 'Anna'])
const cuts = state => planLoops(state, solve).map(l => [[...l.ids].sort().join(), Number(l.amount)])

test('12 January: 300, 39 and 50 owed in a circle lose 39 each, 261 and 11 are left', () => {
  assert.deepEqual(cuts({ now: january(12), bills, consents }), [['1,2,3', 39]])
})
test('one second before the day, and one after it, nothing goes', () => {
  assert.deepEqual(cuts({ now: january(12) - 1, bills, consents }), [])
  assert.deepEqual(cuts({ now: january(13), bills, consents }), [])
  assert.deepEqual(cuts({ now: january(13) - 1, bills, consents }), [['1,2,3', 39]])
})
test('a debt that is due in half a year stays, although it would close a circle', () => {
  const later = [bill('1', 'Kolya', 'Anna', 3000, january(180)), bill('2', 'Anna', 'Kolya', 3000, january(5))]
  assert.deepEqual(cuts({ now: january(12), bills: later, consents }), [])
})
test('no circle, a permission taken back or expired, an unconfirmed or disputed bill: nothing goes', () => {
  const now = january(12)
  assert.deepEqual(cuts({ now, bills: bills.slice(0, 2), consents }), [])
  assert.deepEqual(cuts({ now, bills, consents: { ...consents, Katya: undefined } }), [])
  assert.deepEqual(cuts({ now, bills, consents: agreed(['Vasya', 'Katya', 'Petya'], twelfth, now) }), [])
  for (const status of [0, 2, 3, 4]) assert.deepEqual(cuts({ now, bills: [bills[0], bills[1], { ...bills[2], status }], consents }), [])
})
test('the rest is paid after the clearing day, first by those who wait for nobody', () => {
  const left = [bill('2', 'Jessica', 'John', 10, january(7)), bill('1', 'Anna', 'Jessica', 30, january(1)), bill('4', 'John', 'Anna', 5, january(20))]
  const state = now => ({ now, bills: left, consents: agreed(['Anna', 'Jessica', 'John']) })
  assert.deepEqual(planPayments(state(january(13) - 1)), [])
  assert.deepEqual(planPayments(state(january(13))).map(b => b.id), ['1', '2'])
  const missed = left.map(b => ({ ...b, since: january(12) + 1 }))
  assert.deepEqual(planPayments({ ...state(january(13)), bills: missed }), [])
  assert.deepEqual(planPayments(state(january(42))), [])
  assert.deepEqual(planPayments(state(january(43))).map(b => b.id).sort(), ['1', '2', '4'])
})
test('days: the same edges as in the contract', () => {
  const days = { first: 100, every: 1000, length: 10 }, once = { first: 100, every: 0, length: 10 }
  assert.deepEqual([99, 100, 109, 110, 1100, 1109, 1110].map(t => isClearingDay(days, t)), [false, true, true, false, true, true, false])
  assert.deepEqual([109, 110, 1109, 1110, 5000].map(t => lastDayEnded(days, t)), [-Infinity, 110, 110, 1110, 4110])
  assert.deepEqual([109, 110, 5000].map(t => lastDayEnded(once, t)), [-Infinity, 110, 110])
  assert.deepEqual([0, 105, 110, 1105].map(t => clearingDay(days, t)), [100, 100, 1100, 1100])
  assert.deepEqual([0, 105, 110].map(t => clearingDay(once, t)), [100, 100, Infinity])
})
test('the program knows when to wake up', () => {
  const state = now => ({ now, bills, consents })
  assert.equal(nextMoment(state(january(3))), january(12))
  assert.equal(nextMoment(state(january(12) + 5)), january(13))
  assert.equal(nextMoment(state(january(13))), january(42))
  assert.equal(nextMoment({ now: january(3), bills: bills.map(b => ({ ...b, status: 3 })), consents }), Infinity)
})

// ---- Working for a long time ------------------------------------------------

/** A network that keeps events only from `oldest` on, as Stellar's servers do. 1,000 ledgers are read at once. */
function network(events, { oldest, latest }) {
  const asked = []
  const at = ledger => (BigInt(ledger) << 32n) + '-0'
  return {
    asked, deployment: { contract: 'LOOP' },
    server: {
      getHealth: async () => ({ oldestLedger: oldest, latestLedger: latest }),
      getLatestLedger: async () => ({ sequence: latest, closeTime: String(latest * 5) }),
      getEvents: async ({ startLedger, cursor }) => {
        const start = cursor ? Number(BigInt(cursor.split('-')[0]) >> 32n) + 1 : startLedger
        asked.push(start)
        if (start < oldest || start > latest + 1) throw { code: -32600, message: `startLedger must be within the ledger range: ${oldest} - ${latest}` }
        const end = Math.min(latest, start + 999)
        return { events: events.filter(e => e.ledger >= start && e.ledger <= end), cursor: at(Math.max(end, start - 1)), latestLedger: latest }
      },
    },
  }
}
const id = n => new Uint8Array(32).fill(n), name = n => n.toString(16).padStart(2, '0').repeat(32)
const proposed = (ledger, n, creditor, debtor, asset = 'USD') => ({ ledger, topic: ['proposed', creditor, debtor], value: { asset, id: id(n) } })
const signed = (ledger, firm, asset = 'USD') => ({ ledger, topic: ['consent_set', firm, asset], value: { schedule: { first: 1n, every: 0n, length: 10n } } })
const accepted = (ledger, n) => ({ ledger, topic: ['accepted', id(n)], value: {} })
readWith(x => x)

test('a new start reads everything the network still has, not one day', async () => {
  const events = [signed(10_000, 'A'), proposed(10_000, 1, 'A', 'B'), proposed(10_001, 2, 'B', 'A'), proposed(119_000, 3, 'A', 'C')]
  const [group] = await findGroups(network(events, { oldest: 5_000, latest: 120_000 }), {})
  assert.deepEqual(group.ids, [name(1), name(2), name(3)])
})
test('a restart remembers bills the network has already forgotten', async () => {
  const events = [signed(10_000, 'A'), proposed(10_000, 1, 'A', 'B'), proposed(10_001, 2, 'B', 'A')]
  const memory = {}
  await findGroups(network(events, { oldest: 5_000, latest: 20_000 }), memory)
  // Stopped, and started again nine days later. Its memory went through a file.
  const later = JSON.parse(JSON.stringify(memory)), net = network([...events, proposed(170_000, 4, 'B', 'A')], { oldest: 50_000, latest: 175_000 })
  const [group] = await findGroups(net, later)
  assert.deepEqual(group.ids, [name(1), name(2), name(4)])
  assert.equal(later.gaps, 1) // it says that it was away for too long
  await findGroups(net, later)
  assert.equal(later.gaps, 1)
})
test('a short break: it goes on where it stopped', async () => {
  const events = [signed(10_000, 'A'), proposed(10_000, 1, 'A', 'B'), proposed(20_500, 2, 'B', 'A')], memory = {}
  await findGroups(network(events, { oldest: 5_000, latest: 20_000 }), memory)
  const net = network(events, { oldest: 5_000, latest: 21_000 }), [group] = await findGroups(net, memory)
  assert.equal(net.asked[0], 20_001)
  assert.equal(group.ids.length, 2)
  assert.equal(memory.gaps, undefined)
})
test('a server that is behind is not a week of absence', async () => {
  const events = [signed(110, 'A'), proposed(110, 1, 'A', 'B')], memory = {}
  await findGroups(network(events, { oldest: 1, latest: 200 }), memory)
  const [group] = await findGroups(network(events, { oldest: 1, latest: 150 }), memory)
  assert.deepEqual([memory.gaps, group.ids.length, memory.cursor], [undefined, 1, (200n << 32n) + '-0'])
})
test('the memory of another contract is not used', async () => {
  const net = network([], { oldest: 1, latest: 100 }), memory = { contract: 'OLD', cursor: 'x', seen: { USD: { agreed: true, ids: ['1', '2'], firms: [] } } }
  assert.deepEqual(await findGroups(net, memory), [])
})
test('a sleeping group is woken by a new bill, a confirmation or a permission', async () => {
  const events = [signed(110, 'A'), proposed(110, 1, 'A', 'B'), proposed(111, 2, 'B', 'A')], memory = {}
  const [group] = await findGroups(network(events, { oldest: 1, latest: 120 }), memory)
  for (const [ledger, event] of [[130, accepted(130, 2)], [140, signed(140, 'B')], [150, proposed(150, 5, 'A', 'B')]]) {
    group.wake = 1e12
    await findGroups(network([event], { oldest: 1, latest: ledger + 1 }), memory)
    assert.equal(group.wake, 0, event.topic[0])
  }
  group.wake = 1e12
  await findGroups(network([accepted(160, 77)], { oldest: 1, latest: 161 }), memory) // somebody else's bill
  assert.equal(group.wake, 1e12)
})
test('34 firms with one currency: independent groups are planned one by one', () => {
  const firms = Array.from({ length: 34 }, (_, i) => 'F' + i), many = []
  for (let g = 0; g + 1 < 34; g += 2) many.push(bill('a' + g, firms[g], firms[g + 1], 10 + g, january(1)), bill('b' + g, firms[g + 1], firms[g], 20 + g, january(1)))
  const loops = planLoops({ now: january(12), bills: many, consents: agreed(firms) }, solve)
  assert.equal(loops.length, 17)
  assert.equal(loops.reduce((s, l) => s + Number(l.amount), 0), many.filter(b => b.id[0] === 'a').reduce((s, b) => s + Number(b.open), 0))
})
/** Plays the loops as the contract does. Every one must be closed, short enough and within what is open. */
function play(bills, loops) {
  const open = new Map(bills.map(b => [b.id, b])), left = new Map(bills.map(b => [b.id, b.open]))
  for (const { ids, amount } of loops) {
    assert(ids.length >= 2 && ids.length <= 32)
    assert.equal(new Set(ids.map(i => open.get(i).debtor)).size, ids.length)
    ids.forEach((i, k) => assert.equal(open.get(i).creditor, open.get(ids[(k + 1) % ids.length]).debtor))
    assert.equal(ids.map(i => left.get(i)).reduce((a, b) => a < b ? a : b), amount)
    ids.forEach(i => left.set(i, left.get(i) - amount))
  }
  return [...left.values()].reduce((a, b) => a + b, 0n)
}
test('60 firms that all trade with each other: a valid plan as good as it gets, and no circle is left', () => {
  let seed = 7
  const random = n => (seed = seed * 48_271 % 2_147_483_647) % n
  const firms = Array.from({ length: 60 }, (_, i) => 'F' + i), many = []
  for (let i = 0; i < 240; i++) {
    const a = random(60), b = (a + 1 + random(59)) % 60
    many.push(bill('n' + i, firms[a], firms[b], 100 + random(2000), january(1)))
  }
  const state = { now: january(12), bills: many, consents: agreed(firms) }, loops = planLoops(state, solve)
  const before = many.reduce((s, b) => s + b.open, 0n), left = play(many, loops)
  const most = BigInt(solve(many.map(b => ({ ...b, asset: 'A', eligible: true, remaining: String(b.open) }))).upper)
  assert((before - left) * 100n >= most * 95n, `cleared only ${before - left} of at most ${most}`)
  const rest = new Map(many.map(b => [b.id, b.open]))
  for (const l of loops) for (const i of l.ids) rest.set(i, rest.get(i) - l.amount)
  assert.deepEqual(planLoops({ ...state, bills: many.map(b => ({ ...b, open: rest.get(b.id), status: rest.get(b.id) ? 1 : 3 })) }, solve), [])
})
test('one circle of 34 firms is longer than the contract allows: left alone, the others go', () => {
  const firms = Array.from({ length: 34 }, (_, i) => 'F' + i)
  const ring = firms.map((f, i) => bill('r' + i, f, firms[(i + 1) % 34], 5, january(1)))
  const state = { now: january(12), bills: [...ring, ...bills], consents: { ...agreed(firms), ...consents } }
  assert.deepEqual(cuts(state), [['1,2,3', 39]])
})
test('a bill that falls due during the clearing day wakes the program in time', () => {
  const late = [...bills, bill('4', 'Vasya', 'Petya', 5, january(12) + 600)]
  assert.equal(nextMoment({ now: january(12) + 5, bills: late, consents }), january(12) + 600)
})
test('a lost bill is noticed: the contract knows how much each firm owes in all', () => {
  const positions = { Vasya: { payable: 300n, receivable: 50n }, Katya: { payable: 39n, receivable: 300n }, Petya: { payable: 50n, receivable: 39n } }
  assert.deepEqual(unknownDebts({ bills, positions }), [])
  assert.deepEqual(unknownDebts({ bills: bills.slice(1), positions }), ['Vasya', 'Katya'])
})

/** A ledger that plays the rules: 200 written entries per transaction, amounts that must be right, money in wallets. */
function ledger(bills, consents, { now, cash = {}, change = () => {} }) {
  const book = new Map(bills.map(b => [b.id, { ...b }])), sent = []
  const refuse = code => { throw Object.assign(new Refused('no'), { code }) }
  const net = {
    server: { getLatestLedger: async () => ({ closeTime: String(now) }), getAccount: async () => ({}) },
    invoices: async ids => ids.map(i => ({ ...book.get(i), amount: 0n })),
    firms: async firms => ({ positions: {}, consents: Object.fromEntries(firms.map(f => [f, { expires_at: consents[f].expires, since: 0, schedule: consents[f].days }])) }),
    clear: loops => ({ loops }), collect: ids => ({ ids }), prepare: async (_, operation) => operation, link: hash => hash,
    must: async (_, { loops, ids }) => {
      change(book, sent.length)
      const copy = new Map([...book].map(([k, v]) => [k, { ...v }])), touched = new Set()
      for (const { ids: circle, amount } of loops ?? []) {
        if (circle.map(i => copy.get(i).open).reduce((a, b) => a < b ? a : b) !== amount) refuse(1)
        for (const i of circle) { const b = copy.get(i); b.open -= amount; if (!b.open) b.status = 3; touched.add(i); touched.add(b.debtor) }
      }
      if (touched.size > 200) throw Error('Network did not accept: ERROR')
      const purse = { ...cash }
      for (const i of ids ?? []) {
        const b = copy.get(i)
        if (b.status !== 1 || (purse[b.debtor] ?? 0) < Number(b.open)) refuse(NaN)
        purse[b.debtor] -= Number(b.open); purse[b.creditor] = (purse[b.creditor] ?? 0) + Number(b.open); b.open = 0n; b.status = 3
      }
      Object.assign(cash, purse)
      for (const [k, v] of copy) book.set(k, v)
      sent.push(loops ? loops.length : ids)
      return { hash: 'tx' + sent.length }
    },
  }
  return { net, book, sent, group: { asset: 'A', ids: bills.map(b => b.id), firms: Object.keys(consents) } }
}
const rings = (count, length) => {
  const list = []
  for (let r = 0; r < count; r++) for (let i = 0; i < length; i++) list.push(bill(`r${r}.${i}`, `F${r}.${i}`, `F${r}.${(i + 1) % length}`, 10, january(1)))
  return { bills: list, consents: agreed([...new Set(list.map(b => b.debtor))]) }
}
const key = { publicKey: () => 'G' }
test('eight circles of 13 firms do not fit into one transaction: they go in two', async () => {
  for (const [count, length] of [[8, 13], [10, 20], [8, 32]]) {
    const { bills, consents } = rings(count, length), { net, book, sent, group } = ledger(bills, consents, { now: january(12) }), told = []
    const { did } = await tick(net, key, group, solve, name => told.push(name))
    assert(did && sent.length > 1 && !told.includes('refused'))
    assert.equal([...book.values()].filter(b => b.open).length, 0)
  }
  const { bills } = rings(3, 32), loops = [0, 1, 2].map(r => ({ ids: bills.slice(r * 32, r * 32 + 32).map(b => b.id), amount: 1n }))
  assert.deepEqual([nextBatch(loops, 0, 8, bills).length, nextBatch(loops, 2, 8, bills).length, nextBatch(loops, 0, 1, bills).length], [2, 1, 1])
})
test('one bill changes at the last moment: only its circle waits, the others go on in big batches', async () => {
  const { bills, consents } = rings(40, 3), told = []
  const { net, book, sent, group } = ledger(bills, consents, { now: january(12), change: (book, n) => { if (!n) book.get('r3.0').open = 9n } })
  const { again } = await tick(net, key, group, solve, (name, data) => told.push([name, data]))
  assert.equal(told.filter(([n]) => n === 'refused').length, 1)
  assert(again && sent.length <= 9, `${sent.length} transactions`)
  assert.equal([...book.values()].filter(b => b.open).length, 3)
  await tick(net, key, group, solve)
  assert.equal([...book.values()].filter(b => b.open).length, 2) // the circle of 9 is gone, 1 and 1 are left
})
test('the same money pays on: nobody is called unable to pay who pays a moment later', async () => {
  const left = [bill('a', 'A', 'B', 10, january(1)), bill('b', 'B', 'C', 10, january(1)), bill('c', 'C', 'A', 10, january(1)), bill('d', 'D', 'A', 7, january(1))]
  const { net, book, group } = ledger(left, agreed(['A', 'B', 'C', 'D']), { now: january(13), cash: { C: 10 } }), told = []
  while ((await tick(net, key, group, solve, (name, data) => told.push([name, data.bills?.map(b => b.id).join()]))).did);
  assert.deepEqual([...book.values()].filter(b => b.open).map(b => b.id), ['d'])
  assert.deepEqual(told.filter(([n]) => n === 'unpaid'), [['unpaid', 'd']])
})

/** Lets the program work in made-up time: every round moves the clock by `step` seconds. */
async function days({ net, group, clock, rounds, step, onRound = () => {}, told = [] }) {
  net.server.getLatestLedger = async () => ({ closeTime: String(clock.now) })
  let round = 0
  await robot(net, key, async () => [group], solve, (name, data) => { told.push([name, data.reason]) }, () => round >= rounds, 0, () => { onRound(++round); clock.now += step })
  return told
}
test('a server is a moment behind: the program looks again and does not sleep through the day', async () => {
  const { net, book, group } = ledger(bills, agreed(['Vasya', 'Katya', 'Petya']), { now: 0 }), clock = { now: january(12) + 5 }
  const real = net.invoices
  let old = true
  net.invoices = async ids => (await real(ids)).map((b, i) => old && i === 2 ? { ...b, status: 0 } : b) // still unconfirmed there
  group.fresh = true
  await days({ net, group, clock, rounds: 20, step: 10, onRound: () => { old = false } })
  assert.deepEqual([...book.values()].map(b => Number(b.open)), [261, 0, 11])
})
test('stopped right after a circle: the payment of others does not wait for weeks', async () => {
  const now = january(13), long = { first: january(12) + 1000, every: 0, length: 20 * DAY }
  const list = [bill('1', 'A', 'B', 9, january(1)), bill('2', 'B', 'A', 9, january(1)), bill('3', 'C', 'D', 70, january(1))]
  const { net, book, group } = ledger(list, { ...agreed(['A', 'B'], long), ...agreed(['C', 'D']) }, { now, cash: { C: 70 } })
  net.server.getLatestLedger = async () => ({ closeTime: String(now) })
  let stop = false
  await robot(net, key, async () => [group], solve, name => { if (name === 'cleared') stop = true }, () => stop, 0)
  assert.equal(group.wake, 0)
  await days({ net, group, clock: { now }, rounds: 1, step: 0 })
  assert.equal(book.get('3').open, 0n)
})
test('a currency with a single bill is served too', async () => {
  const [group] = await findGroups(network([signed(110, 'A'), proposed(110, 1, 'A', 'B')], { oldest: 1, latest: 200 }), {})
  assert.equal(group.ids.length, 1)
  const one = [bill('1', 'A', 'B', 50, january(1))], { net, book, group: g } = ledger(one, agreed(['A', 'B']), { now: 0, cash: { A: 50 } })
  await days({ net, group: g, clock: { now: january(11) }, rounds: 80, step: 3600 })
  assert.equal(book.get('1').open, 0n)
})
test('a file that cannot be saved does not end the program', async () => {
  const { net, book, group } = ledger(bills, agreed(['Vasya', 'Katya', 'Petya']), { now: 0 }), told = []
  const clock = { now: january(12) - 30 }
  await days({ net, group, clock, rounds: 9, step: 10, told, onRound: n => { if (n === 1) throw Error('EPERM') } })
  assert.deepEqual(told.map(([n]) => n), ['trouble', 'planned', 'cleared'])
  assert.equal(book.get('2').open, 0n)
})
test('two copies at once: the slower one does not claim that a paid bill cannot be paid', async () => {
  const list = [bill('1', 'A', 'B', 50, january(1))], { net, group } = ledger(list, agreed(['A', 'B']), { now: january(13), cash: { A: 50 } }), told = []
  const real = net.must
  net.must = async (...call) => { await real(...call); return real(...call) } // the other copy was faster
  assert.equal((await tick(net, key, group, solve, name => told.push(name))).again, true)
  assert.deepEqual(told, [])
})

test('groups without money do not hold up a clearing day of somebody else', async () => {
  const poor = Array.from({ length: 30 }, (_, i) => {
    const world = ledger([bill('p' + i, 'P' + i, 'Q' + i, 5, january(1))], agreed(['P' + i, 'Q' + i], { first: january(2), every: 0, length: 60 }), { now: 0 })
    return { ...world, group: { ...world.group, asset: 'poor' + i } }
  })
  const rich = ledger(bills, agreed(['Vasya', 'Katya', 'Petya'], { first: january(12), every: 0, length: 20 }), { now: 0 })
  const worlds = [...poor, { ...rich, group: { ...rich.group, asset: 'rich' } }], clock = { now: january(12) - 400 }, of = asset => worlds.find(w => w.group.asset === asset)
  // One network for all. Every question about a group takes two seconds.
  let current
  const net = {
    link: h => h, clear: loops => ({ loops }), collect: ids => ({ ids }), prepare: async (_, o) => o,
    server: { getLatestLedger: async () => ({ closeTime: String(clock.now) }), getAccount: async () => ({}) },
    firms: (firms, asset) => { current = of(asset); clock.now += 2; return current.net.firms(firms) },
    invoices: ids => worlds.find(w => w.book.has(ids[0])).net.invoices(ids),
    must: (k, o) => worlds.find(w => w.book.has(o.ids?.[0] ?? o.loops[0].ids[0])).net.must(k, o),
  }
  await robot(net, key, async () => worlds.map(w => w.group), solve, () => {}, () => clock.now > january(12) + 40, 0, () => { clock.now += 3 })
  assert.deepEqual([...rich.book.values()].map(b => Number(b.open)), [261, 0, 11])
})
