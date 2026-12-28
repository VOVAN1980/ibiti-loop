# IBITI Loop, for coding agents and judges

All commands start in the root of the repository. No secrets, no environment variables.

1. Install once: `npm --prefix scripts ci`. Node.js 22.12 or newer.
2. Start the demo: `node scripts/serve.mjs`, then open the printed address. The same page is
   online: https://vovan1980.github.io/ibiti-loop/
3. Read five recorded runs back from Stellar, 10 seconds: `node scripts/testnet.mjs ledger`.
   It ends with "All five runs on Stellar match the README."
4. Anna's story on Testnet, 30 seconds: `node scripts/testnet.mjs live`.
5. The agreed day, cleared and paid by a program of its own, eight cases, 3 minutes:
   `node scripts/testnet.mjs auto`. It ends with "All eight cases ended as they should."
6. The choices a visitor has on the page, five at once, a bit over a minute: `node scripts/testnet.mjs terms`.
   It ends with "All five choices ended as they should."
7. More runs: `many` (104 firms, the program stopped and started again), `group` (circles and
   leftovers in one transaction), `early` (the rule about due dates).
8. Tests: `cargo test` for the contracts, 2 to 3 minutes the first time, then 8, 50 and 5
   passed. `node scripts/day-test.mjs` for the program, `node web/page-test.mjs` for the page.

- Rules of the contract: `contracts/loop/src/lib.rs`. Formats and errors:
  `docs/INTERFACE.md`. Evidence with transaction links: `deployments/`.
- `web/index.html`, `web/network.html`, `web/receipt.html` and `web/live.js` are generated:
  `npm --prefix scripts run bundle`, then `node web/build.mjs`.
