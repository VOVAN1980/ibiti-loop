"""Puts one bug at a time into a copy of the contract and runs its tests.

    python check/mutants.py          from the repository root, about ten minutes

A bug that no test notices is printed as SURVIVED. The contract itself is never
changed: everything happens in target/mutants. Last result: check/mutants.log
"""
import os
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COPY = ROOT / 'target' / 'mutants'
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
    ('payment is not announced', '        events::Paid { id, amount }.publish(&env);\n', ''),
]

shutil.rmtree(COPY, ignore_errors=True)
shutil.copytree(ROOT / 'contracts', COPY / 'contracts')
for name in ('Cargo.toml', 'Cargo.lock'):
    shutil.copy(ROOT / name, COPY / name)
source = COPY / 'contracts/loop/src/lib.rs'
original = source.read_text(encoding='utf-8')
env = {k: v for k, v in os.environ.items() if k != 'LOOP_WASM'} | {'CARGO_TARGET_DIR': str(ROOT / 'target' / 'mutants-build')}


def failed_tests():
    run = subprocess.run(['cargo', 'test', '-p', 'ibiti-loop'], cwd=COPY, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
    out = run.stdout + run.stderr
    if 'test result' not in out:
        raise SystemExit('does not compile:\n' + out[-1500:])
    return re.findall(r'^test test::(\S+) \.\.\. FAILED', out, re.M)


assert not failed_tests(), 'the tests must pass on the unchanged contract'
survived = 0
for name, old, new in MUTANTS:
    assert original.count(old) == 1, f'{name}: the code has changed'
    source.write_text(original.replace(old, new), encoding='utf-8', newline='\n')
    names = failed_tests()
    survived += not names
    print(f'{name:40}', f'caught by {names[0]}' + (f' and {len(names) - 1} more' if names[1:] else '') if names else 'SURVIVED', flush=True)
print(f'{len(MUTANTS) - survived} of {len(MUTANTS)} caught')
raise SystemExit(survived > 0)
