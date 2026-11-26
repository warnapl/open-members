# Notify — 2026-11-26-settle-transfer

> Append-only log. Every entry is UTC-timestamped. Never rewrite prior entries.

## 2026-11-26T19:34:49Z — run started

- Brief: Implement PR 2 only (spec Phases 2–6, steps 4–9) of the settle-transfer spec: feat(web): settle a transfer across members and dues years.
- External skill URLs: none
- Decision: Ola's demo Settlement is out of scope here; the member-panel-card spec moved it to #21 PR 2. The seed still gives Ola a 2025 start date.
- Decision: spec step 7 is split into Steps 4.2–4.6 and spec step 8 into 5.1–5.3 so each Step is one commit that leaves `npm run check` green.

## 2026-11-26T19:49:02Z — checkpoint 1 (Steps 2.1..4.2)

- Check and full integration suite green after Steps 2.1, 3.1, 4.1, 4.1-fix, 4.2.
- Problem: Step 4.1 was committed with a failing authorization-matrix probe; fixed forward as appended Step `4.1-fix`.
- Decision: the Commit column of a Step is filled by the next commit (a commit cannot carry its own SHA without an amend after push).
- Decision: migration generated with `prisma migrate diff` from the previous schema, so the shared dev database is not migrated mid-run.

## 2026-11-26T20:06:15Z — checkpoint 2 (Steps 4.3..4.6)

- Phase 4 closed; check and full integration suite green. Mutation check: the race test fails without the Member lock.
- Decision: the forced insert failure uses a `vi.mock` seam on the core's `settleTransfer` (the last Allocation gets Rate 0, breaking a CHECK), so production code carries no test hook.
- Decision: `settlement.currency_mismatch` always shows above the buttons, also when the core reports it per row.
- Problem: one integration run died in Testcontainers setup (connection terminated); the rerun passed.
