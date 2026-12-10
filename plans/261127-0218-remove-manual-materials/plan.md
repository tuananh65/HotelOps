> Superseded by ../261127-0244-simplified-materials/plan.md: consume actual replenishment at confirmation, not task start.

# Remove manual cleaning material verification

Outcome: all cleaning material consumption happens atomically at first start; completion requires valid photos and applicable recorded consumption, never manual room counting. Preserve shifts, kits, refill, returns, incidents, inspection and rework.

User decision 27/11/2026: old already-started work without valid automatic consumption may complete with photos; keep custody/reservations/ledger unchanged and mark separate reconciliation pending. Never fabricate USE, release stock, reset work or remove history.

Constraints: preserve existing changes and main branch per user instruction; no commit/push/schema changes. Back up before test/data mutations. Distinguish legacy through persisted START contract evidence, not merely absence of USE. New START records automatic-consumption contract; completion validates its ledger and fails closed if missing.

- [x] Trace actual work690: six RESERVED, no USE, old assessment zero; legacy Consume blocks completion.
- [x] Obtain legacy handling decision; frontend removal delegated/completed.
- [ ] Remove obsolete backend APIs/DTO/writers and integrate consumption contract/legacy audit.
- [ ] Check incident consumers and remove only obsolete manual-verification dependency.
- [ ] Back up isolated fixtures; run T01–T15 focused SQL/API/browser checks, record limits honestly.
- [ ] Independent review, solution/frontend builds/tests, docs/report, restart app and cleanup test processes.

Evidence reports in ../reports/, prefixed 261127-0211 or 261127-0218. Current main API38480/5081 and frontend24308/5173 reused until build requires restart.
