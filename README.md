# IBITI Loop

An automated system in which companies settle what they owe each other, on the Stellar
blockchain.

**$2,910 cleared through netting. $0 transferred.**

**[Try it live](https://vovan1980.github.io/ibiti-loop/)**, no wallet needed ·
**[Watch the story](https://youtu.be/nGL2Fr_Vu2w)**, 3 minutes

[![Anna on the phone with a final notice for $1,000: waiting for herself?!](docs/cover.jpg)](https://youtu.be/nGL2Fr_Vu2w)

Anna's café owes Jessica's print shop $1,000. Anna has only $30.
John, the courier, owes Anna $970, but he waits for $980 from Jessica.
And Jessica waits for Anna. *Anna is waiting for herself.*

IBITI Loop nets $970 from each of the three invoices in one Stellar transaction.
Now Anna owes $30, and she has $30. She pays Jessica, and Jessica passes $10 of it on
to John. All obligations are settled: $2,950 with Anna's $30 and no loan.

**What is new:** one permission is enough, because the contract itself enforces its limits. It rejects
netting on [any day but the agreed one](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f822e0e63090f6ebb1af6cc437970358d59eab4c0e3bbfa1fdf0da06dd5ee98a), and it rejects netting
[money due today against a debt due later](https://vovan1980.github.io/ibiti-loop/receipt.html#en/4dc84f7f36baf38146377b72380c8012fcc1f0133c45837f34ea5e9b02435c7d)
beyond the terms the creditor approved.

**Who is it for?** Groups of businesses that trade with each other regularly.

**What do they gain?** The debtor: a much smaller obligation, without a loan. The
creditor: no more waiting for somebody else to pay first. The organiser of the group: less cash
needed to settle the same obligations. Stellar: businesses whose invoices and payments are
processed on its network.

**Two terms.** *Netting* (also: clearing): every invoice in a cycle of obligations is reduced by the same
amount, and no funds move between participants. If the firms agreed on
clearing days, it happens only on those days. *Payment*:
funds move from the debtor's wallet to the creditor's. It is possible on any day, also earlier.

**Why Stellar?** Stellar maintains a shared, verifiable record of confirmed invoices. Soroban
smart contracts enforce signatures, amounts, due dates and permissions, execute netting, and
make every settlement independently verifiable.

**The same three invoices, two ways**

| | Every invoice paid in full, one by one | With IBITI Loop |
|---|---|---|
| Obligations | $2,950 | $2,950 |
| Starting funds needed | $1,000 | $30, which Anna has |
| Cleared through netting | $0 | $2,910 |
| Transfers between participants | $2,950 | $40: $30 from Anna, then $10 of it from Jessica |

The first column of figures is the best of all six possible orders, with received money used again, no
loans and no part payments: `node web/cash.mjs`. Part payments would change it. Network
fees are separate. This is one example, not a promise for every group.

## Check it in five minutes

| | What you do | What you see |
|---|---|---|
| 30 s | Open the [live page](https://vovan1980.github.io/ibiti-loop/), press "Run it live on Stellar" | every step with a receipt, the last one "Refused" with the reason |
| 1 min each | [The calendar](https://vovan1980.github.io/ibiti-loop/#en/month), choose Anna's funds and limit | with $30 and a limit of $100 everything is paid; with $0 or a lower limit the netting still works, the payment is refused, and the debts of $30 and $10 stay visible |
| 25 s each | [Due dates](https://vovan1980.github.io/ibiti-loop/#en/dates), without and with Jessica's permission | the same request: refused, then accepted |
| 1 min | [30 businesses](https://vovan1980.github.io/ibiti-loop/network.html#en), a recorded run | $74,837 cleared in four transactions, each with its receipt |
| up to 1 min | `npm --prefix scripts ci` | needed once for the commands below, Node.js 22.12 or newer |
| 10 s | `node scripts/testnet.mjs ledger` | reads five recorded runs back from Stellar: "All five runs on Stellar match the README." |
| 3 min | `node scripts/testnet.mjs auto` | new test firms; the scheduler nets and pays without a browser: "All eight cases ended as they should." |

The first rows, on the page, take about five minutes; the last three are for the command line.
Testnet is a public network and busy at times: if a command stops with an error of the network,
run it again. `node scripts/serve.mjs` takes the next port if 4180 is busy.

With Rust there is also `cargo test`: 2 to 3 minutes for the first build, then 8, 50 and 5 passed.

## Try it

**Open [vovan1980.github.io/ibiti-loop](https://vovan1980.github.io/ibiti-loop/)
and press "Run it live on Stellar".** No wallet, nothing to install. In about 30
seconds you see the story happen on Stellar Testnet, with a receipt for every payment and every refusal:

1. Anna, Jessica and John get new test accounts.
2. Their three invoices are registered. Each signs once.
3. Netting: each invoice is reduced by $970, all at once. No funds move between them.
4. Anna pays Jessica the $30 she has.
5. Jessica passes $10 of it on to John. All obligations are settled.
6. The same netting request is sent again. **Refused.**

Four more things to try on the same page:

- **Automatic settlement.** Anna, Jessica and John confirm their invoices and agree on
  12 January as the clearing day. A calendar runs, two seconds a day. A netting request
  before that day: **refused.** On the 12th the scheduler executes netting, on the 13th it pays
  the remaining balances from their own wallets, within the limit of $100 they approved
  beforehand. What Jessica owes John in summer stays.
- **Anna's test wallet.** You are Anna. Confirm your invoices, confirm netting, pay Jessica
  $30: three taps, three real signatures on Testnet. It is a demonstration
  wallet drawn by the page. Its key is made in your browser for one round.
- **Your own invoices.** Type in who owes whom and how much, or paste three columns
  from a spreadsheet. The system finds the cycles of obligations and the maximum netting
  amount. Then one transaction nets all cycles and pays the remaining balances. In
  the example a baker, a farmer and a mechanic owe each other $1,000. Netting clears $900,
  and the mechanic pays the last $100, in about 20 seconds.
  This runs with test funds: no real money moves and no real debt is paid.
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
| Somebody calls the contract before the agreed day: **refused**, error 18 | [f822e0e6](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f822e0e63090f6ebb1af6cc437970358d59eab4c0e3bbfa1fdf0da06dd5ee98a) |
| The agreed day comes: the program clears the circle, nobody presses anything | [5807c626](https://vovan1980.github.io/ibiti-loop/receipt.html#en/5807c62639142f9e528ea82e33d36bd321a67aff12f2a3c508d584e533f3bc78) |
| The day after: the program pays the rest, as the firms allowed beforehand | [cf34970c](https://vovan1980.github.io/ibiti-loop/receipt.html#en/cf34970c904acb42198a5d9ca7497b9f3a2c8b1e7ac47a026875f73a421247a7) |
| My money today against a debt due in half a year: **refused**, error 14 | [4dc84f7f](https://vovan1980.github.io/ibiti-loop/receipt.html#en/4dc84f7f36baf38146377b72380c8012fcc1f0133c45837f34ea5e9b02435c7d) |
| Jessica tries to wipe out her own debt: **refused**, only the creditor may | [c062233a](https://vovan1980.github.io/ibiti-loop/receipt.html#en/c062233aa2c3b048bda6bfa895632735a4ba295489536417f8e45dd5550226a3) |

Each link opens a receipt in plain words: "Successful" or "Refused", and how much
money moved. Your browser reads it from Stellar's own server, not from us, and the
receipt links to three independent explorers. Stellar's server forgets the reason and the netted
amount after a week; then the receipt shows our saved copy of its answer and says so.

The story and the firms are invented, the document hashes are random, and the
dollars are our own test token. The transactions are real. Built for Stellar
Hacks: Full Orbit; all our code was written from 26 December 2026 on, and the
first version of the contract was [created on Stellar](https://vovan1980.github.io/ibiti-loop/receipt.html#en/edb8a899d32862d55adf48b56eed7840b1384e37e31eadbed90f03a8d6a69242)
that evening.

## Who it is for

**Who brings the firms together:** the organiser of a cooperative or a supplier
network. The members already buy from each other. They agree on a clearing day,
for example once a month, and put in their bills whenever they come. On that day
the scheduler nets the cycles of obligations, before anyone looks for cash.

**The idea works in real life.** In Slovenia a state office has done this for companies
since the early 1990s. In 2025 about 1,000 firms a month sent in their bills, and
about 58 million euros of debt was cleared: the sum of the
[12 monthly reports of AJPES](https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf),
2 to 3% of all the debt reported. The law makes some firms take part. But in every month of
2025 between 30% and 38% of the reported debt came in voluntarily, and more than half of the
firms (55 to 61%) got at least part of their debts cleared. In a simulation on real invoices of the Sardex
network in Sardinia, netting cut net internal debt by about 25%
([Fleischman, Dini, Littera 2020](https://www.mdpi.com/1911-8074/13/12/295)).
IBITI Loop is for groups that have no such office.

**The need is common.** 52% of EU companies reported problems from late payments
in 2025 ([EU Payment Observatory](https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf)).

**What it costs.** By the prices measured below, a group of 30 firms with 96 bills a month
pays about $3 a month: $2.06 to register the invoices, less than a cent to net them, about
$0.80 for the rent of the contracts. Payments of what is left and a computer for the program
come on top. The contract takes no fee.

**Who pays for it?** Our assumption, not tested yet: the organiser, because the members need
less cash and have a reason to stay. No real group has tried this so far, and we have not
interviewed any. The next step is a small pilot, a plan so far: three to five firms that already trade
with each other, their past invoices without names, the result compared with how they really paid.

## Your terms: funds, limit, permission, due date

In the calendar the visitor decides what Anna has ($30 or $0) and how much the contract may
pay for her by itself ($100, $20 or nothing). With John and Jessica the visitor decides
whether she lets her money be netted with a debt due later. Nothing is topped up in secret:
the page reads the wallets back from Stellar before the netting and at the end, and the open
invoices after every payment, and stops if a sum is not what was chosen. Recorded with
`node scripts/testnet.mjs terms`, a bit over a minute:

| Choice | Starting funds | Netting | Payment on the day after | Left |
|---|---|---|---|---|
| As planned: limit $100 | Anna $30 | $2,910 [51014152](https://vovan1980.github.io/ibiti-loop/receipt.html#en/51014152dd4c2706b5d5eac62b760bbe9021c365ae475975184396bcf4b2ec32) | $30 and $10 paid [bb041e8c](https://vovan1980.github.io/ibiti-loop/receipt.html#en/bb041e8c4f0c607f88f2589a226e68eb424dacc07d1f2969aa7f6c44491a9e65) | $0 |
| Anna has no money | $0 | $2,910 [e7e554fe](https://vovan1980.github.io/ibiti-loop/receipt.html#en/e7e554fe1aee2fb0da269d86aeb2d93ab92a50ade85db7dfce59399228fa5329) | **refused**, not enough funds [92842d03](https://vovan1980.github.io/ibiti-loop/receipt.html#en/92842d03c86b1733464377589d0be11b6625cd4bec7699fdf18b0416f6208b1e) | $30 and $10 stay debts |
| Anna allows only $20 | Anna $30 | $2,910 [83c49040](https://vovan1980.github.io/ibiti-loop/receipt.html#en/83c49040bd938a1ae730d51f8a5b25cb5fab5884a5a308bb2e4c97d372eddfe5) | **refused**, above the limit [5c62f283](https://vovan1980.github.io/ibiti-loop/receipt.html#en/5c62f283199c8983305eb7a6530433737c7d5bd17d391ba8cd6f5a48a7a9803a) | $30 and $10 stay debts, Anna keeps her $30 |
| Anna allows nothing | Anna $30 | $2,910 [a0be3ca9](https://vovan1980.github.io/ibiti-loop/receipt.html#en/a0be3ca9b5a576ef458c2abe797ef247154deb6bb0aab8ef80f4643878772826) | **refused**, no permission [ce36eba3](https://vovan1980.github.io/ibiti-loop/receipt.html#en/ce36eba3b893754e81fe95200b65428d787a1a61934b99f350f35a52f51e381f) | $30 and $10 stay debts, Anna keeps her $30 |
| Jessica accepts a debt due up to 200 days later [6578d3b6](https://vovan1980.github.io/ibiti-loop/receipt.html#en/6578d3b67fd0ad8637eb1fb4fba8115dc26f001100879f36a7e18df90847890c) | John $500 | both $500 [e5d351d4](https://vovan1980.github.io/ibiti-loop/receipt.html#en/e5d351d4b727247af25381927b0a99f22ef87bf458c5f58db088e949e234a1bc) | none | $0; John keeps his $500 |

The debts that stay can be paid on any day.

## The clearing day, without a button

The scheduler is the program `scripts/robot.mjs`.

1. **Once:** each firm signs one permission: until when, on which days, and how much
   time it may lose. If it wants its leftovers paid by themselves, it also allows the
   contract to take up to a limit from its wallet, with the token's own `approve`.
2. **Every day:** bills come in, each with its own date. Both sides confirm.
3. **On the agreed day** `scripts/robot.mjs` finds the cycles of obligations that are
   due and nets them. **After it** the program pays the remaining balances, from the debtor's
   own wallet to the creditor.

The program is a process of its own: no page, no key of a firm, no rights. It finds
the groups and their bills on Stellar. **Neither the program nor anybody else can break the terms:**
the contract itself checks the day, so a direct call on any other day is refused.
It pays a bill only when it is due, after one whole clearing day, only to the
creditor both sides confirmed, and only within the limit. Too little money? Then the
debt stays. One `revoke` stops everything.

```sh
npm --prefix scripts ci                 # once
node scripts/testnet.mjs auto           # eight cases in three minutes, the program as a second process
node scripts/testnet.mjs many           # 104 firms with one currency; the program is stopped and started again
node scripts/robot.mjs --only C...      # serves one group, named by its token, until you stop it
```

Without `--only` the program serves every group on the contract. There it meets the test groups
of all earlier runs. Many of their wallets are empty on purpose, so it prints "cannot pay, the
debt stays" for them. That is the right answer, not a fault. `--seconds 120` stops the work after
two minutes; then it writes down who still owes whom in every group, which takes another two
to three minutes.

The contract is shared. If another copy without `--only` is running, here or elsewhere, it may
clear a test circle first, and `auto` or `many` can then stop with a mismatch. Stop your copy
and run the command again.

These cases use other test firms and other sums than Anna's story: invoices of $300, $39 and
$50. In the first case $117 is netted and $272 paid afterwards.

| Case | What happened | Receipt |
|---|---|---|
| The day comes: $300, $39 and $50 owed in a circle | $39 off each, then the program pays the $11 and $261 that are left. $3,000 due next summer is not touched | [5807c626](https://vovan1980.github.io/ibiti-loop/receipt.html#en/5807c62639142f9e528ea82e33d36bd321a67aff12f2a3c508d584e533f3bc78), [cf34970c](https://vovan1980.github.io/ibiti-loop/receipt.html#en/cf34970c904acb42198a5d9ca7497b9f3a2c8b1e7ac47a026875f73a421247a7) |
| Before the day | refused, error 18 | [f822e0e6](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f822e0e63090f6ebb1af6cc437970358d59eab4c0e3bbfa1fdf0da06dd5ee98a) |
| No circle | nothing cleared; both bills paid after the day | [470a2b14](https://vovan1980.github.io/ibiti-loop/receipt.html#en/470a2b146377f40458a4b3eef3f1d6051331b4de278e1049e51bbb6d6468ca43) |
| One firm took its permission back | refused, error 13, the debts stay | [65a24a96](https://vovan1980.github.io/ibiti-loop/receipt.html#en/65a24a968afe3b1c420af44cc754e9935d58e6486d130962af208983b40a2018) |
| A bill changed after the plan was made | old plan refused, error 1; a new plan clears the smaller amount | [63e00141](https://vovan1980.github.io/ibiti-loop/receipt.html#en/63e00141f923609512beaaacfa0f6a9d58059333dbd907743cf4b0a652d1e00f), [0b406433](https://vovan1980.github.io/ibiti-loop/receipt.html#en/0b406433d9efcab2b180aec2ec7278d9c7b66d9d5ec049579af06f4a4613c5f4) |
| Not enough money for the rest | the circle is cleared, the rest stays a debt | [78f17338](https://vovan1980.github.io/ibiti-loop/receipt.html#en/78f17338dae38ef65086aafc6723b4b4d07f1ad2ee66bcfbd145c6830a74ce24) |
| The same circle again, and a second start of the program | refused, error 5; the program finds nothing to do | [7fba52fa](https://vovan1980.github.io/ibiti-loop/receipt.html#en/7fba52fad706e56e1f9b753235dc6696b4142144b45e66553b8538a82014ab31) |
| No browser | the program ran as a process of its own in all of these | `deployments/runs/auto.json` |
| Stopped before the day and started again, 104 firms in 8 independent circles with one currency | it goes on from its memory file: all 8 circles cleared in 2 transactions, $6,604 of debt | [dd43eded](https://vovan1980.github.io/ibiti-loop/receipt.html#en/dd43eded17260496d00596075c4cb9d959766698543a331148ee73d8c7b2d3fb), [f985726a](https://vovan1980.github.io/ibiti-loop/receipt.html#en/f985726ab88ab05cfd4b0b4940e61e28f669035311892af5155f8b2a58213eb2) |

**Working for a long time.** What the program knows is kept in `target/robot/memory.json`,
so it can be stopped and started whenever you like. Keep that file: Stellar's servers forget
events after seven days, and without the file the program finds only the bills of the last
week. It also adds up the bills it knows and compares them with the totals the contract
keeps for every firm. If a bill is missing, it says so. Several copies may work at once, each
with a memory file of its own: whoever is first does the work, the contract refuses the rest.
One copy serves its groups one after another, those without trouble first.

**Many firms.** Circles are planned separately for every cluster of firms that owe each
other, so groups that share a currency do not get in each other's way. For every cluster the
program computes the mathematical maximum and gets close to it. It never puts more circles
into one transaction than Stellar allows. One circle can have at most 32 bills, that is a
limit of the contract. The biggest run on Testnet so far is this one with 104 firms.

**Not there yet:** a server that runs the program round the clock, a screen where firms
join a group, real money, accounting software. The scheduler nets only bills that are already
due; it does not yet use a permission for later due dates, which the contract and the due-dates
demo do. It is a tested, automated prototype.

## What is new here

Netting is an old idea, and other teams build it on Stellar too. We read the
public code of six of them on 27 December 2026. Tobin, SettleZK and NetSettle also work on
netting on Stellar; we have not compared them. Cycles Protocol works on it outside Stellar.

| | Who agrees to a settlement | Due dates | What it does that we do not |
|---|---|---|---|
| [Clearing](https://github.com/ometere123/clearing) | every affected party signs each plan | stored; bills overdue or due soon get more weight in the plan | the contract enforces each firm's cash limits |
| [OneStroke](https://github.com/FredericAtlan/onestroke) | members join once; the debtor signs each debt | a debt can be settled before it is due | leftovers are paid from deposits, so nobody signs then; loans and a guarantee fund |
| [NetCircle](https://github.com/Fatihmaull/bridgehack) | every participant consents to each cycle | only bills with the same period label are netted together | an admin decides disputes; deposits go back if one firm does not pay |
| [Nodus](https://github.com/mansep12/nodus) | every party signs each settlement | stored, not checked when settling | an app where firms sign with a passkey; a separate key for the accountant |
| [KLIRING](https://github.com/unuserv01-lab/kliring) | each firm signs a grant for one fixed set of invoices | none | programs compete and the contract keeps the best plan; each firm caps its amount |
| [SetOff](https://github.com/SetOff-Org/setoff-contracts) | the operator admits the members, who then record what they owe | none; one time window for the whole group, and anyone may settle it once it is overdue | every net debt is covered by a deposit, so a settlement cannot fail |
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
3. **Netting first, money second.** Each firm sets its own clearing days, an end date and a
   limit. The contract takes a payment only when a whole clearing day has passed with the bill
   and the permission in place, so a debt already due when that day begins first
   has its chance to go away without money.
   We found this in none of the six. The payment itself uses the ordinary allowance of a
   Stellar token.

## Why a ledger, and why Stellar

Netting has traditionally needed an operator whom all firms trust with their
books and with the power to change them. Here a program does the work, and
the rules are enforced by a contract that every member can check:

- **The caller cannot change the numbers.** Anyone may submit a loop, but only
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

```mermaid
flowchart LR
  A[Both firms sign the invoice,<br>each firm signs its terms] --> B[(Register in Soroban<br>contracts/loop)]
  B --> C[Scheduler finds cycles<br>scripts/robot.mjs, day.mjs<br>web/solver.js]
  C --> D{Contract checks day, due dates,<br>permissions, amounts}
  D -- yes --> E[Netting, no transfers]
  D -- no --> F[Refused, nothing changes]
  E --> G[After the day: the rest is paid from<br>wallet to wallet, within the limit]
  G --> H[Receipt from Stellar]
  F --> H
```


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

Transfers between participants for netting: $0 in every row. The remaining balance is still payable by each firm. In the last row the $74,837
cleared is the mathematical maximum for reducing existing invoices without
creating new debts. The networks are synthetic, and all their invoices were
already due.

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
npm --prefix scripts ci
node scripts/testnet.mjs live      # Anna's story, 30 seconds
node scripts/testnet.mjs group     # five bills of four firms: circles and leftovers in one transaction
node scripts/testnet.mjs auto      # the agreed day: eight cases, the program clears and pays, three minutes
node scripts/testnet.mjs terms     # the visitor's choices: no money, low limit, no permission, a later due date
node scripts/testnet.mjs early     # our own rule about due dates: refused, then allowed by the one who waits
node scripts/testnet.mjs cafe      # Anna's story with two rejected requests, about a minute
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
- **The program.** `node scripts/day-test.mjs`, 27 tests that need the install above but no
  network: the same edges as
  in the contract's tests, a restart after nine days, a server that lags behind, a file that
  cannot be saved, two copies at once, circles too big for one transaction.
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
- The program is written for Testnet: it gets the money for its fees from the test faucet.
  Without `--only` it serves every group on the contract, so strangers could keep it busy.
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
| `web` | the pages, the solver, recorded results; `web/live.js` is a generated bundle with the Stellar JavaScript SDK, the licences of the libraries in it are in `web/THIRD-PARTY.txt` |
| `check` | the independent checker and the planted bugs |
| `docs/INTERFACE.md` | functions, errors and data formats |

Apache-2.0. IBITI Labs.
