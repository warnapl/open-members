# Engineering and coding standards

These standards apply to everything in this repository. Decisions behind them are in [`docs/adr`](adr). When a rule here and an ADR disagree, the ADR wins and this file must be fixed.

## Principles

1. **Domain rules live in the core.** The core is pure and tested in isolation ([ADR-0002](adr/0002-core-boundary.md)).
2. **Every request is checked on the server.** UI hiding is never security.
3. **Every query runs in an organisation context.** No query for members, rates, transfers or allocations without `organizationId`.
4. **Money is integer grosze.** Never floating point, anywhere.
5. **Personal data stays in the EU and out of logs, fixtures and issues.**
6. **Boring and explicit beats clever.** Add an abstraction for the second real case, not the first.

## Repository layout

```text
packages/core/            @open-members/core: domain library (ADR-0002)
  src/<concept>.ts          one concept per file, unit test next to it
apps/web/                 @open-members/web: the Next.js app
  src/app/                  routes only: pages, layouts, route handlers (thin)
  src/features/<area>/      use cases per area: actions, queries, schemas, components
  src/server/               server-only infrastructure: auth, db, org context, env
  src/components/ui/        shared presentational components (shadcn/ui)
  prisma/                   schema and migrations
  tests/integration/        integration tests (real PostgreSQL via Testcontainers)
  e2e/                      Playwright tests
docs/                     ADRs, standards, architecture, hosting
```

**Dependency direction:** `app/` → `features/` → `server/` and `@open-members/core`. The core imports nothing from the app. `features/` never imports from `app/`. Files under `server/` and every feature `queries.ts` and `actions.ts` start with `import "server-only"` or `"use server"`.

## Naming

| Thing                       | Convention                                                         | Example                                           |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| Files and folders           | kebab-case                                                         | `transfer-settlement.ts`, `member-card.tsx`       |
| React components            | PascalCase export, kebab-case file                                 | `export function MemberCard` in `member-card.tsx` |
| Types and interfaces        | PascalCase, no `I` prefix                                          | `RateSchedule`, `OrgContext`                      |
| Functions and variables     | camelCase, verbs for functions                                     | `settleTransfer`, `paidUntil`                     |
| Server Actions              | `<verb><Noun>Action`                                               | `settleTransferAction`                            |
| Zod schemas                 | `<noun>Schema`                                                     | `transferInputSchema`                             |
| Error codes                 | `area.reason`, snake_case reason                                   | `settlement.sum_mismatch`                         |
| Unit and integration tests  | `<subject>.test.ts`, `<subject>.int.test.ts`                       | `dues-ledger.test.ts`                             |
| E2E tests                   | `<journey>.spec.ts`                                                | `board-settles-import.spec.ts`                    |
| Database tables and columns | snake_case, plural tables, via Prisma `@@map` and `@map`           | `member_profiles.organization_id`                 |
| Money fields                | suffix `Grosze` in code, `_grosze` in SQL                          | `amountGrosze`, `amount_grosze`                   |
| Environment variables       | `SCREAMING_SNAKE_CASE`, app-specific ones prefixed `OPEN_MEMBERS_` | `OPEN_MEMBERS_ORG_SLUG`                           |

Code, comments, commits and docs are in English. UI text is Polish, kept in next-intl message files and never hard-coded in components.

## Routes

URLs are lowercase kebab-case. Route groups separate the two panels without changing URLs.

```text
src/app/
  (auth)/sign-in/page.tsx                          /sign-in
  (member)/me/page.tsx                             /me            member card
  (member)/me/payments/page.tsx                    /me/payments   own payment history
  (board)/board/members/page.tsx                   /board/members
  (board)/board/members/[memberId]/page.tsx
  (board)/board/transfers/page.tsx                 transfer register
  (board)/board/transfers/new/page.tsx
  (board)/board/transfers/import/page.tsx          CSV import
  (board)/board/transfers/[transferId]/edit/page.tsx
  (board)/board/transfers/[transferId]/settle/page.tsx
  (board)/board/rates/page.tsx
  api/auth/[...all]/route.ts                       Better Auth handler
  healthz/route.ts                                 health check, no auth
```

- **The member panel never takes an ID in the URL.** It always shows the signed-in member's own data, which rules out reading another member's data by editing a URL.
- Dynamic segments are named `[<entity>Id]`.
- A future versioned API lives under `api/v1/`. For SaaS, an organisation prefix such as `/o/[orgSlug]/…` is added in one place: organisation resolution in `server/org-context.ts`.

## Validation

Validation happens in three layers. Each layer guards what it owns.

1. **Input boundary (Zod).** Every Server Action, route handler, CSV row, search param and environment variable is parsed with a Zod schema before use. Parse, do not cast. Environment variables are parsed once in `src/server/env.ts`, and only server code reads them.
2. **Domain invariants (core).** Core constructors and functions return `Result<T, ErrorCode>` for expected business failures, such as allocations that do not add up. They throw only for programming errors. The core never imports Zod.
3. **Database constraints.** `CHECK (amount_grosze > 0)`, unique `(organization_id, membership_number)`, and composite foreign keys on `(organization_id, id)` are the last line of defence. Prisma does not model `CHECK` constraints, so add them to the migration SQL by hand.

Form errors are returned to the UI as typed results (`{ ok: false, fieldErrors }`), never thrown.

## Authorization

- **Authentication** uses Better Auth sessions (HTTP-only, secure cookies). Roles are per organisation through the organization plugin: `member` and `board`. A board member is also a member and keeps their own `/me` panel.
- **The Data Access Layer is the security boundary.** `src/server/auth/guards.ts` exposes `requireMember()` and `requireBoard()`. Each returns an `OrgContext` (`organizationId`, `userId`, `memberId`, `role`) loaded fresh for each request, so a role change applies immediately.
- **Every page, Server Action and route handler calls a guard.** Server Actions are reachable by direct POST, so each one is built with `memberAction(schema, handler)` or `boardAction(schema, handler)`. The wrapper authenticates, authorizes, parses input with Zod, and tags the action. A test imports every `actions.ts` and fails if an export is not built by a wrapper.
- **`proxy.ts` is optional and optimistic only:** it redirects users without a session cookie. It is never relied on for security.
- **Organisation scoping.** Every data function takes `OrgContext` as its first parameter and filters by `ctx.organizationId`.
  - A record from another organisation returns `notFound()`, which does not reveal that it exists.
  - A member who opens a board page is redirected to `/me`.
  - A member who calls a board action gets `{ ok: false, error: "auth.forbidden" }`.
- **DTOs, not rows.** Queries return only the fields the UI needs. Raw transfer titles, which can contain third parties' names, are visible to the board only. A member sees only the amount allocated to their own dues.

## Domain logic (core)

- **Functional core.** Types plus pure functions. Data is `readonly`. Functions take everything they need as parameters, including `today`, and return new values.
- **Branded types** for identifiers and `Money`, so values of different kinds cannot be mixed.
- **`Result` for business failures**, with stable error codes (`area.reason`). The app maps codes to Polish messages.
- **Aggregates are replaced whole.** Settling a transfer returns the complete new allocation set and the domain events. The app saves both in one transaction.
- **Policies are parameters.** Open business rules, such as which rate applies after a correction, are passed in as small policy objects (strategy pattern). They are not hard-coded and not configured globally.
- **No classes needed, no framework.** Use plain objects, unions and functions. A class is acceptable when it genuinely hides an invariant.
- **Exhaustive switches** over unions are enforced by `@typescript-eslint/switch-exhaustiveness-check`.

## Data and migrations

- Prisma 7.10 with `@prisma/adapter-pg`. Prisma is pinned; never install it without an exact version ([ADR-0001](adr/0001-tech-stack.md)).
- Primary keys are UUID v7 (`@default(uuid(7))`). Human-facing membership numbers are a separate column.
- Every tenant-owned table has `organization_id` and a unique `(organization_id, id)`. Child tables reference parents through **composite foreign keys** that include `organization_id`, so the database rejects cross-organisation links.
- Writes that must be atomic use `prisma.$transaction(async (tx) => …)`. Concurrent edits of the same transfer are prevented by a `version` column checked in the `where` clause (optimistic concurrency).
- "Paid until" is **computed** by the core from rates and allocations, not stored, so corrections cannot leave stale values.
- Migrations:
  - Created with `prisma migrate dev`; applied in production with `prisma migrate deploy` when the container starts.
  - Never edit a migration that has been merged to `main`.
  - One migration per pull request where possible, with a descriptive name.

## Testing

| Level       | Location                                           | Tool                              | What it covers                                                                                                                                               |
| ----------- | -------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit        | `packages/core/src/**/*.test.ts`, next to the code | Vitest                            | Every dues rule as table-driven tests; the two-organisation rejection test                                                                                   |
| Unit (app)  | `apps/web/src/**/*.test.ts`                        | Vitest                            | Pure helpers: CSV row mapping, message mapping                                                                                                               |
| Integration | `apps/web/tests/integration/**/*.int.test.ts`      | Vitest, Testcontainers PostgreSQL | Feature handlers against a real database; authorization matrix; migrations apply to an empty database; composite foreign keys reject cross-organisation data |
| E2E         | `apps/web/e2e/**/*.spec.ts`                        | Playwright                        | Three smoke journeys: member sees card; board imports CSV and settles; member sees updated history                                                           |

- Test names describe behaviour: `it("covers the oldest unpaid year first")`.
- **Authorization matrix:** for every board action and page, a member gets `auth.forbidden` or a redirect, and an anonymous user is sent to sign-in.
- Tests build data with small builder functions. Only E2E tests use the demo seed.
- **All fixtures and sample CSV files are synthetic.** Never use real member data.
- Targets: at least 90% branch coverage on core settlement and ledger code. Elsewhere there is no number; test behaviour that can break.
- Integration and E2E tests need Docker running locally. CI runs everything on every pull request.

## Workflow

- **Trunk-based.** Short-lived branches (`feat/…`, `fix/…`, `docs/…`), squash-merged into `main`. `main` is protected and requires green CI.
- **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- **Pull requests** stay small, describe the behaviour change, and link the issue. Every external contributor must have signed the CLA ([ADR-0003](adr/0003-open-core-licensing-and-cla.md)).
- **Significant decisions get an ADR** in `docs/adr/NNNN-title.md`.
- **Local gate before pushing:** `npm run check` (format, lint, typecheck, unit tests).

## Dependencies and supply chain

- Exact versions only (`save-exact=true`), a committed `package-lock.json`, and `npm ci` in CI.
- Dependabot opens weekly grouped updates with a **7-day cooldown**.
- **Before adding a dependency**, check maintenance activity, download count, licence and transitive size. Prefer the platform or a few lines of our own code.
- **Licences:** MIT, Apache-2.0, BSD, ISC or MPL-2.0. No GPL or AGPL dependencies, so paid modules stay possible. No commercially licensed libraries.
- Held-back major versions and their reasons are listed in [ADR-0001](adr/0001-tech-stack.md).
- GitHub Actions are pinned to full commit SHAs with the version in a comment.

## Security and privacy (EU, GDPR)

- **No third-party calls at runtime.** No CDNs, analytics or remote fonts (`next/font` self-hosts fonts at build time). Error tracking and telemetry are opt-in, sent where the organisation chooses.
- Next.js telemetry is disabled in CI (`NEXT_TELEMETRY_DISABLED=1`). Contributors are asked to run `npx next telemetry disable`.
- **Secrets** live only in environment variables, never in the repo. `.env.example` documents every variable.
- **Logs** contain no personal or financial data: IDs and counts only.
- **No real member data** in the repository, CI, issues, screenshots or bug reports.
- Members' data is processed only on EU infrastructure. Self-hosting docs explain how to choose a host and sign a data processing agreement.
- Security fixes to Next.js, React and Better Auth are released promptly, with a note to self-hosters.

## UI

- Server Components by default. Use a Client Component only for interactivity, such as the allocation editor, and pass it minimal props.
- Forms use Server Actions with progressive enhancement and show errors next to their fields.
- Accessibility: every input has a label, interactive elements are keyboard-reachable, and colour is not the only signal. `jsx-a11y` lint rules are enforced.
- Styling uses Tailwind CSS and shadcn/ui components copied into `src/components/ui`.

## Local development on Windows

- Node.js 26 LTS (`winget install OpenJS.NodeJS.LTS`); 24.12 or newer also works.
- Docker Desktop with the WSL 2 engine, for PostgreSQL and integration tests.
- Line endings are normalised to LF by `.gitattributes` and `.editorconfig`.
- Commands are npm scripts, so they behave the same in PowerShell, Git Bash and CI.
