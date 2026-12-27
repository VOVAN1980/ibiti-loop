import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {check} from './check.mjs';
const cafe = () => JSON.parse(readFileSync(new URL('cafe.json', import.meta.url),'utf8'));

test('cafe, shuffled output',()=>{
  const c=cafe();
  c.after.reverse();
  assert.deepEqual(check(c),{asset:'DEMO_USD', participants:3, invoicesReduced:3,
    before:'2950', netted:'2910', after:'40', principalTransferred:'0'});
});
test('30 firms, 30 invoices, a single synthetic ring',()=>{
  const c=JSON.parse(readFileSync(new URL('ring30.json',import.meta.url),'utf8'));
  assert.deepEqual(check(c),{asset:'DEMO_USD', participants:30, invoicesReduced:30,
    before:'34350', netted:'30000', after:'4350', principalTransferred:'0'});
});
test('integer precision above 2^53',()=>{
  const c=cafe(), scale=10n**16n;
  for(const r of [...c.before,...c.after]) r.remaining=String(BigInt(r.remaining)*scale);
  for(const r of c.plan) r.reduceBy=String(BigInt(r.reduceBy)*scale);
  assert.equal(check(c).netted,String(2910n*scale));
});
const bad = [
  ['different invoice amounts with unchanged net positions',c=>{
    for (const r of c.after) r.remaining=String(BigInt(r.remaining)+100n);
  },/unapproved/],
  ['valid totals but different creditor',c=>{c.after[0].creditor='Other'},/changed invoice/],
  ['net position changes despite matching plan',c=>{c.plan[0].reduceBy='969';c.after[0].remaining='31'},/net position/],
  ['same symbol, different issuer',c=>{c.before[1].asset=c.after[1].asset='DEMO_USD:other'},/mixed assets/],
  ['disputed or otherwise excluded',c=>{c.before[0].eligible=c.after[0].eligible=false},/ineligible/],
  ['repeated invoice ID',c=>{c.after[1].id='AB'},/duplicate/],
  ['omitted zero balance',c=>{c.after.pop()},/count/],
  ['repeated plan entry',c=>{c.plan.push(c.plan[0])},/invalid plan/],
  ['overdraw',c=>{c.after[2].remaining='-1'},/unsigned/],
  ['unexpected payment',c=>{c.principalTransfers.push({amount:'1'})},/principal transfer/],
  ['reapplying plan to settled balances',c=>{c.before=structuredClone(c.after)},/unapproved/]
];
for(const [name,mutate,why] of bad) test('reject '+name,()=>{
  const c=cafe();mutate(c);assert.throws(()=>check(c),why);
});
