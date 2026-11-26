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

## 2026-11-26T20:16:36Z — checkpoint 3 (Steps 5.1..5.3)

- Phase 5 closed; check, build and integration green.
- Decision: the form's state lives in a pure module (`settle-form-state.ts`) tested without a DOM, because the repo has no DOM test library and adding one is a new dependency.
- Decision: `NativeSelect` is hand-written with `Input`'s classes; shadcn's `native-select` needs `lucide-react`, a new dependency.
- Decision: browser QA (M1–M6) runs once at the final gate; Phase 6 is docs only.

## 2026-11-26T22:31:23Z — final gate

- Full validation gate and integration suite green; M1–M6 run on the built standalone server against a dedicated QA database (dropped afterwards).
- Problem: M6 found the register widening the page at 360 px (hidden link text outside the scroll box); fixed as appended Step `4.1-ds-fix` (`82adcdb`).
- Blocker resolved: Docker Desktop stopped mid-gate; asked the user, who restarted it.
- Not verified: M4 type-ahead in the native picker (headless limitation); left for human QA.
- Delegation: Steps 6.1–6.2 ran in one executor subagent (group A, standard tier); its commits were verified before the gate.

## 2026-11-26T22:49:50Z — review and run end

- Merged `origin/main` (#55 Playwright, #56 README) into the branch; the full gate plus `test:e2e` passed on the merged head.
- Delegation: an independent reviewer subagent (same model, read-only) reviewed the diff, then re-reviewed the fixes.
- Review: 1 major (impure reducer under StrictMode) and 4 minors fixed as `5.1-review-fix`, `3.1-review-fix` and `4.5-review-fix`. Re-review approved; nits 6–7 left with reasons.
- Decision: added the standards' unique `(organization_id, id)` to both new tables, which the spec's Data Model omitted.
- Run ended: PR https://github.com/warnapl/open-members/pull/54 marked ready; lock released.

## 2026-11-26T23:25:16Z — user-reported dark-mode bug

- The user saw the Member picker's open list in dark mode as light text on a white popup. Cause: no `color-scheme` was declared, so Chrome drew native popups in the light scheme. Fix: `color-scheme` set per theme in `globals.css` (Step `5.1-ds-fix`), with a token test; check and e2e green.
