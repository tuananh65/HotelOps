# Reset Development history

- Approved target: `meita / HotelOpsCompactWorkdayTestLocalDev_20261126` only.
- Approved outcome: clear all operational records, including open requests and shifts; reset inventory to zero.
- Preserve: identities, roles, memberships, sessions, invitations, master records, assets, shift definitions, templates and configuration. No application source, schema redesign, Production, Git operations or deployment.
- Rooms: remove current cleaning references and move to DIRTY with a new turnover; no fabricated inspection or readiness baseline.
- Backup: repository Backup-Workday.ps1, COPY_ONLY/CHECKSUM and RESTORE VERIFYONLY succeeded before trial.
- Execution: explicit table allowlist, exclusive transaction locks, keep FK/CHECK constraints enabled, temporarily suspend only enabled triggers on deleted tables, restore original trigger states before completion.
- Acceptance: rollback trial succeeds; all targeted tables empty except one new administrative audit; master/configuration SHA-256 snapshots preserved; room metadata preserved; constraints and triggers unchanged; stock zero; DBCC checks and API health succeed.
- Recovery: retain backup path and run report. Restore requires explicit approval because it overwrites subsequent data.

Status: COMPLETE. Rollback trial, apply, master preservation, DBCC and API health passed. Evidence: applied.json, verification.json, and ../reports/database-261129-2302-reset-development-history.md. Application build/tests and authenticated browser checks were not run (data-only operation).
