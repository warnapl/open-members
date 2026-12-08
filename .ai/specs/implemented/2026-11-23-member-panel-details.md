# Member panel: a Member sees their own details, read only

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” and the `/operator` URL, wherever they appear. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-demo-self-host.md` (2026-11-28) — sections: Data Model, the demo seed's synthetic `.example` emails (D47). Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/2026-12-08-members-register-add-edit.md` (2026-12-08) — sections: Delta › „Details shows the Member's own contact fields”. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-23-access-sign-in.md

Status: **Approved by the owner on 2026-11-24 (revision 2).** The owner answered Q1–Q4 on the skeleton on 2026-11-23 and approved revision 2 on 2026-11-24. Revision 2 applies the [pre-implementation review](../../analysis/pre-implement-2026-11-23-member-panel-details.md). Implementation also waits for #11 to merge (see the readiness gate in Dependencies).
Implemented: [#43](https://github.com/warnapl/open-members/pull/43). Moved to `implemented/` on 2026-12-01.
Story: [#14](https://github.com/warnapl/open-members/issues/14) `member-panel/details` · Epic [#6](https://github.com/warnapl/open-members/issues/6) · Depends on [#11](https://github.com/warnapl/open-members/issues/11)
Design authority: [product brief](../product-brief.md) · [engineering standards](../engineering-standards.md) · [#11 spec](2026-11-23-access-sign-in.md)

## 📝 TLDR

A signed-in Member, and an Operator, who is also a Member, will be able to open „Moje dane” (`/me/details`) in their own Member panel and see their email, first name and last name. Nothing on the page can be edited. Today there is no Member panel: #11 is approved but not implemented, and the code has no guards, no member profile and no `/me` page. This story adds one read-only page, one query and two navigation links. The query takes only the signed-in caller's context, so no address or request can name another Member. No data changes are needed, because #11 already stores the names on `MemberProfile` and uses the login email (`User.email`) as the Member's email.

## 📝 Resolved decisions (owner, 2026-11-23)

| #   | Decision                                                                                                                                                                                                                                                                                                                                        | Disputed source                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | The route is `/me/details`. The page heading and the navigation label are „Moje dane”.                                                                                                                                                                                                                                                          | #14 implementation notes: _"A Details route under `(member)/me`; its exact path is decided in the story spec."_ The [standards' route table](../engineering-standards.md#routes) uses English kebab-case segments, such as `/me/payments`.                                                                                                                                                                                                               |
| Q2  | AC3 is met by having **no surface to attack, proven by tests.** The page reads only the caller's own profile. Any query string, such as `?memberId=…`, is ignored, and the caller still sees their own data. A path id (`/me/details/<id>`) is a 404, because no such route exists. No Server Action or route handler reads or changes details. | #14 AC3: _"when they try to read another Member's details through the address or a direct call, then it is refused."_ Against the [standards, Routes](../engineering-standards.md#routes): _"The member panel never takes an ID in the URL. It always shows the signed-in member's own data, so nobody can read someone else's data by editing a URL."_ Under Q2, "refused" means the request never returns another Member's data, not an error message. |
| Q3  | This story adds two navigation links, „Mój panel” (`/me`) and „Moje dane” (`/me/details`). #18 adds its own Transfer history link later.                                                                                                                                                                                                        | [#11 spec, UI/UX](2026-11-23-access-sign-in.md#-uiux): the navigation shows only „Panel zarządu” (Operators) and „Wyloguj”. [Brief, Member panel](../product-brief.md#mvp-scope): _"The Member panel has three parts"_.                                                                                                                                                                                                                                  |
| Q4  | Integration and unit tests, plus a manual QA script on the PR. If Playwright already exists when this story is implemented, for example because #21 has merged, the PR also adds `e2e/member-sees-details.spec.ts`.                                                                                                                             | [#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23): Playwright is deferred to #21 or #25. The [standards, Test placement](../engineering-standards.md#test-placement) say: _"CI runs every level … once the level exists"_.                                                                                                                                                                                               |

**Author's design choices, not owner decisions.** These are within the decided scope, but the owner may override them at approval: the document title „Moje dane – Open Members”, rendering the fields as a description list, and the static ban on `"use cache"` in this feature (E10).

**Split check.** No split was raised. The page and its navigation entry are one capability, and neither is useful without the other.

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues. They search their bank history for transfers or ask a board member. The board member then searches a large Excel sheet … with 200–300 people the questions take real board time"_ ([brief, Problem and audiences](../product-brief.md#problem-and-audiences); [INT, „Jak działa to dziś”]). Details is the part of that self-service view that answers "what does the club have on record for me?". The interview lists the email among the things a Member sees: _"Numer członkowski w formacie `#0000`, imię, nazwisko, e-mail, …"_ ([INT, „Co członek ma widzieć po zalogowaniu?”](../research/interviews/wywiad-produktowy.md)).

**Outcome (future behaviour).**

- A signed-in Member opens „Moje dane” and sees their email, first name and last name. An Operator sees their own details on the same page.
- Nothing on the page can be edited, and no server operation exists that edits these fields.
- No Member can read another Member's details, through the address bar or by calling the server directly.

## 📋 Scope and exclusions

**In scope:**

- The page `app/(member)/me/details/page.tsx`, guarded by `requireMember()`.
- `getOwnDetails(ctx)` in `src/features/member-details/queries.ts`. It returns a DTO with exactly `{ email, firstName, lastName }`.
- The presentational component `MemberDetailsList`.
- The navigation links „Mój panel” and „Moje dane” in #11's `panelNavItems` (Q3).
- An addition to the [standards' route table](../engineering-standards.md#routes) for `/me/details`.
- Tests and a manual QA script mapped to the acceptance criteria (Q4). Playwright only if it already exists.

**Out of scope:**

- **Editing contact details**, and therefore any Server Action in this feature. The brief excludes _"A real member register and real accounts, editing contact details, search, filters and register export"_ ([brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp), item 2).
- **Email on the card**, and the card itself (#21). [Brief decision 8](../product-brief.md#open-decisions): _"yes, on the read-only Details page of the Member panel, not on the card."_
- Membership number, role and paid-through date on Details. The brief lists only _"read-only fields: email, first name, last name"_ ([brief, Member panel](../product-brief.md#mvp-scope)).
- **Viewing another person's contact details, by anyone, including an Operator.** No MVP story grants it. The brief gives the Operator what a Member can do _"for themselves"_, plus the Operator panel ([brief, Users in the MVP](../product-brief.md#problem-and-audiences)). The Operator's members list (#22) shows Members and their fully paid dues years, not contact details.
- The Transfer history page and its navigation link (#18).
- A visual "current page" marker in the navigation. It would need a Client Component for `usePathname()`, and no story needs it yet ([principle 6](../engineering-standards.md#principles)).
- A "how to correct my details" hint on the page. See Research: it is a candidate, but it is not adopted without owner approval.

## 📋 Dependencies

- **Upstream: #11 merged.** From #11 this story uses:
  - `requireMember()` and `OrgContext { organizationId, userId, memberId, role }`.
  - The `MemberProfile` table (`firstName`, `lastName`, `userId`) and its relation to `User` (`email`).
  - The `(member)` layout and `features/auth/panel-nav.ts` (`panelNavItems(role)`).
  - The integration-test infrastructure: the Testcontainers project and the builders for users, Organizations and profiles.
  - The demo seed: Ewa, Kuba and one Operator, all with synthetic `.example` emails.
- **Test setup #11 implies but does not specify.** #11's tests need these, but its spec does not define them, and `apps/web` has no Vitest config today:
  - A way to supply a session cookie to code that reads `next/headers` in integration tests (#11's `guards.int.test.ts` needs one).
  - A unit project that renders `.tsx` components (#11's `sign-in-page.test.tsx` needs one). This story renders with `react-dom/server`'s `renderToStaticMarkup`, which `react-dom` already provides, so it adds no dependency.
  - Handling of `import "server-only"` in the integration project ([#13 spec, Dependencies](2026-11-23-access-operator-only.md#-dependencies) treats it the same way).
- **Closed auth HTTP surface (#11, Q10).** Details relies on it for its read-only and direct-call guarantees: with `/api/auth/*` open, a signed-in Member could change their email or name through Better Auth's `update-user` or `change-email` endpoints. Today `apps/web/src/app/api/auth/[...all]/route.ts` still exports Better Auth's `GET` and `POST`. This story does not test that boundary again. It reuses #11's coverage: `auth-routes.test.ts` and #11's manual step M9 on the built app.
- **Readiness gate.** #11 is approved but not implemented. `apps/web/src/server/` holds only `auth.ts`, `db.ts`, `env.ts` and `health.ts`; the auth catch-all route still exists; and `apps/web/prisma/schema.prisma` has only the Better Auth tables. Before Step 1, the implementer records #11's merge SHA in the PR body and confirms, with a link to the evidence for each:
  1. Every interface and test-setup item listed above.
  2. `app/api/auth/` holds no route, and #11's `auth-routes.test.ts` passes.
  3. #11's PR shows built-app evidence (its M9 or an equivalent) that, **with a valid session**, `POST /api/auth/sign-up/email`, `/api/auth/update-user`, `/api/auth/change-email` and `/api/auth/delete-user` return 404.
  4. `signOutAction` is the shared sign-out used by the `(member)` layout.

  If any of these is missing or differs from #11's spec, this spec is revised and re-approved first ([standard 7](../engineering-standards.md#principles)). The exception is the `server-only` handling: as in #13, Step 2 may add the alias to the integration project only.

- **Related, not blocking: #13.** If #13 has merged, its static page-classification test already requires every page under `app/(member)` to call `requireMember()`. This story adds no action, so it needs neither #13's wrappers nor its Operator registry.
- **Downstream:**
  - #18 adds the Transfer history link next to the two links added here.
  - #21 and #18 can follow the `getOwnDetails(ctx)` pattern: a Member-panel query that takes only `OrgContext` and no id.

## 📝 Prior spec drift

- `.ai/specs/implemented/2026-11-23-access-sign-in.md` (whole spec): **not implemented.** The spec describes guards, `OrgContext`, `Organization`, `MemberProfile`, `/me` and a closed `/api/auth` route. The code has none of them: `apps/web/prisma/schema.prisma` holds only the Better Auth tables, and `apps/web/src/app/api/auth/[...all]/route.ts` exists. This is planned work, not a defect, and the readiness gate above handles it.
- `engineering-standards.md` still uses `board`, `/board/…`, `requireBoard()` and a public `/api/auth/*`. #11's implementation PR amends these (its Q1, Q10 and Q11). This spec uses the amended names.

## 📝 Applicable domain rules

No dues rule (brief rules 1–8) applies, and `packages/core` is not touched. The rules that apply:

1. **A Member sees only their own data** ([brief, Users in the MVP](../product-brief.md#problem-and-audiences)): _"Member: sees only their own data … A Member cannot see other Members or the members list."_
2. **"The profile is read-only"** ([brief, Member panel](../product-brief.md#mvp-scope)). Editing contact details is out of scope (item 2).
3. **Email belongs on Details, not on the card** ([brief decision 8](../product-brief.md#open-decisions)).
4. **The email shown is the login email.** [#11 spec, Q3](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23): _"`MemberProfile` holds the first name, last name and membership number. The email a Member sees is the account's login email (`User.email`)."_ This follows the brief's _"Account separate from membership"_ ([brief, Core](../product-brief.md#core-and-the-future-saas)).
5. **An Operator is also a Member** and keeps their own Member panel ([brief, Roles and access](../product-brief.md#mvp-scope)).
6. **The Member panel never takes an ID in the URL** ([standards, Routes](../engineering-standards.md#routes)).
7. **Server-side checks and Organization context.** Every page calls a guard. Every data function takes `OrgContext` first and filters by `ctx.organizationId`, and Member queries also filter by `ctx.memberId` ([standards, Ownership](../engineering-standards.md#server-side-role-and-ownership-checks)).
8. **DTOs, not rows** ([standards](../engineering-standards.md#server-side-role-and-ownership-checks)): queries return only the fields the UI needs.
9. **Personal data stays out of logs, fixtures, issues and screenshots** ([principle 5](../engineering-standards.md#principles)). Names and email are personal data. Tests use builder-made synthetic values. QA screenshots show only the fictional demo club's seeded people.

## 📝 Research

- **Odoo portal ("My Account")** and **Wild Apricot member profiles** let a member edit their own contact details, with board approval in some setups. The MVP skips this ([brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp), item 2), along with the whole cost: change history, re-verifying a changed email, and an approval queue.
- **CiviCRM's contact dashboard** separates the login account from the contact record. That matches decision 4 above, and explains why Details shows the login email and not a separate "contact email" field.
- **What they get right that this spec does not adopt yet:** a read-only profile usually tells the member how to get a correction, for example _„Aby poprawić dane, skontaktuj się z zarządem.”_ It costs one sentence. It is not in the brief or the acceptance criteria, so it is **a candidate for an owner decision, not a requirement** (see Follow-ups).
- **Rendering choice:** read-only values are shown as a description list (`<dl>`), not as disabled inputs. Disabled inputs look editable, are skipped or announced as "dimmed" by screen readers, and would contradict AC2's _"no edit controls"_.

## 📝 Proposed Solution

```text
app/(member)/me/details/page.tsx          Server Component, no params or searchParams
  └─ <Suspense> → MemberDetailsSection     async: requireMember() → getOwnDetails(ctx) → <MemberDetailsList details={…} />
features/member-details/
  queries.ts                               import "server-only"; getOwnDetails(ctx: OrgContext): Promise<OwnDetails | null>
  components/member-details-list.tsx       presentational: <dl> with three rows, no controls
features/auth/panel-nav.ts                 panelNavItems(role) gains „Mój panel” and „Moje dane”
```

1. **The query takes the context and nothing else.**

   ```ts
   export type OwnDetails = { email: string; firstName: string; lastName: string };

   export async function getOwnDetails(ctx: OrgContext): Promise<OwnDetails | null> {
     const row = await db.memberProfile.findFirst({
       where: { organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId },
       select: { firstName: true, lastName: true, user: { select: { email: true } } },
     });
     if (!row?.user) return null;
     return { email: row.user.email, firstName: row.firstName, lastName: row.lastName };
   }
   ```

   - There is no id parameter. The only way to choose a profile is through `ctx`, which `requireMember()` builds from the session. That is the structural guarantee behind AC3.
   - Filtering by `userId` as well as `memberId` is defence in depth. It costs nothing, and it keeps the query correct even if a future guard built `ctx` differently.
   - It never uses `"use cache"`. Personal data must not be cached across requests or users. The page is dynamic because the guard reads the session cookie.
   - `null` means the profile was unlinked, deleted or relinked to another account between the guard and the query in the same request. The page then calls `notFound()`, which reveals nothing (Data Model, read contract).
   - The guard-before-read order is enforced by types, not only by review: `getOwnDetails` needs an `OrgContext`, and only `requireMember()` and `requireOperator()` produce one.

2. **The page** does not declare or read `params` or `searchParams`. Its only data path is `requireMember()` → `getOwnDetails(ctx)`. Following #11, request-time data streams behind `<Suspense>`, because Cache Components is enabled (`apps/web/next.config.ts`), and the page calls its own guard rather than relying on the layout.

   **Consequence of streaming.** The guard and the query run after the static shell has started streaming with status 200. The Next.js 16.4 docs say that `redirect()` in a streaming context _"will insert a meta tag to emit the redirect on the client side"_ (`next/dist/docs/01-app/03-api-reference/04-functions/redirect.md`), and that after `notFound()` _"the response … keeps its `200` status. Next.js adds a `noindex` tag"_ (`…/04-functions/not-found.md`). So:
   - An anonymous or no-profile request usually gets a 200 response that contains the shell (heading, loading text) and a client-side redirect. A browser follows it; `curl` sees the meta tag, not a 3xx. If a future Next.js version or #11's layout redirects before streaming starts, a 3xx is equally acceptable. The contract is the destination and the absence of personal data, not the status code.
   - **The shell and the `<Suspense>` fallback must never contain personal data.** Only the streamed section after the guard does. The `<h1>` „Moje dane” sits in the static shell, outside `<Suspense>`. The fallback holds only the loading text.
   - A path id (`/me/details/<id>`) is different: no route matches, so Next.js returns a real 404 before anything streams.

3. **No write path.** `features/member-details/` has no `actions.ts`, and no route handler is added. #11 removes the Better Auth HTTP routes, so `update-user` and `change-email` will not be reachable either ([#11 spec, Q10](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)). That removal is a readiness-gate item, not something this story builds.
4. **Navigation (Q3).** `panelNavItems(role)` returns, in order: „Mój panel” → `/me`, „Moje dane” → `/me/details`, then „Panel zarządu” → `/operator` for Operators only. „Wyloguj” stays the sign-out form that #11 renders.

**Alternatives rejected:**

- **Reuse the profile that `requireMember()` already loaded.** It would save one query, but `OrgContext` would have to carry names, or the guard would have to return a richer object. Both widen a contract that #13, #18, #21 and #22 depend on, to save one indexed lookup.
- **A details Server Action or `/api/me` endpoint.** The page is a Server Component, so nothing needs one, and any endpoint is a surface AC3 would then have to defend.
- **Disabled form inputs** (see Research).

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef planned fill:#fde68a,color:#111,stroke:#b45309
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    p["/me/details page"]:::new
    q["getOwnDetails(ctx)"]:::new
    c["MemberDetailsList"]:::new
    nav["panelNavItems (+2 links)"]:::new
    g["requireMember() → OrgContext (#11)"]:::planned
    db["MemberProfile + User (#11 / init_auth)"]:::planned
    layout["(member) layout (#11)"]:::planned
    p --> g
    p --> q --> db
    p --> c
    layout --> nav
```

Takeaway: the page depends only on #11's guard and tables. Its one query is keyed by the guard's context, and nothing in this story accepts input from the request.

**Files** (under `apps/web/src`, except `tests/` and `e2e/`, which sit directly under `apps/web/`):

| Area     | Files                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Features | `features/member-details/queries.ts`, `features/member-details/components/member-details-list.tsx`; changed: `features/auth/panel-nav.ts`                                                                                                                                |
| Routes   | `app/(member)/me/details/page.tsx`                                                                                                                                                                                                                                       |
| Tests    | `tests/integration/member-details.int.test.ts`, `features/member-details/components/member-details-list.test.tsx`, `features/member-details/surface.test.ts`, `features/auth/panel-nav.test.ts` (changed), `e2e/member-sees-details.spec.ts` (only if Playwright exists) |
| Docs     | `.ai/specs/engineering-standards.md` (route table), `BACKWARD_COMPATIBILITY.md` (page URLs), `.ai/specs/capabilities/member-panel.md` (archive)                                                                                                                          |

## 📝 Role and ownership matrix

The columns follow [#11's matrix](2026-11-23-access-sign-in.md#-role-and-ownership-matrix). "Other-org profile" is an account whose only member profile is in another Organization. "Other-org Operator" is an Operator in another Organization who is only a Member in the configured one. "X" is another Member of the configured Organization.

| Route or operation                         | Anonymous     | Account, no profile | Other-org profile   | Member                           | Other-org Operator | Operator                    |
| ------------------------------------------ | ------------- | ------------------- | ------------------- | -------------------------------- | ------------------ | --------------------------- |
| `GET /me/details`                          | → `/sign-in`¹ | → `/no-membership`¹ | → `/no-membership`¹ | own email, first and last name   | own, as a Member   | own, same page              |
| `GET /me/details?memberId=<X>` (any query) | → `/sign-in`¹ | → `/no-membership`¹ | → `/no-membership`¹ | own data, query ignored          | own                | own                         |
| `GET /me/details/<X>`                      | 404           | 404                 | 404                 | 404                              | 404                | 404                         |
| Edit any details field                     | no operation  | no operation        | no operation        | no operation                     | no operation       | no operation                |
| `getOwnDetails(ctx)`                       | unreachable   | unreachable         | unreachable         | server-only; own profile via ctx | own                | own                         |
| Nav „Mój panel”, „Moje dane”               | not shown     | not shown           | not shown           | shown                            | shown              | shown, plus „Panel zarządu” |

¹ Usually a client-side redirect in a 200 response, because the guard runs in the streamed section (Proposed Solution, item 2). The contract is the destination and a response with no personal data, not the status code.

**Ownership.** The only key into `member_profiles` is `ctx` from `requireMember()`, which #11 builds from the session and the configured Organization. `queries.ts` starts with `import "server-only"`, so a client bundle cannot import it, and it is not a Server Action, so it has no public POST endpoint. The 404 for a path id is Next.js's default for an unmatched route: no catch-all or dynamic segment exists under `/me/details`.

## 📝 Data Model

**No changes.** No migration, no new field and no seed change. The page reads two columns of `member_profiles` (`first_name`, `last_name`) and one of `users` (`email`), all created by #11 and `init_auth`. The demo seed already gives Ewa, Kuba and the Operator names and synthetic `.example` emails. Because no entities change, no data-model graph is generated.

**Read contract.**

- On each fresh, authorized server render, Details reads the current `member_profiles.first_name` and `last_name` of the caller's profile in the configured Organization, and the `users.email` of the account linked to it. Nothing is denormalized or stored for this page.
- It writes nothing: no contact, membership or dues data.
- In the MVP these values change only through the seed or direct database edits. Contact editing and member removal are out of scope, and #11's `onDelete: Restrict` stops a linked account from being deleted.
- If the profile is unlinked, deleted or relinked to another account between the guard and the query, that in-flight render returns the generic not-found UI with no fields (E3). The next fresh request runs `requireMember()` again: an account with no profile in the configured Organization goes to `/no-membership`, and an account that now holds a different profile sees that profile.

**Sensitive data.** Email, first name and last name are personal data. They leave the server in two forms of the same dynamic response: the HTML of a full page load, and the React Server Component payload that the client router fetches on client navigation (for example, choosing „Moje dane” from `/me`). Both are produced per request after the guard, neither is cached by `"use cache"`, and neither is logged. Integration fixtures use builder-made synthetic values, and screenshots show only the seeded fictional club.

## 📝 UI/UX

All text is in Polish. The baseline is #11's Member-panel shell: the `(member)` layout with its navigation and „Wyloguj” form ([#11 spec, UI/UX](2026-11-23-access-sign-in.md#-uiux)). The readiness gate confirms it as built.

- **`/me/details`, by state:**

  | State                                         | What the main content shows                                                                                                                                                       |
  | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Shell (always, before the guard)              | `<h1>` „Moje dane”. The document title is „Moje dane – Open Members”.                                                                                                             |
  | Loading (`<Suspense>` fallback)               | Only „Wczytywanie…”. No personal data.                                                                                                                                            |
  | Loaded                                        | A `<dl>` with three rows, in this order: „E-mail”, „Imię”, „Nazwisko”. Values are plain text. Long values wrap (`break-words`) and are never truncated.                           |
  | Authorized but no row (E3)                    | Next.js's generic not-found UI, or #11's `not-found.tsx` if it adds one. No fields.                                                                                               |
  | Error, for example the database is down (E12) | Next.js's generic error UI, or the nearest `error.tsx` that #11 provides. This story adds no `error.tsx`. The response contains no personal data, and this story adds no logging. |

  In every state the main content has no `<form>`, `<input>`, `<textarea>`, `<select>`, `contenteditable` element or button.

- **Navigation** on every Member-panel page: „Mój panel”, „Moje dane”, „Panel zarządu” (Operators only), and the „Wyloguj” button. The links are plain `<Link>`s and keyboard-reachable.

No prototype exists. The page is one heading and a three-row list, so `om-ux-design` is not needed.

## 📝 Delta

### Capability: member-panel

#### ADDED Requirement: Details shows the Member's own contact fields

The system SHALL show the signed-in Member's login email, first name and last name on `/me/details`.

##### Scenario: Member opens Details

- WHEN Ewa, a signed-in Member, opens „Moje dane”
- THEN `/me/details` shows her email, first name and last name, and no other Member's data

##### Scenario: Operator opens Details

- WHEN a signed-in Operator opens „Moje dane”
- THEN the same page shows the Operator's own email, first name and last name

#### ADDED Requirement: Details is read-only

The system SHALL offer no control and no server operation that changes the email, first name or last name.

##### Scenario: Page has no edit controls

- WHEN `/me/details` is rendered
- THEN its main content, outside the shared panel navigation, contains no form, input, textarea, select, editable element or button, and the only form on the page is #11's „Wyloguj” sign-out

#### ADDED Requirement: Details never returns another Member's data

The system SHALL return only the caller's own details, whatever the request's path, query or body says.

##### Scenario: Member id in the query string

- WHEN Ewa opens `/me/details?memberId=<Kuba's profile id>`
- THEN the page shows Ewa's own details

##### Scenario: Member id in the path

- WHEN Ewa opens `/me/details/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's details

##### Scenario: Direct call

- WHEN any client tries to read or change details other than by loading `/me/details`
- THEN no Server Action or route handler exists for it, and no Member's data is returned or changed

#### ADDED Requirement: Details requires membership

The system SHALL show Details only to a session with a member profile in the configured Organization.

##### Scenario: Anonymous visitor

- WHEN a visitor without a valid session opens `/me/details`
- THEN their browser is redirected to `/sign-in`, and the response contains no Member's data

##### Scenario: Account without membership

- WHEN an account with no member profile in the configured Organization opens `/me/details`
- THEN it is redirected to `/no-membership`

#### ADDED Requirement: Member panel navigation

The system SHALL offer „Mój panel” and „Moje dane” on every Member-panel page, and „Panel zarządu” only to Operators.

##### Scenario: Member navigates to Details

- WHEN a Member on `/me` chooses „Moje dane”
- THEN `/me/details` opens, and „Mój panel” returns to `/me`

No requirement is MODIFIED or REMOVED. #11's navigation scenario (_"the navigation offers „Panel zarządu”, which opens `/operator`"_) still holds. #11 has not shipped, so there is no behaviour to characterize.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                          | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | No session, or an expired or ended session                                                                    | `requireMember()` redirects to `/sign-in` ([#11 E4](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)). Because the page streams, this is a client-side redirect in a 200 response that holds only the shell.                                                                                                                                                                                                                                                                                                                                       |
| E2  | Account without a profile in the configured Organization                                                      | Client-side redirect to `/no-membership`, as in E1. No data is shown.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| E3  | Profile unlinked, deleted or relinked to another account between the guard and the query, in the same request | `getOwnDetails` returns `null`, and the page calls `notFound()`: the not-found UI in a 200 response with a `noindex` tag, and no fields. The next fresh request runs the guard again (Data Model, read contract; [#11 E5b](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).                                                                                                                                                                                                                                                                      |
| E4  | Operator downgraded to Member while signed in                                                                 | Details still works. „Panel zarządu” stays in the navigation until a full page load, because layouts do not re-run on client navigation ([#11 spec, Architecture](2026-11-23-access-sign-in.md#-architecture)). Opening `/operator` still redirects to `/me`.                                                                                                                                                                                                                                                                                                  |
| E5  | One account with profiles, under different names, in two Organizations                                        | Only the configured Organization's first and last name are shown. The email is the single account email ([#11 E7](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)). An account whose only profile is in another Organization goes to `/no-membership` and receives no profile fields.                                                                                                                                                                                                                                                             |
| E6  | Any query string, including `memberId`, `id` or `userId`                                                      | Ignored. The page never reads `searchParams`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| E7  | Any path below `/me/details`                                                                                  | 404 from Next.js. No dynamic segment exists under `/me/details`, and no catch-all exists above it.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| E8  | Long email or name, or Polish characters (`Łucja Źdźbło-Wąsowska`)                                            | Shown in full, wrapped, and HTML-escaped by React.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| E9  | Email letter case                                                                                             | Shown as stored. Better Auth lower-cases emails when it creates and looks up an account ([#11 E8](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)), and the seed stores lower-case emails.                                                                                                                                                                                                                                                                                                                                                        |
| E10 | Caching of personal data                                                                                      | The page is dynamic and the query has no `"use cache"`. A static test fails if `"use cache"` appears in `features/member-details/` or `app/(member)/me/details/`. M7 records the `Cache-Control` header of the **authenticated** HTML and RSC responses on the built app. This story cannot control a reverse proxy in front of a self-hosted install; #25's self-hosting docs must say not to cache `/me/*`.                                                                                                                                                  |
| E11 | Back button or history after sign-out, or after switching accounts                                            | Two different things. **A new server request** (reload, typing the URL, a link that reaches the server) always runs the guard. **A previously rendered view** restored from the browser's back-forward cache, or from the client router's cache of a page already visited in that tab, may show the earlier data without a server request. That is the browser's own history of what this user already saw, accepted as in #11. M7 checks that signing in as a different Member in the same browser never shows the previous Member's data on a fresh request. |
| E12 | Database unreachable                                                                                          | The generic error UI (see UI/UX). The response holds no personal data, and this story adds no logging. The query's failure is a connection error that holds no member data. M8 checks the response and the server log.                                                                                                                                                                                                                                                                                                                                         |
| E13 | Someone tries to change their email through Better Auth                                                       | No HTTP route exists ([#11 Q10](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)). `POST /api/auth/change-email` and `/api/auth/update-user` return 404.                                                                                                                                                                                                                                                                                                                                                                                     |

## 📝 Verification plan

**Test layers** follow [#11's plan](2026-11-23-access-sign-in.md#-verification-plan): integration tests with Testcontainers and builders, unit tests next to their subjects, and a manual QA script on the PR. Add a Playwright journey only if Playwright exists when this is implemented (Q4).

| Acceptance criterion or rule                                                                                    | Automated test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Manual QA       |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| **AC1:** _"Given a signed-in Member, when they open Details, then it shows email, first name and last name."_   | `member-details.int.test.ts`: with Ewa's session cookie, `requireMember()` then `getOwnDetails(ctx)` returns exactly `{ email, firstName, lastName }` with Ewa's builder values, and the object has exactly those three keys. The same holds for an Operator. `member-details-list.test.tsx` (unit render): the list shows „E-mail”, „Imię”, „Nazwisko” and the three values, in order. **The rendered page is manual-backed:** async Server Components cannot be rendered in Vitest, so the page's composition is proven by M1, M2a and M2b (the optional E2E replaces M1 only).                                                                                                                                                                                                                                                                                                                                                      | M1, M2a, M2b    |
| **AC2:** _"Given Details, then there are no edit controls."_                                                    | `member-details-list.test.tsx`: the rendered markup contains no `form`, `input`, `textarea`, `select`, `button` or `contenteditable`. `surface.test.ts` (static, parses source without importing it, scoped to Details): the JSX in `app/(member)/me/details/page.tsx` contains no `form`, `input`, `textarea`, `select` or `button` element and no `contentEditable` prop; there is no `actions.ts` in `features/member-details/`; and no `"use server"` directive appears in `features/member-details/` or `app/(member)/me/details/`. Static checks are tripwires only: **the real page's read-only main content and its single shared sign-out form are proven on the built app (M1).**                                                                                                                                                                                                                                            | M1              |
| **AC3 (address):** _"when they try to read another Member's details through the address … then it is refused."_ | `member-details.int.test.ts`: Organization A holds Ewa, Kuba and the Operator, and Organization B holds a fourth person, all with distinct builder values. Ewa is **not** the first row inserted. Each of the three A contexts returns only its own values. A context with `organizationId` A but the B person's `memberId` and `userId` returns `null`, which fails if the `organizationId` filter is dropped. A context whose `userId` does not match its `memberId` returns `null`. `surface.test.ts`: no dynamic (`[x]`), catch-all (`[...x]`) or optional catch-all (`[[...x]]`) segment in `app/(member)/me/details/`, and no catch-all in its ancestors `app/(member)/` and `app/(member)/me/`, the only places one could match `/me/details/<id>`; and `page.tsx` does not reference `params` or `searchParams`. The rendered behaviour with an unrelated id in the query and in the path is proven on the built app (M3, M4). | M3, M4          |
| **AC3 (direct call):** _"… or a direct call, then it is refused."_                                              | The evidence is absence plus an inherited boundary. **Absence:** `surface.test.ts` finds no `actions.ts` or `"use server"` in the Details feature or route, and no `route.ts` in `app/(member)/me/details/`; `getOwnDetails` is behind `import "server-only"`, which `surface.test.ts` asserts is the first statement of `queries.ts`. **Inherited:** #11's closure of `/api/auth/*` (readiness gate, items 2 and 3). Repository-wide action and guard enforcement is #13's, not this story's; once #13 merges, the overlapping checks here may be removed.                                                                                                                                                                                                                                                                                                                                                                            | M5              |
| Details requires membership (Delta)                                                                             | Covered by #11's `guards.int.test.ts` for `requireMember()`. `surface.test.ts` asserts that `page.tsx` calls `requireMember()`; #13's page classification also asserts it once merged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | M5, M6          |
| Navigation (Q3)                                                                                                 | `panel-nav.test.ts` (changed): `panelNavItems("member")` is „Mój panel”, „Moje dane”; `panelNavItems("operator")` adds „Panel zarządu” last.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | M2a, M2b        |
| E3 and the read contract: profile unlinked, deleted or relinked mid-request                                     | `member-details.int.test.ts`: with the context taken before each change, `getOwnDetails(ctx)` returns `null` after `user_id` is set to null, after the profile row is deleted, and after `user_id` is set to another account. The route's not-found rendering is the framework's `notFound()` contract and is **not** reproduced on the built app, because a change between the guard and the query inside one request cannot be triggered reliably by hand.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | (none)          |
| E5: one account, two Organizations                                                                              | `member-details.int.test.ts`: one `User` with a profile in A („Anna Nowak”) and one in B („Anna Kowalska”). With that user's session, `requireMember()` then `getOwnDetails(ctx)` returns the A names and the shared email. An account whose only profile is in B is covered by #11's guard test and by M6 on the built app.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | M6              |
| E10, E11: no caching or reuse of personal data across callers                                                   | `surface.test.ts`: no `"use cache"` directive in `features/member-details/` or `app/(member)/me/details/`. Cross-caller isolation of the HTML and RSC responses is proven on the built app.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | M7              |
| E12: database unreachable                                                                                       | Not automated: it depends on the framework's error handling.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | M8              |
| E8: long and Polish values                                                                                      | `member-details-list.test.tsx`: a 120-character email and `Łucja Źdźbło-Wąsowska` render in full and escaped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | (none)          |
| Optional E2E (Q4)                                                                                               | `e2e/member-sees-details.spec.ts`, only if Playwright exists: seeded Ewa signs in, chooses „Moje dane”, sees her three values, the main content has no form control or button, and `?memberId=<Kuba's id>` still shows Ewa. It replaces only the manual steps it covers in full: M1 and M3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | replaces M1, M3 |

**Manual QA script.** Run it on the PR against a production build with the seeded demo, and attach screenshots, because the issue is risk-high. Start the app with `npm run build`, then `npm run start -w @open-members/web` (the root package has no `start` script). The app builds with `output: "standalone"`. If `next start` refuses to serve it, use the CI launch path instead: copy `apps/web/.next/static` to `apps/web/.next/standalone/apps/web/.next/static`, then run `node apps/web/.next/standalone/apps/web/server.js`. Record which one was used.

1. **M1.** Sign in as Ewa and choose „Moje dane”. The URL is `/me/details` and the page shows Ewa's email, first name and last name. Nothing is editable: Tab moves only through the navigation links and „Wyloguj”, the main content has no form control or button, and the only form on the page is „Wyloguj”.
2. **M2a.** As Ewa, the navigation shows „Mój panel” and „Moje dane”, and **no** „Panel zarządu”. „Mój panel” returns to `/me`, and „Moje dane” opens Details again.
3. **M2b.** Sign in as the Operator. The navigation shows „Mój panel”, „Moje dane” and „Panel zarządu”. „Moje dane” shows the Operator's own details, „Mój panel” returns to `/me`, and „Panel zarządu” opens `/operator`.
4. **M3.** As Ewa, open `/me/details?memberId=<Kuba's profile id>`, with the id taken from the database. Ewa's details are shown, and the page source contains none of Kuba's values.
5. **M4.** As Ewa, open `/me/details/<Kuba's profile id>`. The response status is 404 and shows no names.
6. **M5.** Without a session:
   - In a private browser window, opening `/me/details` ends on `/sign-in`.
   - `curl -i /me/details` without a cookie: record the status. Accept either a 200 with a redirect to `/sign-in` in the body or a 3xx to `/sign-in`. The body contains no name or email from the seed.
   - #11's closure of `/api/auth/*` is checked at the readiness gate, not again here.
7. **M6.** A QA account whose only profile is in another Organization (from a builder script, not the seed) opens `/me/details`. The browser ends on `/no-membership`, and the response body contains none of that profile's fields.
8. **M7.** Privacy across callers. Use the browser's network panel.
   - As Ewa, load `/me/details` with a full page load. Then go to `/me` and choose „Moje dane” again, which makes a client navigation. Inspect both the HTML response and the RSC response (the request with the `RSC: 1` header). Each contains Ewa's three values and no other Member's values. Record both responses' `Cache-Control` headers in the PR. Expect `private`, `no-store` or `no-cache`. A `public` or `s-maxage` value blocks the PR.
   - Sign out. Reload `/me/details`: it goes to `/sign-in`.
   - In the same browser, sign in as Kuba and open „Moje dane” through a fresh server request. Only Kuba's values appear, in the page and in the responses.
   - Separately, press Back to before the sign-out. Note whether a previously rendered view appears without a server request (E11). This is recorded, not failed.
9. **M8.** Signed in as Ewa, stop the database with `npm run db:down`, then reload `/me/details`. The generic error UI appears, the response contains no seeded name or email, and the server log has no email or name. Start the database again with `npm run db:up`.

## 📝 Risks & Impact Review

- **Low blast radius.** No schema, migration, data, dependency or environment change.
- **One additive page contract.** `GET /me/details` is a new bookmarkable page URL. Its contract is the Role and ownership matrix: own data only, query ignored, 404 below it, and redirects for no session or no profile. Under [BACKWARD_COMPATIBILITY.md, HTTP endpoints](../../../BACKWARD_COMPATIBILITY.md#3-http-endpoints), page URLs are protected once shipped, so a later rename keeps a redirect from `/me/details`. This story moves or removes no existing URL. The removal of `/api/auth/*` belongs to #11 and its own compatibility review.
- **Rollback.** Revert the PR. That removes the page and its two navigation links, with no data migration.
- **Precedent for Member-panel queries.** `getOwnDetails(ctx)` sets the pattern of "`OrgContext` only, no id parameter" that #18 and #21 are expected to follow. A later story that adds an id parameter to a Member query would reopen AC3-style risks. `surface.test.ts` checks only Details. Making the pattern a rule for every Member query is a separate standards change (see Follow-ups), not part of this story.
- **Caching is the realistic leak.** The one way this page could show one Member's data to another is a cache: someone adds `"use cache"` to the query, or a reverse proxy caches `/me/*`. The static test and M7 cover the app's side. The proxy belongs to the self-hosting docs (#25).
- **`panelNavItems` is shared with #18 and #21.** The order fixed here (home, details, then Operator) is what #18 extends.
- **Product direction, not a defect:** a Member with a wrong name or email has no in-app way to report it. That is the brief's choice (out-of-scope item 2), and the candidate hint in Research would mitigate it.

## 📝 Decisions in play

- **Relies on:**
  - Brief: Member panel (three parts, _"The profile is read-only"_); Users in the MVP (_"sees only their own data"_); Roles and access; Out of scope item 2; decision 8 (email on Details, not the card).
  - #11 spec: Q1 (`operator` naming, `/operator`), Q3 (email is `User.email`), Q8 (Playwright deferred), Q10 (no Better Auth HTTP routes).
  - Engineering standards: principles 2, 3, 5 and 7; Routes (no id in the Member panel URL); Ownership; DTOs, not rows.
- **Supersedes:** nothing. The route-table addition to the standards is additive and needs no superseding decision.
- **Owner approval:** revision 2, approved by the product owner on 2026-11-24.

## 📋 Phasing

One PR: `feat(web): show a member's own details read only`. It leaves the app building and `npm run check` green. It follows #11's merge, and is independent of #13, #18 and #21.

## 📋 Implementation Plan

**Phase 1: Details page**

1. **Readiness gate.** Record #11's merge SHA in the PR body, and link the evidence for each readiness-gate item in Dependencies, including the closed `/api/auth/*` surface with a valid session. Check: `npm run check` is green on the branch before any change.
2. **Query.** Add `features/member-details/queries.ts` with `getOwnDetails(ctx)` and the `OwnDetails` type. Check: `member-details.int.test.ts` covers AC1, AC3 (address), E3 (unlink, delete, relink) and E5.
3. **Component.** Add `MemberDetailsList` as a presentational component that takes `OwnDetails`. Check: `member-details-list.test.tsx` covers AC1 rendering, AC2 and E8.
4. **Page.** Add `app/(member)/me/details/page.tsx`: the heading in the static shell, `<Suspense>` with the loading text, `requireMember()`, `getOwnDetails`, `notFound()` on `null`, and metadata. Add `features/member-details/surface.test.ts` with the Details-scoped static checks listed in the Verification plan. Check: `surface.test.ts` and `npm run build`.
5. **Navigation.** Add „Mój panel” and „Moje dane” to `panelNavItems`. Check: the updated `panel-nav.test.ts`.
6. **Docs.** Add `(member)/me/details/page.tsx  /me/details  member details (story spec)` to the route table in `engineering-standards.md`, and add `/me/details` to the page URLs listed in `BACKWARD_COMPATIBILITY.md`, section 3. Check: `npm run format:check`.
7. **E2E, only if Playwright exists.** Add `e2e/member-sees-details.spec.ts`. Check: it passes locally and in CI.
8. **Archive and verify.** Archive the Delta into `.ai/specs/capabilities/member-panel.md`. Run `npm run check` and `npm run build`, run manual QA M1–M8 (except the steps the E2E journey replaces) on the production build, and attach the screenshots and recorded headers.

**Follow-ups (need owner approval before any tracker edits):**

- Decide whether Details shows _„Aby poprawić dane, skontaktuj się z zarządem.”_ (Research). If yes, it is one line in this story or a tiny follow-up.
- Consider a standards rule that Member-panel queries take `OrgContext` only, with a repository-wide static check, once #18 and #21 add the second and third cases ([principle 6](../engineering-standards.md#principles)).
- Note for #25's self-hosting docs: a reverse proxy must not cache `/me/*` (E10).
- Correct #13's spec or issue notes: its Dependencies list #14 among the stories that add a Server Action, but #14 adds none.
- Correct #11's manual QA command: it uses `npm run start`, but the root package has no `start` script (see this spec's Manual QA script).
