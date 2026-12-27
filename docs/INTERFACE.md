# IBITI Loop: contract interface and data formats

Source of truth: `contracts/loop/src/lib.rs`, `contracts/loop/src/types.rs`.

| | |
|---|---|
| Contract | `CD73QSIWSHF4AVTQ3UIJYO5XCYNAAAZFPT3QC4BAQECJVXAWKTH65DUH` |
| Sign-up helper | `CDMU3MYWW7WB4PHPTLCLQ6DZCGQOO6QTVQFS3GSWPM6O4KKTHIKFFRVE`, `contracts/round` |
| Finishing helper | `CAOQZOQDNNCS2LO6IMHNUGSM7PLMYYHX3AWMMR3Z5FOIROUTJBLLZ7EJ`, `contracts/finish` |
| Network | Testnet, RPC `https://soroban-testnet.stellar.org` |
| Machine-readable | `deployments/testnet.json`, `deployments/runs/*.json` |

## 1. What the contract does

A register of invoices confirmed by both sides, plus one operation: take the
smallest open amount of a loop off every invoice in it. No tokens move. No
owner, no upgrade, no fee, the contract never holds funds.

The caller of `settle` passes only invoice ids. The amount is computed by the
contract. There is no way to submit altered amounts.

## 2. Functions

| Function | Who signs | Returns |
|---|---|---|
| `propose(creditor, debtor, asset, amount: i128, due: u64, doc_hash: BytesN<32>)` | creditor | invoice id `BytesN<32>` |
| `accept(id, amount, due)` | debtor, amount and due must equal the invoice | |
| `withdraw(id)` | creditor, before acceptance | |
| `dispute(id, by)` / `lift_dispute(id, by)` | either side / the same side | |
| `write_off(id, amount)` | creditor (paid elsewhere or forgiven) | |
| `pay(id, amount)` | debtor, moves real tokens to the creditor | |
| `allow(firm, asset, max_shift: u64, expires_at: u64)` | firm | |
| `revoke(firm, asset)` | firm | |
| `settle(ids: Vec<BytesN<32>>)` | nobody, any fee payer | amount taken off each invoice |
| `settle_batch(loops: Vec<Vec<BytesN<32>>>)` | nobody, all or nothing | amount of each loop |
| `invoice(id)`, `invoices(ids)`, `position(firm, asset)`, `consent(firm, asset)` | view | `invoices` takes at most 50 ids |

Loop order: `ids[i].creditor == ids[i+1].debtor`, the last closes on the first.
2 to 32 invoices, every firm once. 30 in one loop is confirmed on testnet.

An invoice id is the SHA-256 of all six `propose` arguments. It is known from
the simulation, before the transaction is sent. The same document with the same
terms cannot be registered twice, so a page that repeats a demo must use a new
random `doc_hash` every time. Ids are discoverable in `proposed` events.

Invoice status: 0 Proposed, 1 Active, 2 Disputed, 3 Closed, 4 Withdrawn. Only
Active can be netted or paid. Closed invoices stay readable with `open = 0`.

Permission covers every accepted invoice of the firm in that asset, including
ones not yet due, and netting is final. Two safe habits follow:

- Before paying outside the contract, the debtor calls `revoke`, and `allow`
  again once the creditor has recorded the `write_off`. `pay` does not need this.
- A disputed invoice cannot be written off either. To correct one, the debtor
  calls `revoke`, then `lift_dispute`; the creditor calls `write_off`; then the
  debtor calls `allow` again.

Helper `finish(registry, loops: Vec<Netting>, payments: Vec<Payment>)`,
`Netting { ids, amount }`, `Payment { debtor, id, amount }`: calls `settle_batch`,
then `pay` for every payment in the given order, all or nothing. Every debtor who
pays signs once, for the whole call. If a loop would take off another amount than
the signed one, the call fails with error 1, AmountChanged. `loops` may be empty. It keeps nothing and has no rights of its own.
`ownRest` in `web/own.js` puts the payments in an order in which the cash suffices.

## 3. Maturity rule

For each firm in the loop, let R be the invoice it gives up (money owed to it)
and P the invoice it is freed from (money it owes):

    max(P.due, now) <= max(R.due, now) + max_shift

With `max_shift = 0` a firm never swaps earlier money for later money: a loop nets
once all its invoices are due, or if they share one due date.

## 4. Errors

1 InvoiceNotFound, 2 AmountNotPositive, 3 SelfInvoice, 4 TermsMismatch,
5 WrongStatus, 6 NotAParty, 7 NotTheDisputer, 8 AmountExceedsOpen,
9 BadLoopLength, 10 LoopNotClosed, 11 AssetMismatch, 12 RepeatedFirm,
13 NoConsent, 14 MaturityShift, 15 ConsentAlreadyExpired, 16 DuplicateInvoice,
17 PageTooLong.

## 5. File format

The format of `check/cafe.json`. Mapping:

| File | Contract |
|---|---|
| `id` | any stable string, mapped to the 32-byte invoice id |
| `remaining` | `open`, integer string in the smallest unit |
| `eligible` | status is Active and both firms pass the consent and maturity rules |
| `asset` | a label for the token, `DEMO_USD` in our files; the token contract of each run is in `deployments/runs/` |

Two additions for a network run:

- `due` on every invoice, unix seconds as a string
- `loops`: array of loops, each an ordered array of invoice `id`s

`plan` is the sum of loop amounts per invoice, computed by the solver before
the contract runs. `after` is read back from the contract. The two are produced
independently, so the checker compares two separate results.

`cargo test export_runs` writes real contract output for both current examples
to `target/loop-check/`; `node check/check.mjs target/loop-check/cafe.json`.

## 6. Limits

- The contract does not decide the legal effect of a netting and does not protect
  against the bankruptcy of a member.
- It cannot know whether an invoice is genuine, only that both sides confirmed it.
- It has no audit, no mainnet deployment and no real users.
- Netting removes only circular debt: in the example 40 of 2,950 remain, and
  closing them takes 30 in cash.

## 7. Measured on testnet

| Run | Firms | Debt before | After | Money moved by netting | CPU instructions | Entries written | Fee, XLM |
|---|---|---|---|---|---|---|---|
| `cafe` | 3 | 2,950 | 40 | 0 | 2.2 M | 6 | 0.0014 |
| `ring30`, one loop | 30 | 34,350 | 4,350 | 0 | 24.7 M | 60 | 0.0127 |
| `batch30`, ten loops | 30 | 34,350 | 4,350 | 0 | 23.7 M | 60 | 0.0132 |
| `network30`, 42 overlapping loops | 30 | 139,528 | 64,691 | 0 | 171 M in 4 transactions | 253 | 0.0594 |

The first three are one transaction each. `check.mjs` accepts the ledger state
of all four. 74,837 is the mathematical maximum for `network30` without creating new debts.
Its due dates were moved back 20 days for the run, so that all were due.
CPU is what the transaction reserved. The networks of 30 are synthetic.

Evidence in `deployments/runs/`, in `cafe.json` where no other file is named:

- netting: `settled.tx`. Its only event is `netted`, there is no transfer
- altered amount, $1,100 instead of $1,000, signed by the debtor and refused by
  the contract with error 4: `refusedAlteredAmount.tx`
- the same loop sent twice, second time refused with error 5:
  `refusedSecondNetting.tx`
- money due today against a debt due in 180 days, refused with error 14:
  `deployments/runs/early.json`
- the last $40 of debt paid with $30 of cash: `remainderPaidInCash`
- circles and leftovers in one transaction, $1,260 to $0 with $120 of cash:
  `deployments/runs/group.json`

The three refusals are failed transactions on the ledger, so anyone can open them.

`node scripts/testnet.mjs` followed by `cafe`, `ring30`, `batch30` or `network30`
repeats a run, after `npm --prefix scripts install`. Stellar resets Testnet from
time to time; `deploy`, `round` and `finish` put the contracts back, see the README.
