# Execution plan: `/` only redirects, and each person lands on the panel of their highest role (#68)

Source doc: .ai/specs/2026-11-27-access-landing.md
Issue: #68 (story), closed by this PR
Spec PR: #75 (merged, design-only)
Engine: om-auto-create-pr (steps: 7, --loop: no)

## Goal

`/` shows nothing of its own and redirects: a signed-out visitor to `/sign-in`, an account without a profile to `/no-membership`, an Operator to `/backoffice` and a Member to `/me` (D40). Sign-in and `/sign-in` land by the same rule (D41), decided in one function.

## Scope

- `src/features/auth/panel-nav.ts`: `panelHome(role)`.
- `src/server/guards.ts`: `landingPath(userId)` and `redirectToLanding()`; `redirectIfSignedIn()` redirects to `landingPath`.
- `src/features/auth/actions.ts`: `signInAction` redirects to `landingPath(result.user.id)`.
- `src/app/page.tsx` → `src/app/route.ts` (`GET` calls `redirectToLanding()`).
- `src/server/enforcement.ts`: `src/app/route.ts` exact-listed with `redirectToLanding` and the `"landing route"` kind; `src/app/page.tsx` leaves the public list.
- Tests: `panel-nav.test.ts`, `guards.int.test.ts`, `sign-in.int.test.ts`, `enforcement.test.ts`, new `tests/integration/landing.int.test.ts`, the E2E `signIn` fixture, `member-signs-in.spec.ts`, `member-sees-card.spec.ts`.
- Docs: `.ai/specs/engineering-standards.md`, `docs/development.md`; the spec's status line set to Approved (the owner approved it in chat on 2026-11-27).
- Delta archive: `.ai/specs/capabilities/access.md`.

## Non-goals

- `requireOperator()` and `requireNoMembership()` keep sending people to `/me` (spec Q2).
- An Operator without membership (#69, D37).
- A public front page or join form on `/` (D40 parks it).
- Any change to `packages/core`, the schema or the Operator and Member actions.

## Implementation Plan

### Phase 1: land by the highest role

1. Precondition and characterization: `src/app/(operator)/backoffice/page.tsx` exists; on the unchanged code run `sign-in.int.test.ts` and `guards.int.test.ts` (E2E `member-signs-in.spec.ts` is green on main's CI). Nothing committed.
2. The rule: `panelHome(role)` with unit tests; `landingPath(userId)` with integration tests (Member, Operator, no profile, profile only in another Organization, Operator elsewhere who is a Member here). **Exit:** `npm run check`, `npm run test:integration`.
3. `/sign-in` and the action use `landingPath`; update `guards.int.test.ts` (E10 by role, no profile → `/no-membership`, failing lookup shows the form) and `sign-in.int.test.ts` (Operator → `/backoffice`, no profile → `/no-membership`, a failing lookup after sign-in → `auth.unavailable` with the session kept, a throttle success, and the landing resolved later without signing in again). **Exit:** `npm run check`, `npm run test:integration`.
4. `/` redirects: `src/app/route.ts` with `redirectToLanding()`; enforcement kind and tests; `tests/integration/landing.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`, `npm run build` shows `/` as `ƒ`; `git grep -n "Wersja rozwojowa\|W przygotowaniu" -- apps/web/src` finds nothing.
5. E2E: the `signIn` fixture waits for each persona's landing; Ola follows „Mój panel” in `member-sees-card.spec.ts`; the `/` and `/sign-in` journeys and the 307 in `member-signs-in.spec.ts`; the post-cookie failure journey. **Exit:** `npm run build`, `npm run test:e2e`.
6. Docs: engineering standards (route table, guard rule, enforcement list, health-check line), `docs/development.md`, the spec's status line. **Exit:** `npm run format:check`.
7. Archive the Delta into `.ai/specs/capabilities/access.md`. **Exit:** `npm run format:check`.

## Risks

- **Prerendered redirect.** If the request read in `redirectToLanding()` moved inside its `try`, Cache Components could prerender `/` as a fixed redirect. Guarded by the `ƒ` check in the build output and the signed-in `/` E2E journeys.
- **Post-cookie failure E2E.** The E2E server connects as the container's superuser, so a revoked grant would not bite. The journey makes `member_profiles` unreadable by renaming it for the length of one sign-in, then renames it back; Better Auth never reads that table. Deviation from the spec's "test database role", recorded in the PR.
- **OpenNext worker build** (Cache Components off): not run. `npm run cloudflare:build` fails on this Windows machine at OpenNext's packaging step (symlink `EPERM`), before any app code runs. `OPEN_MEMBERS_WORKER_BUILD=1 next build` passes and marks `/` as `ƒ`; the signed-in `/` journeys ran against the standalone build only.
- **`panelHome` placement.** The spec puts it in `src/features/auth/panel-nav.ts`, but `landingPath()` in `src/server/guards.ts` uses it and the standards forbid `src/server` → `src/features` imports. It lives in `src/server/panel-home.ts`.
- **Missing configured Organization.** Sign-in now reads the configured Organization, so a missing one answers `auth.unavailable` at sign-in rather than failing on `/me` afterwards (`seed.int.test.ts` gives the seeded Organization the configured slug).
- **Parallel PR #76** (#67 wording) touches different files; no overlap expected.

## Progress

PR: #77

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: land by the highest role

- [x] 1.1 Precondition and characterization — no commit (35 tests green on f9e8eb99; `/backoffice` present)
- [x] 1.2 The rule: panelHome and landingPath — ee4d1bd6
- [x] 1.3 /sign-in and the sign-in action use landingPath — fa0bd128
- [x] 1.4 / redirects through a route handler — 1e5067bf
- [x] 1.5 E2E — 7cd14140 (17 E2E green; OpenNext worker run not possible on Windows, see Risks)
- [x] 1.6 Docs — 58b301df
- [x] 1.7 Archive the Delta — 87548738
- [x] Gate fix: the seed test expects the seeded Operator on /backoffice — cea07703
- [x] Review: approve, no blocker or major; the `connection()` minor declined (breaks the integration harness; `/` is `ƒ` through `headers()`)
- [x] CI fix: the smoke step asserts `/` → 307 `/sign-in` instead of the removed placeholder — 030fc7c3
