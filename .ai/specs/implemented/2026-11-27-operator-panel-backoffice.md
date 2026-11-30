# Operator panel: „Zaplecze” at /backoffice

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-access-landing.md` (2026-11-27) — sections: the Delta scenario „Operator signs in” (landing on `/me`) and the `/` placeholder card. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-29-application-layout.md` (2026-11-29) — sections: shared navigation presentation only. Current state: see the new spec.

Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: the label „Panel zarządu” and the `/operator` URL, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-23-access-operator-only.md — sections: the `/operator` URL and the `app/(operator)/operator/…` paths, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-23-member-panel-details.md — sections: the label „Panel zarządu” and the `/operator` URL, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md — sections: the label „Panel zarządu” and the `/operator…` URLs, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md — sections: the `/operator…` URLs, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-card.md — sections: the label „Panel zarządu” and the `/operator` URL in the manual test steps
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md — sections: the label „Panel zarządu” in the navigation
Supersedes: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md — sections: the `/operator…` URLs, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-26-operator-panel-members-list.md — sections: the label „Panel zarządu” and the `/operator…` URLs, wherever they appear
Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: the `/operator…` URLs, wherever they appear

Status: **Approved, 2026-11-27.** The owner answered Q1 and Q2 and approved the spec on 2026-11-27. Q2 is recorded in the brief as D45.
Implemented: [#73](https://github.com/warnapl/open-members/pull/73). Moved to `implemented/` on 2026-12-01.
Story: [#66](https://github.com/warnapl/open-members/issues/66) `operator-panel/backoffice` · Epic [#7](https://github.com/warnapl/open-members/issues/7) · Depends on: none
Design authority: [product brief](../product-brief.md) (D38, D39, D45; N01–N04) · [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md) §3 Page URLs · [d38](../research/decisions/d38-operator-panel-zaplecze-backoffice.md) and [d45](../research/decisions/d45-no-redirect-from-operator.md) records

## 📝 TLDR

Operators (the treasurer, a board member or an external accountant) will find their panel as „Zaplecze” at `/backoffice` instead of „Panel zarządu” at `/operator`, because not every Organization has a board (D38). On the owner's decision (Q2), `/operator` is dropped outright, with no redirect: no one outside the project has access yet, so no bookmark or link depends on it. Only labels, URLs and docs change. The role value `operator`, the route group `(operator)`, the guards, the actions and the database stay as they are.

## 📝 Resolved decisions (owner, 2026-11-27)

| #   | Decision                                                                                                                                                                                                                                                                                                                                     | Source it settles                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | **One spec and one PR.** The label and the URL move ship together.                                                                                                                                                                                                                                                                           | Scope cohesion: the two parts would each work alone. Owner: _"one"_.                                                                                                           |
| Q2  | **No redirect from `/operator`.** The old URLs become unknown pages (404), as if they never existed. This supersedes D38's clause _"Old `/operator` URLs redirect to their `/backoffice` counterparts"_ and waives, for this change only, BACKWARD_COMPATIBILITY.md's rule that pre-release breaking changes still follow the required path. | D38; BACKWARD_COMPATIBILITY.md §3 and its pre-release paragraph. Owner: _"can we just forget it existed? no users have access yet, no need for backwards compatibility here"_. |

The skeleton's defaults drew no objection: the `/` placeholder's „Panel zarządu” card is relabelled here, the discovery prototypes keep „Panel zarządu” (they are dated references, D36), and the route group `(operator)` keeps its name.

## 📝 Problem Statement

Not every Organization has a board (zarząd), and since D37 an Operator may be someone outside the board altogether, such as an external accountant. Yet the Operator panel is labelled „Panel zarządu” and lives at `/operator`. D38 renames it „Zaplecze” at `/backoffice`.

**What happens today** (code at `f5bd3c04`; it matches the prior specs in the area this story touches):

- The navigation shows „Panel zarządu” → `/operator`, to Operators only (`apps/web/src/features/auth/panel-nav.ts`). The Operator home has the heading „Panel zarządu” and the document title „Panel zarządu · Open Members” (`apps/web/src/app/(operator)/operator/page.tsx`).
- Eight Operator pages live under `apps/web/src/app/(operator)/operator/`: home, members list, Transfer register, add, import, edit, delete and settle. Their links and post-action redirects come from `MEMBERS_PATH` and `TRANSFERS_PATH` and the helpers built on them (`features/members/routes.ts`, `features/transfers/routes.ts`). No other source file builds an Operator URL; the page files name their own path only in the typed `PageProps<"/operator/…">`.
- Each page calls `requireOperator()`, which sends a non-Operator to `/me` and a visitor without a session to `/sign-in` (`apps/web/src/server/guards.ts:92`). The guard check classifies pages by the route group `(operator)`, not by the URL segment (`apps/web/src/server/enforcement.ts:368`), so it keeps working after the folder is renamed.
- The placeholder `/` lists „Panel zarządu” under „W przygotowaniu” (`apps/web/src/app/page.tsx`); #68 (D40) removes that page later.
- 38 files outside `.ai/` contain the text `/operator`. Most are unit, integration and E2E tests that assert hrefs and redirect targets; a few are `./operator-registry` imports and docs naming the registry, which stay.

## 📝 Prior spec drift

- `BACKWARD_COMPATIBILITY.md` §3, Page URLs row: it omits `/me/payments`, `/operator/members` (with `?page=`), `/operator/transfers/[transferId]/settle` (with `?from=new`) and the register's `?settled=`, which the members-list, transfer-history and settle specs shipped (`apps/web/src/app/(member)/me/payments/page.tsx`, `apps/web/src/app/(operator)/operator/members/page.tsx`, `apps/web/src/features/transfers/routes.ts`). This story rewrites the Operator part of the row, so it lists every `/backoffice` URL; `/me/payments` is unrelated and is only reported here.

## 📝 Proposed Solution

1. **Rename the URL segment.** `git mv apps/web/src/app/(operator)/operator apps/web/src/app/(operator)/backoffice`. The route group `(operator)` stays, so the guard classification and the `operator` role naming stay aligned. `MEMBERS_PATH` becomes `/backoffice/members`, `TRANSFERS_PATH` `/backoffice/transfers`, and the nav item's `href` `/backoffice`. Every link and post-action redirect follows through the helpers; the `PageProps<"/backoffice/…">` type arguments change with the folder (Next's typed routes fail the typecheck otherwise).
2. **Relabel.** The navigation label, the Operator home heading and its document title become „Zaplecze” and „Zaplecze · Open Members” (D38). The `/` placeholder card's title becomes „Zaplecze”, so no page shows „Panel zarządu” while #68 is pending. The card's description already names no board.
3. **No redirect (Q2).** Nothing is added to `next.config.ts` and no proxy is introduced. `/operator` and every path under it return Next's default 404 page, the same as any unknown URL, for every visitor whatever their session or role.
4. **Guard against a stale folder.** A unit test walks the route tree, as `apps/web/src/app/auth-routes.test.ts` does, and asserts that the `(operator)` group's only top-level segment is `backoffice` and that no route has `operator` as its first URL segment.
5. **Docs.** BACKWARD_COMPATIBILITY.md §3 lists the `/backoffice` URLs in place of the `/operator` ones; `docs/architecture.md`, `apps/web/AGENTS.md` and the route table in `.ai/specs/engineering-standards.md` name `/backoffice`. The PR title carries `!` (`feat(web)!: …`) and its body has a **Breaking change** section: `/operator…` URLs are gone without a redirect, the project is pre-release, and the owner waived the redirect (Q2).

**Alternatives considered.**

- _Redirect `/operator/:path*` to `/backoffice/:path*`_ in `next.config.ts` (D38 as written). Rejected by the owner (Q2): no one has access yet, so the redirect would protect no one and would stay in the config indefinitely.
- _Rename the route group to `(backoffice)` and the role-named identifiers_ (`requireOperator`, `operator-registry.ts`). Rejected: D38 keeps the role value `operator`, and the group names the role whose guard it requires, not the URL.

**Research.** Self-hosted products with an admin area keep it under one fixed path prefix (WordPress `/wp-admin`, Discourse `/admin`) and build every admin link from that prefix. Open Members already does this through `MEMBERS_PATH` and `TRANSFERS_PATH`, which is why the move is a folder rename plus two constants; nothing more is worth borrowing for a rename.

## 📝 Delta

**Reviewed exception to the Delta format.** Besides the requirements below, the archive step replaces the URL prefix `/operator` with `/backoffice` in the scenarios of four requirements, and changes nothing else in them: `members-list.md` „The members list is paged”, and `transfers.md` „The register lists Transfers by page with their settlement state”, „Only Operators add Transfers” and „Only Operators import Transfers”. Their behaviour does not change, only the address their scenarios open. Restating them in full as MODIFIED would add about 150 lines with no new behaviour. Their tests are updated in step 2 of the plan.

### Capability: access

#### ADDED Requirement: The Operator panel is „Zaplecze” at /backoffice

The system SHALL serve the Operator panel's pages under `/backoffice`, name the panel „Zaplecze”, and SHALL NOT serve any page under `/operator`.

##### Scenario: Operator opens the panel

- WHEN an Operator chooses „Zaplecze” in the navigation
- THEN `/backoffice` opens with the heading „Zaplecze” and the document title „Zaplecze · Open Members”

##### Scenario: Operator pages live under /backoffice

- WHEN an Operator opens the members list, the Transfer register, or the add, import, edit, delete or settle page
- THEN its URL starts with `/backoffice`, and no page shows „Panel zarządu”

##### Scenario: The old URL is gone

- WHEN anyone, signed in or not, opens `/operator` or a path under it, such as `/operator/transfers?page=2`
- THEN the response is the not-found page, with no redirect

#### MODIFIED Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password through the sign-in form and send it to `/me`.

##### Scenario: Member signs in

- WHEN a Member submits their correct email and password on `/sign-in`
- THEN a session cookie is set and they land on `/me`

##### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/me`, and the navigation offers „Zaplecze”, which opens `/backoffice`

Frozen by: `apps/web/e2e/member-signs-in.spec.ts`

#### MODIFIED Requirement: Panel pages require a session

The system SHALL send a visitor without a valid session to `/sign-in` from every Member-panel and Operator-panel page.

##### Scenario: Anonymous visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/me` or `/backoffice`
- THEN they are redirected to `/sign-in`

Frozen by: `apps/web/e2e/member-signs-in.spec.ts`

#### MODIFIED Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in user without the Operator role in the configured Organization from `/backoffice` and every page under it to `/me`.

##### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/backoffice` or `/backoffice/transfers`
- THEN they are redirected to `/me`

Frozen by: `apps/web/e2e/member-signs-in.spec.ts` (a Member on `/operator`) and `apps/web/src/server/enforcement.test.ts` (every `(operator)` page calls `requireOperator()`). „Every page under it” states what the guard check already enforces today; it does not widen the behaviour.

#### MODIFIED Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard;
- an `operatorAction` is missing from the authorization registry.

##### Scenario: Contributor wraps an Operator action in memberAction

- WHEN a `features/x/actions.ts` exports `memberAction("xAction", …)` that is not on the allow-list
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an Operator page without the guard

- WHEN `app/(operator)/backoffice/x/page.tsx` does not call `requireOperator()`
- THEN `npm run check` fails and names the file

Frozen by: `apps/web/src/server/enforcement.test.ts`

### Capability: member-panel

#### MODIFIED Requirement: Member panel navigation

The system SHALL offer „Mój panel”, „Historia wpłat” and „Moje dane”, in that order, on every Member-panel page, and „Zaplecze” after them only to Operators.

##### Scenario: Member navigates to Details

- WHEN a Member on `/me` chooses „Moje dane”
- THEN `/me/details` opens, and „Mój panel” returns to `/me`

##### Scenario: Member navigates to the history

- WHEN a Member on `/me` chooses „Historia wpłat”
- THEN `/me/payments` opens

##### Scenario: Operator sees „Zaplecze”

- WHEN an Operator opens any Member-panel page
- THEN the navigation ends with „Zaplecze”, which opens `/backoffice`; a Member who is not an Operator sees no such link

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`

### Capability: members-list

#### MODIFIED Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues, and SHALL offer no search, filter or export.

##### Scenario: Member opens the list

- WHEN a Member without the Operator role opens `/backoffice/members`
- THEN they are redirected to `/me` and the response holds no list data

##### Scenario: Another Organization

- WHEN Organization B has a Member with the same membership number and Allocations for the same years
- THEN the Operator of A sees only A's Members, and A's years do not count B's Allocations

##### Scenario: No search, filter or export

- WHEN an Operator opens the list
- THEN it has no input, button or link other than the page links, and a query string other than `page`, such as `?q=Nowak` or `?export=csv`, changes nothing

##### Scenario: Entry point

- WHEN an Operator opens „Zaplecze”
- THEN it offers „Członkowie”, which opens the list

Frozen by: `apps/web/src/features/members/surface.test.ts` (the route folder, and the guard that runs before any query, so a refused request loads no list data); the „Entry point” scenario gains an assertion in `apps/web/e2e/member-signs-in.spec.ts` (Implementation Plan step 5)

## 📝 Architecture

`apps/web` only; `packages/core`, the schema and the Server Actions' logic are untouched.

| Part                                                                  | Change                                                                                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(operator)/operator/**` → `src/app/(operator)/backoffice/**` | Folder move; `PageProps<"/backoffice/…">` in five pages; home heading and title „Zaplecze”.                                                                                     |
| `src/features/members/routes.ts`, `src/features/transfers/routes.ts`  | `MEMBERS_PATH`, `TRANSFERS_PATH` → `/backoffice/…`. All Operator links and the actions' redirect targets derive from them.                                                      |
| `src/features/auth/panel-nav.ts`                                      | `PanelNavItem["href"]` `"/operator"` → `"/backoffice"`; label „Zaplecze”; doc comment names `/backoffice`.                                                                      |
| `src/app/page.tsx`                                                    | Placeholder card title „Zaplecze”.                                                                                                                                              |
| `src/app/backoffice-routes.test.ts` (new)                             | Route-tree check from step 4 of the Proposed Solution.                                                                                                                          |
| Tests (unit, integration, E2E)                                        | Expected hrefs, redirect targets and labels move to `/backoffice` and „Zaplecze”; `enforcement.test.ts` fixture paths follow the folder.                                        |
| Docs                                                                  | BACKWARD_COMPATIBILITY.md §3, `docs/architecture.md` (diagram label), `apps/web/AGENTS.md` (the guarded-page example path), `.ai/specs/engineering-standards.md` (route table). |

Consumers: the Member panel's navigation (`PanelShell`), every Operator page, and the Operator Server Actions that redirect after a save, settle, correction, deletion or import. The OpenNext Cloudflare build serves the same route tree, so nothing deployment-specific changes. Later stories build on `/backoffice`: #68 (D41) lands Operators there, and #69 hides the Member links for an Operator without membership.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                    | What the user sees                                                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Someone opens an old `/operator…` link (a tester's bookmark, a stale tab)               | The not-found page (Q2). They reach „Zaplecze” from the navigation.                                                                                                                                                        |
| E2  | A form was open on an old `/operator…` page before the deploy and is submitted after it | The submission fails, as a form left open across any deploy can: the page's URL is gone. Nothing is saved; the Operator reopens the form from „Zaplecze”. Not tested, as it depends on the deploy rather than this change. |
| E3  | A Member who is not an Operator opens `/backoffice` or any page under it                | Redirected to `/me`, as before (`requireOperator()`).                                                                                                                                                                      |
| E4  | A visitor without a session opens `/backoffice…`                                        | Redirected to `/sign-in`, as before.                                                                                                                                                                                       |
| E5  | A later story adds an Operator page under a new `(operator)/operator/` folder by habit  | `backoffice-routes.test.ts` fails `npm run check` and names the folder.                                                                                                                                                    |

## 📝 Risks & Impact Review

- **Protected surface, changed without its required path.** Page URLs are protected (BACKWARD_COMPATIBILITY.md §3), and the file asks pre-release changes to keep the habit of a redirect. The owner waived it for this change (Q2) because no one outside the project has access. Impact: anyone who did bookmark `/operator` gets a 404. Rollback: revert the PR; adding a redirect later is a one-entry `next.config.ts` change, so the decision stays cheap to reverse.
- **Issue out of step.** Issue #66's third and fourth acceptance criteria still describe the redirect. The brief is current: D45 supersedes D38's redirect clause, and its summary, the business rule and the d38 record say so. This spec and D45 win over the issue text.
- **Wide but mechanical diff.** About 40 files change, mostly test expectations. The risk is a missed literal; `npm run check`, the integration suite and the E2E suite all assert the new URLs, and the new route-tree test catches a leftover folder.

## 📝 Decisions in play

| Id                           | How this spec uses it                                                                                                                                           | Owner                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| D38                          | Relies on its label and URL. Its redirect clause, _"Old `/operator` URLs redirect to their `/backoffice` counterparts"_, is superseded by D45.                  | Damian Tarnacki (product owner)             |
| D45                          | No redirect from `/operator` (Q2).                                                                                                                              | Damian Tarnacki (product owner), 2026-11-27 |
| D39                          | The new label names no board.                                                                                                                                   | Damian Tarnacki                             |
| D36                          | The discovery prototypes keep „Panel zarządu”.                                                                                                                  | Damian Tarnacki                             |
| N01–N04                      | Untouched: no SaaS, register, period or gateway work.                                                                                                           | Damian Tarnacki                             |
| BACKWARD_COMPATIBILITY.md §3 | Page URLs change without the redirect the pre-release paragraph asks for; waived for this change by the owner (Q2), stated in the PR's Breaking change section. | Maintainer                                  |

## 📋 Phasing

One phase: the rename ships whole. Label and URL are one decision (Q1), and every intermediate state would leave a „Zaplecze” link to `/operator` or a „Panel zarządu” heading on `/backoffice`.

## 📋 Implementation Plan

Phase 1: „Zaplecze” at `/backoffice`.

1. **Characterize (a deliberate deviation from the delta format's committed characterization step).** On the unchanged code, run the tests named in `Frozen by:` (`panel-nav.test.ts`, `features/members/surface.test.ts`, `enforcement.test.ts` and `e2e/member-signs-in.spec.ts`) and confirm they pass. They already pin „Panel zarządu” and `/operator`; no new characterization test is needed, and nothing is committed in this step.
2. **Move the folder and the route constants.** `git mv` the folder; change `MEMBERS_PATH`, `TRANSFERS_PATH`, the `PageProps` type arguments and the nav `href`. Update every unit and integration test that asserts an `/operator…` href or redirect target, the `enforcement.test.ts` fixture paths and `features/members/surface.test.ts`'s `ROUTE_DIR`. Test: `npm run check` and `npm run test:integration` pass.
3. **Relabel.** Nav label, home heading and document title „Zaplecze”; the `/` placeholder card. Update `panel-nav.test.ts` to the new scenarios. Test: `npm run check` passes and `git grep "Panel zarządu" -- apps` finds nothing.
4. **Route-tree check.** Add `src/app/backoffice-routes.test.ts` (Proposed Solution step 4). Test: it passes, and fails when a scratch `(operator)/operator/` folder is added locally.
5. **E2E.** Update `e2e/member-signs-in.spec.ts` (the anonymous loop and the Member's redirect use `/backoffice`; the Operator opens „Zaplecze” at `/backoffice`, sees the heading „Zaplecze” and a „Członkowie” link) and the other E2E specs' URLs, and assert the 404: an anonymous visitor on `/operator` and a signed-in Operator on `/operator/transfers?page=2` both get the not-found page, with the URL unchanged. Test: `npm run build` and `npm run test:e2e` pass.
6. **Docs.** BACKWARD_COMPATIBILITY.md §3 Page URLs row lists `/backoffice`, `/backoffice/members` with `?page=`, `/backoffice/transfers` with `?page=`, `?saved=`, `?settled=`, `?corrected=`, `?deleted=` and `?imported=`, `/backoffice/transfers/new`, `/backoffice/transfers/import`, and `/backoffice/transfers/[transferId]/edit`, `/delete` and `/settle` with `?from=new`. Update `docs/architecture.md`, `apps/web/AGENTS.md` (the guarded-page example path) and every `(operator)/operator/…` row of the route table in `.ai/specs/engineering-standards.md`, including the planned `members/[memberId]` and `rates` rows. Test: `npm run format:check` passes, and `git grep -nE '(^|[^A-Za-z.])/operator([^A-Za-z-]|$)' -- apps docs BACKWARD_COMPATIBILITY.md` lists only the E2E 404 assertions and the route-tree test. On today's code the pattern finds the 34 files that use `/operator` as a URL or as the folder `(operator)/operator`, and skips the 3 that only import `./operator-registry`.
7. **Archive the Delta** into `.ai/specs/capabilities/access.md`, `member-panel.md` and `members-list.md`, and apply the prefix rewrite described at the top of the Delta to `members-list.md` and `transfers.md`, with `Source: .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` on each touched requirement.

The PR title is `feat(web)!: rename the operator panel to zaplecze at /backoffice`, with a Breaking change section (Proposed Solution step 5).
