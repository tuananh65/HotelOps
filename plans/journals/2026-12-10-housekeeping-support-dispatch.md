---
title: Housekeeping support dispatch
date: 2026-12-10
summary: "Verified single-support eligibility, local defaults and overlap dispatch"
---

# Housekeeping support dispatch

## Outcome
Implemented default floor-owner cleaning dispatch, explicit cross-floor support, and overlap selection. Helpers must be idle or have exactly one started local job. One unfinished support assignment blocks further support globally. Existing 20/25/30-minute estimates and shift-end-minus-10-minute cutoff remain.

## Verification
Solution build passed with zero warnings/errors. Final full suite: 439 passed, 144 conditional skips. Targeted dispatch with backed-up isolated SQL clone: 64 passed, zero skipped, including concurrent create/reassign. Frontend build and three browser/payload tests passed. Independent review and simplifier found no blockers.

## Failure and correction
First SQL run passed 63/64. A new test incorrectly set CLEANING status to ACCEPTED. Actual acceptance retains ASSIGNED and records assignment.AcceptedAt. Repaired the test using real acceptance/start/pause/resume/completion including materials/evidence, then all 64 passed. Production schema and logic did not change to accommodate the test.

## Delivery
Development restarted at http://127.0.0.1:5173; API health ok/57 tables, web200, anonymous dispatch401. API PID32784 and web PID5800 are tracked by the existing launcher. SQL clone backup was verified. No Production mutation, commit, push, or deployment. No authenticated full-browser-to-live-API flow was run. Two existing SignalR build warnings remain.

Report: plans/reports/integration-261210-1737-housekeeping-support.md
AgentWiki publish skipped.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
