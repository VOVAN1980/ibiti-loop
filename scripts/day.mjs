// The clearing day, without anybody pressing a button.
//
// Nothing in here has rights of its own. Everything it does, anybody may do: it
// reads the firms' permissions and bills from Stellar, waits for the day they
// agreed on, and asks the contract. The contract checks day, dates, permissions
// and amounts again, so a wrong or dishonest program is refused.
import { Refused, Testnet, UNIT, contractError, patient, sleep } from './live.mjs'

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const ACTIVE = 1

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
 */
export function planLoops({ now, bills, consents }, solve) {
  const open = firm => valid(consents[firm], now) && isClearingDay(consents[firm].days, now)
  const ready = bills.filter(b => b.status === ACTIVE && b.due <= now && open(b.debtor) && open(b.creditor))
  if (ready.length < 2) return []
  if (new Set(ready.flatMap(b => [b.debtor, b.creditor])).size > 32) throw Error('The program plans for at most 32 firms at once')
  const { loops, cuts } = solve(ready.map(b => ({ id: b.id, debtor: b.debtor, creditor: b.creditor, asset: 'A', eligible: true, remaining: String(b.open) })))
  return Array.from(loops, (ids, i) => ({ ids: [...ids], amount: BigInt(cuts[i]) }))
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

/** Groups with an agreed day, found in the contract's own events. `memory` lives as long as the caller wants. */
export async function findGroups(net, memory, hours = 24) {
  const { contract } = net.deployment
  memory.seen ??= {}
  for (;;) {
    const from = memory.cursor ? { cursor: memory.cursor }
      : { startLedger: (await patient(() => net.server.getLatestLedger())).sequence - Math.floor(hours * 720) }
    const page = await patient(() => net.server.getEvents({ ...from, filters: [{ type: 'contract', contractIds: [contract] }], limit: 1000 }))
    for (const event of page.events) note(memory.seen, event)
    const stuck = page.cursor === memory.cursor
    memory.cursor = page.cursor
    if (stuck || page.events.length < 1000 && ledgerOf(page.cursor) >= page.latestLedger) break
  }
  return Object.entries(memory.seen).filter(([, g]) => g.agreed && g.ids.length > 1).map(([asset, g]) => ({ asset, ids: g.ids, firms: g.firms }))
}
const ledgerOf = cursor => Number(BigInt(cursor.split('-')[0]) >> 32n)

function note(seen, event) {
  const [name, a, b] = event.topic.map(native), data = native(event.value)
  const group = asset => seen[asset] ??= { ids: [], firms: [], agreed: false }
  if (name === 'proposed') {
    const g = group(data.asset), id = hex(data.id)
    if (!g.ids.includes(id)) g.ids.push(id)
    for (const firm of [a, b]) if (!g.firms.includes(firm)) g.firms.push(firm)
  }
  if (name === 'consent_set' && data.schedule.length < 2n ** 40n) group(b).agreed = true
}
let native = null
/** The reader of ledger values comes from the SDK. */
export const readWith = scValToNative => { native = scValToNative }

/** The group as the ledger has it at this moment. */
export async function look(net, { asset, ids, firms }) {
  const pages = []
  for (let i = 0; i < ids.length; i += 50) pages.push(ids.slice(i, i + 50))
  const [{ closeTime }, invoices, permissions] = await Promise.all([
    patient(() => net.server.getLatestLedger()),
    Promise.all(pages.map(page => net.invoices(page))),
    Promise.all(firms.map(firm => net.consent(firm, asset))),
  ])
  const bills = invoices.flat().map((invoice, i) => ({
    id: ids[i], debtor: invoice.debtor, creditor: invoice.creditor, amount: invoice.amount, open: invoice.open, due: Number(invoice.due), since: Number(invoice.since), status: invoice.status,
  }))
  const consents = Object.fromEntries(firms.map((firm, i) => [firm, permissions[i] && {
    expires: Number(permissions[i].expires_at), since: Number(permissions[i].since),
    days: Object.fromEntries(Object.entries(permissions[i].schedule).map(([k, v]) => [k, Number(v)])),
  }]))
  return { now: Number(closeTime), bills, consents }
}

/** When something can happen in this group again. */
export function nextMoment({ now, bills, consents }) {
  if (!bills.some(b => b.status === ACTIVE)) return Infinity
  return Math.min(...Object.values(consents).filter(c => valid(c, now)).map(({ days }) =>
    isClearingDay(days, now) ? clearingDay(days, now) + days.length : clearingDay(days, now)))
}

/**
 * Looks once and does what is possible now. `tell(name, data)`: planned,
 * cleared, paid, unpaid, refused. Returns the state, and `did` if anything happened.
 */
export async function tick(net, key, group, solve, tell = () => {}) {
  const state = await look(net, group)
  const account = () => patient(() => net.server.getAccount(key.publicKey()))
  const loops = planLoops(state, solve)
  if (loops.length) {
    await tell('planned', { loops, bills: state.bills })
    let done = 0, size = 8
    while (done < loops.length) {
      const part = loops.slice(done, done + size)
      try {
        // The amounts go along. If a bill has changed since we looked, nothing happens.
        const { hash } = await net.must(key, await net.prepare(await account(), net.clear(part)))
        done += part.length
        await tell('cleared', { hash, tx: net.link(hash), loops: part, off: part.reduce((sum, l) => sum + l.amount * BigInt(l.ids.length), 0n) })
      } catch (error) {
        if (!(error instanceof Refused) && !/^Transaction failed/.test(error.message)) throw error
        if (error instanceof Refused && !error.code && size > 1) { // too much for one transaction
          size = Math.ceil(size / 2)
          continue
        }
        await tell('refused', { code: error.code || null, reason: error.message.slice(0, 200) })
        break // look again: the bills are not what they were
      }
    }
    return { ...state, did: true }
  }
  const payments = planPayments(state)
  if (!payments.length) return { ...state, did: false }
  // All together if everybody has the money, otherwise one by one.
  const pay = async bills => {
    try {
      const { hash } = await net.must(key, await net.prepare(await account(), net.collect(bills.map(b => b.id))))
      await tell('paid', { hash, tx: net.link(hash), bills })
      return true
    } catch (error) {
      if (!(error instanceof Refused) && !/^Transaction failed/.test(error.message)) throw error
      return false
    }
  }
  if (payments.length <= 10 && await pay(payments)) return { ...state, did: true }
  let did = false
  for (const bill of payments) {
    if (await pay([bill])) did = true
    else await tell('unpaid', { bill })
  }
  return { ...state, did }
}

/**
 * Works until `until()` says stop: finds groups, waits for their days, clears,
 * pays. `find()` returns the groups. A mistake in one group does not stop the others.
 */
export async function robot(net, key, find, solve, tell, until, pause = 3000) {
  const failed = {}
  while (!until()) {
    for (const group of await find()) {
      try {
        const say = (name, data) => {
          // A debt without money is told once, not every three seconds.
          if (name === 'unpaid' && failed[data.bill.id]) return
          if (name === 'unpaid') failed[data.bill.id] = true
          return tell(name, { ...data, group })
        }
        while ((await tick(net, key, group, solve, say)).did && !until());
      } catch (error) {
        await tell('trouble', { group, reason: error.message })
      }
    }
    await sleep(pause)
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
  await onStep('opened', { hash, tx: net.link(hash), ids, days: agreed })
  const failure = await ready
  if (failure) throw failure
  await Promise.all(firms.map((firm, i) => limits[i] && net.approve(firm, dollar.id, BigInt(limits[i]) * CENT)))
  const group = { asset: dollar.id, ids, firms: firms.map(f => f.publicKey()) }
  await onStep('agreed', { group, days: agreed })
  return { group, days: agreed, payer, account, keys: firms, opened: hash }
}

/** The bills of the page: the café's circle, and what Jessica owes John next summer. A day lasts two seconds. */
const JANUARY = { DAY: 2, clearing: 12, length: 20 }
const CAFE = [[0, 1, 1000, 1], [1, 2, 980, 7], [2, 0, 970, 12], [1, 2, 500, 180]]

/**
 * The whole month for one visitor. After the signatures nobody presses anything:
 * the same program as in robot.mjs waits for 12 January. `onStep`: opened,
 * refused, cleared, paid. Amounts in whole dollars.
 */
export async function liveDay(deployment, onStep, solve, readNative) {
  readWith(readNative)
  const started = Date.now(), net = new Testnet(deployment), { DAY, clearing, length } = JANUARY
  const step = (name, data = {}) => onStep(name, { ...data, seconds: (Date.now() - started) / 1000 })
  const dollars = units => Number(units / UNIT)
  let ahead = 0 // the ledger's clock against ours, which may be wrong
  const { group, payer, keys } = await foundGroup(net, {
    bills: CAFE.map(([debtor, creditor, amount, day]) => ({ debtor, creditor, amount: amount * 100, due: (day - 1) * DAY })),
    cash: [3000, 0, 0], limits: [10_000, 10_000, 10_000], permission: 3600,
    days: now => {
      ahead = now + 2 - Date.now() / 1000
      return { start: now + 10, first: now + 10 + (clearing - 1) * DAY, every: 30 * DAY, length }
    },
    onStep: (name, data) => name === 'opened' && step('opened', { tx: data.tx, now: Date.now() / 1000 + ahead, start: data.days.start, first: data.days.first, day: DAY, length }),
  })

  // On the way somebody tries to clear the circle before the day.
  const early = await net.send(payer, net.doomed(await patient(() => net.server.getAccount(payer.publicKey())), group.ids.slice(0, 3), keys, group.asset))
  const code = early.ok ? 0 : contractError(early.done)
  if (code !== 18) throw Error('Expected a refusal before the day: ' + net.link(early.hash))
  step('refused', { tx: net.link(early.hash), code })

  // From here on it is only the program.
  let trouble = null, open = null
  const finished = () => trouble || open?.slice(0, 3).every(x => x === 0) || Date.now() - started > 150_000
  await robot(net, payer, async () => [group], solve, async (name, data) => {
    if (name === 'trouble' || name === 'unpaid') trouble = data.reason ?? 'not enough money'
    if (name !== 'cleared' && name !== 'paid') return
    open = (await net.invoices(group.ids)).map(i => dollars(i.open))
    step(name, { tx: data.tx, open })
  }, finished, 1000)
  if (trouble || !open || open.join() !== '0,0,0,500') throw Error('The month did not end as planned: ' + (trouble ?? open))
  return { open }
}
