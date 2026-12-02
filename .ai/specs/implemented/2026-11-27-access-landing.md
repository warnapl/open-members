# Access: `/` only redirects, and each person lands on the panel of their highest role

Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: the landing on `/me` after sign-in (Q6, Proposed Solution step 6 of `signInAction`, `redirectIfSignedIn()`), E10, and the role matrix rows `GET /sign-in` and `/`
Supersedes: .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md — sections: the Delta scenario „Operator signs in” (landing on `/me`) and the `/` placeholder card
Extends: .ai/specs/implemented/2026-11-23-access-operator-only.md

Status: **Approved, 2026-11-27.** Written by `om-auto-write-spec` in autonomous mode; the owner approved it with the defaults under Resolved assumptions (Q1–Q3) on 2026-11-27, before implementation (PR #77).
Implemented: [#77](https://github.com/warnapl/open-members/pull/77). Moved to `implemented/` on 2026-12-01.
Story: [#68](https://github.com/warnapl/open-members/issues/68) `access/landing` · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Depends on: [#66](https://github.com/warnapl/open-members/issues/66) (its implementation, which creates `/backoffice`)
Design authority: [product brief](../product-brief.md) (D40, D41; D37, D38, D45; N01–N04) · [d40](../research/decisions/d40-root-redirects.md) and [d41](../research/decisions/d41-land-on-highest-role-panel.md) records · [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md) §3 Page URLs

## 📝 TLDR

Today `/` shows the first placeholder („Wersja rozwojowa”, the database status, both panels „W przygotowaniu”), and everyone who signs in lands on `/me`. After this story, `/` shows nothing of its own: a signed-out visitor is sent to `/sign-in`, an Operator to `/backoffice` and a Member to `/me` (D40, D41). One function decides the landing, and `/`, `/sign-in` and the sign-in action all use it, so the three entry points can never disagree.

## Resolved assumptions (autonomous defaults)

| #   | Question                                                                                                                                                                                  | Default applied                                                                                                                                                                                                                            | Why                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | The issue bundles two capabilities that could ship alone: `/` redirects (D40) and the highest-role landing (D41). One spec and PR, or two?                                                | **One spec, one PR.**                                                                                                                                                                                                                      | The issue scopes them together, `/`'s signed-in branch is defined by D41's rule, and both change the same three call sites. Splitting would ship `/` → `/me` for Operators first and change it again a PR later.                                 |
| Q2  | Should the other places that send a person "home" also use the landing rule: `/no-membership` sending a profile holder to `/me`, and `requireOperator()` sending a non-Operator to `/me`? | **No.** `requireOperator()` keeps sending non-Operators to `/me`, which is already their panel by D41. `/no-membership` keeps sending any profile holder to `/me`; an Operator who types that URL reaches `/me`, which they can use today. | Smallest scope that meets the acceptance criteria. #69 (D37) changes who has a profile and must revisit `/no-membership` and `/me` for an Operator without membership anyway; adopting the rule there belongs with that change.                  |
| Q3  | Should `/` stay a page that redirects from a streamed Suspense boundary (like `/sign-in`), or become a route handler that answers a plain HTTP 307?                                       | **A route handler, `src/app/route.ts`.**                                                                                                                                                                                                   | `/` has no content (D40), so it needs no page shell. A route handler answers a real 307 with a `Location` header, works without JavaScript and in both builds (Cache Components on or off), and needs no static shell. Reverting is a file swap. |

## 📝 Problem Statement

Members have no self-service view of their dues today, and the panels that give them one have shipped. Yet the entry point still says the panels are „W przygotowaniu”, shows a developer status line, and an Operator who signs in lands on the Member panel and has to click through to their work. D40 makes `/` a pure redirect; D41 lands each person on the panel of their highest role.

**What happens today** (code at `589b8f1e`):

- `src/app/page.tsx` renders the placeholder: „Wersja rozwojowa”, „Stan systemu” with the database status (`checkDatabase()`), and two „W przygotowaniu” cards. The enforcement check allow-lists it as public (`src/server/enforcement.ts:359`).
- `signInAction` ends with `redirect("/me")` for every account (`src/features/auth/actions.ts:71`). An account without a profile then hops `/me` → `/no-membership`.
- `redirectIfSignedIn()` sends any session on `/sign-in` to `/me`, and shows the form when the session cannot be checked (`src/server/guards.ts:69`).
- The E2E `signIn` fixture waits for `/me` after every sign-in (`e2e/support/fixtures.ts:33`), including the Operator Ola's.
- Nothing in the app links to `/`.

## 📝 Proposed Solution

1. **One landing rule.** Add `panelHome(role: OrgRole): "/me" | "/backoffice"` to `src/features/auth/panel-nav.ts`, next to the navigation that already maps roles to panel links: `operator` → `/backoffice`, `member` → `/me`. It is pure and unit-tested.
2. **One server lookup.** Add `landingPath(userId: string): Promise<"/no-membership" | "/me" | "/backoffice">` to `src/server/guards.ts`. It loads the profile through the existing `loadOrgContext` (memoized per request in pages; React's `cache` does not memoize in route handlers, which is harmless for one lookup) and returns `/no-membership` without a profile, otherwise `panelHome(ctx.role)`. Callers pass only `identity.userId` from the session or the user id in `signInEmail`'s result, never form data or a query value. `guards.ts` is `server-only` with no `"use server"`, so the client cannot call it.
3. **`/` redirects.** Delete `src/app/page.tsx` and add `src/app/route.ts` with `GET` calling a new guard `redirectToLanding()`: no session → `/sign-in`; otherwise `landingPath(identity.userId)`. The structure matters, because Cache Components (`next.config.ts:15`) prerenders a GET handler unless it reads request data:
   - `await headers()` runs **before** the `try`, as in `redirectIfSignedIn()` (`guards.ts:70`), so Next's dynamic-usage signal is never caught and `/` cannot be prerendered into a fixed redirect to `/sign-in`.
   - The `try` covers the session read and `landingPath` and only computes the target. If either throws (database unreachable), the catch logs `auth.unavailable` with the error name only and sets the target to `/sign-in`, which already fails safe by showing the form.
   - `redirect(target)` is called after the `try`, so Next's redirect signal is never caught either.
4. **`/sign-in` uses the rule.** `redirectIfSignedIn()` sends a session to `landingPath(...)` instead of `/me`. Its `try` now covers both the session read and `landingPath`, and `redirect(target)` follows it. Its fail-safe stays and widens: a failed session check or a failed profile lookup shows the form.
5. **Sign-in lands by the rule.** Inside the existing `try` of `signInAction`, after `auth.api.signInEmail` resolves and `outcome = "success"` is set, the action reads `result.user.id` and computes `target = await landingPath(result.user.id)`. `redirect(target)` stays after the `try`/`finally`. The throttle outcome is still `success` once the session exists. If the lookup throws, the existing catch returns `auth.unavailable` and the session cookie stays. Next.js re-renders the sign-in page when the action sets the cookie. If the guard resolves the landing on that render, it redirects immediately. If the lookup still fails, the guard leaves the form visible and the action error can be shown. A later visit to `/` or `/sign-in` can resolve the landing once the lookup works again.
6. **Enforcement.** `src/app/route.ts` moves from the public allow-list to the exact-path list with the guard `redirectToLanding` and a new `RouteFileKind`, `"landing route"`, as `/sign-in` is listed with `redirectIfSignedIn`. `/` stays public (no session needed). The check confirms that `route.ts` imports and calls `redirectToLanding`; like every guard check it is syntactic and does not prove the handler has no other content. `src/app/page.tsx` leaves the allow-list.
7. **Docs.** In `.ai/specs/engineering-standards.md`: the route table lists `route.ts  /  redirects to sign-in or the person's panel` instead of the starter page; the guard rule (line 159) and the enforcement list (line 174) say that `/` is public but calls `redirectToLanding()`, listed by path like the `(auth)` pages; the health-check line (299) drops "starter page". BACKWARD_COMPATIBILITY.md §3 keeps `/` as a protected URL; it still answers, as a redirect (D40).

**Alternatives considered.**

- _`signInAction` redirects to `/` and lets `/` decide._ One fewer call site, but every sign-in takes two redirects, and the integration test could only assert `/`. Rejected for the direct target; the shared `landingPath` already keeps one rule.
- _Keep `page.tsx` with a streamed redirect_ (Q3). Works, but answers 200 with an empty shell and a client-side redirect, for a URL that has no content.
- _`proxy.ts`_. Optimistic only (ADR-0001); the guards are the boundary.

**Research.** Self-hosted products with a members area and an admin area (Discourse, Nextcloud, WordPress) send `/` either to a public front page or, for a signed-in user, to the area their role uses most, and keep the decision in one server-side function. D40 has no public front page, so `/` is only the redirect. Worth not copying: WordPress's `redirect_to` parameter, which the sign-in spec ruled out (Q6).

## 📝 Delta

### Capability: access

#### ADDED Requirement: The start page only redirects

The system SHALL answer `/` with a redirect and no content of its own: a visitor without a valid session to `/sign-in`, an account without a profile in the configured Organization to `/no-membership`, an Operator to `/backoffice` and a Member who is not an Operator to `/me`.

##### Scenario: Signed-out visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/`
- THEN they are redirected to `/sign-in`

##### Scenario: Member

- WHEN a signed-in Member who is not an Operator opens `/`
- THEN they are redirected to `/me`, never to `/backoffice`

##### Scenario: Operator

- WHEN a signed-in Operator opens `/`
- THEN they are redirected to `/backoffice`

##### Scenario: Account without membership

- WHEN a signed-in account with no profile in the configured Organization, or with a profile only in another Organization, opens `/`
- THEN it is redirected to `/no-membership`

##### Scenario: No placeholder

- WHEN anyone opens `/`
- THEN no page shows „Wersja rozwojowa”, a database status or „W przygotowaniu”, and `/healthz` answers as before

##### Scenario: Database unavailable

- WHEN the session or profile cannot be checked on `/`
- THEN the visitor is redirected to `/sign-in`, and only the error name is logged

#### MODIFIED Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password through the sign-in form. It SHALL send an Operator to `/backoffice`, a Member who is not an Operator to `/me`, and an account with no profile in the configured Organization to `/no-membership`.

##### Scenario: Member signs in

- WHEN a Member who is not an Operator submits their correct email and password on `/sign-in`
- THEN a session cookie is set and they land on `/me`

##### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/backoffice`, and the navigation offers „Mój panel”, which opens their own card at `/me`

##### Scenario: Account without membership signs in

- WHEN an account with no profile in the configured Organization submits valid credentials
- THEN a session cookie is set and the action redirects directly to `/no-membership`

Frozen by: `apps/web/tests/integration/sign-in.int.test.ts` and `apps/web/e2e/member-signs-in.spec.ts`

#### ADDED Requirement: A signed-in visitor of the sign-in page goes to their panel

The system SHALL send a signed-in account that opens `/sign-in` to the same landing as `/`, including `/no-membership` for an account without a profile in the configured Organization. It SHALL show the form when the session check or profile lookup fails.

##### Scenario: Operator opens the sign-in page

- WHEN a signed-in Operator opens `/sign-in`
- THEN they are redirected to `/backoffice`

##### Scenario: Member opens the sign-in page

- WHEN a signed-in Member who is not an Operator opens `/sign-in`
- THEN they are redirected to `/me`

##### Scenario: Account without membership opens the sign-in page

- WHEN a signed-in account without a profile in the configured Organization opens `/sign-in`
- THEN it is redirected to `/no-membership`

##### Scenario: Session check fails

- WHEN the session cannot be checked on `/sign-in`
- THEN the form is shown, and submitting it answers `auth.unavailable`

## 📝 Architecture

`apps/web` only; `packages/core`, the schema and the Operator and Member actions are untouched.

| Part                                    | Change                                                                                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/auth/panel-nav.ts`        | New `panelHome(role)`.                                                                                                                                                                                                           |
| `src/server/guards.ts`                  | New `landingPath(userId)` and `redirectToLanding()`; `redirectIfSignedIn()` redirects to `landingPath`. `requireOperator()` and `requireNoMembership()` unchanged (Q2).                                                          |
| `src/features/auth/actions.ts`          | `signInAction` redirects to `landingPath(user.id)`. It stays one of the two hand-written actions.                                                                                                                                |
| `src/app/page.tsx` → `src/app/route.ts` | Placeholder removed; `GET` calls `redirectToLanding()`. `checkDatabase()` stays, used by `/healthz`.                                                                                                                             |
| `src/server/enforcement.ts`             | `src/app/route.ts` exact-listed with `redirectToLanding`; `src/app/page.tsx` leaves the public list.                                                                                                                             |
| Tests                                   | `panel-nav.test.ts`, `guards.int.test.ts`, `sign-in.int.test.ts`, `enforcement.test.ts`, a new `tests/integration/landing.int.test.ts`, `e2e/member-signs-in.spec.ts`, the `signIn` fixture, and `e2e/member-sees-card.spec.ts`. |
| Docs                                    | `.ai/specs/engineering-standards.md` route table and health-check line; `docs/development.md` local startup instructions.                                                                                                        |

```mermaid
flowchart LR
  root["GET / (new route.ts)"]:::new --> rtl["redirectToLanding()"]:::new
  signin["/sign-in page"] --> ris["redirectIfSignedIn()"]:::changed
  action["signInAction"]:::changed --> lp
  rtl --> lp["landingPath(userId)"]:::new
  ris --> lp
  lp --> loc["loadOrgContext (existing)"]
  lp --> ph["panelHome(role)"]:::new
  classDef new fill:#e6f4ea,stroke:#2e7d32
  classDef changed fill:#fff4e5,stroke:#e65100
```

All three entry points reach one function; only `panelHome` knows which role maps to which panel, so #69 changes the rule in one place.

**Ordering.** `/backoffice` exists only after #66's implementation PR merges. Implement this story after it; if it is picked up earlier, Phase 1 stops at the precondition check rather than landing Operators on a missing page.

**Later work.** #69 (D37) lets an Operator have no profile. It will change what `landingPath` reads for such an account (today: `/no-membership`) and the `/me` redirect for them; `panelHome` keeps its signature.

## 📝 UI/UX

No new screen. `/` loses its only content, so there is nothing to design; every person sees their panel one redirect sooner. The navigation already offers „Mój panel” on Operator pages (`PanelShell`), which is how an Operator who is also a Member reaches their card (D41).

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                            | What the user sees                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Database unreachable when opening `/`                                           | Redirected to `/sign-in`, which shows the form (fail safe); submitting it answers „auth.unavailable”. Only the error name is logged.                                                                                          |
| E2  | Profile lookup fails inside `signInAction` after the session was created        | The action returns `auth.unavailable`; the session stays and the throttle records a success. If the cookie-triggered page render resolves the landing, it redirects. While the lookup is failing, the form remains available. |
| E2b | Session valid but profile lookup fails on `/sign-in`                            | The form is shown (fail safe) and only the error name is logged.                                                                                                                                                              |
| E3  | An Operator is downgraded to Member while signed in                             | The next `/` or `/sign-in` sends them to `/me`; the rule reads the role on every request.                                                                                                                                     |
| E4  | An Operator in another Organization who is only a Member here                   | Lands on `/me`: the role is per Organization and read for the configured one only.                                                                                                                                            |
| E5  | An account with no profile, or a profile only in another Organization, signs in | Lands on `/no-membership` directly, no longer via `/me`.                                                                                                                                                                      |
| E6  | A tester's bookmark of `/`                                                      | Still works, as a redirect (BACKWARD_COMPATIBILITY.md §3).                                                                                                                                                                    |
| E7  | An Operator types `/no-membership`                                              | Sent to `/me`, unchanged (Q2); they can open „Zaplecze” from the navigation.                                                                                                                                                  |
| E8  | A Member opens `/backoffice` directly                                           | Redirected to `/me` by `requireOperator()`, unchanged. No landing rule sends a non-Operator to `/backoffice`.                                                                                                                 |

## 📝 Risks & Impact Review

- **Protected URL, kept.** `/` stays in BACKWARD_COMPATIBILITY.md §3's Page URLs and keeps answering; only its response changes from a page to a 307. Not breaking.
- **Prerendered redirect.** If the request read in `redirectToLanding()` ever moves inside its `try`, Cache Components could prerender `/` as a fixed redirect to `/sign-in` for everyone, and the build would still pass. The plan guards this with the `ƒ` check in the build output and the signed-in `/` E2E journeys.
- **Sign-in landing changes for Operators.** Anyone who expected `/me` after sign-in (the E2E fixture, the demo walkthrough) now sees `/backoffice` for Ola. The fixture takes each persona's expected landing. Ola becomes Operator-only with #69/D44, so the demo then shows exactly this landing.
- **Hand-written action grows a lookup.** `signInAction` now reads the profile. It reads it by the session's own user id from Better Auth's result, never from the form, so no input selects another account.
- **Rollback.** Revert the PR; nothing persists (no schema, no data).

## 📝 Decisions in play

| Id                           | How this spec uses it                                                                                                                                                                                        | Owner                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| D40                          | `/` has no content and redirects; the health check stays at `/healthz`. A join form on `/` stays parked.                                                                                                     | Damian Tarnacki (product owner) |
| D41                          | Operator → `/backoffice`, Member → `/me`, after sign-in, from `/` and (agent's extension, confirmed with the backlog) from `/sign-in`. Its `/me` redirect for an Operator without membership belongs to #69. | Damian Tarnacki                 |
| D38, D45                     | `/backoffice` is the Operator panel; `/operator` is gone.                                                                                                                                                    | Damian Tarnacki                 |
| D37                          | Not built here; the rule is written on the role so #69 extends it in one place.                                                                                                                              | Damian Tarnacki                 |
| N01–N04                      | Untouched.                                                                                                                                                                                                   | Damian Tarnacki                 |
| BACKWARD_COMPATIBILITY.md §3 | `/` stays a working URL.                                                                                                                                                                                     | Maintainer                      |

## 📋 Phasing

One phase. `/`, `/sign-in` and the sign-in action share the rule; shipping any of them alone would let two entry points disagree for a PR.

## 📋 Implementation Plan

Phase 1: land by the highest role.

1. **Precondition and characterization.** Confirm #66's implementation is merged (`src/app/(operator)/backoffice/page.tsx` exists). On the unchanged code, run `tests/integration/sign-in.int.test.ts` (an Operator lands on `/me`), `tests/integration/guards.int.test.ts` (`redirectIfSignedIn` → `/me`, E10) and `e2e/member-signs-in.spec.ts`, and confirm they pass. They already pin today's landing, so nothing is committed in this step, as in the #66 spec.
2. **The rule.** Add `panelHome(role)` with unit tests in `panel-nav.test.ts` (Operator → `/backoffice`, Member → `/me`). Add `landingPath(userId)` with integration tests in `guards.int.test.ts`: Member, Operator, no profile, profile only in another Organization, Operator elsewhere who is a Member here. Test: `npm run check` and `npm run test:integration` pass.
3. **`/sign-in` and the action.** `redirectIfSignedIn()` and `signInAction` use `landingPath` (Proposed Solution steps 4 and 5). Update `guards.int.test.ts`: E10 now expects `/backoffice` for an Operator and `/me` for a Member. Verify that an account without a profile lands on `/no-membership`, and a valid session whose profile lookup throws shows the form and logs only the error name. Update `sign-in.int.test.ts`: an Operator lands on `/backoffice`; an account without a profile lands on `/no-membership`; a profile lookup that throws after sign-in returns `auth.unavailable`, keeps a valid session cookie, and records the credential attempt as a throttle success. After restoring the lookup, verify the same session can resolve its landing without signing in again. Force the lookup failure with `vi.spyOn(db.memberProfile, "findUnique").mockRejectedValueOnce(...)`, as `create-transfer.int.test.ts:163` spies on `db.transfer`; Better Auth never reads `memberProfile`, so `signInEmail` still succeeds. Taking the database offline would fail `signInEmail` first. Test: `npm run check` and `npm run test:integration` pass.
4. **`/` redirects.** Replace `src/app/page.tsx` with `src/app/route.ts` and add `redirectToLanding()`; update `enforcement.ts` (the `"landing route"` kind) and `enforcement.test.ts` (route.ts accepted with its guard, rejected without it; page.tsx no longer allow-listed). Add `tests/integration/landing.int.test.ts` for each scenario of „The start page only redirects”, including a throwing profile lookup (the same spy). Test: `npm run check`, `npm run test:integration` and `npm run build` pass; the build output marks `/` as dynamic (`ƒ`), not prerendered; and `git grep -n "Wersja rozwojowa\|W przygotowaniu" -- apps/web/src` finds nothing.
5. **E2E.** Keep the `signIn(email)` fixture signature and resolve the expected landing from the seeded persona (Ewa and Kuba `/me`, Ola `/backoffice`). Wait for exactly that URL, so a wrong landing fails every journey. In `member-sees-card.spec.ts`, have Ola follow the `Mój panel` link from `/backoffice` to `/me` before asserting her existing card and paid-through date. In `member-signs-in.spec.ts`: `request.get("/", { maxRedirects: 0 })` answers 307 with `Location` `/sign-in` for an anonymous visitor; an anonymous visitor on `/` reaches `/sign-in`; Ewa lands on `/me` and from `/` stays on `/me`; Ola lands on `/backoffice`, opens „Mój panel” to reach `/me`, and from `/` and `/sign-in` returns to `/backoffice`. For the post-cookie failure, verify the built app against an isolated test database. Use a test database role that can access the Better Auth tables but temporarily cannot read `member_profiles`. Submit valid credentials and verify the unavailable error on the form and the session cookie. Restore the role's ability to read the table, then open `/` with the same browser session and verify the correct landing without entering credentials again. Test: `npm run build` and `npm run test:e2e` pass; the signed-in `/` journeys also pass against the OpenNext worker build (Cache Components off), or the PR names that check as not run.
6. **Docs.** Update the engineering standards (Proposed Solution step 7) and `docs/development.md`. The local root redirects. Use `/healthz` to check database connectivity. Test: `npm run format:check` passes.
7. **Archive the Delta** into `.ai/specs/capabilities/access.md`, with `Source: .ai/specs/implemented/2026-11-27-access-landing.md` on each touched requirement.

The PR title is `feat(web): land each person on the panel of their highest role`, with `Closes #68`.
