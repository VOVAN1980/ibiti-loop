# IBITI Loop: contract interface and data formats

Source of truth: `contracts/loop/src/lib.rs`, `contracts/loop/src/types.rs`.

| | |
|---|---|
| Contract | `CANAKW42COOGZVI2PCN6W5JPB777ANZLVM26557UNWIVXQCXGA66VJ5G` |
| Sign-up helper | `CA67CZZCKA3FLMW7AXYMWSSVUE7XGLVYKQ3O33XYQEOUKPEECHDWNHYB`, `contracts/round` |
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
| `allow_on(firm, asset, max_shift, expires_at, schedule: Schedule)` | firm; `Schedule { first: u64, every: u64, length: u64 }` | |
| `revoke(firm, asset)` | firm | |
| `settle(ids: Vec<BytesN<32>>)` | nobody, any fee payer | amount taken off each invoice |
| `settle_batch(loops: Vec<Vec<BytesN<32>>>)` | nobody, all or nothing | amount of each loop |
| `collect(ids)` | nobody, any fee payer; uses the allowance the debtor gave to the contract | all or nothing, in order |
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
  calls `revoke`; whoever froze it calls `lift_dispute`; the creditor calls
  `write_off`; then the debtor calls `allow` again.

What the views return:

- `Invoice { creditor, debtor, asset, amount: i128, open: i128, due: u64, doc_hash: BytesN<32>, status, since: u64, disputed_by: Option<Address> }`:
  `amount` never changes, `open` is what is still owed
- `Consent { max_shift: u64, expires_at: u64, schedule: Schedule, since: u64 }`
- `Position { receivable: i128, payable: i128 }`: totals of one firm in one asset

Events: `proposed`, `accepted`, `withdrawn`, `disputed`, `dispute_lifted`, `consent_set`,
`consent_revoked`, `netted`, `paid`, `written_off`. Their fields are in
`contracts/loop/src/events.rs`.

Helper `open(registry, asset, expires_at: u64, schedule: Schedule, firms: Vec<Address>, bills: Vec<Bill>)`,
`Bill { debtor: u32, creditor: u32, amount: i128, due: u64, doc_hash: BytesN<32> }`, where
`debtor` and `creditor` are positions in `firms`: calls `allow_on` for every firm, then
`propose` and `accept` for every bill, and returns the invoice ids. Every firm signs once.
All or nothing. A position outside `firms` fails with error 1, UnknownFirm. The new
permission has `max_shift` 0 and replaces the one a firm gave before in that asset.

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

## 3a. Clearing days and paying the rest

`allow` permits netting at any time. `allow_on` permits it only while

    now >= first  and  (now - first) mod every < length

`every = 0` means one day that does not come again. Outside its days nobody can net a
firm's invoices, whoever calls: error 18. In a loop every firm's own days count.

`collect(ids)` moves the whole open amount of each invoice from the debtor to the
creditor with the token's `transfer_from`. It needs, for each invoice:

- status Active, and a valid permission of the debtor with agreed days
- `due <= end` of the debtor's latest clearing day that is over, and today is none
- the permission and the invoice were both in place when that day began: `since` of the
  invoice is set by `accept` and by `lift_dispute`, `since` of the permission by `allow_on`
- an allowance of the debtor for the contract: `approve(debtor, loop contract, limit, until)`

Otherwise error 20, 13 or 5, or the token's own refusal, and nothing changes.

## 4. Errors

1 InvoiceNotFound, 2 AmountNotPositive, 3 SelfInvoice, 4 TermsMismatch,
5 WrongStatus, 6 NotAParty, 7 NotTheDisputer, 8 AmountExceedsOpen,
9 BadLoopLength, 10 LoopNotClosed, 11 AssetMismatch, 12 RepeatedFirm,
13 NoConsent, 14 MaturityShift, 15 ConsentAlreadyExpired, 16 DuplicateInvoice,
17 PageTooLong, 18 NotClearingDay, 19 BadSchedule, 20 NotPaymentDay.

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
| `cafe` | 3 | 2,950 | 40 | 0 | 2.3 M | 6 | 0.0014 |
| `ring30`, one loop | 30 | 34,350 | 4,350 | 0 | 25.4 M | 60 | 0.0128 |
| `batch30`, ten loops | 30 | 34,350 | 4,350 | 0 | 24.3 M | 60 | 0.0132 |
| `network30`, 42 overlapping loops | 30 | 139,528 | 64,691 | 0 | 177 M in 4 transactions | 253 | 0.0598 |

The first three are one transaction each. `check.mjs` accepts the ledger state
of all four. 74,837 is the mathematical maximum for `network30` without creating new debts.
All its invoices were already due.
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
- the agreed day, eight cases with their receipts: `deployments/runs/auto.json`
- circles and leftovers in one transaction, $1,260 to $0 with $120 of cash:
  `deployments/runs/group.json`

The three refusals are failed transactions on the ledger, so anyone can open them.

`node scripts/testnet.mjs` followed by `cafe`, `ring30`, `batch30` or `network30`
repeats a run, after `npm --prefix scripts install`. Stellar resets Testnet from
time to time; `deploy`, `round` and `finish` put the contracts back, see the README.
