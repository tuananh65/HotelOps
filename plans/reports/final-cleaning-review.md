# Independent BF-03 / photo review

Status: DONE_WITH_CONCERNS

## P1 — One stale supply unit can block all authenticated compact APIs

Location: `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs:58-64`; propagation: `ShiftExpiryService.cs:16,62` and `Security/ShiftCommandFilter.cs:17-18`.

The initial-kit preflight only checks warehouse availability and stock quantity. It does not check that each snapshot unit still matches the item base unit. `DocumentService.Supplies.cs:36` rejects that mismatch later, inside the single transaction synchronizing all branches. The exception aborts the authenticated request before its controller runs, and rolls back all shift starts/ends from that synchronization.

Reachable sequence through existing services: configure a new group-A consumable; before its first stock document, change its base unit through CatalogService (lines 126-130 allow this while no document lines exist); receive sufficient stock using the new unit; allow a planned housekeeping shift to become current. SupplyConfiguration retains the old unit. Allocation snapshots it, quantity preflight succeeds, posting throws `SUPPLY_ITEM_OR_UNIT_UNAVAILABLE`. Every authenticated compact request repeats this global failure until the shift window ends or data is repaired externally. The configuration editor itself cannot repair it because the same filter runs first.

Recommended correction: include item availability/base-unit compatibility in the all-or-none preflight, recording a SHORT allocation with an actionable reason and issuing nothing when configuration is unusable. Keep attendance and unrelated branches operable; never silently skip a required kit component or partially issue it.

## Inspected invariants

- Atomic uses Serializable isolation and nested calls reuse the outer transaction; start consumption and work transition therefore roll back together.
- Consumed reservations prevent a second full consumption; REWORK bypasses consumption.
- Photo completion checks active accepted assignee, branch/work/room binding, assignment and START event, file hash and image decoding.
- Submitted attachment IDs are stored in COMPLETE snapshots and invalidation checks those snapshots.
- Maintenance checklist gates remain conditional on non-cleaning work.

## Validation / limits

Read-only source review; no production data changed. No Git diff available in this workspace, so this is current-source review rather than verified diff attribution. Did not duplicate the current-shift assignment or legacy finish findings assigned to the other reviewer. Build/tests/API/SQL reproduction: Not Run (independent review only). No JavaScript module changed, so node --check is not applicable. Only this report was written.

Unresolved questions: none.
