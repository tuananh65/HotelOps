---
title: Vietnamese text validation and short reasons
date: 2026-12-10
summary: "Remove text minimum lengths, keep passwords, localize forms and update approved Development constraint"
---

# Vietnamese text validation and short reasons

Removed non-password minimum text lengths across Compact forms and backend validators. User confirmed password rules remain. Native form validation is Vietnamese, including setup-password route and dynamic required fields.

Independent review found stale custom validity when inspection FAIL becomes PASS. Added a failing regression, fixed constraint-change cleanup, then passed the extended browser test and 13 workflow/scheduling regressions. Full .NET build passed with zero warnings; tests 430 passed, 135 skipped. Final standard frontend build passed with two existing SignalR warnings.

SQL audit found CK_request_event_rejection_reason still required 10 characters. After explicit user approval, backed up Development with COPY_ONLY/CHECKSUM, verified restore, changed only this constraint to require nonblank text. SQL expression checks 7/7, metadata enabled/trusted, event rows unchanged. Production untouched. Runtime web5173/API5081 remains active. No commit/push/deploy.

Detailed evidence: plans/reports/integration-261210-1720-vietnamese-text-validation.md. Browser APIs intercepted; no authenticated business HTTP writes tested. AgentWiki publish skipped.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
