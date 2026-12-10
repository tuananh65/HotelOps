# Housekeeping overtime and material integration

Implemented the user's no-approval overtime decision with OM/supervisor notification, manual HK end, delayed returns, full-request refill and reusable incident remediation. AgentKit cook/review workflow and scoped subagents were used; no branch/commit/push/deploy.

Independent review exposed a staff-versus-room custody destination mismatch. Fixed UI destination, own-scope staff permission and exclusion of incident stock from normal collection. Incomplete initial kits retain SHORT even after selected-item refill; ordinary refill demand remains warehouse-confirmed rather than an invented hard ceiling.

Default build was blocked by running API file locks; isolated build passed. Backend 260 passed /19 SQL tests skipped; focused frontend 12 passed and production build passed. Broad frontend router tests repeatedly timed out outside this feature; stopped their process tree and retained logs. No live SQL/API verification or API restart is claimed.

Next verification: isolated SQL fixture plus multi-role UI exercise through schedule expiry, warehouse remediation, supervisor handover and delayed returns. Durable product rules are in docs/ui/compact-ux.md; this entry is historical. AgentKit CLI unavailable on PATH, so journal saved directly. AgentWiki publish skipped.
