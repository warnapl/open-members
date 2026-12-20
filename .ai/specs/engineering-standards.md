# Engineering standards

The agreed architecture and coding conventions for Open Members. They apply to people and coding agents alike. The decisions behind them are in [`docs/adr`](../../docs/adr). When this file and an ADR disagree, the ADR wins and this file must be fixed in the same pull request.

## Principles

1. **Dues rules live in the core.** `@open-members/core` is pure and tested in isolation ([ADR-0002](../../docs/adr/0002-core-boundary.md)).
2. **Every request is checked on the server.** Hiding something in the UI is never security.
3. **Every query runs in an organisation context.** No query for members, rates, transfers or allocations without `organizationId`.
4. **Money is integer minor units, stored with its currency.** Never floating point, anywhere. Every money row has an ISO 4217 `currency` beside its `BIGINT` amount, and no name refers to one currency ([ADR-0004](../../docs/adr/0004-money-minor-units-and-currency.md)).
5. **Personal data stays in the EU and out of logs, fixtures, issues and screenshots.**
6. **Boring and explicit beats clever.** Add an abstraction for the second real case, not the first.
7. **Domain features follow approved story specs.** Do not build member, rate, transfer or settlement features ahead of their spec. Scope, users and non-goals are set by the [product brief](product-brief.md); anything listed there as a later release is out of scope.

## Stack

Node.js 26 LTS (>= 24.12 works) · TypeScript 6.0 · npm workspaces · Next.js 16.4 (App Router, Server Components, Server Actions, Cache Components) · React 19.3 · Better Auth 1.7 · Prisma ORM 7.10 with `@prisma/adapter-pg` · PostgreSQL 18 · Zod 4 · Vitest 5 · Playwright · Testcontainers · ESLint 9 with typescript-eslint · Prettier · Tailwind CSS 4.

Pinned versions and the reasons for them are in [ADR-0001](../../docs/adr/0001-tech-stack.md). Never upgrade a major version without updating that ADR.

## Repository layout

```text
.ai/specs/                      specs for people and agents (this file; story specs still to build)
.ai/specs/implemented/          story specs whose work has all merged
.github/workflows/ci.yml        CI: format, lint, typecheck, unit, integration and E2E tests, migrations, build, smoke test, dependency audit
compose.yaml                    local PostgreSQL (service "postgres")
.env.example                    every environment variable, with safe local values
scripts/                        small cross-platform Node scripts (for example init-env.mjs)
scripts/ci/                     CI helpers with node:test tests (change-scope.mjs classifies docs-only PRs)
scripts/specs/                  spec housekeeping with node:test tests (move-implemented.mjs; spec-labels.mjs, run by the Spec labels workflow)
packages/core/                  @open-members/core: dues and membership rules (ADR-0002)
  src/<concept>.ts                one concept per file
  src/<concept>.test.ts           its unit tests, next to it
apps/web/                       @open-members/web: the Next.js app
  prisma/schema.prisma            database schema
  prisma/migrations/              committed SQL migrations
  prisma.config.ts                Prisma CLI config (loads the root .env.local and .env)
  src/app/                        routes only: pages, layouts, route handlers (thin)
  src/features/<area>/            use cases per area: actions.ts, queries.ts, schemas.ts, components/
  src/server/                     server-only infrastructure: env.ts, db.ts, auth.ts, health.ts, guards
  src/components/ui/              shared presentational components
  src/generated/prisma/           generated Prisma client (git-ignored, rebuilt on npm install)
  tests/integration/              integration tests against real PostgreSQL
  e2e/                            Playwright tests
docs/                           architecture, ADRs, hosting options
```

**Dependency direction:** `src/app` → `src/features` → `src/server` and `@open-members/core`. The core imports nothing from the app. Features never import from `src/app`. Every module in `src/server` and every feature `queries.ts` starts with `import "server-only"`. Every `actions.ts` starts with `"use server"`.

**Configuration:** one `.env` at the repository root, created from `.env.example` with `npm run env:init`. Docker Compose, the Prisma CLI (`prisma.config.ts`) and Next.js (`next.config.ts`) all read it. The Prisma CLI and Next.js read an optional root `.env.local` first, which `neon init` writes for the Cloudflare demo ([ADR-0001](../../docs/adr/0001-tech-stack.md)). Variables already set in the environment take precedence. Only `src/server/env.ts` reads server secrets, and it validates them with Zod on first use. The one exception is the Worker's `HYPERDRIVE` binding, which `src/server/db.ts` reads from the request context.

## Naming

| Thing                    | Convention                                                       | Example                                           |
| ------------------------ | ---------------------------------------------------------------- | ------------------------------------------------- |
| Files and folders        | kebab-case                                                       | `transfer-settlement.ts`, `member-card.tsx`       |
| React components         | PascalCase export in a kebab-case file                           | `export function MemberCard` in `member-card.tsx` |
| Types and interfaces     | PascalCase, no `I` prefix                                        | `RateSchedule`, `OrgContext`                      |
| Functions and variables  | camelCase; functions start with a verb                           | `settleTransfer`, `paidUntil`                     |
| Server Actions           | `<verb><Noun>Action`                                             | `settleTransferAction`                            |
| Zod schemas              | `<noun>Schema`                                                   | `transferInputSchema`                             |
| Error codes              | `area.reason`, reason in snake_case                              | `settlement.sum_mismatch`                         |
| Unit tests               | `<subject>.test.ts` next to the subject                          | `dues-ledger.test.ts`                             |
| Integration tests        | `<subject>.int.test.ts`                                          | `settle-transfer.int.test.ts`                     |
| E2E tests                | `<journey>.spec.ts`                                              | `operator-settles-import.spec.ts`                 |
| Prisma models and fields | PascalCase singular models, camelCase fields                     | `model MemberProfile`, `organizationId`           |
| Tables and columns       | snake_case, plural tables, via `@@map` and `@map`                | `member_profiles.organization_id`                 |
| Money fields             | suffix `Minor` in code, `_minor` in SQL, beside a `currency`     | `amountMinor`, `amount_minor`, `currency`         |
| Migrations               | `prisma migrate dev --name <snake_case_change>`                  | `20261123133907_init_auth`                        |
| Environment variables    | SCREAMING_SNAKE_CASE; app-specific ones prefixed `OPEN_MEMBERS_` | `OPEN_MEMBERS_ORG_SLUG`                           |

Code, comments, commits and docs are in English. UI text is Polish. Once next-intl is added, UI text lives in message files, not in components.

## Routes

URLs are lowercase kebab-case. Route groups separate the panels without changing URLs. Dynamic segments are named `[<entity>Id]`.

```text
src/app/
  route.ts                                         /             redirects to sign-in or the person's panel
  healthz/route.ts                                 /healthz      health check, no auth
  (auth)/sign-in/page.tsx                          /sign-in      sign-in form, public
  (auth)/no-membership/page.tsx                    /no-membership  account without a member profile, session only
  (member)/me/page.tsx                             /me           Member panel home
  (member)/me/details/page.tsx                     /me/details   member details (story spec)
  (member)/me/payments/page.tsx                    /me/payments              (story spec)
  (operator)/backoffice/page.tsx                   /backoffice   Operator panel home („Zaplecze”)
  (operator)/backoffice/members/page.tsx           /backoffice/members       (story spec)
  (operator)/backoffice/members/[memberId]/page.tsx                          (story spec)
  (operator)/backoffice/transfers/page.tsx         /backoffice/transfers    transfer register (story spec)
  (operator)/backoffice/transfers/new/page.tsx     /backoffice/transfers/new  add a Transfer by hand (story spec)
  (operator)/backoffice/transfers/import/page.tsx  /backoffice/transfers/import  import a bank CSV export (story spec)
  (operator)/backoffice/transfers/[transferId]/edit/page.tsx                 correct a Transfer (story spec)
  (operator)/backoffice/transfers/[transferId]/delete/page.tsx               delete a Transfer, with a confirmation (story spec)
  (operator)/backoffice/transfers/[transferId]/settle/page.tsx               (story spec)
  (operator)/backoffice/rates/page.tsx                                       (story spec)
```

- **The member panel never takes an ID in the URL.** It always shows the signed-in member's own data, so nobody can read someone else's data by editing a URL.
- A future versioned API lives under `api/v1/`. For SaaS, an organisation prefix such as `/o/[orgSlug]/…` is added in one place: organisation resolution in `src/server/org-context.ts`.

## Where dues logic belongs

**In `packages/core`:** the dues model, rules and settlement decisions.

- Branded IDs and `Money`.
- Calendar dates (`CalendarDate`), currencies (`CurrencyCode` and their minor-unit digits) and the Transfer rules (positive amount, no future date, Sender and title of 1–140 characters each).
- Dues years and rate schedules.
- Transfers and their allocations.
- The dues ledger and the "paid until" date.
- The allocation suggestion (oldest unpaid year first).
- The R09 spread of an excess to the following years (`spreadExcess`).
- The import's match rule (D28): a hint, never a skip. The rate-correction policy.

**Not in `packages/core`:**

- Accounts, sign-in, roles and authorization.
- Organisation resolution.
- Persistence, migrations and transactions.
- CSV parsing.
- UI, text and email.
- Demo data and deployment.

A piece of code belongs in the core only if all three answers are yes:

1. Would the SaaS need exactly the same behaviour?
2. Can it be written without I/O?
3. Is it about membership and dues, rather than about how the app is delivered?

**Rules for core code:**

- **Pure functions over readonly data.** Everything a function needs comes in as a parameter, including `today`. ESLint forbids imports other than relative ones, and forbids `fetch`, `process`, `console`, `new Date()`, `Date.now()` and `Math.random()`. `tsconfig` excludes Node.js and DOM types.
- **Expected business failures return `Result<T, ErrorCode>`.** Exceptions are reserved for programming errors. The app maps error codes to Polish messages.
- **Branded types** keep IDs and money from being mixed up. `Money` is an integer count of minor units; its `CurrencyCode` travels beside it, and amounts in different currencies are never combined.
- **Aggregates are replaced whole.** Settling a transfer returns the complete new allocation set and the domain events, and the app saves both in one transaction.
- **Open business rules are policy parameters** (strategy pattern), never globals.
- Use plain objects, unions and functions. A class is acceptable only when it hides an invariant.
- Switches over unions must be exhaustive (enforced by lint).

**In the app, feature handlers in `src/features/<area>` orchestrate:**

1. Load data through Prisma, filtered by organisation.
2. Call the core.
3. Save the result in `db.$transaction(...)`.
4. Return a DTO.

Pages and queries never compute dues years or periods; they use the core ledger's results.

## Server-side role and ownership checks

- **Authentication:** Better Auth sessions in HTTP-only cookies, configured in `src/server/auth.ts`.
  - Email and password sign-in only, and **public sign-up is disabled**. In the MVP, accounts come only from the demo seed; Operator provisioning is parked under #10.
  - **Better Auth is used only through its server API** (`auth.api.*`) from our own code. Its HTTP router is not mounted, so no Better Auth endpoint is reachable over HTTP. A future client SDK, OAuth or mobile sign-in must add the route back with an explicit allow-list and its own throttle policy.
  - Sessions are created and ended only by `signInAction` and `signOutAction` in `src/features/auth/actions.ts`.
  - Better Auth telemetry is off.
- **Roles are per organisation.** `member` and `operator` (`OrgRole` in `src/server/org-context.ts`; our own tables, not the Better Auth organization plugin). Being a Member is having a `MemberProfile` there: the code derives `member` from it and never stores it as a role. Every other role is a row in `organization_roles` (enum `organization_role`), and an account may hold several. An Operator need not be a Member (D37): an Operator without a profile works in „Zaplecze” only, and `/me` sends them to `/backoffice`. An Operator who is also a Member keeps their own `/me` panel.
- **The Data Access Layer is the security boundary**, as the Next.js 16.4 docs recommend (`guides/data-security.md`). `src/server/guards.ts` exposes `requireSession()`, `redirectIfSignedIn()`, `redirectToLanding()`, `landingPath()`, `requireOrgContext()`, `requireMember()`, `requirePermission()`, `requireNoMembership()` and the non-redirecting `resolveOrgContext()`.
  - The context is loaded fresh for each request, so a role change applies immediately. An `OrgContext` is `organizationId`, `userId`, `roles` and `memberId: string | null`. `roles` holds `member` exactly when `memberId` is set, then the stored roles, and is never empty. Code asks `hasRole(ctx, role)`.
  - `requireOrgContext()` needs a session (else `/sign-in`) and a role in the configured Organization (else `/no-membership`). Only the shared panel chrome, `requireMember()` and `requirePermission()` call it; pages call their group's guard.
  - `requireMember()` returns a `MemberContext` (`memberId: string`) and sends an Operator without a profile to `/backoffice`.
  - `requirePermission("transfers.view", …)` takes one or more named actions and returns a `PermittedContext` for them, with or without a profile. A caller whose roles lack any of them goes to `/me`, which today is exactly a Member who is not an Operator.
- **Operator work is authorized by named actions** (D56; `src/server/permissions.ts`). Every Backoffice page and Operator action names the named actions it needs, such as `transfers.settle`; nothing checks the `operator` role directly. In code a named action is a `Permission`.
  - The catalogue is `PERMISSIONS`: `members.view`, `transfers.view`, `transfers.create`, `transfers.edit`, `transfers.delete`, `transfers.import`, `transfers.settle`, `organization.edit` and `rates.edit`. A new Operator story adds its named actions there and to the role map.
  - `src/server/role-permissions.ts` maps each role to the named actions it holds: `operator` holds all of them, `member` none. Member pages and actions stay on `requireMember()` and `memberAction`. A unit test pins that every role holds all or none; the admin role (S6) replaces that test and revisits the `/me` redirect.
  - `can(ctx, permission)` is the one way code asks. `permit(ctx, ["a", "b"])` returns the context typed `PermittedContext<"a" | "b">` when the roles hold both, otherwise null. `requirePermission` and `operatorAction` use it. Their arguments must be literals, one named action per element: a union, `Permission` itself or a plain array does not compile, so a context is never typed with more than the check proved.
  - Each Backoffice page's named actions are listed in `backofficeRoutePermissions` in `src/server/enforcement.ts`, and the page calls `requirePermission` with exactly those. A page's named actions are those of what it shows or saves; the settle page's Member picker is part of settling, so it needs `transfers.settle` only.
  - Menus and buttons stay role-based (`hasRole`) until S6. Hiding one is never the check.
  - `resolveOrgContext()` returns `{ ok: true, ctx }` or `{ ok: false, reason: "no_session" | "no_role" }` instead of redirecting. The action wrappers use it. A missing configured Organization or an unreachable database throws.
- **Every page, Server Action and route handler calls a guard,** except the public routes `/`, `/healthz` and `/sign-in`. `/` needs no session but only redirects, through `redirectToLanding()`: to `/sign-in` without a session, otherwise to `/no-membership` or the panel of the person's highest role (`landingPath()`). `/sign-in` sends a session to the same landing through `redirectIfSignedIn()`. `/no-membership` is session-only: its page calls `requireNoMembership()`, which needs a session and sends a member to `/me`.
- **Server Actions are public POST endpoints.** Build each one with `memberAction(name, schema, handler)` or `operatorAction(name, permissions, schema, handler)` from `src/server/action-wrappers.ts`, as `export const xAction = operatorAction("xAction", ["transfers.edit"], xSchema, async (ctx, input) => …)`. The name is the export name, as a string literal. The named actions are a non-empty array literal, and the handler's `ctx` is a `PermittedContext` for them.
  - The only exceptions are `signInAction` and `signOutAction` in `src/features/auth/actions.ts`. They are hand-written, and the enforcement test allow-lists exactly these two exports. There is no general public wrapper.
  - The wrapped action runs these steps in this order:
    1. It resolves the caller and returns `{ ok: false, error: "auth.unauthenticated" }` when there is no valid session, or neither a member profile nor a stored role in the configured Organization.
    2. It checks the caller and returns `{ ok: false, error: "auth.forbidden" }` when the check fails: `operatorAction` when the caller's roles lack any of its named actions (today a Member who is not an Operator), `memberAction` when the caller has no member profile (an Operator who is not a Member). A `memberAction` handler receives a `MemberContext`.
    3. It picks the input. It accepts `(input)`, from a plain `<form action>` or a direct call, and `(prevState, input)`, from `useActionState`. Any other number of arguments returns `{ ok: false, error: "action.invalid_call" }`.
    4. It parses the input with the Zod schema. A failure returns `{ ok: false, formErrors, fieldErrors }` from `z.flattenError`.
    5. It runs the handler and returns its result.
  - The checks run before parsing, so a refused caller learns nothing about the input shape. The wrapper does not catch handler exceptions, so `redirect()` and programming errors propagate.
  - Each refusal is logged as `{ event, action, userId? }`, with the error code, the action name and the account id only. `userId` is omitted when there is no session.
  - **Enforcement is static.** `src/server/enforcement.test.ts` parses source files with the TypeScript compiler API and never imports them. It fails when any of the following holds:
    - an `actions.ts` export is not built by a wrapper imported from `@/server/action-wrappers`, or its name literal differs from the export name;
    - a `memberAction` is not on `memberActionAllowList` in `src/server/enforcement.ts`;
    - an `actions.ts` lacks `"use server"`, or `"use server"` appears anywhere else in `src/`;
    - an `operatorAction` has no second argument, or it is not a non-empty array literal of named actions from the catalogue in `src/server/permissions.ts`;
    - a `page.tsx` or `route.ts` is not classified with its guard: `(operator)` pages call `requirePermission()`, `(member)` pages call `requireMember()`, the `(auth)` pages and `/`'s `route.ts` (with `redirectToLanding()`) are listed by path, and the public routes are allow-listed;
    - a `(member)` or `(operator)` layout imports a `features/**/queries` module without calling its group's guard;
    - an `(operator)` page, or an `(operator)` layout that loads a query, calls `requirePermission` with anything other than exactly the string literals `backofficeRoutePermissions` lists for its path, or has no entry there; an entry without a file fails too.
- `proxy.ts`, if added, does optimistic redirects only. It is never relied on for security.
- **Ownership:**
  - Every data function takes `OrgContext` first and filters by `ctx.organizationId`.
  - Member queries take a `MemberContext` and also filter by `ctx.memberId`, so the compiler rejects an Operator's context without a profile.
  - The Organization comes from `ctx` only. No action schema declares `organizationId` or any other Organization selector. `z.object` strips unknown keys, so a client-supplied one never reaches the handler.
  - Lookups use `(ctx.organizationId, id)`, so another organisation's id and a missing id take the same path.
  - A page answers another organisation's record with `notFound()`.
  - An action answers it with `{ ok: false, error: "<area>.not_found" }`, the same result as for a missing id. Actions never call `notFound()`.
  - Anyone whose roles lack one of an Operator page's named actions is redirected to `/me`; today that is a Member who is not an Operator.
  - Anyone whose roles lack one of an Operator action's named actions gets `{ ok: false, error: "auth.forbidden" }`; today that is a Member who is not an Operator.
  - `forbidden()` is experimental in Next.js 16.4 and is not used.
- **DTOs, not rows.** Queries return only the fields the UI needs. Raw transfer titles are visible to Operators only. A member sees only the amount allocated to their own dues.
- **The database enforces organisation consistency too.** Child tables reference parents through composite foreign keys that include `organization_id`.

## Input validation

Three layers. Each layer guards what it owns.

1. **Input boundary (Zod 4).** Parse, never cast:
   - Server Action input and route handler bodies.
   - Search params and dynamic route params.
   - CSV rows.
   - Environment variables (`src/server/env.ts`).
2. **Domain invariants (core).** Core functions return `Result` errors for business rules, such as allocations that do not add up to the transfer amount. The core never imports Zod.
3. **Database constraints:**
   - `NOT NULL`, unique `(organization_id, membership_number)`, and composite foreign keys.
   - `CHECK (amount_minor > 0)` (with the safe-integer upper bound, [ADR-0004](../../docs/adr/0004-money-minor-units-and-currency.md)) and `CHECK (currency ~ '^[A-Z]{3}$')`. Prisma does not model CHECK constraints, so add them to the migration SQL by hand.

Form errors return to the UI as typed results, `{ ok: false, formErrors, fieldErrors }`. Root-level issues, such as a cross-field rule, go to `formErrors`. They are never thrown.

## Data and migrations

- **Prisma 7.10 is pinned.** Never install `prisma` without an exact version: its npm `latest` tag points to a release candidate.
- **The Prisma client is generated** to `apps/web/src/generated/prisma` by `postinstall` and `npm run db:generate`. Import it as `@/generated/prisma/client`, and only from `src/server/db.ts`. The one exception is the demo seed runner `apps/web/prisma/seed.ts`, which runs outside Next.js (like `prisma.config.ts`).
- **Primary keys:**
  - Domain tables use UUID v7 (`@id @default(uuid(7)) @db.Uuid`), and human-facing numbers get their own column.
  - Auth tables follow Better Auth's schema, with text IDs generated by Better Auth.
- **Timestamps** use `DateTime @db.Timestamptz(3)`. **Calendar dates**, such as a transfer date, use `@db.Date`.
- **Organisation scoping:** every organisation-owned table has `organization_id` and a unique `(organization_id, id)`.
- **Atomic writes** use `db.$transaction(async (tx) => …)`. Concurrent edits of one transfer are blocked by a `version` column checked in the `where` clause (optimistic concurrency).
- **Cross-row checks lock their rows.** A write that checks a rule across rows locks the rows it reads (`FOR UPDATE`, in id order) inside the transaction.
- **"Paid until" is computed** by the core from rates and allocations, never stored.
- **Migration commands:**

| Task                                         | Command                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| Apply committed migrations locally           | `npm run db:migrate`                                                    |
| Create a migration after changing the schema | `npm run db:migrate -w @open-members/web -- --name <snake_case_change>` |
| Apply migrations in CI or production         | `npm run db:migrate:deploy`                                             |

> Root-level `npm run db:migrate -- --name x` does **not** pass the name through. Prisma then waits for an interactive prompt.

- Never edit a migration that has been merged to `develop`. Prefer one migration per pull request.
- Resetting a database is destructive. Prisma requires explicit human consent before `migrate reset`.

## Test placement

| Level       | Location                                           | Tool                                    | Covers                                                                                                                                                    |
| ----------- | -------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (core) | `packages/core/src/**/*.test.ts`, next to the code | Vitest                                  | Every dues rule, as table-driven tests; the two-organisation rejection test                                                                               |
| Unit (app)  | `apps/web/src/**/*.test.ts`                        | Vitest                                  | Pure helpers: CSV row mapping, error-code messages                                                                                                        |
| Integration | `apps/web/tests/integration/**/*.int.test.ts`      | Vitest + Testcontainers (PostgreSQL 18) | Feature handlers against a real database; authorization matrix; migrations on an empty database; composite foreign keys rejecting cross-organisation data |
| E2E         | `apps/web/e2e/**/*.spec.ts`                        | Playwright                              | Smoke journeys: member sees card; Operator imports CSV and settles; member sees updated history                                                           |

- Name tests by behaviour, for example `it("covers the oldest unpaid year first")`.
- **Authorization matrix:** for every Operator page and action, a member is refused and an anonymous user is sent to sign-in.
  - Every Operator action and query is registered in `apps/web/tests/integration/authorization/operator-registry.ts`, keyed by `module#export`. `authorization-matrix.int.test.ts` runs each entry against two Organizations.
  - Refused callers must leave a snapshot of every application table unchanged. Only `sessions` and `verifications` are excluded.
  - The Operator of A must read exactly A's rows. A target in B must give the same `<area>.not_found` as a missing id.
  - A missing `operatorAction` registration fails the test. Query registration is checked in review.
- Tests build data with small builder functions. Only E2E tests use the demo seed.
- **Fixtures and sample CSV files are synthetic.** Never use real member data.
- Coverage target: at least 90% branch coverage on core settlement and ledger code.
- Integration and E2E tests need Docker. CI runs every level on every ready pull request once the level exists.
- **CI skips draft pull requests** and runs when a draft is marked ready. A pull request that changes only documentation (`*.md`, `docs/`, `.ai/`, `.agents/`, `.claude/`) runs only the format check. Skips are job-level conditions, never `paths-ignore`, so every check still reports.

## Commands

| Purpose                                                   | Command                                                                |
| --------------------------------------------------------- | ---------------------------------------------------------------------- |
| Install dependencies (also generates the Prisma client)   | `npm install`                                                          |
| Create `.env` from `.env.example`                         | `npm run env:init`                                                     |
| Start PostgreSQL and wait until it is healthy             | `npm run db:up`                                                        |
| Apply migrations                                          | `npm run db:migrate`                                                   |
| Run the app at http://localhost:3000                      | `npm run dev`                                                          |
| Stop PostgreSQL (data is kept in a volume)                | `npm run db:down`                                                      |
| Everything CI checks before the build                     | `npm run check` (format, lint, typecheck, unit tests, CI script tests) |
| Production build                                          | `npm run build`                                                        |
| E2E smoke journeys on the built app (Docker, build first) | `npm run test:e2e`                                                     |
| Format files                                              | `npm run format`                                                       |

## Workflow

- **Gitflow** ([ADR-0005](../../docs/adr/0005-gitflow-branching.md)). Short-lived branches (`feat/…`, `fix/…`, `docs/…`, `chore/…`) start from `develop`, the default branch, and are squash-merged into it. `main` holds released code only: a release is a `develop` → `main` PR merged with a merge commit and tagged `vX.Y.Z`. A hotfix branches from `main` (`hotfix/…`), merges into `main`, and `main` is then merged back into `develop`.
- **The PR title is the commit message.** On squash merge, GitHub uses the PR title as the commit subject on `develop`, so every PR title must be a [Conventional Commit](https://www.conventionalcommits.org/en/v1.0.0/):
  - Format: `type(scope): description`, at most 72 characters. The scope is optional and written in lowercase kebab-case. Add `!` before the colon for a breaking change, for example `feat(web)!: …`. Dependabot PRs are exempt from the 72-character limit (its generated titles, such as `build(deps-dev): bump … in the tooling group`, often exceed it), but must still match the format.
  - Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style`, `revert`.
  - Scopes: `core`, `web`, `db`, `auth`, `ci`, `deps`, `docs`.
  - The description is imperative and lowercase, with no trailing period: `feat(core): add dues ledger`, `fix(web): show 404 for other organisations' transfers`.
  - The `PR title` workflow (`.github/workflows/pr-title.yml`) checks this on every pull request, including after a title edit.
- **Commits inside a PR** should follow the same format, but only the title is enforced, because only the title reaches `develop`.
- **Pull requests** are small, describe the behaviour change, and every external contributor must have signed the CLA ([ADR-0003](../../docs/adr/0003-open-core-licensing-and-cla.md)).
- **Significant decisions get an ADR** in `docs/adr/NNNN-title.md`.
- Run `npm run check` before pushing.

## Dependencies and supply chain

- **Pinning:** exact versions only (`.npmrc`: `save-exact=true`), a committed `package-lock.json`, and `npm ci` in CI.
- **Dependabot** opens weekly grouped updates with a 7-day cooldown. Major upgrades held back in ADR-0001 are ignored.
- **Before adding a dependency:** check maintenance activity, adoption, licence and transitive size. Prefer the platform or a few lines of our own code.
- **Licences:** MIT, Apache-2.0, BSD, ISC or MPL-2.0. No GPL or AGPL dependencies (paid modules must stay possible), and no commercially licensed libraries.
- **Security overrides** in the root `package.json` `overrides` are recorded in ADR-0001, with the advisory and a removal condition.
- **GitHub Actions** are pinned to full commit SHAs, with the version in a comment.

## Security and privacy (EU, GDPR)

- **No third-party calls at runtime:**
  - No CDNs, analytics or remote fonts; `next/font` self-hosts fonts at build time.
  - Better Auth telemetry is off.
  - Next.js telemetry is disabled in CI, and contributors run `npx next telemetry disable`.
- **Secrets** live only in `.env` or `.env.local` (both git-ignored) or the deployment environment. `.env.example` holds safe local values only.
- **Logs** contain no personal or financial data: IDs, counts and error names only.
  - A handler that catches a database error logs only an event name, the action name, and the error's name and code (`safeErrorLabel` in `src/server/safe-error.ts`), never its message.
- **Health checks** (`/healthz`) report only up or down. They never show connection details.
- **Security fixes** to Next.js, React, Better Auth and Prisma are released promptly, with a note to self-hosters.

## UI

- **Components:**
  - Server Components by default.
  - Client Components only for interactivity, with minimal props.
  - Request-time data, such as the session or a database read, streams behind `<Suspense>`, because Cache Components is enabled.
- **Forms** use Server Actions with progressive enhancement and show errors next to their fields.
  - A form validates on the server (`noValidate`). A refused action shows its reason in the form's `FormError`, with a generic message for an unknown code (`actionErrorMessage` in `src/features/forms/action-error-message.ts`); `auth.unauthenticated` adds a link to `/sign-in`. Field errors appear under their field.
  - A schema reads `FormData` through `formInput(fields, schema)` (`src/features/forms/form-input.ts`), which reads only the listed fields.
- **Accessibility:** every input has a label, everything is keyboard-reachable, and colour is never the only signal. `jsx-a11y` lint rules apply.
- **Styling:** Tailwind CSS. shadcn/ui components, when added, are copied into `src/components/ui`.
