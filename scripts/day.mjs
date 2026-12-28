// The clearing day, without anybody pressing a button.
//
// Nothing in here has rights of its own. Everything it does, anybody may do: it
// reads the firms' permissions and bills from Stellar, waits for the day they
// agreed on, and asks the contract. The contract checks day, dates, permissions
// and amounts again, so a wrong or dishonest program is refused.
import { Refused, Testnet, UNIT, contractError, patient, sleep } from './live.mjs'

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const ACTIVE = 1, DISPUTED = 2, NEVER = Number.MAX_SAFE_INTEGER
/** Stellar lets one transaction write 200 entries. A circle writes one for every bill and one for every firm. */
const ENTRIES = 150

// ---- Rules, the same as in the contract. Times are unix seconds. -----------

export function isClearingDay({ first, every, length }, now) {
  return now >= first && (every ? (now - first) % every : now - first) < length
}

/** When the latest clearing day that is over ended, or -Infinity. */
export function lastDayEnded({ first, every, length }, now) {
  const passed = now - (first + length)
  if (passed < 0) return -Infinity
  return every ? now - passed % every : first + length
}

/** The start of the clearing day that is on, or of the next one. Infinity if none comes. */
export function clearingDay(days, now) {
  const { first, every } = days
  if (now < first) return first
  if (!every) return isClearingDay(days, now) ? first : Infinity
  const start = now - (now - first) % every
  return isClearingDay(days, now) ? start : start + every
}

const valid = (consent, now) => consent && consent.expires > now

/**
 * Which circles can go now. `state`: { now, bills, consents }. A bill that is
 * not due yet stays out, so nobody loses money of today for a debt of later.
 *
 * A circle never leaves its cluster: the firms that owe each other, directly or
 * round a corner. So every cluster is planned by itself, however many groups use
 * the same currency.
 */
export function planLoops({ now, bills, consents }, solve) {
  const open = firm => valid(consents[firm], now) && isClearingDay(consents[firm].days, now)
  const ready = bills.filter(b => b.status === ACTIVE && b.due <= now && open(b.debtor) && open(b.creditor))
  return clusters(ready).flatMap(part => {
    const { loops, cuts } = solve(part.map(b => ({ id: b.id, debtor: b.debtor, creditor: b.creditor, asset: 'A', eligible: true, remaining: String(b.open) })))
    return Array.from(loops, (ids, i) => ({ ids: [...ids], amount: BigInt(cuts[i]) }))
  })
}

function groupBy(list, of) {
  const groups = new Map()
  for (const item of list) groups.set(of(item), [...groups.get(of(item)) ?? [], item])
  return groups
}

/** Bills by strongly connected cluster of firms. Bills outside any circle are left out. */
export function clusters(bills) {
  const owes = groupBy(bills, b => b.debtor), owed = groupBy(bills, b => b.creditor)
  const reach = (from, edges, to) => {
    const seen = new Set([from])
    for (const firm of seen) for (const b of edges.get(firm) ?? []) seen.add(b[to])
    return seen
  }
  const placed = new Set(), parts = []
  for (const firm of owes.keys()) {
    if (placed.has(firm)) continue
    const back = reach(firm, owed, 'debtor'), firms = new Set([...reach(firm, owes, 'creditor')].filter(f => back.has(f)))
    for (const f of firms) placed.add(f)
    if (firms.size > 1) parts.push(bills.filter(b => firms.has(b.debtor) && firms.has(b.creditor)))
  }
  return parts
}

/** Bills whose payment day has come, in an order in which the same money works several times. */
export function planPayments({ now, bills, consents }) {
  const waiting = bills.filter(b => {
    const consent = consents[b.debtor]
    if (b.status !== ACTIVE || !valid(consent, now) || isClearingDay(consent.days, now)) return false
    // One whole clearing day, with the bill and the permission in place.
    const end = lastDayEnded(consent.days, now)
    return b.due <= end && Math.max(b.since, consent.since) <= end - consent.days.length
  })
  const order = []
  while (waiting.length) {
    // First those whom nobody in the list still has to pay.
    const i = waiting.findIndex(b => !waiting.some(other => other.creditor === b.debtor))
    order.push(...waiting.splice(Math.max(0, i), 1))
  }
  return order
}

// ---- The program -----------------------------------------------------------

/**
 * Groups with an agreed day, one for each currency, found in the contract's own
 * events. `memory` is plain data: { cursor, seen }. Kept in a file, it survives a
 * restart, and nothing is read twice. Stellar's servers forget events after seven
 * days. Without a memory the program reads all seven. If it was away for longer,
 * it keeps what it knew, reads what is still there and counts that in `gaps`.
 */
export async function findGroups(net, memory) {
  const { contract } = net.deployment
  if (memory.contract !== contract) {
    for (const key of Object.keys(memory)) delete memory[key]
    Object.assign(memory, { contract, seen: {} })
  }
  for (;;) {
    const from = memory.cursor ? { cursor: memory.cursor } : { startLedger: (await patient(() => net.server.getHealth())).oldestLedger + 20 }
    const page = await patient(() => net.server.getEvents({ ...from, filters: [{ type: 'contract', contractIds: [contract] }], limit: 1000 })
      .catch(error => {
        const oldest = memory.cursor && /ledger range: (\d+) - \d+/.exec(error?.message)?.[1]
        if (!oldest) throw error
        return { forgotten: ledgerOf(memory.cursor) < Number(oldest) }
      }))
    if (page.forgotten === false) break // this server is behind what we have read already
    if (page.forgotten) {
      memory.gaps = (memory.gaps ?? 0) + 1
      for (const group of Object.values(memory.seen)) group.wake = 0
      delete memory.cursor
      continue
    }
    for (const event of page.events) note(memory.seen, event)
    const stuck = page.cursor === memory.cursor
    memory.cursor = page.cursor
    if (stuck || page.events.length < 1000 && ledgerOf(page.cursor) >= page.latestLedger) break
  }
  return Object.values(memory.seen).filter(g => g.agreed && g.ids.length > 0)
}
const ledgerOf = cursor => Number(BigInt(cursor.split('-')[0]) >> 32n)

/**
 * Whatever can change what is possible in a group also wakes it up. `fresh`: look twice,
 * because the server that is asked next may be a moment behind the one that told us.
 */
function note(seen, event) {
  const wake = g => Object.assign(g, { wake: 0, fresh: true, tries: 0 })
  const [name, a, b] = event.topic.map(native), data = native(event.value)
  const group = asset => seen[asset] ??= { asset, ids: [], firms: [], agreed: false }
  if (name === 'proposed') {
    const g = group(data.asset), id = hex(data.id)
    if (!g.ids.includes(id)) g.ids.push(id)
    for (const firm of [a, b]) if (!g.firms.includes(firm)) g.firms.push(firm)
    wake(g)
  }
  if (name === 'accepted' || name === 'dispute_lifted') {
    const id = hex(a), g = Object.values(seen).find(g => g.ids.includes(id))
    if (g) wake(g)
  }
  if (name === 'consent_set') {
    const g = group(b)
    if (data.schedule.length < 2n ** 40n) g.agreed = true
    wake(g)
  }
}
let native = null
/** The reader of ledger values comes from the SDK. */
export const readWith = scValToNative => { native = scValToNative }

/** The group as the ledger has it at this moment. */
export async function look(net, { asset, ids, firms }) {
  const { closeTime } = await patient(() => net.server.getLatestLedger()), invoices = []
  for (let i = 0; i < ids.length; i += 50) invoices.push(...await net.invoices(ids.slice(i, i + 50)))
  const { consents: signed, positions } = await net.firms(firms, asset)
  const bills = invoices.map((invoice, i) => ({
    id: ids[i], debtor: invoice.debtor, creditor: invoice.creditor, amount: invoice.amount, open: invoice.open, due: Number(invoice.due), since: Number(invoice.since), status: invoice.status,
  }))
  const consents = Object.fromEntries(Object.entries(signed).map(([firm, c]) => [firm, {
    expires: Number(c.expires_at), since: Number(c.since), days: Object.fromEntries(Object.entries(c.schedule).map(([k, v]) => [k, Number(v)])),
  }]))
  return { now: Number(closeTime), bills, consents, positions }
}

/**
 * Firms whose debts do not add up. The contract keeps the total of every firm, so a
 * bill this program does not know shows up here instead of being left out in silence.
 */
export function unknownDebts({ bills, positions }) {
  const total = (firm, side) => bills.reduce((sum, b) => b[side] === firm && (b.status === ACTIVE || b.status === DISPUTED) ? sum + b.open : sum, 0n)
  return Object.entries(positions).filter(([firm, p]) => total(firm, 'debtor') !== p.payable || total(firm, 'creditor') !== p.receivable).map(([firm]) => firm)
}

/** When something can happen in this group again. */
export function nextMoment({ now, bills, consents }) {
  const active = bills.filter(b => b.status === ACTIVE)
  if (!active.length) return Infinity
  const agreed = Object.values(consents).filter(c => valid(c, now)).map(c => c.days)
  const moments = agreed.map(days => isClearingDay(days, now) ? clearingDay(days, now) + days.length : clearingDay(days, now))
  if (agreed.some(days => isClearingDay(days, now))) moments.push(...active.map(b => b.due).filter(due => due > now))
  return Math.min(...moments)
}

/**
 * Looks once and does what is possible now. `tell(name, data)`: planned,
 * cleared, paid, unpaid, refused. Returns the state, `did` if anything happened,
 * and `again` if something was refused or not paid and is worth another try.
 */
export async function tick(net, key, group, solve, tell = () => {}) {
  const state = await look(net, group)
  const account = () => patient(() => net.server.getAccount(key.publicKey()))
  const no = error => error instanceof Refused || /^(Transaction failed|Network did not accept: ERROR)/.test(error.message)
  let did = false, again = false
  const loops = planLoops(state, solve)
  if (loops.length) await tell('planned', { loops, bills: state.bills })
  for (let done = 0, size = 8; done < loops.length;) {
    const part = nextBatch(loops, done, size, state.bills)
    try {
      // The amounts go along. If a bill has changed since we looked, nothing happens.
      const { hash } = await net.must(key, await net.prepare(await account(), net.clear(part)))
      done += part.length
      size = Math.min(8, size * 2)
      did = true
      await tell('cleared', { hash, tx: net.link(hash), loops: part, off: part.reduce((sum, l) => sum + l.amount * BigInt(l.ids.length), 0n) })
    } catch (error) {
      if (!no(error)) throw error
      if (part.length > 1) { // too much for one transaction, or one bad circle among good ones
        size = Math.ceil(part.length / 2)
        continue
      }
      await tell('refused', { code: error.code || null, reason: error.message.slice(0, 200) })
      again = true
      done++
      size = Math.min(8, size * 2)
    }
  }
  if (did) return { ...state, did, again }
  // Together if everybody has the money, otherwise one by one.
  const payments = planPayments(state)
  const pay = async bills => {
    try {
      const { hash } = await net.must(key, await net.prepare(await account(), net.collect(bills.map(b => b.id))))
      did = true
      await tell('paid', { hash, tx: net.link(hash), bills })
      return true
    } catch (error) {
      if (!no(error)) throw error
      return false
    }
  }
  const unpaid = []
  for (let i = 0; i < payments.length; i += 8) {
    const part = payments.slice(i, i + 8)
    if (await pay(part)) continue
    // Ask about all of them at once: many firms without money must not hold up the others.
    const from = part.length > 1 && await account(), possible = await Promise.all(part.map(bill => from && net.prepare(from, net.collect([bill.id])).then(() => true, error => { if (no(error)) return false; throw error })))
    for (const [k, bill] of part.entries()) if (!possible[k] || !await pay([bill])) unpaid.push(bill)
  }
  // Somebody was paid just now and may be able to pay on: look again before saying no.
  if (did || !unpaid.length) return { ...state, did, again: again || unpaid.length > 0 }
  // Another copy of this program may have been faster.
  const { bills } = await look(net, { ...group, ids: unpaid.map(b => b.id) }), still = unpaid.filter((b, i) => bills[i].status === ACTIVE && bills[i].open === b.open)
  if (still.length) await tell('unpaid', { bills: still })
  return { ...state, did, again: true }
}

/** The next circles that fit into one transaction together, at least one and at most `size`. */
export function nextBatch(loops, from, size, bills) {
  const debtor = new Map(bills.map(b => [b.id, b.debtor])), entries = new Set()
  let to = from
  while (to < loops.length && to - from < size) {
    const more = loops[to].ids.flatMap(id => ['bill ' + id, 'firm ' + debtor.get(id)])
    if (to > from && new Set([...entries, ...more]).size > ENTRIES) break
    for (const entry of more) entries.add(entry)
    to++
  }
  return loops.slice(from, to)
}

/**
 * Works until `until()` says stop: finds groups, waits for their days, clears,
 * pays. `find()` returns the groups. Each one sleeps until its next moment, so
 * many of them do not slow each other down, and a mistake in one does not stop the
 * others. Groups where something is refused or not paid come last, one in each round,
 * so that they never hold up a clearing day of somebody else. `rest()` is called after every round, to save the memory.
 */
export async function robot(net, key, find, solve, tell, until, pause = 3000, rest = () => {}) {
  const told = new Set(), odd = new Map()
  const once = (what, group, data) => { // the same trouble is told once, not every three seconds
    const mark = group.asset + what + JSON.stringify(data, (_, v) => typeof v === 'bigint' ? String(v) : v)
    if (!told.has(mark)) { told.add(mark); return tell(what, { ...data, group }) }
  }
  while (!until()) {
    let more = false
    try {
      const groups = await find(), now = Number((await patient(() => net.server.getLatestLedger())).closeTime)
      const awake = groups.filter(g => (g.wake ?? 0) <= now), stuck = awake.filter(g => g.tries)
      more = stuck.length > 1
      for (const group of [...awake.filter(g => !g.tries), ...stuck.sort((a, b) => a.wake - b.wake).slice(0, 1)]) {
        if (until()) break
        try {
          let state
          do state = await tick(net, key, group, solve, (name, data) => name === 'unpaid' ? once(name, group, data) : tell(name, { ...data, group }))
          while (state.did && !until())
          const lost = unknownDebts(state).sort(), key2 = lost.join()
          // Two looks in a row: the first may have seen a bill between two ledgers.
          if (lost.length && odd.get(group.asset) === key2) await once('unknown', group, { firms: lost })
          odd.set(group.asset, key2)
          group.tries = state.again ? (group.tries ?? 0) + 1 : 0
          // Whatever we may have missed, an open group is looked at every hour.
          const open = state.bills.some(b => b.status === ACTIVE), waits = [open ? state.now + 3600 : NEVER, nextMoment(state)]
          if (group.tries) waits.push(state.now + Math.min(3600, 15 * 2 ** group.tries))
          if (lost.length) waits.push(state.now + 60)
          if (group.fresh) waits.push(state.now + 10)
          delete group.fresh
          group.wake = state.did ? 0 : Math.min(...waits) // stopped in the middle: go on from here
        } catch (error) {
          await once('trouble', group, { reason: error.message })
          group.tries = (group.tries ?? 0) + 1
          group.wake = now + 15
        }
      }
    } catch (error) { // the network does not answer: wait, then go on
      await tell('trouble', { group: { asset: '-' }, reason: error.message })
    }
    try {
      await rest()
    } catch (error) {
      await tell('trouble', { group: { asset: '-' }, reason: error.message })
    }
    if (!until()) await sleep(more ? 0 : pause)
  }
}

/**
 * Founds a group of new test firms. `bills`: [{ debtor, creditor, amount, due }],
 * whole cents, `due` in seconds from the start of `days`. `cash` and `limits`: what each
 * firm has, and what it lets the contract pay by itself, in cents. After this
 * the firms' keys are not needed any more.
 */
export async function foundGroup(net, { bills, cash, limits = cash.map(() => 0), days, permission = 86_400, onStep = () => {} }) {
  const CENT = UNIT / 100n
  const [payer, issuer, ...firms] = await net.accounts(cash.length + 2)
  await onStep('accounts', { firms: firms.map(f => f.publicKey()) })
  const account = await patient(() => net.server.getAccount(payer.publicKey()))
  const dollar = net.dollar(issuer)
  const ready = net.issue(issuer, dollar.asset, firms, cash.map(c => c && (c / 100).toFixed(2))).then(() => null, error => error)
  const agreed = days(Number((await patient(() => net.server.getLatestLedger())).closeTime))
  const { hash, ids } = await net.open(payer, account, firms,
    bills.map(b => ({ ...b, amount: BigInt(b.amount) * CENT, due: BigInt(agreed.start + b.due) })), dollar.id, permission, agreed)
  await onStep('opened', { hash, tx: net.link(hash), ids, days: agreed, payer, keys: firms, asset: dollar.id })
  const failure = await ready
  if (failure) throw failure
  await Promise.all(firms.map((firm, i) => limits[i] && net.approve(firm, dollar.id, BigInt(limits[i]) * CENT)))
  const group = { asset: dollar.id, ids, firms: firms.map(f => f.publicKey()) }
  await onStep('agreed', { group, days: agreed })
  return { group, days: agreed, payer, account, keys: firms, opened: hash, dollar }
}

/** The bills of the page: the café's circle, and what Jessica owes John next summer. A day lasts two seconds. */
const JANUARY = { DAY: 2, clearing: 12, length: 20 }
const CAFE = [[0, 1, 1000, 1], [1, 2, 980, 7], [2, 0, 970, 12], [1, 2, 500, 180]]

/**
 * The whole month for one visitor. After the signatures nobody presses anything:
 * the same program as in robot.mjs waits for 12 January. `onStep`: opened,
 * refused, cleared, paid. Amounts in whole dollars.
 *
 * `cash` and `limit` are the visitor's choice: what Anna has, and how much the contract
 * may pay for her by itself. If one of them is less than her last $30, nobody helps out:
 * the payment is refused on the ledger, the debts stay, and the last step is `unpaid`.
 */
export async function liveDay(deployment, onStep, solve, readNative, { cash = 30, limit = 100 } = {}) {
  readWith(readNative)
  const started = Date.now(), net = new Testnet(deployment), { DAY, clearing, length } = JANUARY
  const step = (name, data = {}) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const dollars = units => Number(units / UNIT)
  const enough = cash >= 30 && limit >= 30, start = [cash, 0, 0]
  let ahead = 0 // the ledger's clock against ours, which may be wrong
  let early = null
  const { group, payer, keys, dollar } = await foundGroup(net, {
    bills: CAFE.map(([debtor, creditor, amount, day]) => ({ debtor, creditor, amount: amount * 100, due: (day - 1) * DAY })),
    cash: [cash * 100, 0, 0], limits: [limit * 100, 10_000, 10_000], permission: 3600,
    days: now => {
      ahead = now + 2 - Date.now() / 1000
      return { start: now + 10, first: now + 10 + (clearing - 1) * DAY, every: 30 * DAY, length }
    },
    onStep: (name, data) => {
      if (name !== 'opened') return
      step('opened', { tx: data.tx, now: Date.now() / 1000 + ahead, start: data.days.start, first: data.days.first, day: DAY, length })
      // Somebody tries to clear the circle before the day. At once, so that a slow network does not make it the right day.
      early = patient(() => net.server.getAccount(data.payer.publicKey()))
        .then(account => net.send(data.payer, net.doomed(account, data.ids.slice(0, 3), data.keys, data.asset))).then(sent => ({ sent }), error => ({ error }))
    },
  })
  const { sent: tooEarly, error } = await early
  if (error) throw error
  const code = tooEarly.ok ? 0 : contractError(tooEarly.done)
  if (code !== 18) throw Error('Expected a refusal before the day: ' + net.link(tooEarly.hash))
  step('refused', { tx: net.link(tooEarly.hash), code, cash: await net.cash(keys, dollar.asset, start) })

  // From here on it is only the program. Another copy of it may run somewhere and be
  // faster, so what the page shows is what the ledger says, not what we did ourselves.
  let open = [], cleared = false, paid = false, unpaid = false, short = false
  const report = async () => {
    open = (await net.invoices(group.ids)).map(i => dollars(i.open))
    if (!cleared && open.join() === '1000,980,970,500') return
    const { events } = await patient(() => net.server.getEvents({ startLedger: tooEarly.done.ledger, filters: [{ type: 'contract', contractIds: [deployment.contract] }], limit: 1000 }))
    const find = (name, mine) => events.findLast(e => readNative(e.topic[0]) === name && mine(readNative(e.topic[1])))
    const netted = find('netted', asset => asset === group.asset), last = find('paid', id => group.ids.includes(hex(id)))
    if (!cleared && netted) {
      const off = dollars(readNative(netted.value).amount) // as the contract announced it
      cleared = true
      step('cleared', { tx: net.link(netted.txHash), open: [1000 - off, 980 - off, 970 - off, 500] })
    }
    if (cleared && !paid && enough && last && open.slice(0, 3).every(x => x === 0)) {
      const purses = await net.cash(keys, dollar.asset, [cash - 30, 20, 10])
      paid = true
      step('paid', { tx: net.link(last.txHash), open, cash: purses })
    }
    // The program only asks and hears no. For a receipt the same payment is also sent once. If
    // the network fails just then, the next round tries again.
    if (cleared && short && !unpaid) {
      const sent = await net.send(payer, net.short(await patient(() => net.server.getAccount(payer.publicKey())), group.ids[0], keys, dollar))
      const code = sent.ok ? 0 : contractError(sent.done)
      if (code !== (limit < 30 ? 9 : 10)) throw Error('Expected a refused payment: ' + net.link(sent.hash))
      open = (await net.invoices(group.ids)).map(i => dollars(i.open))
      const purses = await net.cash(keys, dollar.asset, start)
      unpaid = true
      step('unpaid', { tx: net.link(sent.hash), code, open, cash: purses })
    }
  }
  let trouble = null
  await robot(net, payer, async () => [group], solve, async (name, data) => {
    if (name === 'trouble') trouble = data.reason
    if (name === 'unpaid') short = !enough // with enough money it was a passing trouble, the program tries again
    if (name === 'cleared' || name === 'paid') await report()
  }, () => paid || unpaid || Date.now() - started > 240_000, 1000, report)
  if (!(enough ? paid : unpaid) || open.join() !== (enough ? '0,0,0,500' : '30,10,0,500')) throw Error('The month did not end as planned: ' + (trouble ?? open))
  return { open }
}
