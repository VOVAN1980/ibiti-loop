# IBITI Loop

**$2,910 of debt gone. $0 moved.**

**[Try it live](https://vovan1980.github.io/ibiti-loop/)**, no wallet needed ·
**[Watch the story](https://youtu.be/nGL2Fr_Vu2w)**, 3 minutes

[![Anna on the phone with a final notice for $1,000: waiting for herself?!](docs/cover.jpg)](https://youtu.be/nGL2Fr_Vu2w)

Anna's café owes Jessica's print shop $1,000. Anna has only $30.
John, the courier, owes Anna $970, but he waits for $980 from Jessica.
And Jessica waits for Anna. *Anna is waiting for herself.*

IBITI Loop takes the same $970 off all three bills in one Stellar transaction.
Now Anna owes $30, and she has $30. She pays Jessica, Jessica takes $10 out of it
for John, and everybody is even: $2,950 of debt closed with Anna's $30 and no
loan.

**Who needs this?** Small firms that wait for money from each other.

**What do they get?** The firm that owes: a much smaller debt, without a loan. The
firm that waits: an end to the waiting. Whoever runs the group: less cash needed
for the same business. Stellar: everyday firms whose bills and payments are
transactions on its network.

## Try it

**Open [vovan1980.github.io/ibiti-loop](https://vovan1980.github.io/ibiti-loop/)
and press "Run it live on Stellar".** No wallet, nothing to install. In about 30
seconds you see the story happen on Stellar Testnet, with a receipt for every payment and every refusal:

1. Anna, Jessica and John get new test accounts.
2. They put in their three bills. Each signs once.
3. $970 comes off every bill, all at once. No money moves.
4. Anna pays Jessica the $30 she has.
5. Jessica passes $10 of them on to John. Everybody is even.
6. A cheat sends the same bills again. **Refused.**

Four more things to try on the same page:

- **Nobody presses a button.** Anna, Jessica and John sign their bills and agree on
  12 January. A calendar runs, two seconds a day. Somebody tries to clear the circle
  before the day: **refused.** On the 12th the program clears it, on the 13th it pays
  the rest from their own wallets, as they allowed beforehand, up to $100. What Jessica owes John in summer stays.
- **Anna's phone.** You are Anna. Confirm your bills, clear the circle, pay Jessica
  $30: three taps, three real signatures on Testnet. The phone is a demonstration
  wallet drawn by the page. Its key is made in your browser for one round.
- **Your own bills.** Type in who owes whom and how much, or paste three columns
  from a spreadsheet. The program finds the circles and proves how much debt can go
  without any cash. Then one transaction clears all circles and pays the rest. In
  the example $1,260 of debt becomes $0, in about 20 seconds. The mechanic owes $500
  and is owed $380, so he adds the missing $120 from his own pocket. Nobody else pays.
  This runs with test money: no real money moves and no real debt is paid.
- **John does not want to pay.** Jessica has to pay her rent today. John owes her
  $500, but she will owe him $500 in summer, so he says: "Nobody pays anybody!" He
  would keep his money, and she could not pay the rent. **Refused.** So John gives her
  the $500, and she pays her rent. In summer she has to give him his $500.

The same page on your computer: `node scripts/serve.mjs`. It needs only Node.js.

**Recorded on Stellar.** Contract
[`CANAKW42…66VJ5G`](https://testnet.steexp.com/contract/CANAKW42COOGZVI2PCN6W5JPB777ANZLVM26557UNWIVXQCXGA66VJ5G)
on Testnet:

| What happened | Transaction |
|---|---|
| Anna, Jessica and John: $2,950 becomes $40, which Anna's $30 then close | [7a282305](https://vovan1980.github.io/ibiti-loop/receipt.html#en/7a282305a87a9d40a9e9c935495277e2e94dae8153b753d1d68c7e792640c9d6) |
| 30 firms in one circle, one transaction | [de4cdd45](https://vovan1980.github.io/ibiti-loop/receipt.html#en/de4cdd45f1c9998b52e97f606a03e61187ad3ecf46a04338caf3f90047106e8c) |
| Four firms, five bills: two circles cleared **and** the last $120 paid by the mechanic, one transaction | [71cb2c7e](https://vovan1980.github.io/ibiti-loop/receipt.html#en/71cb2c7e886ef83ba11b3a8ae41ce09a62b63bbf19dd7c9a95edf8c9d7ced8f7) |
| The same bills cleared twice: **refused**, error 5 | [40ed5a69](https://vovan1980.github.io/ibiti-loop/receipt.html#en/40ed5a691504d03a8b9de2de9489b1fd9e942799930425aad99c43718bb1435a) |
| Somebody signs for $1,100 instead of $1,000: **refused**, error 4 | [bc84bc2e](https://vovan1980.github.io/ibiti-loop/receipt.html#en/bc84bc2ec5a6cc7f07682e6e9036e275262f72fce414d6419e3c143ab5c31440) |
| Somebody calls the contract before the agreed day: **refused**, error 18 | [3b3b61b0](https://vovan1980.github.io/ibiti-loop/receipt.html#en/3b3b61b0acf889fcedafc3489ceb5dc4d17d4323c566058049d31fb49f5e9a92) |
| The agreed day comes: the program clears the circle, nobody presses anything | [f502761e](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f502761e533cc204e38aa8ed2087719179f10585b2f111ed1d2cb8758679a397) |
| The day after: the program pays the rest, as the firms allowed beforehand | [808005a4](https://vovan1980.github.io/ibiti-loop/receipt.html#en/808005a4e5de3a3309123c9326a9b670453d4e0ce8356233b396298b1f251812) |
| My money today against a debt due in half a year: **refused**, error 14 | [4dc84f7f](https://vovan1980.github.io/ibiti-loop/receipt.html#en/4dc84f7f36baf38146377b72380c8012fcc1f0133c45837f34ea5e9b02435c7d) |
| Jessica tries to wipe out her own debt: **refused**, only the creditor may | [c062233a](https://vovan1980.github.io/ibiti-loop/receipt.html#en/c062233aa2c3b048bda6bfa895632735a4ba295489536417f8e45dd5550226a3) |

Each link opens a receipt in plain words: "Successful" or "Refused", and how much
money moved. Your browser reads it from Stellar's own server, not from us, and the
receipt links to three independent explorers.

The story and the firms are invented, the document hashes are random, and the
dollars are our own test token. The transactions are real. Built for Stellar
Hacks: Full Orbit; all our code was written from 26 December 2026 on, and the
first version of the contract was [created on Stellar](https://vovan1980.github.io/ibiti-loop/receipt.html#en/edb8a899d32862d55adf48b56eed7840b1384e37e31eadbed90f03a8d6a69242)
that evening.

## Who it is for

**Who brings the firms together:** the organiser of a cooperative or a supplier
network. The members already buy from each other. They agree on a clearing day,
for example once a month, and put in their bills whenever they come. On that day
the program clears the circles, before anyone looks for cash.

**The idea works in real life.** In Slovenia a state office has done this for companies
since the early 1990s. In 2025 about 1,000 firms a month sent in their bills, and
about 58 million euros of debt was cleared: the sum of the
[12 monthly reports of AJPES](https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf),
2 to 3% of all the debt reported. In a simulation on real invoices of the Sardex
network in Sardinia, netting cut net internal debt by about 25%
([Fleischman, Dini, Littera 2020](https://www.mdpi.com/1911-8074/13/12/295)).
IBITI Loop is for groups that have no such office.

**The need is common.** 52% of EU companies reported problems from late payments
in 2025 ([EU Payment Observatory](https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf)).

**Who pays for it?** The contract takes no fee. We expect the organiser to pay the
network costs measured below. No real group has tested this yet.

## The clearing day, without a button

1. **Once:** each firm signs one permission: until when, on which days, and how much
   time it may lose. If it wants its leftovers paid by themselves, it also allows the
   contract to take up to a limit from its wallet, with the token's own `approve`.
2. **Every day:** bills come in, each with its own date. Both sides confirm.
3. **On the agreed day** `scripts/robot.mjs` finds the circles of everything that is
   due and clears them. **After it** the program pays what is left, from the debtor's
   own wallet to the one who waits.

The program is a process of its own: no page, no key of a firm, no rights. It finds
the groups and their bills on Stellar. **It cannot cheat, and nobody can get past it:**
the contract itself checks the day, so a direct call on any other day is refused.
It pays a bill only when it is due, after one whole clearing day, only to the
creditor both sides confirmed, and only within the limit. Too little money? Then the
debt stays. One `revoke` stops everything.

```sh
node scripts/robot.mjs --seconds 120    # works for two minutes; without the option, until you stop it
node scripts/testnet.mjs auto           # eight cases in three minutes, the program as a second process
```

| Case | What happened | Receipt |
|---|---|---|
| The day comes: $300, $39 and $50 owed in a circle | $39 off each, then the program pays the $11 and $261 that are left. $3,000 due next summer is not touched | [f502761e](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f502761e533cc204e38aa8ed2087719179f10585b2f111ed1d2cb8758679a397), [808005a4](https://vovan1980.github.io/ibiti-loop/receipt.html#en/808005a4e5de3a3309123c9326a9b670453d4e0ce8356233b396298b1f251812) |
| Before the day | refused, error 18 | [3b3b61b0](https://vovan1980.github.io/ibiti-loop/receipt.html#en/3b3b61b0acf889fcedafc3489ceb5dc4d17d4323c566058049d31fb49f5e9a92) |
| No circle | nothing cleared; both bills paid after the day | [515513b5](https://vovan1980.github.io/ibiti-loop/receipt.html#en/515513b53f78d02f210eefc761474d3a06f18b5ddfb4b8787bf51967adab7747) |
| One firm took its permission back | refused, error 13, the debts stay | [86092c78](https://vovan1980.github.io/ibiti-loop/receipt.html#en/86092c782234f042b37772d466de48d2c58abb4efec99060b4b9e6e2c9e7f278) |
| A bill changed after the plan was made | old plan refused, error 1; a new plan clears the smaller amount | [d0dd2d3e](https://vovan1980.github.io/ibiti-loop/receipt.html#en/d0dd2d3e33d2bea800a989b58168cb6e327013c5563a07d8fad85f1d30686fe7), [fc2a6185](https://vovan1980.github.io/ibiti-loop/receipt.html#en/fc2a618541e9cd51dd419a91352b5ee52ca238faa856fc68d5d507cd68b44518) |
| Not enough money for the rest | the circle is cleared, the rest stays a debt | [a7e3ce80](https://vovan1980.github.io/ibiti-loop/receipt.html#en/a7e3ce801bb9ed890b41e45250630bac83fe79d1cd006fe8ed467b1223e51291) |
| The same circle again, and a second start of the program | refused, error 5; the program finds nothing to do | [9b3907f3](https://vovan1980.github.io/ibiti-loop/receipt.html#en/9b3907f3e065caf492826823156c88e56995e1f9a8f84828fc4348951366466a) |
| No browser | the program ran as a process of its own in all of these | `deployments/runs/auto.json` |

**Not there yet:** a server that runs the program round the clock, a screen where firms
join a group, real money, accounting software. The program plans for up to 32 firms
that have due bills at once.

## What is new here

Netting is an old idea, and other teams build it on Stellar too. We read the
public code of five of them on 27 December 2026. Cycles Protocol works on it
outside Stellar.

| | Who agrees to a settlement | Due dates | What it does that we do not |
|---|---|---|---|
| [Clearing](https://github.com/ometere123/clearing) | every affected party signs each plan | stored; bills overdue or due soon get more weight in the plan | the contract enforces each firm's cash limits |
| [OneStroke](https://github.com/FredericAtlan/onestroke) | members join once; the debtor signs each debt | a debt can be settled before it is due | leftovers are paid from deposits, so nobody signs then; loans and a guarantee fund |
| [NetCircle](https://github.com/Fatihmaull/bridgehack) | every participant consents to each cycle | only bills with the same period label are netted together | an admin decides disputes; deposits go back if one firm does not pay |
| [Nodus](https://github.com/mansep12/nodus) | every party signs each settlement | stored, not checked when settling | an app where firms sign with a passkey; a separate key for the accountant |
| [KLIRING](https://github.com/unuserv01-lab/kliring) | each firm signs a grant for one fixed set of invoices | none | programs compete and the contract keeps the best plan; each firm caps its amount |
| **IBITI Loop** | each firm permits netting once per asset, on agreed days, until a date or until it takes that back; every new invoice is still confirmed by both sides | **each firm sets how much time it may lose, and the contract enforces it** | |

1. **Time is money, and the contract knows it.** We found this rule in none of the
   others. Where every firm signs each settlement, it can turn down a bad date by not
   signing; here the contract does it, so one permission is safe. If I am owed $10,000 today and owe $10,000 in half a year, netting
   would take my cash now for a debt I do not have to pay yet. The contract refuses, unless I have set how long a shift I
   accept: [refused on Testnet](https://vovan1980.github.io/ibiti-loop/receipt.html#en/4dc84f7f36baf38146377b72380c8012fcc1f0133c45837f34ea5e9b02435c7d),
   error 14. The page shows the refusal live, and `node scripts/testnet.mjs early` shows both answers. With an allowed shift of zero, which all runs use until Jessica says yes, a loop nets once
   all its invoices are due, or if they share one due date.
2. **Say yes to netting once,** as in OneStroke, but with your own end date and
   the right to take it back. Every new invoice is still confirmed by both sides.
   But the netting itself needs no signature from any member, so one person on
   holiday does not stop thirty firms. In the live round the loop is
   closed by an account that is none of the three firms.
   Test: `anyone_can_settle_without_a_single_signature`.

## Why a ledger, and why Stellar

Netting has traditionally needed an operator whom all firms trust with their
books and with the power to change them. Here a program does the work and cannot
cheat, because the rules are in a contract that every member can check:

- **The caller cannot cheat on the numbers.** Anyone may submit a loop, but only
  by naming invoices. The contract checks every link and computes the amount. The
  caller cannot add an invoice, set the amount or change any firm's net balance.
  A bad caller can still pick a worse loop: one that clears less, or one that uses
  up the claim on a good payer and leaves the claim on a weak one.
- **All or nothing.** If one invoice is disputed, unconfirmed or already
  settled, no invoice changes.
- **Nobody holds the money or the keys.** The contract has no owner, no upgrade,
  no fee and never holds tokens.

Stellar fits because one signature can cover a whole tree of contract calls: in
the live round each firm signs once for allowing, issuing and accepting. The
netting itself costs 0.0014 XLM for three firms, and what is left can be paid in
the same token through the same contract.

## How it works

1. **Propose and accept.** The creditor issues an invoice, the debtor confirms
   the exact amount and date. Of the document itself only a hash is stored.
2. **Allow.** Each firm permits netting in one asset, with an expiry date, at any
   time or only on agreed days.
3. **Find loops.** Off chain, by anyone. `web/solver.js` computes the
   mathematical maximum and looks for loops that come close to it. In the network
   below it reaches the maximum. On 60 other networks from the same generator it
   cleared 99.4% of it on average and 95.7% at worst: `node web/sixty.mjs`.
4. **Settle.** The contract takes the smallest open amount off every invoice.
5. **Pay the rest.** By hand, or by the program after the clearing day. In Anna's story, her $30 close the last $40 of debt.
   The payments can follow one by one, or together with the circles in a single
   transaction: `contracts/finish`. Each firm that pays signs once, for exactly these
   amounts. If one payment fails, or a bill has changed since the signing, no circle
   is cleared and no money moves. The program
   orders the payments so that the same dollar works several times, and the group
   needs only what its members owe on balance.

## Measured on Testnet

| | Firms | Invoices | Debt before | After | Netting transactions | Netting fee, XLM |
|---|---|---|---|---|---|---|
| Café | 3 | 3 | $2,950 | $40 | 1 | 0.0014 |
| One long loop | 30 | 30 | $34,350 | $4,350 | 1 | 0.0128 |
| Ten loops | 30 | 30 | $34,350 | $4,350 | 1 | 0.0132 |
| Uneven network, 42 overlapping loops | 30 | 96 | $139,528 | $64,691 | 4 | 0.0598 |

Money moved by netting: $0 in every row. What is left each firm pays from its own money. In the last row the $74,837 that
disappeared is the mathematical maximum for reducing existing invoices without
creating new debts. The networks are synthetic, and all their invoices were
already due; for the uneven network the due dates were moved back 20 days.

Registering permissions and invoices costs more than netting them, mostly rent
for half a year of storage: about 0.89 XLM in total for the café, 17.9 XLM for
the 96 invoices. At the price of 27 December 2026 ($0.115) that is about 10 cents
and $2.06. On top of that somebody has to pay the rent of the contracts themselves,
about 40 XLM on Testnet for all three and half a year. Whoever runs a group can pay
it for everybody: `node scripts/testnet.mjs renew`, every two months. If nobody does,
the next invoice pays it. We did, and all three contracts are paid for until about
the end of June 2027. Links
to every run are in `deployments/runs/`.

## How to run

You need Node.js 22.12 or newer. The contract tests also need
[Rust](https://rustup.rs); on Windows, Rust needs the Visual Studio Build Tools,
which its installer offers. All commands start in the root of the repository.

**The page:**

```sh
node scripts/serve.mjs
```

**The same on the command line,** with a link for every step:

```sh
npm --prefix scripts install
node scripts/testnet.mjs live      # Anna's story, 30 seconds
node scripts/testnet.mjs group     # five bills of four firms: circles and leftovers in one transaction
node scripts/testnet.mjs auto      # the agreed day: eight cases, the program clears and pays, three minutes
node scripts/testnet.mjs early     # our own rule about due dates: refused, then allowed by the one who waits
node scripts/testnet.mjs cafe      # Anna's story with two cheats, about a minute
node scripts/testnet.mjs ledger    # reads five recorded runs back from Stellar, sends nothing
```

**The 63 contract tests.** The first time they build for 2 to 3 minutes and take
about 1 GB of disk. At the end you see "8 passed", "50 passed" and "5 passed":

```sh
cargo test
```

Build and deploy your own copy, with
[Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30 or newer. The
last command points the page's live button at your contract:

```sh
stellar contract build --optimize --out-dir target/wasm
node scripts/testnet.mjs deploy
node scripts/testnet.mjs round
node scripts/testnet.mjs finish
npm --prefix scripts run bundle
```

No environment variables and no secrets. Every key is created in memory for one
run and funded by the public Testnet faucet. Your runs are saved in
`target/runs/`. The published wasm hashes were built with Rust 1.97.1 and Stellar
CLI 30.1.0. `deploy`, `round` and `finish` write into `deployments/`; `git checkout
deployments` brings ours back.

## What is checked

- **63 tests.** In 3,600 random attempts the contract's answer is compared with a
  second, separately written model. The 50 tests of the main contract also pass
  on the contract downloaded from Stellar. `node scripts/testnet.mjs download`
  saves it; then set `LOOP_WASM` to the full path of `target/onchain/ibiti_loop.wasm`
  and run `cargo test -p ibiti-loop`.
- **47 planted bugs.** `python check/mutants.py` puts them into a copy of the
  contract one by one. The tests catch all of them: `check/mutants.log`. It
  needs Python 3 and about 10 minutes.
- **The program.** `node scripts/day-test.mjs` checks its rules against the same edges as
  the contract's tests, without a network.
- **The contract on Stellar is this code.** On every push GitHub builds all three
  contracts and compares their SHA-256 with the ones on Testnet.
- **The page.** `web/page-test.mjs` presses its buttons with good and bad input, and
  GitHub rebuilds the pages and `web/live.js` from the sources on every push and
  compares them with the published ones.
- **An independent checker** that shares no code with the contract accepts
  the amounts read back from the ledger after the four runs with recorded state, for example
  `node check/check.mjs deployments/state/network30.json`. It reads our files; to
  compare them with Stellar, run the `ledger` command above. It shows $0 for the
  café, because Anna's $30 paid the last $40 afterwards.

## What it does not do

- Amounts, due dates and firm addresses are **public** on the ledger. A group
  that minds has to wait for confidential amounts.
- The contract knows that both sides confirmed an invoice, not that it is genuine
  or that the goods were delivered.
- It cannot force anybody to pay. It takes only money a debtor allowed it to take. Without
  that the debtor has to pay; the contract keeps the signed debt on record and does not
  let the debtor erase it.
- The contract can check that a clearing day has passed, not that somebody used it. If
  no program ran that day, the full bills are paid afterwards.
- A firm has one permission per token, so one calendar per token. A bill due after
  a day that comes only once is never paid by itself. The permission given with `approve`
  ends after at most half a year; the firm then signs again.
- If a debtor's money is not enough for two creditors, whoever is asked for first is paid.
- Either side can freeze an invoice by disputing it, and only that side can lift it.
  The contract has no judge and no time limit: the two firms have to agree.
- Permission covers every accepted invoice in that asset, also ones not yet due.
  Netting is final: dispute or revoke before it happens.
- On the agreed day anyone can settle first. The maximum is reached only if the best plan is.
- Whether netting legally discharges a debt depends on the country and on the
  contract between the firms. Insolvency of a member is not handled.
- No audit, no mainnet, no real users yet.

## Repository

| | |
|---|---|
| `contracts/loop` | the register and the netting, all the rules |
| `contracts/round` | optional helper: a group signs up with one signature each |
| `contracts/finish` | optional helper: circles cleared and the rest paid in one transaction |
| `scripts` | the program of the clearing day (`robot.mjs`, `day.mjs`), Testnet deployment and runs, the live rounds of the page |
| `web` | the pages, the solver, recorded results; `web/live.js` is a generated bundle with the Stellar JavaScript SDK |
| `check` | the independent checker and the planted bugs |
| `docs/INTERFACE.md` | functions, errors and data formats |

Apache-2.0. IBITI Labs.
