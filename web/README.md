# IBITI Loop · Demo

Open **index.html** directly in a modern browser. Use RU in the header or open index.html#ru. No installation or wallet is needed. Keep live.js beside index.html. “Run it live on Stellar” creates four disposable Testnet accounts in the browser, signs synthetic invoices, submits the netting and retries it to demonstrate rejection. No real funds are used. “Replay netting” works offline and submits nothing.

## What to inspect

1. **Café.** Replay netting. Each accepted invoice falls by $970. The café still owes $30 to the print shop, which owes $10 to the courier. Open the Stellar Expert link to inspect the Testnet transaction. The snapshot precedes the two subsequent payments. Network fees are separate.
2. **Inspect rejected invoices.** The two Testnet links show a failed acceptance with the wrong amount and a failed second netting. The error codes are from the associated simulations. The unconfirmed invoice is a separate local Soroban test. The standalone page shows its saved output. The optional local server invokes the compiled test on demand.
3. **30 businesses.** Network is synthetic. Follow any of 42 sequential loops. One loop and 10 loops are separate synthetic Testnet examples. They have identical totals but different invoices.
4. **Net positions.** All receivables minus payables are unchanged. Export JSON to compare the original invoices, planned reductions and final amounts. No claims of real users, verification of commercial documents, legal discharge or production safety are made.

## Reproduce from web/ with Node.js 20+

    node generate.mjs
    node solver-test.mjs
    node test.mjs
    node ../check/test.mjs
    node ../check/check.mjs network30.json
    node build.mjs

The build inlines CSS, SVG, JS and the data into index.html. The offline archive includes a sibling check directory. In the full IBITI Loop repository, the following commands also compare recorded outputs when available.

    node compare.mjs ../target/loop-check
    node compare.mjs ../deployments/state
    node link-runs.mjs .. tx-proof.json

link-runs.mjs uses the Stellar SDK installed in ../scripts. It checks hashes, destinations, function names and success/failure against recorded getTransaction responses. To refresh them while still available, run node verify-rpc.mjs .. before linking. This reads public Testnet data only. Testnet resets and RPC retention can make old transactions unavailable.

## Synthetic solver

96 uneven invoices, 30 businesses, seed 20261226. F26 and F27 only pay, F28 and F29 only receive. Inputs are exact integer strings in demo dollars for a single asset. All obligations are due at the fixture timestamp and consents are active. Eligibility must be validated before solving. Do not mix in future maturities or different assets without evaluating the contract's pairwise consent and maturity rules.

The solver first computes maximum circulation by augmenting positive-gain residual cycles. Each forward unit earns 1 and each reverse unit costs 1. Its certificate includes a feasible flow and vertex potentials. For any balanced flow, adding p[u] - p[v] to each unit edge gain leaves its objective unchanged. Summing capacity times max(0, 1 + p[u] - p[v]) gives an upper bound. The witness flow attains it.

The contract chooses the smallest remaining invoice in each loop. The planner therefore looks for cycles whose entire reduction fits the remaining optimal flow. When none fits it falls back to greedy selection. The executed sum may be below the bound on other inputs. Each step closes at least one invoice. This fixture reaches $74,837 out of $139,528 in 42 loops. The remaining balance is $64,691. Four Testnet settlement batches (11, 11, 11, 9 loops) cost 0.0593969 test XLM in total, excluding setup. The fixture timestamp is 2026-12-26 08:00 UTC. The original run moved due dates back 20 days. The fixture now uses those effective dates directly. link-runs.mjs normalizes only the archived snapshot metadata.

## Optional native verification in the full Rust workspace

To keep the contract source unchanged, the web folder ships the Rust example as probe.rs. Place a copy at contracts/loop/examples/loop_web_probe.rs under the project root. From that root run

    cargo build --locked --example loop_web_probe
    node web/native.mjs
    node web/build.mjs

Set LOOP_WASM to the compiled WASM path before running native.mjs to replay the same test against the deployed build locally. For the interactive loopback server use

    node web/native.mjs target/debug/examples/loop_web_probe.exe --serve

On Linux or macOS omit .exe. Open http://127.0.0.1:4187/ and use Inspect rejected invoices, then Unconfirmed invoice. The local host mocks setup authorizations and runs settle with no extra authorizations. It never uses wallets. The saved Testnet evidence remains separate from this test.
