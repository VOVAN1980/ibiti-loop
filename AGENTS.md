# IBITI Loop, for coding agents and judges

All commands start in the root of the repository.

- Start the demo: `node scripts/serve.mjs`, then open the printed address.
- Test the contracts: `cargo test`.
- Run a live round on Testnet: `npm --prefix scripts install`, then
  `node scripts/testnet.mjs live`. Circles and leftovers in one
  transaction: `node scripts/testnet.mjs group`. The rule about due dates:
  `node scripts/testnet.mjs early`. Five of our recorded runs, read back from Stellar:
  `node scripts/testnet.mjs ledger`.
- Rules of the contract: `contracts/loop/src/lib.rs`. Formats and errors:
  `docs/INTERFACE.md`. Evidence with transaction links: `deployments/`.
- `web/index.html`, `web/network.html`, `web/receipt.html` and `web/live.js` are generated: `node web/build.mjs` and
  `npm --prefix scripts run bundle`.
