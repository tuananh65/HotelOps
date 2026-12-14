---
title: Shift material issue use and return
date: 2026-12-14
summary: Keeper issue credits custody; manual use and shift returns verified before approved Development patch.
---

# Shift material issue use and return

Implemented keeper-confirmed issue with immediate personal custody, manual personal use, and atomic HK shift return. Preserved real keeper actors, batches and reusable condition/history. Approved SQL patch: one CHECK and three triggers, fixture backup/verify/apply/rollback/reapply, 18 acceptance tests passed before Development backup/verify/apply. Backend build clean; 475 standard tests passed (188 SQL tests skipped without opt-in). Frontend suite found two outdated expectations, both updated and 26 affected tests passed. Two broader SQL tests still require missing Cycle fixture baseline; retained as explicit verification limits. Development restarted healthy on 5081/5173. No commit, push or Production changes.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
