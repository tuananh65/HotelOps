---
title: Fix personal overview card layout
date: 2026-11-30
summary: Prevent long work-card headings from overlapping content
---

# Fix personal overview card layout

Fixed personal overview cards whose shared two-column metric grid squeezed long headings beside query-state content. Added scoped vertical work-card layout and responsive card widths without changing permissions, work filters, attendance, API or DB.
Browser regression failed before the fix at 1855px and passed after it at 1855/1280/768/375px with intercepted API fixtures and no business writes. Frontend build passed with two existing SignalR annotation warnings. Scoped formatting passed; global lint still flags six unchanged admin-email-related files. Existing Vite PID 24436 reused; no additional server left running. Commit/push requested by user; only scoped source, regression test and UX docs will be published.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
