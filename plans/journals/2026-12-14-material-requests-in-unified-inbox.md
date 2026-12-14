---
title: Material requests in unified inbox
date: 2026-12-14
summary: Project material documents into Requests without waiting for a notification click
---

# Material requests in unified inbox

Material requests were absent from the unified inbox because it loaded WorkItems/workflows and selected domain projections, but not MATERIAL_REQUEST documents. Existing document permissions and notifications were already correct.

Added a paginated read-only document projection, Vietnamese queue labels, existing detail navigation, and workflow deduplication using an unfiltered authorized index when queue/search needs it. Independent review found the claimed-workflow edge case; the fix now has a browser regression.

Validation: frontend build passed with existing SignalR annotation warnings; focused browser suite 6/6, Compact CI 64/64; Prettier and diff checks passed. Old-code snapshot failed the missing-documents and pagination cases. New test initially used an incorrect ellipsis locator, then passed after correcting the selector.

Tests use real React components and intercepted API in Edge, not live SQL/SignalR E2E. Development has no material-request documents matching the screenshot. No database writes, backend changes, commits or pushes. Existing photo-only cleaning completion changes preserved. API 5081 and Vite 5173 reused and healthy. Report: plans/reports/fix-261214-1541-material-request-inbox.md. AgentWiki publish skipped.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
