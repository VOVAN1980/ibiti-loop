// The program of the clearing day, without a network. The rules must give the
// same answers as the contract: contracts/loop/src/test.rs uses the same numbers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { clearingDay, isClearingDay, lastDayEnded, nextMoment, planLoops, planPayments } from './day.mjs'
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
