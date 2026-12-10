# Acceptance consumption and automatic end-of-shift return

Outcome: deduct the full consumable room norm (per-guest quantity times maximum capacity) once when staff accepts cleaning or START implicitly accepts. Completion never deducts again. Started work and its photos may continue after scheduled expiry. At expiry return remaining custody through canonical stock/batch accounting and cancel unfulfilled refill requests. No manual shift start, material verification, legacy reconciliation or physical receipt confirmation.

Latest explicit user decision at 09:35 supersedes the earlier completion-time deduction and proposed physical receipt workflow. Preserve valid historical USE and resolve already accepted legacy work from real current custody before returning leftovers. No fabricated consumption, negative stock or rewriting historical transactions. No schema/entity/migration changes, branches, commit, push or deployment.

- [x] Inspect requirements, schema, services and prior data; use AgentKit and delegated ownership.
- [x] Consume at ACCEPT/implicit START; completion reads posted evidence; preserve legacy immutable history.
- [x] Restore atomic automatic RETURN, refill cancellation, reusable state preservation.
- [x] Integrate bounded overtime permission and frontend capability/copy.
- [x] Verify final build/tests plus isolated SQL/API/browser: shortages, retries, refill, expiry, overtime and legacy recovery.
- [x] Independent review, resolve findings, update documentation and evidence.
- [x] Back up main database, restart authorized local application and verify final actual state.

Evidence: ../reports/context-261127-0935-accept-and-return.md; ../reports/tests-261127-0935-acceptance.md; ../reports/backend-261127-0935-automatic-return.md; ../reports/frontend-261127-0935-acceptance.md. Main API remains previous build on 5081; frontend5173. Isolated API5082 is being rebuilt against reset Norm clone. No main business mutations in this implementation yet.

Final: direct storekeeper confirmation supersedes OM approval for midshift refills. Completed and verified; report ../reports/implementation-261127-0955-material-lifecycle.md. Main API28288/5081 and Vite24308/5173 retained; clone API stopped and sessions revoked.
