"""Puts one bug at a time into a copy of the contract and runs its tests.

    python check/mutants.py          from the repository root, about ten minutes

A bug that no test notices is printed as SURVIVED. The contract itself is never
changed: everything happens in target/mutants. Last result: check/mutants.log
"""
import os
import re
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COPY = ROOT / 'target' / 'mutants'
WORKERS = 3
PROPOSED = '        inv.%s.require_auth();\n        require_status(&inv, Status::Proposed)?;'
TERMS = '(&creditor, &debtor, &asset, amount, due, &doc_hash)'
SHIFT = 'gives_up.saturating_add(consent.max_shift)'

MUTANTS = [
    # What a loop must satisfy
    ('no maturity rule', f'if is_freed_from > {SHIFT}', 'if false'),
    ('maturity rule off by one', 'if is_freed_from > gives_up', 'if is_freed_from >= gives_up'),
    ('unlimited shift overflows', SHIFT, '(gives_up + consent.max_shift)'),
    ('unlimited shift wraps around', SHIFT, 'gives_up.wrapping_add(consent.max_shift)'),
    ('permission lives one second longer', 'consent.expires_at <= now', 'consent.expires_at < now'),
    ('different assets net', 'if receivable.asset != asset', 'if false'),
    ('loop does not have to close', 'if receivable.creditor != payable.debtor', 'if false'),
    ('a firm may appear twice', 'if firms.contains(&inv.debtor)', 'if false'),
    ('last amount instead of the smallest', 'amount = amount.min(inv.open)', 'amount = inv.open'),
    # The agreed day
    ('the agreed day is ignored', '    if !is_clearing_day(&consent.schedule, now) {', '    if false {'),
    ('the day lasts one second longer', 'passed < schedule.length', 'passed <= schedule.length'),
    ('the day does not come again', '        passed %= schedule.every;\n', ''),
    ('a day of no length', 'length == 0 || ', ''),
    ('days leave no time between them', 'length >= every', 'length > every'),
    ('a single day that is over', ' || over', ''),
    ('days after the end of the permission', ' || first >= expires_at', ''),
    # Paying the rest
    ('collected before the date', 'inv.due <= end && ', ''),
    ('collected one second too early', 'inv.due <= end', 'inv.due <= end + 1'),
    ('collected although the day was missed', ' && in_place <= end - days.length', ''),
    ('the last part of a day is enough', 'in_place <= end - days.length', 'in_place <= end'),
    ('a new permission counts for old days', 'consent.since.max(inv.since)', 'inv.since'),
    ('a new invoice counts for old days', 'consent.since.max(inv.since)', 'consent.since'),
    ('a dispute hides a bill on the day', '        inv.since = env.ledger().timestamp();\n        inv.disputed_by', '        inv.disputed_by'),
    ('collected on the clearing day', 'if !ready || is_clearing_day(&days, now)', 'if !ready'),
    ('collected before any clearing day', 'if !ready || is', 'if is'),
    ('collected after a later day by mistake', 'Some(now - passed % every)', 'Some(now)'),
    ('collecting forgets the ledger', '            reduce(&env, &id, &mut inv, amount)?;\n            token', '            inv.open = 0;\n            token'),
    # Who may do what
    ('debtor need not sign the debt', PROPOSED % 'debtor', '        require_status(&inv, Status::Proposed)?;'),
    ('signed numbers are not compared', 'if inv.amount != amount || inv.due != due', 'if false'),
    ('anyone can make the debtor pay', '        inv.debtor.require_auth();\n        reduce', '        reduce'),
    ('withdraw works after acceptance', PROPOSED % 'creditor',
     '        inv.creditor.require_auth();\n        if inv.status == Status::Closed {\n            return Err(Error::WrongStatus);\n        }'),
    ('creditor cannot dispute', 'if by != inv.creditor && by != inv.debtor {', 'if by != inv.debtor {'),
    ('a proposal can be disputed into a debt',
     '        require_status(&inv, Status::Active)?;\n        inv.status = Status::Disputed;', '        inv.status = Status::Disputed;'),
    ('either side lifts the dispute', 'if inv.disputed_by != Some(by)', 'if false'),
    ('lifted dispute leaves a trace', '        inv.disputed_by = None;\n', ''),
    # Records
    ('more can be paid than is owed', 'if amount > inv.open', 'if false'),
    ('debtor total does not move', 'position.payable += delta', 'position.payable += 0 * delta'),
    ('debtor total moves the wrong way', 'position.payable += delta', 'position.payable -= delta'),
    ('the same document twice', '            return Err(Error::DuplicateInvoice);\n', ''),
    ('id ignores debtor, asset and date', TERMS, '(&creditor, amount, &doc_hash)'),
    ('id ignores the creditor', TERMS, '(&debtor, &asset, amount, due, &doc_hash)'),
    ('entries expire early', '    env.storage().persistent().extend_ttl(key, max / 2, max);', '    let _ = (key, max);'),
    ('contract expires early', '        extend_instance(&env);\n', ''),
    ('netting reports a wrong amount', '        ids: ids.clone(),\n        amount,', '        ids: ids.clone(),\n        amount: amount + 1,'),
    ('proposal is not announced', '        .publish(&env);\n        Ok(id)', '        ;\n        Ok(id)'),
    ('payment is not announced', '&amount);\n        events::Paid { id, amount }.publish(&env);\n', '&amount);\n'),
    ('collected payment is not announced', '            events::Paid { id, amount }.publish(&env);\n', ''),
]

original = (ROOT / 'contracts/loop/src/lib.rs').read_text(encoding='utf-8')
for name, old, new in MUTANTS:
    assert original.count(old) == 1, f'{name}: the code has changed'


def worker(number):
    """A copy of the contracts with a build folder of its own."""
    copy = COPY / str(number)
    shutil.rmtree(copy, ignore_errors=True)
    shutil.copytree(ROOT / 'contracts', copy / 'contracts')
    for name in ('Cargo.toml', 'Cargo.lock'):
        shutil.copy(ROOT / name, copy / name)
    env = {k: v for k, v in os.environ.items() if k != 'LOOP_WASM'} | {'CARGO_TARGET_DIR': str(ROOT / 'target' / f'mutants-build-{number}')}

    def failed_tests(code):
        (copy / 'contracts/loop/src/lib.rs').write_text(code, encoding='utf-8', newline='\n')
        run = subprocess.run(['cargo', 'test', '-p', 'ibiti-loop'], cwd=copy, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
        out = run.stdout + run.stderr
        if 'test result' not in out:
            raise RuntimeError('does not compile:\n' + out[-1500:])
        return re.findall(r'^test test::(\S+) \.\.\. FAILED', out, re.M)

    assert not failed_tests(original), 'the tests must pass on the unchanged contract'
    return {name: failed_tests(original.replace(old, new)) for name, old, new in MUTANTS[number::WORKERS]}


with ThreadPoolExecutor(WORKERS) as pool:
    caught = {name: names for part in pool.map(worker, range(WORKERS)) for name, names in part.items()}
for name, _, _ in MUTANTS:
    names = caught[name]
    print(f'{name:40}', f'caught by {names[0]}' + (f' and {len(names) - 1} more' if names[1:] else '') if names else 'SURVIVED')
survived = sum(not names for names in caught.values())
print(f'{len(MUTANTS) - survived} of {len(MUTANTS)} caught')
raise SystemExit(survived > 0)
