# Access: only Operators can use the Operator panel, enforced on the server

Extends: .ai/specs/2026-11-23-access-sign-in.md

Status: **Draft, ready for owner approval.** The owner answered Q1–Q6 on the skeleton and Q7–Q8, which came up during design, on 2026-11-23.
Story: [#13](https://github.com/warnapl/open-members/issues/13) `access/operator-only` · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Depends on [#11](https://github.com/warnapl/open-members/issues/11)
Design authority: [product brief](product-brief.md) · [engineering standards](engineering-standards.md) · [#11 spec](2026-11-23-access-sign-in.md)

## 📝 TLDR

Operators (board members) will be the only people who can open Operator pages or run Operator operations. The server will check this on every call, including a direct POST to a Server Action that skips the UI. Today the app has no guards, no action wrappers and no domain operations. The approved #11 spec adds the guards and an empty `/operator` page, and hands the action wrappers, their enforcement test and the cross-Organization checks to this story ([#11 spec, Q5](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).

This story adds three things:

- The `memberAction` and `operatorAction` wrappers.
- Static checks that fail CI when an action or a page skips its guard.
- An authorization and cross-Organization test harness that every later Operator story must register its actions and queries in.

## 📝 Resolved decisions (owner, 2026-11-23)

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Disputed source                                                                                                                                                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | One story. The action wrappers with their enforcement test, and the cross-Organization checks, ship together.                                                                                                                                                                                                                                                                                                                                                                     | Skill rule: a bundle of independently deployable capabilities must be raised. Both parts would work alone.                                                                                                                                                                                                                                                                               |
| Q2  | AC2 and AC4 are proven with **test-only fixture actions and queries** under `tests/`. A **registry** of Operator operations runs through the matrix, and every later Operator story must add its operations to it. A test enforces that.                                                                                                                                                                                                                                          | [Standard 7](engineering-standards.md#principles): _"Do not build member, rate, transfer or settlement features ahead of their spec."_ No real Operator operation exists to test.                                                                                                                                                                                                        |
| Q3  | A caller with no valid session, or with no member profile in the configured Organization, gets `{ ok: false, error: "auth.unauthenticated" }` from any wrapped action. There is no redirect.                                                                                                                                                                                                                                                                                      | [Standards](engineering-standards.md#server-side-role-and-ownership-checks) define only the Member case: _"A member calling a board action gets `{ ok: false, error: "auth.forbidden" }`."_                                                                                                                                                                                              |
| Q4  | Isolation uses the existing convention, proven by the harness. Every data function takes `OrgContext` first and filters by `ctx.organizationId`. Composite foreign keys apply. Another Organization's id is treated as not found. No Prisma extension and no row-level security.                                                                                                                                                                                                  | [Standards, ownership](engineering-standards.md#server-side-role-and-ownership-checks); principle 6: _"Add an abstraction for the second real case, not the first."_                                                                                                                                                                                                                     |
| Q5  | A static test classifies every page and route handler. Pages under `app/(operator)` must call `requireOperator()`, pages under `app/(member)` must call `requireMember()`, and an unclassified page or route fails.                                                                                                                                                                                                                                                               | #11 tests only today's three pages. A later page could forget its guard.                                                                                                                                                                                                                                                                                                                 |
| Q6  | Refusals are logged with the error code, the action name and `userId` only. No email, IP address or input values.                                                                                                                                                                                                                                                                                                                                                                 | [Standards, Security](engineering-standards.md#security-and-privacy-eu-gdpr): _"Logs contain no personal or financial data: IDs, counts and error names only."_                                                                                                                                                                                                                          |
| Q7  | The wrappers take a name first: `memberAction(name, schema, handler)` and `operatorAction(name, schema, handler)`. The wrapped action accepts both call shapes: `(input)` from a plain `<form action>` or a direct call, and `(prevState, input)` from `useActionState`. With two or more arguments it parses the second, otherwise the first. `input` is a plain object or `FormData`. Converting `FormData` belongs to the schema, and a shared helper for that comes with #15. | [Standards](engineering-standards.md#server-side-role-and-ownership-checks): _"Build each one with `memberAction(schema, handler)`"_. Q6 needs the name at runtime, production bundles minify function names, and [progressive enhancement](engineering-standards.md#ui) means `useActionState`'s `(prevState, formData)` shape. Raised during design.                                   |
| Q8  | Pages keep `notFound()` for another Organization's record. Actions return `{ ok: false, error: "<area>.not_found" }`, the same result as for an id that does not exist, so existence is not revealed.                                                                                                                                                                                                                                                                             | [Standards](engineering-standards.md#server-side-role-and-ownership-checks): _"A record from another organisation returns `notFound()`"_, against [Input validation](engineering-standards.md#input-validation): _"Form errors return to the UI as typed results … They are never thrown."_ In an action, `notFound()` throws and a direct caller gets a 404 page. Raised during design. |

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues … The board member then searches a large Excel sheet"_ ([brief, Problem and audiences](product-brief.md#problem-and-audiences)). The fix puts the whole register and every Transfer in one app, so a Member must never reach the Operator panel, and an Operator must never reach another Organization's data. The brief requires: _"Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI"_ ([brief, Roles and access](product-brief.md#mvp-scope)).

**Outcome (future behaviour).**

- A Member who opens an Operator page is sent to their own panel (`/me`).
- A Member who posts to an Operator action directly gets `auth.forbidden`, and nothing changes.
- An Operator opens the Operator panel.
- An Operator of Organization A never reads or changes Organization B's data.
- A contributor who adds an action or page without its guard gets a failing CI check.

**Reading of AC1.** The issue says Operator pages are _"refused"_. The standards define the refusal for pages as _"A member opening a board page is redirected to `/me`"_, and #11 implements that in `requireOperator()`. This spec keeps the redirect.

## 📋 Scope and exclusions

**In scope:**

- `memberAction` and `operatorAction` in `src/server/action-wrappers.ts`, with typed refusals and refusal logging.
- A non-redirecting context resolver in `src/server/guards.ts`, used by the wrappers and by #11's guards.
- Static enforcement tests for actions, `"use server"` placement, and page and route classification (Q5).
- The authorization matrix harness, the Operator-operation registry, fixture actions and queries, and two-Organization test data (Q2).
- Amendments to the engineering standards listed in Decisions in play.

**Out of scope:**

- Any real Operator operation, such as the members list (#22), adding a Transfer (#15) or Settlement (#17). Each of these registers itself in the harness.
- Member-level ownership (`ctx.memberId` filtering). Each Member-panel story owns it (#14, #18).
- A Prisma scoping extension or PostgreSQL row-level security (Q4).
- Multi-Organization operation or switching Organizations ([brief, Out of scope](product-brief.md#out-of-scope-for-the-mvp), item 1).
- Playwright tests ([#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).
- Rate limiting of actions. #11's throttle covers sign-in only.
- Polish messages for the error codes and how a form shows a refusal. These come with the first form, in #15, because nothing here renders them (principle 6).
- Proof that the Next.js transport (action ID, FormData decoding) reaches the wrapper. This story proves AC2 at the function boundary. #15 adds the direct-replay check against a real action (see Verification plan).

## 📋 Dependencies

- **Upstream:** #11 merged. From #11 this story uses:
  - `OrgContext`, `requireSession()`, `requireMember()` and `requireOperator()`.
  - The `Organization` and `MemberProfile` tables and the `/operator` page.
  - The Testcontainers setup, the builders for users, Organizations and profiles, and the way `guards.int.test.ts` supplies a request's session cookie to code that reads `next/headers`.
  - The integration project's handling of `import "server-only"`. #11's guard tests already need it. If #11 does not alias `server-only` to an empty module in Vitest, Step 2 adds that alias to the integration project only.
  - The server log call #11 uses for `auth.throttled`.
- **Downstream:** every story that adds a Server Action (#14, #15, #16, #17, #19, #22, #24) builds it with these wrappers. Every Operator story registers its operations in the harness and gets the matrix for free.

## 📝 Applicable domain rules

No dues rule (brief rules 1–8) applies, and `packages/core` is not touched. The standards list _"Accounts, sign-in, roles and authorization. Organisation resolution."_ under _"Not in `packages/core`"_ ([standards](engineering-standards.md#where-dues-logic-belongs)). The rules that apply:

1. **Two roles. An Operator is also a Member** ([brief, Roles and access](product-brief.md#mvp-scope)).
2. **Server-side checks for every operation, including direct calls.** Hiding a link is never the check ([brief](product-brief.md#mvp-scope); [standards principle 2](engineering-standards.md#principles)).
3. **Every read and write happens in an Organization context. Roles apply per Organization** ([brief, Core](product-brief.md#core-and-the-future-saas); [standards principle 3](engineering-standards.md#principles)).
4. **A Member sees only their own data** ([brief, Users in the MVP](product-brief.md#problem-and-audiences)). This story keeps the Operator surface closed to Members. Member-level ownership belongs to the Member-panel stories.
5. **Server Actions are public POST endpoints**, built with a wrapper and checked by a test ([standards](engineering-standards.md#server-side-role-and-ownership-checks)).
6. **Logs hold IDs, counts and error names only** ([standards, Security](engineering-standards.md#security-and-privacy-eu-gdpr)).

## 📝 Research

- **Rails with Pundit** offers `verify_authorized` and `verify_policy_scoped`, which raise when a controller action finishes without an authorization or scope call. We adopt the idea as a CI-time check rather than a runtime one: the enforcement tests and the registry check.
- **Django** uses `staff_member_required` and permission decorators. They are the same pattern as our wrappers. Django's admin also shows that wrapping alone leaves object-level scoping to each view, which is why the cross-Organization probes exist.
- **next-safe-action** gives middleware-chained, Zod-validated actions. It needs a dependency for about 60 lines of our own code, so we do not adopt it ([standards, Dependencies](engineering-standards.md#dependencies-and-supply-chain)).
- **Complexity we skip:** a policy DSL, per-permission roles and row-level security. Two roles and one Organization do not need them.

## 📝 Proposed Solution

### 1. Context resolution without redirects

`src/server/guards.ts` gains `resolveOrgContext(): Promise<OrgContextResult>`:

- `{ ok: true, ctx }` when there is a valid session and a member profile in the configured Organization.
- `{ ok: false, reason: "no_session" | "no_profile" }` otherwise.

#11's `requireMember()` is rewritten to call it and keep its redirects, so its behaviour and tests do not change. `requireOperator()` is unchanged. The context is loaded fresh on each call, so a role change applies on the next request.

Two failures are configuration or infrastructure errors, not refusals. In both, `resolveOrgContext` throws:

- **The configured Organization is missing.** The throw comes from #11's `org-context.ts`, which already logs `org.not_configured` ([#11 spec, E6](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).
- **The database is unreachable.** The error reaches Next.js's server error handling. The wrapper adds no log of its own.

### 2. Action wrappers (`src/server/action-wrappers.ts`, `import "server-only"`)

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode }
  | { ok: false; fieldErrors: Record<string, string[]> };

memberAction(name, schema, handler)   // handler(ctx: OrgContext, input) => Promise<ActionResult<T>>
operatorAction(name, schema, handler) // returns (...args) => Promise<ActionResult<T>>   (Q7)

// features/x/actions.ts
export const renameThingAction = operatorAction("renameThingAction", renameThingSchema, async (ctx, input) => { … });
```

The returned action does the following, in this order:

1. **Pick the input:** `args[1]` when called with two or more arguments (`useActionState`), otherwise `args[0]` (plain form action or direct call) (Q7).
2. **Resolve the caller** with `resolveOrgContext()`. On failure it logs and returns `auth.unauthenticated` (Q3).
3. **`operatorAction` only:** checks `ctx.role === "operator"`. Otherwise it logs and returns `auth.forbidden`.
4. **Parse** `input` with `schema.safeParse`. A failure returns `{ ok: false, fieldErrors }`. Parsing happens after the checks, so a refused caller learns nothing about the input shape.
5. **Run** `handler(ctx, parsedInput)` and return its result. Exceptions are not caught. They are programming errors, and `redirect()` thrown by a handler must still propagate.

Further rules:

- **Organization comes from `ctx` only.** Handlers never read `organizationId` from input, and the registry probes send a foreign `organizationId` in the input to prove that.
- **No runtime tag.** Enforcement is static (section 3), so it does not depend on function identity surviving Next.js's compilation of `"use server"` modules, and the test never imports server code.
- **Refusal log (Q6):** `{ event: "auth.forbidden" | "auth.unauthenticated", action: name, userId? }`. `userId` is omitted when there is no session.
- **Another Organization's record (Q8):** a handler that does not find the id within `ctx.organizationId` returns `{ ok: false, error: "<area>.not_found" }`. This is the same result as for an id that does not exist.

### 3. Enforcement tests (unit, `apps/web/src/server/enforcement.test.ts`)

All checks parse source files with the TypeScript compiler API, which is already installed. They **never import** application modules, so `server-only`, Prisma, `next/headers` and `env.ts` are not loaded in the unit project.

- **Actions:** every export of every `src/features/**/actions.ts` must be `export const <name> = memberAction("<name>", …)` or `operatorAction("<name>", …)`. The wrapper must be imported from `@/server/action-wrappers`, and the string literal must equal the export name. Anything else fails: a function declaration, a re-export, a non-literal name, or a mismatched name.
  - The only exceptions are `signInAction` and `signOutAction` in `features/auth/actions.ts`.
  - An allow-list entry that no longer exists also fails, so the list cannot go stale ([#11 spec, Q11](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).
  - The same scan yields the list of `operatorAction` names that the registry check uses (section 4).
- **`"use server"` placement:** a scan of `src/` fails on a `"use server"` directive anywhere except the top of a `features/**/actions.ts` file. This closes inline Server Actions in components, which would escape the action check.
- **Pages and routes (Q5).** Every `page.tsx` and `route.ts` anywhere under `src/app`, inside a route group or not, must fall into one of these classes:

  | Location                                                                       | Requirement                                                   |
  | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
  | `app/(operator)/**/page.tsx`                                                   | Imports `requireOperator` from `@/server/guards` and calls it |
  | `app/(member)/**/page.tsx`                                                     | Imports and calls `requireMember`                             |
  | `app/(auth)/sign-in/page.tsx`                                                  | Calls `redirectIfSignedIn`                                    |
  | `app/(auth)/no-membership/page.tsx`                                            | Calls `requireSession`                                        |
  | Public allow-list: `app/page.tsx`, `app/healthz/route.ts`                      | Listed by path in the test                                    |
  | Anything else, including any other `(auth)` page and any `route.ts` in a group | Fails as unclassified                                         |

  `layout.tsx` files are not checked. Layouts are not a security boundary, because they do not re-run on client navigation ([#11 spec, Architecture](2026-11-23-access-sign-in.md#-architecture)). The `(auth)` pages are listed by exact path, so a new `(auth)` page cannot get by with only a session check.

The checking logic lives in pure helpers (`findUnguardedExports`, `classifyRouteFile`, `findUnregisteredOperatorActions`). Unit tests feed them fixture sources that should fail, so the checks are proven to bite even while the real tree is clean.

### 4. Authorization matrix harness (integration)

- **`tests/integration/authorization/operator-registry.ts`** exports `operatorOperations: OperatorOperation[]`. An entry is one of two kinds:
  - `{ kind: "action", name, action, validInput(world), crossOrgInput(world), readTarget(world) }`
  - `{ kind: "query", run(ctx, world), crossOrgIds(world) }`
- **`world`** is a two-Organization setup built with #11's builders:
  - Organization A is the configured one. Organization B is a second one.
  - Each has one Operator, one Member and fixture rows.
  - One account is an Operator in B and a Member in A. One account is an Operator in B and has no profile in A.
- **`authorization-matrix.int.test.ts`** runs every registry entry for every caller in the role matrix. The probes are pure assertion helpers (`checkRefusal`, `checkCrossOrg`) that return a list of violations, and the test asserts that the list is empty:
  - **Refused callers:** asserts the result and that a database snapshot of the target rows is unchanged.
  - **The Operator of A:** asserts that queries return none of B's ids. Asserts that actions with `crossOrgInput`, which uses B's ids and a foreign `organizationId` field, return `<area>.not_found` and leave B's rows unchanged.
- **Fixtures (Q2), `tests/integration/authorization/fixtures.ts`.** They act on `member_profiles`, the only Organization-owned table today:
  - `fixtureRenameProfileAction`: an `operatorAction` that sets `firstName` on a profile found by `(ctx.organizationId, id)`.
  - `fixtureListProfileIds`: a query that returns profile ids for `ctx.organizationId`.
  - `fixtureMemberEchoAction`: a `memberAction` that returns `ctx.memberId`.
  - They are registered in the registry and never shipped in `src/`.
- **Committed negative fixtures.** Each guarantee has a fixture that must fail it, so a later change cannot quietly turn a check off:
  - `fixtureUnscopedListProfileIds` (no `organizationId` filter) and `fixtureUnscopedRenameAction` (finds by `id` only) are **not** in the registry.
  - `authorization-negative.int.test.ts` runs `checkCrossOrg` on them and asserts that it reports a violation for each one.
- **Registration check.** `findUnregisteredOperatorActions(operatorActionNames, registryNames)` is a pure helper.
  - A unit test feeds it fixture lists, so the check is proven to fail on a missing name.
  - `authorization-matrix.int.test.ts` calls it with the names from the static scan of `src/features/**/actions.ts` (section 3) and the registry's `name` fields, and fails on any missing entry.

  > **Limit:** queries are plain functions without a tag, so their registration cannot be enforced automatically. Each Operator story's review checks it, and `CODE_REVIEW.md` gains that item.

### Alternatives rejected

- **A runtime tag on each wrapped action, checked by importing every `actions.ts`.** The unit project would then load `server-only`, Prisma and `env.ts`, and the tag would depend on Next.js keeping the same function object. A static check has neither problem.

- **A single `guardedAction(role, …)`.** Two named wrappers match the standards and read more clearly at the call site.
- **Catching handler exceptions in the wrapper.** It would swallow `redirect()` and hide bugs.
- **Auto-discovery of queries through a naming convention.** It is fragile. Registry review is explicit (principle 6).
- **Prisma extension or row-level security.** Rejected by Q4.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef planned fill:#fff,color:#111,stroke:#9ca3af,stroke-dasharray:4
    a["Future feature actions.ts (#14, #15, #17 …)"]:::planned
    w["action-wrappers.ts: memberAction / operatorAction"]:::new
    g["guards.ts: resolveOrgContext (new), requireMember / requireOperator (#11)"]:::existing
    q["Future feature queries.ts (ctx first)"]:::planned
    t["enforcement.test.ts + authorization-matrix.int.test.ts + registry"]:::new
    a --> w --> g
    a --> q
    t -. checks .-> a
    t -. checks .-> q
```

Takeaway: each action enters through a wrapper that reads `OrgContext` from the guards, and the tests check that no action, page or route skips that path.

**Files** (under `apps/web`):

| Area   | Files                                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Server | `src/server/action-wrappers.ts` (new), `src/server/enforcement.ts` with the pure checkers (new), `src/server/enforcement.test.ts` (new), `src/server/guards.ts` (adds `resolveOrgContext`) |
| Tests  | `tests/integration/authorization/{operator-registry,fixtures,world,probes}.ts`, `authorization-matrix.int.test.ts`, `authorization-negative.int.test.ts`, `action-wrappers.int.test.ts`    |
| Docs   | `.ai/specs/engineering-standards.md`, `CODE_REVIEW.md` (registry checklist item)                                                                                                           |

## 📝 Role and ownership matrix

The configured Organization is A.

| Route or operation                                                | Anonymous, or expired or ended session | Account, no profile in A | Operator of B, no profile in A | Member of A                 | Operator of B, Member of A  | Operator of A                        |
| ----------------------------------------------------------------- | -------------------------------------- | ------------------------ | ------------------------------ | --------------------------- | --------------------------- | ------------------------------------ |
| Any `app/(operator)` page                                         | → `/sign-in`                           | → `/no-membership`       | → `/no-membership`             | → `/me`                     | → `/me`                     | renders                              |
| `operatorAction`                                                  | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | `auth.forbidden`, no change | `auth.forbidden`, no change | runs                                 |
| `memberAction`                                                    | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | runs with own `ctx`         | runs with own `ctx`         | runs with own `ctx`                  |
| Operator query                                                    | not reachable (page guard)             | not reachable            | not reachable                  | not reachable               | not reachable               | returns A's rows only                |
| Operator action naming a B record, or sending `organizationId: B` | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | `auth.forbidden`            | `auth.forbidden`            | `<area>.not_found`, B unchanged (Q8) |

**Ownership.**

- The only source of `organizationId` is `ctx`, which the guards resolve from `OPEN_MEMBERS_ORG_SLUG` and the session ([#11 spec, Proposed Solution](2026-11-23-access-sign-in.md#-proposed-solution)).
- No action input, URL or search param selects an Organization.
- Member-level ownership (`ctx.memberId`) is enforced by each Member-panel story, not here.

## 📝 Data Model

**No schema change and no migration.** The fixtures use the `organizations` and `member_profiles` tables from #11. Fixture data is synthetic and created by builders ([standards principle 5](engineering-standards.md#principles)). The refusal log adds `userId`. It is a pseudonymous id, allowed by the standards' _"IDs … only"_ rule. Email, IP address and input values are never logged.

## 📝 Delta

### Capability: access

#### ADDED Requirement: Operator actions require the Operator role

The system SHALL refuse every Operator action called by a signed-in Member without the Operator role in the configured Organization with `auth.forbidden`, and SHALL change no data.

##### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization calls an Operator action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

##### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

#### ADDED Requirement: Actions require a membership session

The system SHALL refuse every Member or Operator action from a caller without a valid session, or without a member profile in the configured Organization, with `auth.unauthenticated`, and SHALL change no data.

##### Scenario: Anonymous or expired session

- WHEN an action is called with no session cookie, an expired session or an ended session
- THEN the result is `{ ok: false, error: "auth.unauthenticated" }` and no row changes

#### ADDED Requirement: Operator operations stay in the Operator's Organization

The system SHALL return only the configured Organization's data from Operator reads, and SHALL refuse Operator writes that target another Organization's records with the same result as for a record that does not exist.

##### Scenario: Operator reads

- WHEN the Operator of Organization A runs an Operator query while Organization B holds data
- THEN no id from B is returned

##### Scenario: Operator writes with another Organization's id

- WHEN the Operator of A calls an Operator action naming a record of B, or sending B's `organizationId` in the input
- THEN the result is `<area>.not_found` and B's rows are unchanged

#### ADDED Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail when a Server Action export is not built by `memberAction` or `operatorAction` (except `signInAction` and `signOutAction`), when `"use server"` appears outside `features/**/actions.ts`, when a page or route handler is not classified with its guard, or when an `operatorAction` is missing from the authorization registry.

##### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an Operator page without the guard

- WHEN `app/(operator)/operator/x/page.tsx` does not call `requireOperator()`
- THEN `npm run check` fails and names the file

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                             | Behaviour                                                                                                                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Operator downgraded to Member between page load and form submit                                                  | The action resolves `ctx` fresh and returns `auth.forbidden`. The next page load redirects to `/me`.                                                                                                                              |
| E2  | Session expires while a form is open                                                                             | The action returns `auth.unauthenticated` and changes nothing. How a form shows it is decided with the first form (#15).                                                                                                          |
| E3  | A Member sends malformed input to an Operator action                                                             | `auth.forbidden` before parsing. No field errors are revealed.                                                                                                                                                                    |
| E4  | The Operator of A sends B's id, or `organizationId: B`                                                           | `<area>.not_found` (Q8). B is unchanged. A foreign `organizationId` is ignored, because handlers read only `ctx`.                                                                                                                 |
| E5  | A Member obtains an Operator action's id from a client bundle                                                    | The id is not a secret. The wrapper refuses the call, so this is the reason the direct-call tests exist.                                                                                                                          |
| E6  | An account with profiles in A and B                                                                              | Only the profile and role in A count ([#11 spec, E7](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).                                                                                                               |
| E7  | Database down, or configured Organization missing, while resolving `ctx`                                         | `resolveOrgContext` throws, the request ends on the generic error page, and nothing is written. A missing Organization is logged as `org.not_configured` by #11's code. A database error goes to Next.js's server error handling. |
| E8  | A handler throws, or calls `redirect()`                                                                          | It propagates unchanged. The wrapper does not catch.                                                                                                                                                                              |
| E9  | Cross-site POST to an action                                                                                     | Next.js's `Origin` check rejects it ([#11 spec, E13](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).                                                                                                               |
| E10 | A new action without a wrapper, an inline `"use server"`, an unguarded page, or an unregistered `operatorAction` | `npm run check` fails and names the file or export.                                                                                                                                                                               |
| E11 | A page calls its guard only in dead code, or a query is not registered                                           | The static checks cannot catch this. Code review catches it, and `CODE_REVIEW.md` gains the item (see Risks).                                                                                                                     |
| E12 | An `actions.ts` file does not parse                                                                              | The enforcement test fails and names the file. It never imports the file, so `env.ts` and `server-only` play no part.                                                                                                             |
| E14 | A plain `<form action={fn}>` calls an action with `(formData)` only                                              | The wrapper parses `args[0]` (Q7). `action-wrappers.int.test.ts` covers both call shapes.                                                                                                                                         |
| E13 | Flood of refused calls                                                                                           | Each refusal writes one short log line. There is no rate limit in the MVP. Accepted, see Risks.                                                                                                                                   |

## 📝 Verification plan

**Test layers:**

- **Unit tests** sit next to their subjects.
- **Integration tests** run under `apps/web/tests/integration/` on PostgreSQL 18 through Testcontainers, with #11's builders and request-context helper.
- **There are no E2E tests** ([#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).

| Acceptance criterion or rule                                                                                                    | Automated test                                                                                                                                                                                                                                                                                                                                                                                  | Manual QA        |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **AC1:** a Member without the Operator role opens any Operator page → refused                                                   | `enforcement.test.ts`: every `app/(operator)` page calls `requireOperator()`, and fixture pages without it fail. #11's `guards.int.test.ts`: `requireOperator()` redirects a Member and an Operator of B who is a Member of A to `/me`.                                                                                                                                                         | M1               |
| **AC2:** a Member calls an Operator operation directly → refused, nothing changes                                               | **Proven at the function boundary.** `authorization-matrix.int.test.ts`: every registry action, including `fixtureRenameProfileAction`, returns `auth.forbidden` for a Member of A and for an Operator of B who is a Member of A, and the snapshot of target rows is unchanged. `action-wrappers.int.test.ts`: the handler spy is never called. The HTTP transport is proven by #15 (see note). | (none, see note) |
| **AC3:** an Operator opens the Operator panel → it loads                                                                        | **Manual-backed.** #11's `guards.int.test.ts`: `requireOperator()` returns `OrgContext` for an Operator. `authorization-matrix.int.test.ts`: the Operator of A runs every registry action and query successfully. That the page renders is proven by M2 only.                                                                                                                                   | M2               |
| **AC4:** two Organizations; the Operator of A never sees or changes anything in B                                               | `authorization-matrix.int.test.ts`: registry queries return no B ids. Registry actions with `crossOrgInput` return `<area>.not_found`, and B's rows are byte-for-byte unchanged. `authorization-negative.int.test.ts`: the same probes do flag the unscoped fixtures.                                                                                                                           | (none)           |
| Q3: no session or no profile → `auth.unauthenticated`                                                                           | `authorization-matrix.int.test.ts`: the anonymous, expired-session, no-profile and B-Operator-without-profile columns, for both wrappers.                                                                                                                                                                                                                                                       | (none)           |
| Wrapper order: checks before parse; field errors for an Operator; both call shapes                                              | `action-wrappers.int.test.ts`: a Member with malformed input gets `auth.forbidden` with no `fieldErrors`. The Operator with malformed input gets `fieldErrors`. The same input passed as `(formData)` and as `(prevState, formData)` gives the same result (Q7).                                                                                                                                | (none)           |
| E1: role change applies on the next call                                                                                        | `action-wrappers.int.test.ts`: demote the Operator between two calls. The second call returns `auth.forbidden`.                                                                                                                                                                                                                                                                                 | (none)           |
| Q6: refusal logging                                                                                                             | `action-wrappers.int.test.ts`: the log spy receives `{ event, action, userId }` and nothing else. The serialized line contains no email or input value.                                                                                                                                                                                                                                         | (none)           |
| Enforcement: actions, `"use server"` placement, allow-list freshness, name literal = export name, page and route classification | `enforcement.test.ts` on the real tree, plus committed helper tests with fixture sources that must fail.                                                                                                                                                                                                                                                                                        | (none)           |
| Enforcement: registry completeness                                                                                              | `enforcement.test.ts`: `findUnregisteredOperatorActions` with a fixture list fails on the missing name. `authorization-matrix.int.test.ts` runs it on the real names.                                                                                                                                                                                                                           | (none)           |

**Manual QA** (on the PR, against `npm run build && npm run start` with the seeded demo; risk-high, screenshots attached):

1. **M1.** Sign in as Ewa and open `/operator` directly. The browser lands on `/me`, with no „Panel zarządu” link.
2. **M2.** Sign in as the demo Operator and open `/operator`. The page renders.

**Note on AC2:** this story ships no real Operator action, so nothing exercises the Next.js transport (action ID, FormData decoding). The first real Operator story (#15) must take this as a **blocking acceptance criterion**: replay its action with a Member's cookie and confirm `auth.forbidden` and no change.

## 📝 Risks & Impact Review

- **Contract for every later action:** the wrapper signature (Q7), the `ActionResult` shape, and the codes `auth.forbidden`, `auth.unauthenticated` and `<area>.not_found` (Q8). Changing them later touches every action.
- **Registry discipline.** Queries cannot be auto-detected, so a forgotten query registration loses AC4 coverage without failing anything. Mitigation: the `CODE_REVIEW.md` item, and each Operator story spec lists its registry entries.
- **Static checks are syntactic.** A guard call in dead code passes. They catch omissions, not malice, and code review stays the backstop.
- **The convention, not the database, enforces isolation (Q4).** One unscoped query leaks across Organizations. With one configured Organization the MVP has no second real Organization, so the practical exposure is the SaaS stage. Composite foreign keys still block cross-Organization child rows. Row-level security should be reconsidered with an ADR before SaaS.
- **Logging `userId` on refusals** is pseudonymous personal data. Log retention is the self-hoster's responsibility. The self-hosting story (#25) documents it (follow-up).
- **AC2 is proven at the function boundary only** until #15 replays a real action over HTTP.
- **No rate limit on actions.** Refusals are cheap. Acceptable for a self-hosted MVP.
- **Reversibility.** Everything is code and docs: no schema change, no data. Reverting the PR restores #11's state.

## 📝 Decisions in play

- **Relies on:**
  - Brief: Roles and access; Core (Organization context, account separate from membership); Out of scope item 1.
  - Engineering standards principles 2, 3, 5, 6 and 7, and the ownership section.
  - #11 spec: Q1 (`operator`, `operatorAction`), Q5 (story split), Q8 (no E2E), Q10 (no `/api/auth`) and Q11 (the two allow-listed actions).
- **Amends the engineering standards** (in Step 1 of the implementation PR, owner approval of this spec covers it):
  - Wrapper signature `(name, schema, handler)`, and actions that accept both `(input)` and `(prevState, input)` (Q7).
  - Actions return `<area>.not_found` and do not call `notFound()` (Q8).
  - New code `auth.unauthenticated` for actions (Q3).
  - `"use server"` only at the top of `features/**/actions.ts`, plus page and route classification (Q5).
  - Refusal log fields (Q6).
  - The authorization test-matrix description now names the registry (Q2).
- **Supersedes:** nothing in the brief.

## 📋 Phasing

One PR, `feat(auth): enforce operator-only access on the server`, after #11 merges. Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: Wrappers**

1. Amend `engineering-standards.md` as listed in Decisions in play, and add the registry item to `CODE_REVIEW.md`. Check: `npm run format:check`.
2. Add `resolveOrgContext()` to `guards.ts` and rewrite `requireMember()` on top of it. Alias `server-only` in the integration project if #11 has not. Check: #11's `guards.int.test.ts` passes unchanged, and a new test covers the resolver's outcomes, including that it throws when the Organization is missing.
3. Add `action-wrappers.ts` (wrappers, `ActionResult`, input selection, refusal log). Check: `action-wrappers.int.test.ts` covers the order, both call shapes, E1 and the Q6 log fields.

**Phase 2: Static enforcement**

4. Add `enforcement.ts` with `findUnguardedExports`, `classifyRouteFile` and `findUnregisteredOperatorActions`, and their committed unit tests on fixture sources and lists that must fail. Then add `enforcement.test.ts` over the real tree, including the auth allow-list freshness check and the `"use server"` scan. Check: the fixture cases fail as expected, and the real tree passes.

**Phase 3: Authorization matrix**

5. Add the two-Organization `world` builder, the fixtures and the registry. Check: the `world` builder smoke test.
6. Add `probes.ts`, `authorization-matrix.int.test.ts` (role matrix, cross-Organization probes, registry completeness) and `authorization-negative.int.test.ts` (unscoped fixtures are flagged). Check: all AC1–AC4 rows in the verification plan pass.

**Phase 4: Archive and QA**

7. Archive the Delta into `.ai/specs/capabilities/access.md`, after #11's entries. Run `npm run check` and `npm run build`, then manual QA M1–M2 with screenshots.

**Follow-ups (owner approval needed before tracker edits):**

- #15's spec takes the HTTP direct-replay check as a blocking acceptance criterion, and adds the error-code messages and the form's refusal display.
- #25 documents log retention of refusal lines for self-hosters.
- Every Operator story spec (#15, #16, #17, #19, #22, #24) lists its registry entries.
- Before SaaS: an ADR on database-level isolation (row-level security), under the `later` epic (#10).
