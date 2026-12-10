# Independent final materials review

Status: DONE_WITH_CONCERNS

## Blocking findings

1. **P1 — UI cannot collect room reusable items into staff custody.** `frontend/src/compact/reusable-inventory.tsx:65-66` always sends `userId=null` and `roomId=work.roomId` in work context, including IN_USE -> DIRTY/DAMAGED. The new server condition `src/HotelOps.Api/Compact/Services/ReusableInventoryService.cs:75` requires `userId=actor.Id`, `roomId=null`, `warehouseId=null` for these moves. Therefore the displayed collection actions always fail with CUSTODY_OWNER_REQUIRED, both in shift and overtime. Set destination according to transition: collection belongs to current staff; delivery IN_USE belongs to work room. Keep server ownership guard.

2. **P1 — SHORT initial kits can be converted to OPEN by issuing an arbitrary subset.** `src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs:19-25` accepts any subset of snapshot items. `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs:127-159` only compares issued lines against that request and unconditionally sets allocation OPEN. Reproduction: initial kit has consumable A and reusable B, B unavailable, initial allocation SHORT with nothing issued. Request A alone; store issues A; allocation becomes OPEN while B remains absent. This bypasses full-kit-or-none. Recovery of SHORT initial allocation must validate and issue the complete original kit, or reject a partial recovery request.

3. **P2 — Refill quantities have no demand ceiling.** `src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs:19-25` checks positive integer quantities, snapshot membership and one unfinished request only. `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs:132-148` checks exact requested quantities and warehouse availability, but never remaining need or existing holding versus target. Staff can request arbitrarily large quantities for a configured item and repeat after FULFILLED, with each accepted by store. This does not implement the explicit acceptance item preventing refill beyond need. Define/reuse the accepted demand calculation and check it under the supply lock at issue time; do not invent a new numeric cap.

## Validation / limits

Read-only review of current source; no product files changed. Reviewed continuation/filter, handover, reusable incidents and accounting movements, shift closure, refill paths and reusable UI. Parent is concurrently editing UI continuation markers and documentation; review findings concern the source read during this pass.

`node --check frontend/tests/compact-v10-flows.mjs`: passed. This checks script syntax only, not browser behavior. Build/test/API/database runtime checks not run in this independent review; parent owns integrated verification. No SQL writes performed.

No overtime approval flow found in the reviewed new shift path; expiry reports to OM and supervisor, HK attendance remains WORKING until manual end.

Unresolved question: accepted precise refill-demand formula is not in the short plan; implementation needs the original accepted requirement rather than an arbitrary limit.
