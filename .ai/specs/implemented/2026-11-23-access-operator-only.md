# Access: only Operators can use the Operator panel, enforced on the server

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the `/operator` URL and the `app/(operator)/operator/…` paths, wherever they appear. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-access-operator-without-membership.md` (2026-11-28) — sections: Applicable domain rules rule 1 ("An Operator is also a Member"), the `OrgContext` with a required `memberId` and a single `role`, and the wrapper's step 1 refusal "no member profile". Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/2026-12-08-access-named-actions.md` (2026-12-08) — sections: Proposed Solution › 2. Action wrappers, step 2 (the `operatorAction` role check); 3. Enforcement tests, the `app/(operator)/**/page.tsx` row (`requireOperator`); 4. Authorization matrix harness, the limit that query registration cannot be enforced. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-23-access-sign-in.md

Status: **Approved by the owner on 2026-11-23 (revision 2).** The owner answered Q1–Q6 on the skeleton and Q7–Q8, which came up during design, on 2026-11-23. Revision 2 applies the [pre-implementation review](../../analysis/pre-implement-2026-11-23-access-operator-only.md). Implementation also waits for #11 to merge (see the readiness gate in Dependencies).
Implemented: [#36](https://github.com/warnapl/open-members/pull/36). Moved to `implemented/` on 2026-12-01.
Story: [#13](https://github.com/warnapl/open-members/issues/13) `access/operator-only` · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Depends on [#11](https://github.com/warnapl/open-members/issues/11)
Design authority: [product brief](../product-brief.md) · [engineering standards](../engineering-standards.md) · [#11 spec](2026-11-23-access-sign-in.md)

## 📝 TLDR

Operators (board members) will be the only people who can open Operator pages or run Operator operations. The server will check this on every call, including a direct POST to a Server Action that skips the UI. Today the app has no guards, no action wrappers and no domain operations. The approved #11 spec adds the guards and an empty `/operator` page, and hands the action wrappers, their enforcement test and the cross-Organization checks to this story ([#11 spec, Q5](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).

This story adds three things:

- The `memberAction` and `operatorAction` wrappers.
- Static checks that fail CI when an action or a page skips its guard.
- An authorization and cross-Organization test harness that every later Operator story must register its actions and queries in.

## 📝 Resolved decisions (owner, 2026-11-23)

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Disputed source                                                                                                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | One story. The action wrappers with their enforcement test, and the cross-Organization checks, ship together.                                                                                                                                                                                                                                                                                                                                                                                | Skill rule: a bundle of independently deployable capabilities must be raised. Both parts would work alone.                                                                                                                                                                                                                                                                                     |
| Q2  | AC2 and AC4 are proven with **test-only fixture actions and queries** under `tests/`. A **registry** of Operator operations runs through the matrix, and every later Operator story must add its operations to it. A test enforces that. **Consequence: AC2 is accepted in two stages.** #13 proves refusal at the function boundary. #15 proves it at the built app's request boundary as a blocking criterion (see Verification plan). The spec stated this when the owner answered Q7–Q8. | [Standard 7](../engineering-standards.md#principles): _"Do not build member, rate, transfer or settlement features ahead of their spec."_ No real Operator operation exists to test.                                                                                                                                                                                                           |
| Q3  | A caller with no valid session, or with no member profile in the configured Organization, gets `{ ok: false, error: "auth.unauthenticated" }` from any wrapped action. There is no redirect.                                                                                                                                                                                                                                                                                                 | [Standards](../engineering-standards.md#server-side-role-and-ownership-checks) define only the Member case: _"A member calling a board action gets `{ ok: false, error: "auth.forbidden" }`."_                                                                                                                                                                                                 |
| Q4  | Isolation uses the existing convention, proven by the harness. Every data function takes `OrgContext` first and filters by `ctx.organizationId`. Composite foreign keys apply. Another Organization's id is treated as not found. No Prisma extension and no row-level security.                                                                                                                                                                                                             | [Standards, ownership](../engineering-standards.md#server-side-role-and-ownership-checks); principle 6: _"Add an abstraction for the second real case, not the first."_                                                                                                                                                                                                                        |
| Q5  | A static test classifies every page and route handler. Pages under `app/(operator)` must call `requireOperator()`, pages under `app/(member)` must call `requireMember()`, and an unclassified page or route fails.                                                                                                                                                                                                                                                                          | #11 tests only today's three pages. A later page could forget its guard.                                                                                                                                                                                                                                                                                                                       |
| Q6  | Refusals are logged with the error code, the action name and `userId` only. No email, IP address or input values.                                                                                                                                                                                                                                                                                                                                                                            | [Standards, Security](../engineering-standards.md#security-and-privacy-eu-gdpr): _"Logs contain no personal or financial data: IDs, counts and error names only."_                                                                                                                                                                                                                             |
| Q7  | The wrappers take a name first: `memberAction(name, schema, handler)` and `operatorAction(name, schema, handler)`. The wrapped action accepts both call shapes: `(input)` from a plain `<form action>` or a direct call, and `(prevState, input)` from `useActionState`. With two or more arguments it parses the second, otherwise the first. `input` is a plain object or `FormData`. Converting `FormData` belongs to the schema, and a shared helper for that comes with #15.            | [Standards](../engineering-standards.md#server-side-role-and-ownership-checks): _"Build each one with `memberAction(schema, handler)`"_. Q6 needs the name at runtime, production bundles minify function names, and [progressive enhancement](../engineering-standards.md#ui) means `useActionState`'s `(prevState, formData)` shape. Raised during design.                                   |
| Q8  | Pages keep `notFound()` for another Organization's record. Actions return `{ ok: false, error: "<area>.not_found" }`, the same result as for an id that does not exist, so existence is not revealed.                                                                                                                                                                                                                                                                                        | [Standards](../engineering-standards.md#server-side-role-and-ownership-checks): _"A record from another organisation returns `notFound()`"_, against [Input validation](../engineering-standards.md#input-validation): _"Form errors return to the UI as typed results … They are never thrown."_ In an action, `notFound()` throws and a direct caller gets a 404 page. Raised during design. |

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues … The board member then searches a large Excel sheet"_ ([brief, Problem and audiences](../product-brief.md#problem-and-audiences)). The fix puts the whole register and every Transfer in one app, so a Member must never reach the Operator panel, and an Operator must never reach another Organization's data. The brief requires: _"Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI"_ ([brief, Roles and access](../product-brief.md#mvp-scope)).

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
- Multi-Organization operation or switching Organizations ([brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp), item 1).
- Playwright tests ([#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).
- Rate limiting of actions. #11's throttle covers sign-in only.
- Polish messages for the error codes and how a form shows a refusal. These come with the first form, in #15, because nothing here renders them (principle 6).
- Proof that the Next.js transport (action ID, FormData decoding) reaches the wrapper. This story proves AC2 at the function boundary. #15 adds the direct-replay check against a real action (see Verification plan).

## 📋 Dependencies

- **Readiness gate.** #11 is approved but not implemented: the checkout still has the Better Auth catch-all route and no guards. Before Step 1, the implementer records #11's merge SHA in the PR body and confirms each interface listed below, including the guard redirects, the two auth action exceptions, the removed `/api/auth` route, and the unit and integration test commands. If any interface differs from #11's spec, this spec is revised and re-approved first ([standard 7](../engineering-standards.md#principles)).
- **Upstream:** #11 merged. From #11 this story uses:
  - `OrgContext`, `requireSession()`, `requireMember()` and `requireOperator()`.
  - The `Organization` and `MemberProfile` tables and the `/operator` page.
  - The Testcontainers setup, the builders for users, Organizations and profiles, and the way `guards.int.test.ts` supplies a request's session cookie to code that reads `next/headers`.
  - The integration project's handling of `import "server-only"`. #11's guard tests already need it. If #11 does not alias `server-only` to an empty module in Vitest, Step 2 adds that alias to the integration project only.
  - The server log call #11 uses for `auth.throttled`.
- **Downstream:** every story that adds a Server Action (#14, #15, #16, #17, #19, #22, #24) builds it with these wrappers. Every Operator story registers its operations in the harness and gets the matrix for free.

## 📝 Applicable domain rules

No dues rule (brief rules 1–8) applies, and `packages/core` is not touched. The standards list _"Accounts, sign-in, roles and authorization. Organisation resolution."_ under _"Not in `packages/core`"_ ([standards](../engineering-standards.md#where-dues-logic-belongs)). The rules that apply:

1. **Two roles. An Operator is also a Member** ([brief, Roles and access](../product-brief.md#mvp-scope)).
2. **Server-side checks for every operation, including direct calls.** Hiding a link is never the check ([brief](../product-brief.md#mvp-scope); [standards principle 2](../engineering-standards.md#principles)).
3. **Every read and write happens in an Organization context. Roles apply per Organization** ([brief, Core](../product-brief.md#core-and-the-future-saas); [standards principle 3](../engineering-standards.md#principles)).
4. **A Member sees only their own data** ([brief, Users in the MVP](../product-brief.md#problem-and-audiences)). This story keeps the Operator surface closed to Members. Member-level ownership belongs to the Member-panel stories.
5. **Server Actions are public POST endpoints**, built with a wrapper and checked by a test ([standards](../engineering-standards.md#server-side-role-and-ownership-checks)).
6. **Logs hold IDs, counts and error names only** ([standards, Security](../engineering-standards.md#security-and-privacy-eu-gdpr)).

## 📝 Research

- **Rails with Pundit** offers `verify_authorized` and `verify_policy_scoped`, which raise when a controller action finishes without an authorization or scope call. We adopt the idea as a CI-time check rather than a runtime one: the enforcement tests and the registry check.
- **Django** uses `staff_member_required` and permission decorators. They are the same pattern as our wrappers. Django's admin also shows that wrapping alone leaves object-level scoping to each view, which is why the cross-Organization probes exist.
- **next-safe-action** gives middleware-chained, Zod-validated actions. It needs a dependency for about 60 lines of our own code, so we do not adopt it ([standards, Dependencies](../engineering-standards.md#dependencies-and-supply-chain)).
- **Complexity we skip:** a policy DSL, per-permission roles and row-level security. Two roles and one Organization do not need them.

## 📝 Proposed Solution

### 1. Context resolution without redirects

`src/server/guards.ts` gains `resolveOrgContext(): Promise<OrgContextResult>`:

- `{ ok: true, ctx }` when there is a valid session and a member profile in the configured Organization.
- `{ ok: false, reason: "no_session" }` when there is no valid session.
- `{ ok: false, reason: "no_profile", userId }` when the session is valid but has no profile in the configured Organization. `userId` is carried so the refusal log can name the account (Q6). It is internal and never reaches the action's result.

It shares one non-redirecting session lookup with #11's `requireSession()`. #11's `requireMember()` is rewritten to call it and keep its redirects, so its behaviour and tests do not change. `requireOperator()` is unchanged. The context is loaded fresh on each call, so a role change applies on the next request.

Two failures are configuration or infrastructure errors, not refusals. In both, `resolveOrgContext` throws:

- **The configured Organization is missing.** The throw comes from #11's `org-context.ts`, which already logs `org.not_configured` ([#11 spec, E6](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).
- **The database is unreachable.** The error reaches Next.js's server error handling. The wrapper adds no log of its own.

### 2. Action wrappers (`src/server/action-wrappers.ts`, `import "server-only"`)

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode }
  | { ok: false; formErrors: string[]; fieldErrors: Record<string, string[]> }; // z.flattenError

memberAction(name, schema, handler)   // handler(ctx: OrgContext, input) => Promise<ActionResult<T>>
operatorAction(name, schema, handler) // returns (...args) => Promise<ActionResult<T>>   (Q7)

// features/x/actions.ts
export const renameThingAction = operatorAction("renameThingAction", renameThingSchema, async (ctx, input) => { … });
```

The returned action does the following, in this order:

1. **Resolve the caller** with `resolveOrgContext()`. On failure it logs and returns `auth.unauthenticated` (Q3).
2. **`operatorAction` only:** checks `ctx.role === "operator"`. Otherwise it logs and returns `auth.forbidden`.
3. **Pick the input** (Q7). There are exactly two supported call shapes:
   - `(input)`, from a plain form action or a direct call: input is `args[0]`.
   - `(prevState, input)`, from `useActionState`: input is `args[1]`.

   Any other number of arguments returns `{ ok: false, error: "action.invalid_call" }` without parsing. This check runs after the authorization checks, so a refused caller learns nothing.

4. **Parse** `input` with `schema.safeParse`. A failure returns `{ ok: false, formErrors, fieldErrors }` from `z.flattenError`. Root-level issues, such as a cross-field rule, go to `formErrors`, and the form shows them above its fields. Parsing happens after the checks, so a refused caller learns nothing about the input shape.
5. **Run** `handler(ctx, parsedInput)` and return its result. Exceptions are not caught. They are programming errors, and `redirect()` thrown by a handler must still propagate.

Further rules:

- **Organization comes from `ctx` only.** No action schema declares `organizationId` or any other Organization selector. `z.object` strips unknown keys, so a client-supplied `organizationId` is dropped during parsing and never reaches the handler. The action then behaves exactly as if the field were absent. This is not a validation error, so a stray field does not break a form.
- **Foreign target versus missing target (Q8).** A handler looks up every target and related record by `(ctx.organizationId, id)`. Another Organization's id and a well-formed id that does not exist therefore take the same path and give the same `<area>.not_found`, with no write in either Organization.
- **No runtime tag.** Enforcement is static (section 3), so it does not depend on function identity surviving Next.js's compilation of `"use server"` modules, and the test never imports server code.
- **Refusal log (Q6):** `{ event: "auth.forbidden" | "auth.unauthenticated", action: name, userId? }`. `userId` is present for `auth.forbidden` and for `no_profile`, and omitted for `no_session`.

### 3. Enforcement tests (unit, `apps/web/src/server/enforcement.test.ts`)

All checks parse source files with the TypeScript compiler API, which is already installed. They **never import** application modules, so `server-only`, Prisma, `next/headers` and `env.ts` are not loaded in the unit project.

- **Actions:** every export of every `src/features/**/actions.ts` must be `export const <name> = memberAction("<name>", …)` or `operatorAction("<name>", …)`.
  - The check resolves the actual import binding. The wrapper must be imported from `@/server/action-wrappers`, so a local function named `operatorAction` does not count.
  - The string literal must equal the export name.
  - Anything else fails: a function declaration, a re-export, a non-literal name, or a mismatched name.
  - The only exceptions are `signInAction` and `signOutAction` in `features/auth/actions.ts`.
  - An allow-list entry that no longer exists also fails, so the list cannot go stale ([#11 spec, Q11](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).
  - The same scan yields the `module#export` keys of every `operatorAction`, which the registry check uses (section 4).
- **The wrong wrapper.** `memberAction` exports must be listed in `memberActionAllowList` in `enforcement.ts`, keyed by `module#export` with the story that introduced them. The MVP Member panel is read-only ([brief](../product-brief.md#mvp-scope): _"The profile is read-only"_), so the list starts empty. An Operator operation wrapped in `memberAction` by mistake therefore fails the check instead of passing silently.
- **`"use server"` placement and presence:**
  - Every `features/**/actions.ts` must start with `"use server"`.
  - A scan of `src/` fails on a `"use server"` directive anywhere else. This closes inline Server Actions in components, which would escape the action check.
- **Pages and routes (Q5).** Every `page.tsx` and `route.ts` anywhere under `src/app`, inside a route group or not, must fall into one of these classes:

  | Location                                                                       | Requirement                                                   |
  | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
  | `app/(operator)/**/page.tsx`                                                   | Imports `requireOperator` from `@/server/guards` and calls it |
  | `app/(member)/**/page.tsx`                                                     | Imports and calls `requireMember`                             |
  | `app/(auth)/sign-in/page.tsx`                                                  | Calls `redirectIfSignedIn`                                    |
  | `app/(auth)/no-membership/page.tsx`                                            | Calls `requireNoMembership` (owner, 2026-11-24)               |
  | Public allow-list: `app/page.tsx`, `app/healthz/route.ts`                      | Listed by path in the test                                    |
  | Anything else, including any other `(auth)` page and any `route.ts` in a group | Fails as unclassified                                         |

  `layout.tsx` files are not a security boundary, because they do not re-run on client navigation ([#11 spec, Architecture](2026-11-23-access-sign-in.md#-architecture)). A layout under `(operator)` or `(member)` that imports a `features/**/queries` module must still call its group's guard, because it loads protected data. Other layouts are not checked. The `(auth)` pages are listed by exact path, so a new `(auth)` page cannot get by with only a session check.

  The checks confirm that the guard is called, not that it runs before data is read. That ordering is a `CODE_REVIEW.md` item.

The checking logic lives in pure helpers (`findUnguardedExports`, `classifyRouteFile`, `findUnregisteredOperatorActions`). Their committed unit tests use fixture sources that must fail:

- a missing `"use server"` directive;
- a non-allow-listed `memberAction`;
- a locally defined function named `operatorAction`;
- the same export name in two modules, of which only one is registered;
- a guard-less `(operator)` page;
- a `(member)` layout that imports a query without calling the guard.

This proves the checks bite even while the real tree is clean. Unit tests feed them fixture sources that should fail, so the checks are proven to bite even while the real tree is clean.

### 4. Authorization matrix harness (integration)

- **`tests/integration/authorization/operator-registry.ts`** exports `operatorOperations: OperatorOperation[]`. Each entry is keyed by `module#export`, for example `src/features/transfers/actions.ts#createTransferAction`, and holds the callable imported from that module, so the key and the function cannot drift apart. An entry is one of two kinds:
  - **Action:** `{ kind: "action", key, action, validInput(world), expectEffect(world, before, after), crossOrgTargetInput?(world), formData?: boolean }`.
    - `expectEffect` asserts the exact successful mutation, so a no-op cannot pass as success.
    - `crossOrgTargetInput` is present only for actions that take a target or related-record id. A create without one omits it.
    - `formData: true` repeats every case with the input encoded as `FormData`.
  - **Query:** `{ kind: "query", key, run(ctx, world), expectedForA(world) }`.
- **`world`** is a two-Organization setup built with #11's builders, rebuilt for every test case so no state leaks between cases:
  - Organization A is the configured one. Organization B is a second one.
  - Each has one Operator, one Member and fixture rows. B's rows use distinct marker values (for example first names starting `B-`), so a B value is recognisable in any DTO.
  - One account is an Operator in B and a Member in A. One account is an Operator in B and has no profile in A.
- **`authorization-matrix.int.test.ts`** runs every registry entry for every caller in the role matrix. It uses ordinary Vitest assertions through shared helpers in `probes.ts` (`expectRefused`, `expectScopedRead`, `expectScopedWrite`):
  - **Refused callers:** assert the exact result, and compare a snapshot of **every application table** before and after. Only `sessions` and `verifications` are excluded, because Better Auth may refresh a session on lookup. This catches unexpected inserts, deletes and related-row changes, not just changes to the target row.
  - **The Operator of A, reads:** the result equals `expectedForA(world)` exactly and is non-empty. The serialized DTO contains no B id and no B marker value.
  - **The Operator of A, writes:** each variant is a separate case.
    - **Valid A input:** `expectEffect` holds, and B is unchanged.
    - **Valid A input plus `organizationId: B`:** the same outcome as without the field. The field is stripped.
    - **`crossOrgTargetInput`, a B target or related record:** the result equals the result for a well-formed missing id, `<area>.not_found`, and the whole-database snapshot is unchanged in both Organizations.
- **Fixtures (Q2), `tests/integration/authorization/fixtures.ts`.** They act on `member_profiles`, the only Organization-owned table today, and are never shipped in `src/`:
  - `fixtureRenameProfileAction`: an `operatorAction` that sets `firstName` on a profile found by `(ctx.organizationId, id)`. It is registered with `crossOrgTargetInput` and `formData: true`.
  - `fixtureListProfileIds`: a query that returns profile ids and first names for `ctx.organizationId`. It is registered.
  - `fixtureMemberEchoAction`: a `memberAction` that returns `ctx.memberId`. It is **not** in the Operator registry. It is used by `action-wrappers.int.test.ts` together with the shared wrapper cases.
- **Committed negative fixtures.** Each guarantee has a fixture that must fail it, so a later change cannot quietly turn a check off:
  - `fixtureUnscopedListProfileIds` (no `organizationId` filter), `fixtureUnscopedRenameAction` (finds by `id` only) and `fixtureNoopRenameAction` (returns `ok` without writing) are **not** in the registry.
  - `authorization-negative.int.test.ts` runs the same probe helpers on them and asserts that each helper throws an assertion error.
- **Registration check.** `findUnregisteredOperatorActions(operatorActionKeys, registryKeys)` is a pure helper.
  - A unit test feeds it fixture lists, including the same export name in two modules, so the check is proven to fail on a missing key.
  - `authorization-matrix.int.test.ts` calls it with the `module#export` keys from the static scan (section 3) and the registry's keys, and fails on any missing entry.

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
| Docs   | `.ai/specs/engineering-standards.md`, `CODE_REVIEW.md` (see Implementation Plan step 1)                                                                                                    |

## 📝 Role and ownership matrix

The configured Organization is A.

| Route or operation                                          | Anonymous, or expired or ended session | Account, no profile in A | Operator of B, no profile in A | Member of A                 | Operator of B, Member of A  | Operator of A                                                 |
| ----------------------------------------------------------- | -------------------------------------- | ------------------------ | ------------------------------ | --------------------------- | --------------------------- | ------------------------------------------------------------- |
| Any `app/(operator)` page                                   | → `/sign-in`                           | → `/no-membership`       | → `/no-membership`             | → `/me`                     | → `/me`                     | renders                                                       |
| `operatorAction`                                            | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | `auth.forbidden`, no change | `auth.forbidden`, no change | runs                                                          |
| `memberAction`                                              | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | runs with own `ctx`         | runs with own `ctx`         | runs with own `ctx`                                           |
| Operator query                                              | not reachable (page guard)             | not reachable            | not reachable                  | not reachable               | not reachable               | returns A's rows only                                         |
| Operator action naming a B target or related record         | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | `auth.forbidden`            | `auth.forbidden`            | `<area>.not_found`, as for a missing id; nothing written (Q8) |
| Operator action with valid A input plus `organizationId: B` | `auth.unauthenticated`                 | `auth.unauthenticated`   | `auth.unauthenticated`         | `auth.forbidden`            | `auth.forbidden`            | same as without the field: A changes, B unchanged             |

**Ownership.**

- The only source of `organizationId` is `ctx`, which the guards resolve from `OPEN_MEMBERS_ORG_SLUG` and the session ([#11 spec, Proposed Solution](2026-11-23-access-sign-in.md#-proposed-solution)).
- No action input, URL or search param selects an Organization.
- Member-level ownership (`ctx.memberId`) is enforced by each Member-panel story, not here.

## 📝 Data Model

**No schema change and no migration.** The fixtures use the `organizations` and `member_profiles` tables from #11. Fixture data is synthetic and created by builders ([standards principle 5](../engineering-standards.md#principles)). The refusal log adds `userId`. It is a pseudonymous id, allowed by the standards' _"IDs … only"_ rule. Email, IP address and input values are never logged.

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

The system SHALL return only the configured Organization's data from Operator reads, SHALL refuse Operator writes that target another Organization's records with the same result as for a record that does not exist, and SHALL ignore any Organization selector supplied in action input.

##### Scenario: Operator reads

- WHEN the Operator of Organization A runs an Operator query while Organization B holds data
- THEN exactly A's expected rows are returned, with no id or value from B

##### Scenario: Operator writes to another Organization's record

- WHEN the Operator of A calls an Operator action naming a record of B
- THEN the result is the same `<area>.not_found` as for a well-formed id that does not exist, and nothing is written in either Organization

##### Scenario: Operator sends an Organization selector

- WHEN the Operator of A calls an Operator action with valid A input plus `organizationId` set to B
- THEN the outcome is the same as without the field: A's record changes and B is unchanged

#### ADDED Requirement: Unguarded entry points fail the checks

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

- WHEN `app/(operator)/operator/x/page.tsx` does not call `requireOperator()`
- THEN `npm run check` fails and names the file

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                             | Behaviour                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Operator downgraded to Member between page load and form submit                                                  | The action resolves `ctx` fresh and returns `auth.forbidden`. The next page load redirects to `/me`.                                                                                                                                      |
| E2  | Session expires or is ended, or the profile is unlinked, while a form is open                                    | The next call returns `auth.unauthenticated` before parsing, and changes nothing. How a form shows it is decided with the first form (#15).                                                                                               |
| E3  | A Member sends malformed input to an Operator action                                                             | `auth.forbidden` before parsing. No field errors are revealed.                                                                                                                                                                            |
| E4  | The Operator of A sends B's id, or `organizationId: B`                                                           | Two separate rules. B's id as a target or related record gives the same `<area>.not_found` as a missing id, and nothing is written (Q8). An `organizationId` field is stripped by the schema, so the action behaves as if it were absent. |
| E5  | A Member obtains an Operator action's id from a client bundle                                                    | The id is not a secret. The wrapper refuses the call, so this is the reason the direct-call tests exist.                                                                                                                                  |
| E6  | An account with profiles in A and B                                                                              | Only the profile and role in A count ([#11 spec, E7](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).                                                                                                                       |
| E7  | Database down, or configured Organization missing, while resolving `ctx`                                         | `resolveOrgContext` throws, the request ends on the generic error page, and nothing is written. A missing Organization is logged as `org.not_configured` by #11's code. A database error goes to Next.js's server error handling.         |
| E8  | A handler throws, or calls `redirect()`                                                                          | It propagates unchanged. The wrapper does not catch.                                                                                                                                                                                      |
| E9  | Cross-site POST to an action                                                                                     | Next.js's `Origin` check rejects it ([#11 spec, E13](2026-11-23-access-sign-in.md#-edge-cases--failure-scenarios)).                                                                                                                       |
| E10 | A new action without a wrapper, an inline `"use server"`, an unguarded page, or an unregistered `operatorAction` | `npm run check` fails and names the file or export.                                                                                                                                                                                       |
| E11 | A page calls its guard only in dead code, or a query is not registered                                           | The static checks cannot catch this. Code review catches it, and `CODE_REVIEW.md` gains the item (see Risks).                                                                                                                             |
| E12 | An `actions.ts` file does not parse                                                                              | The enforcement test fails and names the file. It never imports the file, so `env.ts` and `server-only` play no part.                                                                                                                     |
| E14 | A plain `<form action={fn}>` calls an action with `(formData)` only                                              | The wrapper parses `args[0]` (Q7). Zero or three or more arguments return `action.invalid_call` after the authorization checks. `action-wrappers.int.test.ts` covers every arity.                                                         |
| E13 | Flood of refused calls                                                                                           | Each refusal writes one short log line. There is no rate limit in the MVP. Accepted, see Risks.                                                                                                                                           |

## 📝 Verification plan

**Test layers:**

- **Unit tests** sit next to their subjects.
- **Integration tests** run under `apps/web/tests/integration/` on PostgreSQL 18 through Testcontainers, with #11's builders and request-context helper.
- **There are no E2E tests** ([#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)).

| Acceptance criterion or rule                                                                                                              | Automated test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Manual QA        |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **AC1:** a Member without the Operator role opens any Operator page → refused                                                             | `enforcement.test.ts`: every `app/(operator)` page calls `requireOperator()`, and fixture pages without it fail. #11's `guards.int.test.ts`: `requireOperator()` redirects a Member and an Operator of B who is a Member of A to `/me`.                                                                                                                                                                                                                                                             | M1               |
| **AC2:** a Member calls an Operator operation directly → refused, nothing changes                                                         | **Stage 1 of 2 (Q2), proven at the function boundary.** `authorization-matrix.int.test.ts`: every registry action, including `fixtureRenameProfileAction`, returns `auth.forbidden` for a Member of A and for an Operator of B who is a Member of A, and the whole-database snapshot is unchanged. `action-wrappers.int.test.ts`: the handler spy is never called. Stage 2, the request boundary, is #15's blocking criterion (see note).                                                           | (none, see note) |
| **AC3:** an Operator opens the Operator panel → it loads                                                                                  | **Manual-backed.** #11's `guards.int.test.ts`: `requireOperator()` returns `OrgContext` for an Operator. `authorization-matrix.int.test.ts`: the Operator of A runs every registry action and query successfully. That the page renders is proven by M2 only.                                                                                                                                                                                                                                       | M2               |
| **AC4:** two Organizations; the Operator of A never sees or changes anything in B                                                         | `authorization-matrix.int.test.ts`: registry queries return exactly A's expected rows with no B id or marker value. Writes cover three separate cases: valid A input applies `expectEffect`; a B target gives the same `<area>.not_found` as a missing id with the snapshot unchanged; `organizationId: B` behaves as if absent. Each case runs as plain object and as `FormData` where registered. `authorization-negative.int.test.ts`: the same helpers fail on the unscoped and no-op fixtures. | (none)           |
| Q3: no session or no profile → `auth.unauthenticated`                                                                                     | `authorization-matrix.int.test.ts`: the anonymous, expired-session, ended-session, no-profile and B-Operator-without-profile columns, for both wrappers.                                                                                                                                                                                                                                                                                                                                            | (none)           |
| Wrapper order: checks before arity and parse; validation result; call shapes                                                              | `action-wrappers.int.test.ts`: a Member with malformed input or a wrong arity gets `auth.forbidden` with no `formErrors` or `fieldErrors`. The Operator with malformed input gets `fieldErrors`, and with a failing cross-field rule gets `formErrors`. `(formData)` and `(prevState, formData)` give the same result. Zero and three arguments give `action.invalid_call` (Q7).                                                                                                                    | (none)           |
| E1, E2: changes between two calls                                                                                                         | `action-wrappers.int.test.ts`: between two calls, demote the Operator (second call → `auth.forbidden`), end the session, and unlink the profile (second call → `auth.unauthenticated`). Each time, the parse spy and the handler spy are not called, and nothing is written.                                                                                                                                                                                                                        | (none)           |
| Q6: refusal logging                                                                                                                       | `action-wrappers.int.test.ts`: exact log objects for `no_session` (no `userId`), `no_profile` (with `userId`) and `forbidden` (with `userId`), and the exact public result for each. The serialized line contains no email or input value.                                                                                                                                                                                                                                                          | (none)           |
| Enforcement: actions, wrong wrapper, `"use server"` presence and placement, allow-list freshness, name literal, pages, routes and layouts | `enforcement.test.ts` (unit, static): runs on the real tree, plus committed helper tests with fixture sources that must fail.                                                                                                                                                                                                                                                                                                                                                                       | (none)           |
| Enforcement: registry completeness                                                                                                        | `enforcement.test.ts`: `findUnregisteredOperatorActions` with fixture lists, including duplicate export names in two modules. `authorization-matrix.int.test.ts` (database-backed): runs it on the real keys.                                                                                                                                                                                                                                                                                       | (none)           |

**Manual QA** (on the PR, against `npm run build && npm run start -w @open-members/web` with the seeded demo; risk-high, screenshots attached). The root `package.json` has no `start` script:

1. **M1.** Sign in as Ewa and open `/operator` directly. The browser lands on `/me`, with no „Panel zarządu” link.
2. **M2.** Sign in as the demo Operator and open `/operator`. The page renders.

**Note on AC2, stage 2:** this story ships no real Operator action, so nothing exercises the Next.js transport (action ID, FormData decoding). The approved #15 spec must take this as a **blocking acceptance criterion**, checked at the request boundary of the built app (`npm run build && npm run start -w @open-members/web`). Three checks are required:

1. With an Operator's cookie, the real action succeeds.
2. With a Member's cookie, a replay of the same request returns `auth.forbidden`.
3. A database row count and snapshot taken before and after the replay show no change.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md). No protected surface changes in this story:

- **Schema and migrations:** none.
- **Environment variables:** none added or changed.
- **HTTP endpoints and page URLs:** unchanged. #11's guard redirects stay as they are. The removal of `/api/auth/*` and the `/board` → `/operator` rename belong to #11 and its compatibility note.
- **Auth actions:** `signInAction` and `signOutAction` are unchanged and stay the only unwrapped actions.

Additions: the wrappers introduce the action results `auth.forbidden` (kept for a Member, as the standards already say), `auth.unauthenticated`, `action.invalid_call`, `<area>.not_found`, and `formErrors` alongside `fieldErrors`. They apply only to new actions, and there are no existing consumers.

## 📝 Risks & Impact Review

- **Contract for every later action:** the wrapper signature (Q7), the `ActionResult` shape, and the codes `auth.forbidden`, `auth.unauthenticated` and `<area>.not_found` (Q8). Changing them later touches every action.
- **Registry discipline.** Queries cannot be auto-detected, so a forgotten query registration loses AC4 coverage without failing anything. Mitigation: the `CODE_REVIEW.md` item, and each Operator story spec lists its registry entries.
- **Static checks are syntactic.** A guard call in dead code, or a guard called after protected data is read, passes. The checks catch omissions, not malice, and code review stays the backstop. The `memberAction` allow-list closes the wrong-wrapper gap until the first real Member action is approved.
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
  - Actions return `<area>.not_found` and do not call `notFound()`. Lookups use `(organizationId, id)`, so a foreign id and a missing id give the same result. Organization selectors in input are stripped (Q8).
  - New codes `auth.unauthenticated` (Q3) and `action.invalid_call` (Q7), and `formErrors` in the validation result.
  - Enforcement is static instead of importing action modules for a runtime tag. It covers `"use server"` presence and placement, the `memberAction` allow-list, and the classification of pages, routes and data-loading layouts (Q5).
  - Refusal log fields (Q6).
  - The authorization test-matrix description now names the registry, its `module#export` keys, and the whole-database snapshot (Q2).
- **Supersedes:** nothing in the brief.

## 📋 Phasing

One PR, `feat(auth): enforce operator-only access on the server`, after #11 merges. Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: Wrappers**

0. **Readiness gate.** Record #11's merge SHA in the PR body and confirm the upstream interfaces (Dependencies). Stop and revise this spec if any differ.
1. Bring both rule documents in line, so that neither still describes the old rules:
   - **`engineering-standards.md`:** apply the amendments listed in Decisions in play. Also apply #11's role, route and auth-exception conventions if #11 left any of them out.
   - **`CODE_REVIEW.md`:** today lines 19–22 and 70 still describe `requireBoard()`, `boardAction(schema, handler)`, public `/api/auth/*`, `notFound()` for actions, and a sign-in redirect for anonymous actions. Rewrite them for:
     - `requireOperator()`, `operatorAction(name, schema, handler)` and the two auth exceptions;
     - page redirects, and typed action refusals (`auth.unauthenticated`, `auth.forbidden`, `<area>.not_found`);
     - per-Organization lookups;
     - the static checks;
     - two new review items: register every Operator action and query, and call the guard before any protected data access.

   Check: `npm run format:check`.

2. Add `resolveOrgContext()` to `guards.ts`, sharing #11's session lookup, and rewrite `requireMember()` on top of it. Alias `server-only` in the integration project if #11 has not. Check: #11's `guards.int.test.ts` passes unchanged, and a new test covers the resolver's outcomes: `no_session`, `no_profile` with `userId`, success, and a throw when the Organization is missing. Confirm that `npm run check` runs the unit project and that CI's integration job picks up new `*.int.test.ts` files.
3. Add `action-wrappers.ts` (wrappers, `ActionResult`, arity handling, refusal log). Check: `action-wrappers.int.test.ts` covers the order, every arity, the validation result, E1, E2 and the Q6 log objects.

**Phase 2: Static enforcement**

4. Add `enforcement.ts` with `findUnguardedExports`, `classifyRouteFile` and `findUnregisteredOperatorActions`, the empty `memberActionAllowList`, and their committed unit tests on the fixture sources and lists that must fail (section 3). Then add `enforcement.test.ts` over the real tree. Check (unit, static, no database): the fixture cases fail as expected, and the real tree passes.

**Phase 3: Authorization matrix**

5. Add the two-Organization `world` builder (rebuilt per case), the fixtures and the registry. Check: the `world` builder smoke test.
6. Add `probes.ts`, `authorization-matrix.int.test.ts` (role matrix, scoped reads and writes, registry completeness) and `authorization-negative.int.test.ts` (unscoped and no-op fixtures fail the helpers). Exit gate (database-backed): every automated row of the verification plan passes. That covers AC2 stage 1, AC4, and the automated parts of AC1 and AC3.

**Phase 4: Archive and QA**

7. Archive the Delta into `.ai/specs/capabilities/access.md`, after #11's entries. Run `npm run check` and `npm run build`, then `npm run start -w @open-members/web` and manual QA M1–M2 with screenshots. M1 and M2 complete AC1 and AC3.

**Follow-ups (owner approval needed before tracker edits):**

- #15's spec takes AC2 stage 2 (the request-boundary replay in the Verification plan note) as a blocking acceptance criterion. It also adds the error-code messages and how the form shows refusals and `formErrors`.
- #19's spec registers its correct and delete actions with an `expectEffect` that covers dependent rows (Allocations). The Transfer rules themselves, such as whether a settled Transfer can be corrected and how deletion recomputes dates, belong to #19's spec, not here. The pre-implementation review's finding 7 is input for that spec.
- #25 documents log retention of refusal lines for self-hosters.
- Every Operator story spec (#15, #16, #17, #19, #22, #24) lists its registry entries.
- Before SaaS: an ADR on database-level isolation (row-level security), under the `later` epic (#10).
