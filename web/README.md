# The pages

- **`index.html`**, Anna's story. One button runs it live on Stellar Testnet:
  throwaway accounts, three bills, the netting, the last two payments and a cheat
  that is refused. The link below the button plays our recorded run without
  sending anything; its receipts are real too.
  Below it `phone.js` draws Anna's phone, where every tap is a signature. With
  `?wallet` in the address the visitor's own Varial wallet can sign instead; we have
  tried that only with a simulated one. Then the visitor types in their own bills, up to eight between ten people
  (`own.js` finds the circles and orders the last payments, `play.js` draws them),
  and tries the rule about due dates. Names are never sent: Stellar gets the amounts and new test accounts.
- **`network.html`**, thirty companies. It shows recorded Testnet runs and sends
  nothing. The page finds the circles again in the browser and stops with an error
  if its amounts differ from the recorded ones.

- **`receipt.html`**, one transaction or account in plain words. The browser reads it
  from `horizon-testnet.stellar.org`; the page adds nothing from our files except the
  addresses of our contracts. We made it because StellarExpert answers "not found"
  when it is too busy.

All work in English and Russian and need no server: open them directly, with
`live.js` beside them. They are generated, so edit the parts and build again:

    node web/build.mjs                  story.*, own.js, phone.js, what.js, group.js, month.js, play.js -> index.html, template.html and ui.js -> network.html,
                                        receipt.template.html and receipt.js -> receipt.html
    npm --prefix scripts run bundle     scripts/live.mjs -> live.js

A number appears in the story only after it was read back from the ledger. If a
balance is not the expected one, the page stops and says so.

## Checks

    node web/test.mjs            amounts and refusals of the page's own calculation
    node web/solver-test.mjs     the solver never exceeds the maximum and never breaks a rule
    node web/own-test.mjs        the visitor's own bills: circles, mistakes, 500 random groups
    node web/page-test.mjs       presses every button of the story page with good and bad input
    node web/sixty.mjs           how close it comes to the maximum on 60 other networks
    node web/generate.mjs        writes network30.json again, always the same

`link-runs.mjs <project> <tx-proof.json>` built `ledger.json` from our deployment runs and checks hashes, destinations, function
names and success or failure against recorded RPC answers in `tx-proof.json`.
`verify-rpc.mjs` downloads those answers while the network still has them.

A receipt reads the transaction from Horizon and the reason of a refusal, or the amount that
came off the bills, from Stellar's RPC server. That server forgets after seven days. For the
transactions linked in the main README `save-answers.mjs` has saved its answers in
`deployments/runs/answers.json`; the receipt then says that it shows our copy.

## The network of thirty

96 uneven invoices, seed 20261226. F26 and F27 only pay, F28 and F29 only
receive. All invoices are due and all permissions are active.

The solver first computes the maximum circulation: a unit of debt can disappear
only if it lies on a circle. It proves its answer with a certificate, a flow and
a price for every firm whose bound the flow reaches. The contract always takes
the smallest open amount off a loop, so the solver then looks for loops whose
whole reduction fits into that flow, and falls back to the best loop it finds.
Here it reaches the maximum, $74,837 of $139,528, in 42 loops and four
transactions. In the original run the due dates were moved back 20 days, the file
contains the moved dates.

`native.mjs` replays the 42 loops on the contract itself without a network. Copy
`probe.rs` to `contracts/loop/examples/loop_web_probe.rs`, then:

    cargo build --locked --example loop_web_probe
    node web/native.mjs
