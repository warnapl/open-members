# Access: Operator actions are authorized by named actions

Supersedes: .ai/specs/implemented/2026-11-23-access-operator-only.md — sections: Proposed Solution › 2. Action wrappers, step 2 (the `operatorAction` role check); 3. Enforcement tests, the `app/(operator)/**/page.tsx` row (`requireOperator`); 4. Authorization matrix harness, the limit that query registration cannot be enforced
Supersedes: .ai/specs/implemented/2026-11-28-access-operator-without-membership.md — sections: Proposed Solution › 5. Guards, the `(operator)` → `requireOperator` pin and the `requireOperator()` bullet; 6. Wrappers, `operatorAction`'s role check

Status: **Approved by the owner on 2026-12-08.** The owner answered Q1–Q4 on the skeleton the same day (see Resolved decisions). Two independent reviews' findings were applied before approval.

Issues: #133
Task: [#133](https://github.com/warnapl/open-members/issues/133) `club-setup/organization-name/named-actions` · Story: [#125](https://github.com/warnapl/open-members/issues/125) · Epic: [#120](https://github.com/warnapl/open-members/issues/120) · Decision: D56 · Depends on: none
Design authority: [product brief](product-brief.md) · [engineering standards](engineering-standards.md) · [operator-only spec](implemented/2026-11-23-access-operator-only.md)

## 📝 TLDR

Today every Backoffice page, Server Action and query is allowed or refused by one check: does the caller hold the `operator` role. After this change each of them checks a named action, such as `transfers.settle`; the `operator` role holds all nine, so no Operator sees a change and everyone refused today is still refused. This is D56: an admin role (S6) can later be split out by remapping named actions to roles, without touching every page and action again. `organization.edit` and `rates.edit` are declared now for #125 and #126.

## 📝 Resolved decisions (owner, 2026-12-08)

| Q   | Question                                       | Answer                                                                                                                                                           |
| --- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | How fine is the catalogue?                     | (a) One named action per verb and area: nine.                                                                                                                    |
| Q2  | How do queries check their named action?       | (c) The guard returns a context typed with the named actions it checked; each query's parameter type demands its own, so the compiler rejects an unchecked call. |
| Q3  | Where does the role → named actions map live?  | (a) A constant in `src/server`; no schema change. How an admin role is stored is S6's decision.                                                                  |
| Q4  | Do menus and buttons follow named actions now? | (a) No. Navigation and buttons stay role-based until S6.                                                                                                         |

Not asked: the task is one capability, not a bundle.

## 📝 Problem Statement

D56 decided that every Operator action, existing and new, is authorized by a named action, so an admin role can be split out later by remapping (brief, [Decisions](product-brief.md#decisions), D56; [Scope](product-brief.md#scope), S1). Today the code knows only roles:

- `requireOperator()` (`apps/web/src/server/guards.ts:165`) redirects a caller without the `operator` role to `/me`. All ten `(operator)` pages call it.
- `operatorAction` (`apps/web/src/server/action-wrappers.ts:134`) refuses a caller without the role with `auth.forbidden`. Seven Server Actions use it.
- The nine Operator queries take a plain `OrgContext` and check nothing themselves. They are safe only because guarded pages and actions are their only callers, and their registration in the authorization registry is a review item, not a check (operator-only spec, section 4, "Limit").

#125 (`organization.edit`), #126 (`rates.edit`) and the register and sign-in stories depend on this task (brief, Scope: "The register and sign-in stories depend on #125's named actions").

## 📝 Proposed Solution

### 1. The catalogue and the role map

`apps/web/src/server/permissions.ts` (`import "server-only"`) holds the catalogue. In code a named action is a `Permission`, to keep it apart from Server Actions; specs and the brief keep "named action".

| Named action        | Allows                                                          |
| ------------------- | --------------------------------------------------------------- |
| `members.view`      | the members list                                                |
| `transfers.view`    | the Transfer register and the Backoffice home's unsettled count |
| `transfers.create`  | adding a Transfer by hand                                       |
| `transfers.edit`    | correcting a Transfer                                           |
| `transfers.delete`  | deleting a Transfer                                             |
| `transfers.import`  | previewing and importing a bank CSV export                      |
| `transfers.settle`  | settling a Transfer, one at a time or in the queue              |
| `organization.edit` | changing the Organization's name (#125; no consumer yet)        |
| `rates.edit`        | changing the Rates (#126; no consumer yet)                      |

`apps/web/src/server/role-permissions.ts` maps every `OrgRole` to the named actions it holds: `operator` holds all nine, `member` none (D56 covers Operator actions only; Member pages and actions stay on `requireMember()` and `memberAction`). It is its own module so an integration test can replace the map with `vi.mock` (section 5). A unit test pins the invariant that every role holds either every named action or none; S6 must replace that test when it adds a role that holds some, and revisit the redirect in section 2 then.

A context's named actions follow from its `roles` through the map; nothing new is stored on `OrgContext` or in the database. `can(ctx, permission)` is the one way code asks, as `hasRole` is for roles.

### 2. Pages: `requirePermission(...)`

`requireOperator()` is replaced by `requirePermission(first, ...rest)` in `guards.ts`:

1. `requireOrgContext()`, unchanged: no session → `/sign-in`; no role → `/no-membership`.
2. Without every listed named action → `/me`. Today this is exactly the caller without the `operator` role, so the redirect is the one `requireOperator()` makes; `/me` already sends an Operator without a profile to `/backoffice` (D41).
3. Returns the context typed as `PermittedContext<P>` (section 4), with or without a member profile (D37).

| Page under `/backoffice`         | Named actions      | Query                                                      |
| -------------------------------- | ------------------ | ---------------------------------------------------------- |
| `/backoffice`                    | `transfers.view`   | `countUnsettledTransfers` (through `OutstandingTransfers`) |
| `/members`                       | `members.view`     | `listMembers`                                              |
| `/transfers`                     | `transfers.view`   | `listTransfers`                                            |
| `/transfers/new`                 | `transfers.create` | `organizationCurrency`                                     |
| `/transfers/import`              | `transfers.import` | none                                                       |
| `/transfers/[transferId]/edit`   | `transfers.edit`   | `getTransferForEdit`                                       |
| `/transfers/[transferId]/delete` | `transfers.delete` | `getTransferDeletion`                                      |
| `/transfers/[transferId]/settle` | `transfers.settle` | `getSettleForm`                                            |
| `/transfers/settle`              | `transfers.settle` | `resolveSettleQueue`                                       |
| `/transfers/settle/done`         | `transfers.settle` | `countUnsettledTransfers`                                  |

The settle form's Member picker is part of settling, so `/transfers/[transferId]/settle` needs `transfers.settle` only, not `members.view`.

This table is also code: `backofficeRoutePermissions` in `enforcement.ts` maps each `(operator)` page's file path to its exact named actions, and the static check compares every page's `requirePermission(...)` literals with it (section 5). A page's named actions cannot be derived from its queries: two pages share `countUnsettledTransfers` with different named actions, and `/transfers/import` loads no query. The `(operator)` layout loads no query today; if one ever does, it gets an entry and the same check.

### 3. Actions: `operatorAction(name, permissions, schema, handler)`

`operatorAction` gains a second argument, a non-empty array literal of named actions:

```ts
export const createTransferAndSettleAction = operatorAction(
  "createTransferAndSettleAction",
  ["transfers.create", "transfers.settle"],
  createTransferInputSchema,
  async (ctx, input) => { … }, // ctx: PermittedContext<"transfers.create" | "transfers.settle">
);
```

Step 2 of the wrapper changes from "has the `operator` role" to "holds every listed named action"; missing any returns `auth.forbidden`. Its place in the order does not change: after resolving the caller, before the input is read, so a refused caller still learns nothing. The refusal log stays `{ event, action, userId? }`. `memberAction` is unchanged.

| Action                          | Named actions                          |
| ------------------------------- | -------------------------------------- |
| `createTransferAction`          | `transfers.create`                     |
| `createTransferAndSettleAction` | `transfers.create`, `transfers.settle` |
| `correctTransferAction`         | `transfers.edit`                       |
| `deleteTransferAction`          | `transfers.delete`                     |
| `settleTransferAction`          | `transfers.settle`                     |
| `previewTransferImportAction`   | `transfers.import`                     |
| `importTransfersAction`         | `transfers.import`                     |

### 4. Queries: the context type demands the named action (Q2)

`permissions.ts` exports two types, and one function that builds them only after checking:

```ts
declare const granted: unique symbol;
/** A context checked for every named action in P. */
export type PermittedContext<P extends Permission> = OrgContext & {
  readonly [granted]: { readonly [K in P]: true };
};
/** A context checked for at least one named action in P. */
export type AnyPermittedContext<P extends Permission> = P extends Permission
  ? PermittedContext<P>
  : never;
type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;
/** Each element must be exactly one named action: a union, or `Permission` itself, becomes `never`. */
type Exact<P extends readonly Permission[]> = {
  readonly [K in keyof P]: IsUnion<P[K]> extends true ? never : P[K];
};
/** The context typed as checked when the role map grants every named action; otherwise null. */
export function permit<const P extends readonly [Permission, ...Permission[]]>(
  ctx: OrgContext,
  permissions: P & Exact<P>,
): PermittedContext<P[number]> | null;
```

The returned type certifies only what `permit` checked at run time. A variable typed `"transfers.view" | "transfers.edit"` holds one value when the code runs, so it must not certify both. `Exact` turns any element that is a union, including `Permission` itself, into `never`, so such a call does not compile. A plain `Permission[]` does not compile either, because it is not a non-empty tuple. `requirePermission` and `operatorAction` take their named actions through the same parameter type, so the rule holds for all three: `requirePermission<const P …>(...permissions: P & Exact<P>)` as a rest parameter, and `operatorAction` forwarding with `permit<P>(ctx, permissions)`.

These types were checked on 2026-12-08 in a throwaway file with TypeScript 6.0.3 (`--strict`): each rejection listed under Type tests (section 5) failed to compile, and each accepted call compiled, including the rest-parameter and forwarding forms.

`PermittedContext<"a" | "b">` is assignable to `PermittedContext<"a">` and to `AnyPermittedContext<"a" | "c">`; a plain `OrgContext`, a `MemberContext` or a `PermittedContext<"b">` is not assignable to `PermittedContext<"a">`. The brand is a type only. The one cast that creates it is inside `permit`, after it has run `can` for every named action, so calling `permit` cannot forge a context: it answers from the real role map. `requirePermission` and `operatorAction` call it, and so may tests, whose contexts hold `operator`. `MemberContext` gives Member queries a similar compile-time guard, but only structurally (`OrgContext & { memberId: string }`); the brand here cannot be met by any object literal.

| Query                     | First parameter                                                 |
| ------------------------- | --------------------------------------------------------------- |
| `listMembers`             | `PermittedContext<"members.view">`                              |
| `listTransfers`           | `PermittedContext<"transfers.view">`                            |
| `getTransferForEdit`      | `PermittedContext<"transfers.edit">`                            |
| `getTransferDeletion`     | `PermittedContext<"transfers.delete">`                          |
| `getSettleForm`           | `PermittedContext<"transfers.settle">`                          |
| `resolveSettleQueue`      | `PermittedContext<"transfers.settle">`                          |
| `listTransferMatchKeys`   | `PermittedContext<"transfers.import">`                          |
| `countUnsettledTransfers` | `AnyPermittedContext<"transfers.view" \| "transfers.settle">`   |
| `organizationCurrency`    | `AnyPermittedContext<"transfers.create" \| "transfers.import">` |

The internal helpers that pass a context on to these queries (`insertTransfer` in `save-transfer.ts`, `nextAfterSaveHref` in `settlement/actions.ts`, `OutstandingTransfers`) take the same type as the query they call. Reads that take `(tx, organizationId)` — `registerPosition` in `transfers/queries.ts`, and `nextUnsettledAfter`, `countUnsettled` and `settleQueueSummary` in `settlement/queue.ts` — are called only from inside checked queries and actions today and stay as they are. Nothing enforces that, so `CODE_REVIEW.md` keeps a narrowed item for it (section 5). `loadMemberDues` keeps `OrgContext`: it is shared with the Member card, runs inside its caller's transaction, and is listed on a shared-helper allow-list (section 5).

### 5. Enforcement and tests

**Static checks** (`src/server/enforcement.ts`, unit-tested in `enforcement.test.ts`, never importing application code). The check fails when:

- an `(operator)` page, or an `(operator)` layout that imports a `features/**/queries` module, does not import `requirePermission` from `@/server/guards` and call it with exactly the string literals `backofficeRoutePermissions` lists for its path; an entry without a file, or such a file without an entry, fails too;
- an `operatorAction` call has no second argument, or its second argument is not a non-empty array literal of catalogue strings;
- an exported function of a `src/features/**/queries.ts` takes a context first parameter typed `OrgContext`, unless it is on `sharedQueryAllowList` (keyed `module#export` with a reason; starts with `loadMemberDues`; a stale entry fails);
- a type assertion (`as` or `<…>`) to `PermittedContext` or `AnyPermittedContext` appears anywhere outside `permit` in `src/server/permissions.ts`. This rule reads `src`, `tests` and `e2e`; today's `readSourceTree` reads only `src`, so the scan gains a reader for the other two.

The scan also returns each `operatorAction`'s named actions and each query whose first parameter is a `PermittedContext` or `AnyPermittedContext`, with its named actions. Each rule gets a fixture source that must fail.

**Type tests** in `src/server/permissions.test.ts`: a function that is never called holds `@ts-expect-error` cases, which `npm run typecheck` checks. Because the function is never called, Vitest runs no query.

- An `OrgContext`, a `MemberContext` and a `PermittedContext<"members.view">` are rejected by `listTransfers`; a `PermittedContext<"transfers.settle">` is accepted by `countUnsettledTransfers`.
- `permit`, `requirePermission` and `operatorAction` reject a widened argument: an element typed `"transfers.view" | "transfers.edit"`, an element typed `Permission`, and a `Permission[]`.

**Existing tests.** Those that build an `OrgContext` by hand or from `requireOperator()` and pass it to a query get theirs from `permit` or `requirePermission` (Phase 2): `list-transfers`, `list-members`, `transfer-deletion`, `settle-form`, `settle-queue`, `demo-export`, `create-transfer`, `correct-transfer`, `delete-transfer`, `import-transfers` and `settle-transfer` (`*.int.test.ts`); `authorization/fixtures.ts`, `operator-registry.ts` (`run(ctx)`) and `authorization-matrix.int.test.ts`; and the unit test `src/features/transfers/components/outstanding-transfers.test.tsx`. `src/features/members/surface.test.ts` asserts that the members page calls `requireOperator()`; it changes to `requirePermission("members.view")` in Phase 1.

**Authorization matrix** (`tests/integration/authorization`):

- Each registry entry gains `permissions` and, for an `AnyPermittedContext` query, `anyOf: true`. A test asserts that each entry's named actions equal those the static scan found in the source. The rows below run on the entry's list, so without this test they could check the wrong named action and still pass.
- Registry completeness now covers queries too: a query with a `PermittedContext` or `AnyPermittedContext` first parameter that has no entry fails, as an unregistered `operatorAction` already does. This narrows the operator-only spec's "Limit": the `CODE_REVIEW.md` item keeps only the `(tx, organizationId)` reads of section 4, which must be called only from checked code.
- Every existing caller row stays as it is. They are the characterization of "everyone refused before is still refused".
- New caller row for actions, "the Operator of A without one of the action's named actions" (D56's denied path): the role map is replaced with `vi.mock` so `operator` holds every named action except one. For each action entry and each of its named actions, calling the real action returns `auth.forbidden` and the whole-database snapshot is unchanged.
- Queries are not run through a page guard in the matrix. A query has no page of its own (`listTransferMatchKeys` is called only by the import actions), and `countUnsettledTransfers` serves two pages that need different named actions. Instead, the scoped read runs with a context from `permit`: once with the entry's full list, and for an `anyOf` entry once for each alternative on its own, each returning exactly A's rows. The type tests prove that a query rejects an unchecked context.
- Pages are proven in three parts. The static check pins each page's exact named actions. The type check ties the context each page gets to the queries it calls. And `guards.int.test.ts`, with the role map replaced, shows that `requirePermission` redirects to `/me` when any listed named action is missing, and returns the context when all are held.
- The test-only fixtures declare a named action: the profile fixtures `members.view`, the Transfer fixtures `transfers.create`. They are test doubles; S4 adds Member-editing named actions.

### Alternatives rejected

- **Queries check at run time and throw (Q2 b).** Every query would repeat the check, and a missed one fails only when the bad call runs. The type does it at compile time.
- **Keep `requireOperator()` and add `requirePermission()` beside it.** Two page guards would let a page check the role only; the enforcement rule would need both. One guard keeps the rule simple.
- **Store the map in the database (Q3 b).** A migration and an editing surface for a map that has one non-empty row. S6 decides storage when there is a second role.
- **Named actions in the product UI (Q4 b).** No one can lack one today, so nothing would change visibly, and hiding in the UI is never security.
- **A per-area catalogue (Q1 b).** Enough for D56's revisit trigger, but splitting it later means editing every call site again.

## 📝 Research

How open-source leaders in membership, ERP and collaboration software name and assign permissions (from their public documentation, not checked against a specific version):

- **Odoo** gives each model read, write, create and unlink rights per group; **GitLab** (DeclarativePolicy) names abilities such as `read_issue` and `admin_project`, and a role is a set of abilities. Both match Q1 (a): verb per area, roles as sets.
- **CiviCRM** has well over a hundred named permissions, assigned through the host CMS's role screens, where each role is one long list of checkboxes. We skip any editing UI until S6, and keep the catalogue to what pages and actions actually check.
- **Rails CanCanCan, Casbin** and similar add per-record conditions (attribute-based rules). We skip them: ownership is already enforced by `(ctx.organizationId, id)` lookups, and no story needs per-record limits.
- What they get right that we keep: one function to ask (`can`), and the check at the data boundary. What we add: the compiler rejects an unchecked query call, which none of them does.

## 📝 Delta

### Capability: access

#### REMOVED Requirement: Operator panel requires the Operator role

Reason: replaced by "Backoffice pages require their named actions". The redirect target is the same for everyone today.
Frozen by: `apps/web/tests/integration/authorization/authorization-matrix.int.test.ts`

#### ADDED Requirement: Backoffice pages require their named actions

The system SHALL redirect a signed-in user with a role in the configured Organization from a page under `/backoffice` to `/me` when they lack any of the page's named actions, and SHALL render the page for a user who holds them all.

##### Scenario: Member opens the Backoffice

- WHEN a Member who is not an Operator, or an Operator of another Organization who is only a Member here, opens `/backoffice` or `/backoffice/transfers`
- THEN they are redirected to `/me`

##### Scenario: Operator opens any Backoffice page

- WHEN an Operator, with or without a member profile, opens any page under `/backoffice`
- THEN the page renders as before

##### Scenario: A role lacks the page's named action

- WHEN a role holds every named action except `transfers.view` and its holder opens `/backoffice/transfers`
- THEN they are redirected to `/me`

#### REMOVED Requirement: Operator actions require the Operator role

Reason: replaced by "Operator actions require their named actions". The refusal is the same for everyone today.
Frozen by: `apps/web/tests/integration/authorization/authorization-matrix.int.test.ts`

#### ADDED Requirement: Operator actions require their named actions

The system SHALL refuse an Operator action with `auth.forbidden` when a signed-in caller with a role in the configured Organization lacks any of the action's named actions, before reading the input, and SHALL change no data.

##### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization who is not an Operator calls an Operator action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

##### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

##### Scenario: A role lacks one of two named actions

- WHEN a role holds every named action except `transfers.settle` and its holder calls `createTransferAndSettleAction` with valid input
- THEN the result is `auth.forbidden` and no Transfer is created

#### ADDED Requirement: The Operator role holds every named action

The system SHALL define the named actions `members.view`, `transfers.view`, `transfers.create`, `transfers.edit`, `transfers.delete`, `transfers.import`, `transfers.settle`, `organization.edit` and `rates.edit`, SHALL give the Operator role all of them, and SHALL give the Member role none.

##### Scenario: Operator after the change

- WHEN an Operator uses any Backoffice page or Operator action that worked before this change
- THEN it works exactly as before

##### Scenario: The role map

- WHEN the role map is read
- THEN `operator` holds the nine named actions, including `organization.edit` and `rates.edit`, and `member` holds none

#### MODIFIED Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `operatorAction` does not declare a non-empty list of named actions from the catalogue;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard, or a Backoffice page or data-loading Backoffice layout does not call `requirePermission` with exactly the named actions assigned to it;
- an Operator query takes a plain `OrgContext` instead of a context checked for its named actions, unless it is an allow-listed shared helper;
- a checked context is made by a type assertion outside the permissions module, in application or test code;
- a named-action argument is wider than one named action per element;
- an `operatorAction` or an Operator query is missing from the authorization registry, or its registry entry names different named actions than its source.

##### Scenario: Contributor wraps an Operator action in memberAction

- WHEN a `features/x/actions.ts` exports `memberAction("xAction", …)` that is not on the allow-list
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds a Backoffice page without the guard

- WHEN `app/(operator)/backoffice/x/page.tsx` does not call `requirePermission(…)`, or calls it with named actions other than those assigned to its path
- THEN `npm run check` fails and names the file

##### Scenario: Contributor adds an Operator action without named actions

- WHEN a `features/x/actions.ts` exports `operatorAction("xAction", xSchema, …)` without a named-action list
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an unchecked query

- WHEN a `features/x/queries.ts` exports `listX(ctx: OrgContext)`
- THEN `npm run check` fails and names the export

##### Scenario: Contributor calls a query with the wrong context

- WHEN a page that called `requirePermission("members.view")` passes its context to `listTransfers`
- THEN `npm run typecheck` fails

Frozen by: `apps/web/src/server/enforcement.test.ts`

## 📝 Architecture

- **Primary module:** `apps/web/src/server`: new `permissions.ts` and `role-permissions.ts`; `guards.ts` (`requirePermission` replaces `requireOperator`); `action-wrappers.ts` (`operatorAction` signature); `enforcement.ts` (new rules and scan results).
- **Changed call sites:** the ten `(operator)` pages, the seven `operatorAction` exports, the nine query signatures and the helpers that pass a context to them (section 4). No query body changes: each still filters by `ctx.organizationId`.
- **Unchanged:** `memberAction`, `requireMember`, `requireOrgContext`, `resolveOrgContext`, `panelHome`, landing redirects, `PanelNav` and every button (Q4). `packages/core` is not touched: authorization is not a dues rule.
- **Consumers to come:** #125 uses `organization.edit`, #126 `rates.edit`, S4 adds Member-register named actions, S6 adds a role holding a subset and replaces the all-or-none invariant test.
- **Docs, in the PR of the phase that changes them:** the engineering standards' "Server-side role and ownership checks", `apps/web/AGENTS.md` ("Server code and authorization"; its "Copy these" line still names the test-only fixtures as the example "until a real Operator action exists", and now points to a real action, since that line is being rewritten anyway) and `CODE_REVIEW.md` lines 19–28 and 76.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                                               | What happens                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | A caller without a session, or with no role here, opens a page or calls an action                                                  | Unchanged: `/sign-in` or `/no-membership`; `auth.unauthenticated`.                                                                                         |
| E2  | A Member who is not an Operator                                                                                                    | Unchanged: pages redirect to `/me`, actions return `auth.forbidden`, because `member` holds no named action.                                               |
| E3  | An action needs two named actions and the caller holds one                                                                         | `auth.forbidden` before the input is read; nothing written. Unreachable today; covered by the stubbed-map row.                                             |
| E4  | A future role lacks `transfers.view` and has no member profile                                                                     | `/backoffice` → `/me` → `/backoffice` would loop. Unreachable while every role holds all or none; the invariant test fails first when S6 adds such a role. |
| E5  | The Operator role is removed while a page or form is open                                                                          | Unchanged: the context is loaded per request, so the next request is refused.                                                                              |
| E6  | A contributor misspells a named action                                                                                             | `Permission` is a string-literal union: the compiler rejects it, and the static check rejects a non-catalogue literal.                                     |
| E7  | A contributor casts `ctx as PermittedContext<…>` to skip the guard                                                                 | The static check fails anywhere outside `permit`. A cast through `unknown` to an alias is not caught; `CODE_REVIEW.md` keeps a line for it.                |
| E8  | #125 or #126 is built on a branch cut before this merges                                                                           | Their `operatorAction` calls fail to compile after rebasing, which is the intended reminder to declare `organization.edit` or `rates.edit`.                |
| E9  | The database or the configured Organization is unavailable                                                                         | Unchanged: the guard and wrapper throw as today.                                                                                                           |
| E10 | A contributor passes a value typed `Permission`, or a union of named actions, to `permit`, `requirePermission` or `operatorAction` | It does not compile, so a context is never typed with more than the run-time check proved.                                                                 |

## 📝 Risks & Impact Review

- **No schema, no data, no UI change.** Rollback is reverting either phase's PR, the second one first. No public contract changes: Server Action names, inputs, results and error codes stay the same.
- **Internal contract change:** `operatorAction` gains an argument and `requireOperator` goes away. Every in-flight branch with an Operator page or action must adopt the new form; the compiler and the static check name each site (E8).
- **Type-level brand:** the protection holds only while no one forges the type. The cast ban (E7) and review cover it; a run-time check in each query (Q2 b) was the stronger but noisier alternative the owner declined.
- **The all-or-none invariant** keeps today's `/me` redirect correct. S6 must revisit the redirect for a partial role (E4).
- **Accepted by D56:** an external accountant who is an Operator can change Rates and the register. Nothing here changes that until S6.

## 📝 Decisions in play

- D56 — relied on: every Operator action is authorized by a named action, the Operator holds all of them, an admin role comes in S6 (owner: product owner).
- D37, D41 — relied on: an Operator need not be a Member; `/me` sends an Operator without a profile to `/backoffice`.
- D58, D59 — consumers: `rates.edit` and `organization.edit` are declared for them.
- None superseded.

## 📋 Phasing

Two phases, one PR each. #133 is done when both have merged.

- **Phase 1, run-time checks:** the catalogue, the role map, `requirePermission` on every page and named actions on every `operatorAction`, with the denied-path tests. Queries still take `OrgContext`; a `PermittedContext` is assignable to it, so they compile unchanged. This alone meets D56 for pages and actions, and unblocks #125 and #126, which need `operatorAction` with named actions.
- **Phase 2, checked queries:** the query signatures, the static query rules and the query side of the registry. It depends on Phase 1; Phase 1 does not depend on it.

## 📋 Implementation Plan

### Phase 1: pages and actions check named actions

1. **Characterize.** Run `authorization-matrix.int.test.ts`, `guards.int.test.ts`, `action-wrappers.int.test.ts` and `enforcement.test.ts` on the unchanged code and confirm they pin today's refusals for every caller row. Add any missing case (each `(operator)` page for a Member, and for an Operator of B who is a Member of A) and commit it alone.
2. **Catalogue and map.** Add `permissions.ts` (catalogue, `Permission`, `can`, `PermittedContext`, `AnyPermittedContext`, `permit`) and `role-permissions.ts`. Unit tests in `permissions.test.ts`: the map (operator all nine, member none), the all-or-none invariant, `can`, and `permit` returning null when a named action is missing. Nothing uses them yet.
3. **Actions.** Give `operatorAction` its named-action argument and the check at step 2; migrate the seven actions and the test fixtures. Extend `action-wrappers.int.test.ts` with a replaced role map: missing one named action → `auth.forbidden` before parsing, no write.
4. **Pages.** Add `requirePermission`, switch the ten pages per section 2, remove `requireOperator` and update its callers in tests, including `members/surface.test.ts`. Extend `guards.int.test.ts` with the role map replaced: missing any listed named action → `/me`; all held → the context.
5. **Static checks for pages and actions.** `backofficeRoutePermissions` with the page and layout rule, and the `operatorAction` rule of section 5, each with a must-fail fixture source (including a page with the wrong named action and a stale entry); the scan returns each action's named actions. Type tests for widened arguments to `permit`, `requirePermission` and `operatorAction`.
6. **Matrix for actions.** Add `permissions` to every action entry; add the source-equality test for actions and the replaced-map denied-path row. Confirm every earlier caller row passes unchanged.
7. **Docs.** Update the engineering standards, `apps/web/AGENTS.md`, `CODE_REVIEW.md` and `docs/architecture.md` ("Request flow", steps 1–2: the `operatorAction` signature and the role check) for `requirePermission` and the new `operatorAction` form.
8. **Archive** the Delta's two REMOVED and three ADDED requirements into `.ai/specs/capabilities/access.md`, and the MODIFIED enforcement requirement without its query and type-assertion clauses and their scenarios.

### Phase 2: queries take a checked context

1. **Queries.** Change the nine query signatures and the helpers that pass a context to them per section 4. Switch the existing tests listed in section 5, including `outstanding-transfers.test.tsx`, to `permit` or `requirePermission`. Add the query type tests to `permissions.test.ts`.
2. **Static checks for queries.** The query rule with `sharedQueryAllowList`, and the type-assertion rule over `src`, `tests` and `e2e`, each with a must-fail fixture source; the scan returns each checked query's named actions.
3. **Matrix for queries.** Add `permissions` and `anyOf` to every query entry, extend the source-equality test to queries, run each scoped read with a `permit` context (each `anyOf` alternative on its own), and add query registration completeness.
4. **Docs.** Narrow the `CODE_REVIEW.md` registry item to the `(tx, organizationId)` reads; describe checked queries in the engineering standards and `apps/web/AGENTS.md`.
5. **Archive** the rest of the MODIFIED enforcement requirement into `.ai/specs/capabilities/access.md`.

Each phase is done when `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e` pass (Phase 1 changes pages and actions, so the E2E journeys run; Phase 2 changes no behaviour, but runs them too, because it touches every Backoffice page's data path).
