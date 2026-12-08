# Code review rules

These are the review rules for Open Members. People and the `om-code-review` skill (and so `om-auto-review-pr`) apply them to every pull request. They summarise the rules a reviewer must check. The full conventions and their reasons are in [engineering standards](.ai/specs/engineering-standards.md), the [ADRs](docs/adr), and the [product brief](.ai/specs/product-brief.md). If this file disagrees with them, they win, and this file is fixed in the same pull request.

## Review priorities

Review in this order. A finding higher on the list outweighs any number of findings lower down.

1. **Security and data isolation.** One organisation must never read or change another organisation's data. A member must never read or change another member's data.
2. **Money correctness.** Amounts, allocations and the "paid until" date are exact.
3. **Contracts.** Changes to the surfaces in [BACKWARD_COMPATIBILITY.md](BACKWARD_COMPATIBILITY.md) follow its required path.
4. **Scope.** The change matches an approved story spec in `.ai/specs/` and builds nothing the product brief marks as later or out of scope.
5. **Tests**, then readability and consistency.

## Repository-specific checks

### Authorization and organisation scoping (`apps/web`)

- Every page and route handler calls a guard from `src/server/guards.ts` (`requireMember()` / `requirePermission(…)`). The only exceptions are the public routes `/`, `/healthz` and `/sign-in`, and the session-only `/no-membership` (`requireNoMembership()`). A new public route is a **blocker** unless the PR justifies it.
- A page calls its guard before it reads any protected data. The static check proves the call exists, not its order.
- Every Server Action is built with `memberAction(name, schema, handler)` or `operatorAction(name, permissions, schema, handler)` from `src/server/action-wrappers.ts`, with the export name as the string literal. The only exceptions are the two hand-written `signInAction` and `signOutAction` in `src/features/auth/actions.ts`. A new route under `src/app/api/auth` is a **blocker**: the Better Auth HTTP surface is closed. Every `actions.ts` starts with `"use server"`, and `"use server"` appears nowhere else.
- A new `memberAction` needs an entry in `memberActionAllowList` (`src/server/enforcement.ts`) naming the story that approved it. An Operator operation wrapped in `memberAction` is a **blocker**.
- Operator pages and actions check named actions (D56), never the `operator` role. Check that each names the right ones: those of what it shows or saves, from `PERMISSIONS` in `src/server/permissions.ts`. A new page's entry in `backofficeRoutePermissions` and a new action's registry entry repeat its list; the checks compare them, not whether the list is right. A role check (`hasRole`) used for authorization is a **blocker**; it is allowed only for navigation and buttons.
- A cast to `PermittedContext` or `AnyPermittedContext` outside `permit` in `src/server/permissions.ts` forges a checked context and is a **blocker**.
- Every data function takes `OrgContext` first and filters by `ctx.organizationId`. Member queries also filter by `ctx.memberId`. A query on an organisation-owned table without `organizationId` is a **blocker**.
- Lookups use `(ctx.organizationId, id)`. No action schema declares `organizationId` or another Organization selector.
- A page answers a record from another organisation with `notFound()`. An action answers it with `{ ok: false, error: "<area>.not_found" }`, the same result as for a missing id, and never calls `notFound()`. Neither answer is a 403 or an error that reveals the record exists.
- An anonymous visitor goes to `/sign-in`, and an account with neither a member profile nor a stored role goes to `/no-membership`. A Member without the Operator role goes to `/me` when opening an Operator page. An Operator without a member profile goes to `/backoffice` when opening a Member page. Actions never redirect a refusal. They return `{ ok: false, error: "auth.unauthenticated" }` without a session or any role, and `{ ok: false, error: "auth.forbidden" }` when the caller lacks one of the action's named actions.
- Code asks about a role with `hasRole(ctx, role)`. Member code takes a `MemberContext`; Operator code never assumes `ctx.memberId` is set, because an Operator need not be a Member (D37).
- Every new Operator action **and** query is registered in `apps/web/tests/integration/authorization/operator-registry.ts`. The matrix test catches a missing action. A missing query passes silently, so check it here.
- Member panel routes (`/me/...`) never take an entity ID in the URL.
- Hiding a button in the UI or redirecting in `proxy.ts` is not authorization. Look for the server-side check.
- Queries return DTOs with only the fields the UI needs. Raw transfer titles must not reach a member.

### Dues logic boundary (`packages/core`)

- Dues, rates, transfers, allocations, the ledger and settlement decisions belong in `packages/core` ([ADR-0002](docs/adr/0002-core-boundary.md)). Dues rules written inline in a feature handler or component are a **major** finding.
- The core stays pure: relative imports only, and no `fetch`, `process`, `console`, `new Date()`, `Date.now()` or `Math.random()`. ESLint enforces this. Reject any PR that disables those rules.
- Expected business failures return `Result<T, ErrorCode>`. They are not thrown. Error codes follow `area.reason` (`settlement.sum_mismatch`).
- Money is an integer count of minor units, typed as `Money`, named with a `Minor` / `_minor` suffix, and stored with an ISO 4217 `currency` beside it ([ADR-0004](docs/adr/0004-money-minor-units-and-currency.md)). Any floating-point arithmetic on money is a **blocker**.
- Switches over unions are exhaustive.

### Input validation

- Server Action input, route handler bodies, search params, dynamic params, CSV rows and environment variables are parsed with Zod 4, never cast with `as`.
- Only `src/server/env.ts` reads server secrets.
- Form errors come back as typed results (`{ ok: false, formErrors, fieldErrors }`). They are not thrown.

### Database and migrations (`apps/web/prisma`)

- A schema change comes with a migration created by `npm run db:migrate -w @open-members/web -- --name <snake_case_change>`. CI fails on schema/migration drift.
- Never edit a migration already merged to `develop`. Prefer one migration per PR.
- Organisation-owned tables have `organization_id` and a unique `(organization_id, id)`. Child tables use composite foreign keys that include `organization_id`.
- `CHECK` constraints that Prisma cannot model (for example `amount_minor > 0`) are added to the migration SQL by hand.
- Domain primary keys are UUID v7. Timestamps are `Timestamptz(3)`. Calendar dates are `@db.Date`.
- Multi-row writes use `db.$transaction(...)`. Concurrent edits are guarded with a `version` column.
- The Prisma client is imported only in `src/server/db.ts`, and in the demo seed runner `prisma/seed.ts`, which runs outside Next.js.

### Next.js 16.4 specifics

- Check new Next.js code against `node_modules/next/dist/docs/`, not against older Next.js habits (see `apps/web/AGENTS.md`).
- Server Components are the default. A Client Component needs a reason (interactivity) and minimal props.
- With Cache Components enabled, request-time data streams behind `<Suspense>`, and a request-time route handler calls `connection()`.
- `forbidden()` is experimental and is not used.
- Every module in `src/server` and every feature `queries.ts` starts with `import "server-only"`.

### Privacy and supply chain

- Personal or financial data never appears in logs, test fixtures, sample CSVs, screenshots or issue text. Logs carry only IDs, counts and error names.
- No runtime calls to third parties: no CDNs, analytics, remote fonts or telemetry.
- A new dependency has an exact version, a licence from the allowed list (MIT, Apache-2.0, BSD, ISC, MPL-2.0; no GPL/AGPL), and a stated reason why the platform is not enough.
- A major-version upgrade of a pinned tool (TypeScript, Prisma, ESLint, Next.js and others listed in [ADR-0001](docs/adr/0001-tech-stack.md)) updates that ADR in the same PR.
- GitHub Actions are pinned to full commit SHAs.

### Tests

- Every dues rule has table-driven unit tests next to it (`<subject>.test.ts`).
- Operator pages and actions have authorization-matrix coverage. A Member without the Operator role is refused, and so is an Operator whose role lacks one of an action's named actions. An anonymous user is sent to sign-in for pages or gets `auth.unauthenticated` for actions. Every Operator action and query is in the registry, so the matrix also proves that the Operator of one Organization never reads or changes another's data.
- `src/server/enforcement.test.ts` stays green. Never weaken the checks to make a new file pass. Fix the file, or extend the allow-lists with a reason.
- Test names describe behaviour, and test data is synthetic.

### Conventions

- Naming follows the table in the engineering standards: kebab-case files, `<verb><Noun>Action`, `<noun>Schema`, and snake_case tables via `@@map`.
- Code, comments and docs are in English. UI text is in Polish.
- The PR title is a Conventional Commit of at most 72 characters (Dependabot PRs are exempt from the length limit). The scope is optional; when present it is one of `core`, `web`, `db`, `auth`, `ci`, `deps` or `docs`, and it is omitted when it would repeat the type (write `ci: …`, not `ci(ci): …`).

## Validation gate

The PR passes these commands, in order (`.ai/agentic.config.json`):

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

CI also applies the migrations to an empty database, checks schema drift, packs `@open-members/core`, and smoke-tests `/healthz`.

## Severity

| Severity    | Use for                                                                                                                                                                                                                            | Effect             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **Blocker** | Missing guard or `organizationId` filter, cross-organisation or cross-member data leak, floating-point money, personal data in logs or fixtures, an edited merged migration, a broken protected contract without its required path | Request changes    |
| **Major**   | Dues logic outside the core, unvalidated input, missing tests for a business rule, a missing transaction, out-of-spec scope                                                                                                        | Request changes    |
| **Minor**   | Naming, structure or readability, a missing edge-case test with low risk                                                                                                                                                           | Comment; may merge |
| **Nit**     | Style the formatter and linter do not catch                                                                                                                                                                                        | Optional           |

Each finding names the file and line, the rule it breaks (link the standards section or ADR), the consequence, and the fix.
