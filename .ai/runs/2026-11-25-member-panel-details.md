# Execution plan: a Member sees their own details, read only

Source doc: .ai/specs/2026-11-23-member-panel-details.md
Issue: #14 (story), closed by this PR
Upstream: #11 merged as c05fe441 (PR #34)
Status: complete

## Goal

Implement the approved member-details spec: a signed-in Member, or an Operator, opens „Moje dane” (`/me/details`) and sees their own email, first name and last name, read only. The only key into the data is the guard's `OrgContext`, so no address or request can name another Member.

## Scope

The spec's Implementation Plan, steps 1–8:

- the readiness gate;
- `getOwnDetails(ctx)` in `features/member-details/queries.ts`;
- the presentational `MemberDetailsList`;
- the page `app/(member)/me/details/page.tsx` and the Details-scoped `surface.test.ts`;
- „Mój panel” and „Moje dane” in `panelNavItems`;
- the route table in `engineering-standards.md` and the page URLs in `BACKWARD_COMPATIBILITY.md`;
- the Delta archive into `.ai/specs/capabilities/member-panel.md`.

## Non-goals

These come from the spec's Out of scope:

- editing contact details, and any Server Action or route handler in this feature;
- the member card and the email on it (#21);
- membership number, role or paid-through date on Details;
- viewing another person's contact details, by anyone;
- the Transfer history page and its link (#18);
- a "current page" marker in the navigation;
- the „Aby poprawić dane…” hint (owner follow-up).

Step 7 (Playwright journey) does not apply: `apps/web` has no Playwright setup, so the spec's Q4 leaves it out.

## Readiness gate (step 1)

#11 merged as c05fe441 (PR #34). Each item was checked against `main` (26d2fe6c):

1. **Interfaces and test setup.**
   - `requireMember()` and `OrgContext { organizationId, userId, memberId, role }`: `apps/web/src/server/guards.ts`, `apps/web/src/server/org-context.ts`.
   - `MemberProfile` (`firstName`, `lastName`, `userId`) and its `User` relation: `apps/web/prisma/schema.prisma`.
   - The `(member)` layout renders `PanelShell`, whose navigation comes from `panelNavItems(role)` in `features/auth/panel-nav.ts`.
   - Testcontainers project, builders (`buildConfiguredOrganization`, `buildOrganization`, `buildMember`, `buildMemberProfile`), session cookie jar (`testRequest`, `signInAs`): `apps/web/tests/integration/`.
   - The demo seed (Ewa, Kuba, one Operator, `.example` emails): `apps/web/prisma/seed.ts`.
   - Unit `.tsx` rendering with `renderToStaticMarkup` already works (`sign-in-page.test.tsx`).
   - `server-only` is aliased in both Vitest projects, so no alias is added.
2. `app/api/auth/` holds no route, and `src/app/auth-routes.test.ts` guards that.
3. PR #34 records M9 on the built app: `/api/auth/*` → 404 for sign-up, sign-in, update-user, change-email and delete-user. Its text does not say "with a valid session". No route file exists, so the 404 cannot depend on the session; this run rechecks the four paths with a valid session cookie on the built app during QA.
4. `signOutAction` is the shared sign-out: `features/auth/components/sign-out-button.tsx`, rendered by `PanelShell`.

**#13 has also merged** (PR #36). Its `enforcement.test.ts` already requires every page under `app/(member)` to call `requireMember()`.

**One difference, decided in this run.** The spec proposes the document title „Moje dane – Open Members” as an author's choice the owner may override. #11 set the convention „Mój panel · Open Members” and „Panel zarządu · Open Members”. This run uses „Moje dane · Open Members” to match. The PR records it.

## Implementation Plan

### Phase 1: Query and component

1. Add `features/member-details/queries.ts` with `getOwnDetails(ctx)` and `OwnDetails`. Add `tests/integration/member-details.int.test.ts` for AC1, AC3 (address), E3 (unlink, delete, relink) and E5.
2. Add `MemberDetailsList` and `member-details-list.test.tsx` for AC1 rendering, AC2 and E8.

### Phase 2: Page and navigation

3. Add `app/(member)/me/details/page.tsx` (static heading, `<Suspense>` with „Wczytywanie…”, `requireMember()`, `getOwnDetails`, `notFound()` on `null`, metadata) and `features/member-details/surface.test.ts` with the Details-scoped static checks.
4. Add „Moje dane” to `panelNavItems` after „Mój panel”, and update `panel-nav.test.ts`.

### Phase 3: Docs and archive

5. Add `/me/details` to the route table in `engineering-standards.md` and to the page URLs in `BACKWARD_COMPATIBILITY.md`, section 3.
6. Archive the Delta into `.ai/specs/capabilities/member-panel.md`.

## Risks

- The page streams, so redirects arrive as client-side redirects in a 200 response. The spec accepts this; QA records the status.
- The query must never be cached across callers. `surface.test.ts` bans `"use cache"` in the feature and the route; QA M7 records `Cache-Control`.
- `panelNavItems` is shared with #18 and #21. The order fixed here is home, details, Operator.

## Progress

PR: #43

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Query and component

- [x] 1.1 Add getOwnDetails query with integration tests — 3a1b7902
- [x] 1.2 Add MemberDetailsList component with unit tests — ab7891ac

### Phase 2: Page and navigation

- [x] 2.1 Add the /me/details page and the surface test — fd14d0da
- [x] 2.2 Add the Moje dane navigation link — 6c547759

### Phase 3: Docs and archive

- [x] 3.1 Add /me/details to the route table and compatibility list — 90e0829f
- [x] 3.2 Archive the Delta into capabilities/member-panel.md — ea0eb117
