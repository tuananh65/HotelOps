---
title: Room supply requests and warehouse confirmation
date: 2026-11-30
summary: Implemented and verified room supply request workflow on feature branch
---

# Room supply requests and warehouse confirmation

Implemented separate room supply request mode with branch catalog, multi-select quantities, storekeeper notifications and stock posting on confirmation. Preserved historical loss reporting. No schema or production data changes, no git publication.
Validation: final .NET build zero warnings/errors; default suite 328 pass/32 skip; dedicated real SQL service test one pass with complete fixture rollback; compact frontend 30 pass plus six form tests; frontend build pass with existing SignalR annotation warnings.
Independent review fixed capability permissions. Simplifier retained existing implementation. HTTP/browser end-to-end and concurrent-client checks remain unverified. See plans/reports/implementation-261201-room-material-request.md.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
