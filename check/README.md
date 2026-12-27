# Independent check of a netting

`check.mjs` compares two snapshots of a set of invoices, before and after, with
the reductions planned beforehand. It shares no code with the contract or the
page. Node.js 22.12 or newer, no packages.

    node check/test.mjs
    node check/check.mjs deployments/state/cafe.json

`deployments/state/` holds the ledger state after the four Testnet runs: `cafe`,
`ring30`, `batch30` and `network30`. Exit code 0 means everything agrees, 1 means
an error.

## What it verifies

- every invoice fell by exactly the planned amount, and nothing else changed
- all invoices are in the same asset, and each reduced one was eligible
- the net position of every firm is the same before and after
- the file lists no payments (`principalTransfers` is empty)

Amounts are strings of whole numbers in one unit; in the examples the unit is one
demo dollar. Closed invoices stay in the file with a remaining amount of zero.

In the café example $970 comes off each invoice. $30, $10 and $0 remain, and the
net positions stay −30, +20 and +10. Paying the rest directly takes $30 of cash
for $40 of debt.

## What it does not verify

The checker reads a file, not Stellar. It does not check signatures, permissions,
due dates or legal effect. In the snapshots the remaining amounts after netting
are read from the contract by `scripts/testnet.mjs`; everything else, including
`eligible` and the empty list of payments, comes from the input file. The proof
that no money moved is the transaction itself: its only events are `netted`.
`web/link-runs.mjs` compares recorded transactions with the snapshots.

`mutants.py` is a different check, of the tests themselves: it plants 47 bugs in
a copy of the contract, one at a time, and shows which test catches each.
