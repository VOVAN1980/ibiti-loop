// Offline comparison of invoice snapshots. No RPC, wallet or SDK required.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

function requireThat(ok, why) {
  if (!ok) throw new Error(why);
}
function amount(x) {
  requireThat(typeof x === 'string' && /^(0|[1-9][0-9]*)$/.test(x), 'expected unsigned decimal string');
  return BigInt(x);
}
function index(rows) {
  requireThat(Array.isArray(rows) && rows.length, 'empty snapshot');
  const m = new Map();
  for (const row of rows) {
    for (const k of ['id','debtor','creditor','asset']) {
      requireThat(typeof row[k] === 'string' && row[k].trim().length, 'missing ' + k);
    }
    requireThat(!m.has(row.id), 'duplicate invoice ' + row.id);
    requireThat(row.debtor !== row.creditor, 'self invoice');
    amount(row.remaining);
    m.set(row.id, row);
  }
  return m;
}

// Check a single pure netting step against a separately agreed manifest.
// The manifest is trusted input. No signatures are verified by this script.
export function check({before, after, plan, principalTransfers}) {
  requireThat(Array.isArray(before) && Array.isArray(after), 'not a snapshot file: expected before, after, plan, principalTransfers');
  requireThat(Array.isArray(principalTransfers) && !principalTransfers.length, 'unexpected principal transfer');
  const start = index(before), end = index(after);
  requireThat(start.size === end.size, 'invoice count changed');
  requireThat(Array.isArray(plan) && plan.length, 'missing plan');
  const cuts = new Map();
  for (const {id, reduceBy} of plan) {
    const n = amount(reduceBy);
    requireThat(start.has(id) && !cuts.has(id) && n > 0n, 'invalid plan entry ' + id);
    cuts.set(id, n);
  }
  let total = 0n, rest = 0n;
  const changed = new Map(), participants = new Set();
  const add = (name, value) => changed.set(name, (changed.get(name) ?? 0n) + value);
  const asset = start.values().next().value.asset;
  for (const [id, row] of start) {
    const next = end.get(id);
    requireThat(next && isDeepStrictEqual({...row, remaining:next.remaining}, next), 'changed invoice ' + id);
    requireThat(row.asset === asset, 'mixed assets');
    const initial = amount(row.remaining), final = amount(next.remaining);
    const cut = initial - final;
    requireThat(cut === (cuts.get(id) ?? 0n), 'unapproved change ' + id);
    if (cut > 0n) {
      requireThat(row.eligible === true, 'ineligible invoice ' + id);
      participants.add(row.debtor);
      participants.add(row.creditor);
    }
    add(row.debtor, cut);
    add(row.creditor, -cut);
    total += initial;
    rest += final;
  }
  for (const [name, delta] of changed) requireThat(delta === 0n, 'net position changed for ' + name);
  return {asset, participants:participants.size, invoicesReduced:cuts.size, before:String(total),
    netted:String(total-rest), after:String(rest), principalTransferred:'0'};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const path = process.argv[2] ?? new URL('cafe.json', import.meta.url);
    const snapshot = JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
    const r = check(snapshot), firms = new Set(snapshot.before.flatMap(row => [row.debtor, row.creditor]));
    console.log(JSON.stringify(r,null,2));
    console.log(`OK. ${r.invoicesReduced} of ${snapshot.before.length} bills got smaller, ${r.participants} of ${firms.size} firms took part. ` +
      `$${r.before} became $${r.after}. The balance of every firm is the same as before.`);
  } catch (e) {
    console.error('REJECT:',e.message);
    process.exitCode = 1;
  }
}
