# Execution plan: Playwright and the sign-in smoke journey (member card, PR 1)

Source doc: .ai/specs/2026-11-26-member-panel-card.md
Issue: #21 (story), referenced only: this PR does not close it (PR 2 adds the card)
Engine: om-auto-create-pr (steps: 3, --loop: no)

## Goal

Add Playwright 1.65 to `apps/web` with a harness that runs the built standalone app against its own throwaway PostgreSQL, the sign-in smoke journey, and an `e2e` CI job, as the spec's PR 1 (Phase 1, steps 1–3) describes. No runtime code changes.

## Scope

The spec's "PR 1: Playwright and the sign-in journey":

- `@playwright/test` 1.65.1 (exact, ADR-0001 pins 1.65) as an `apps/web` dev dependency;
- `apps/web/playwright.config.ts` (Chromium only, one worker, no retries, trace and HTML report kept on failure);
- `apps/web/e2e/support/global-setup.ts`: build check, Testcontainers `postgres:18.7`, `prisma migrate deploy`, the demo seed with a generated password, the standalone server on a free port, `/healthz` wait, the harness variables, Kuba's profile id, teardown;
- `apps/web/e2e/support/fixtures.ts`: `baseURL` from the environment and a `signIn(page, email)` helper;
- the Postgres image constant moved to one shared module used by the integration and E2E setups;
- `test:e2e` scripts in `apps/web` and the root;
- `e2e/member-signs-in.spec.ts` with the sign-in journey;
- the `e2e` CI job with a pinned `actions/upload-artifact` on failure;
- docs: root `AGENTS.md` "Checks and done", the standards' Commands table, the README.

## Non-goals

From the spec's Out of scope and the PR split (Q1):

- the card, `formatMembershipNumber`, `getOwnCard`, the `/me` page change and the "member sees card" journey (PR 2, after the #17 spec's PR 2);
- Ola's demo Settlement in the seed (PR 2);
- other E2E journeys, `e2e/member-sees-details.spec.ts`;
- making the `e2e` job a required check (the maintainer's);
- closing #21.

## Implementation Plan

### Phase 1: Playwright harness

1. Add `@playwright/test` 1.65.1, `playwright.config.ts`, `e2e/support/global-setup.ts`, `e2e/support/fixtures.ts`, the shared Postgres image constant, the `test:e2e` scripts, and a first test that loads `/sign-in`. The tsconfig, ESLint and `.gitignore` already cover `e2e/`, `playwright.config.ts`, `playwright-report/` and `test-results/` (checked: `apps/web/tsconfig.json` includes `**/*.ts`; `eslint.config.mjs` and `.gitignore` already ignore the report folders); Vitest's unit `include` is `src/**/*.test.{ts,tsx}`, so `e2e/**/*.spec.ts` is not collected. **Exit:** `npm run check`; `npm run build && npm run test:e2e` green.
2. Add `e2e/member-signs-in.spec.ts` with the sign-in journey (anonymous redirects, no sign-up control or route, Member and Operator sign-in, navigation, sign-out). **Exit:** `npm run test:e2e` green twice in a row.
3. Add the `e2e` CI job and the docs lines in `AGENTS.md`, the standards and the README. **Exit:** the job is green on the ready PR.

## Risks

- **CI time.** The job adds a build, a Chromium install and a container; it runs in parallel with the others (spec, Risks).
- **Sign-in throttle.** Five failed attempts per email lock that email for 15 minutes in the server's memory. The journey signs in with the right password only, one worker, and the server is fresh per run.
- **Windows vs Linux.** The setup starts `node server.js` with `process.execPath` and copies static files with `fs.cp`, so it runs the same on both; CI is the Linux proof.
- **Streaming redirects.** Guarded pages stream, so an anonymous `/me` redirects on the client. The tests wait for the final URL, not the HTTP status.

## Progress

PR: #55

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Playwright harness

- [x] 1.1 Add Playwright, the E2E harness and a first sign-in page test — 6c94bf1b
- [x] 1.2 Add the member-signs-in journey — 30e7230e
- [x] 1.3 Add the e2e CI job and the docs — 2ca42d0f

Review fixes (`om-auto-review-pr`, two minors): e71cecd1

Re-review fix (`om-auto-review-pr`, port race in `freePort`, spec E9): f771689f
