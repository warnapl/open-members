# Backward compatibility

Open Members is self-hosted by organisations, which upgrade on their own schedule. This file lists the surfaces they, or other code, depend on. Review skills check every pull request against it. Implementation skills warn when a change breaks one of these surfaces without following its required path.

The project is in initial development (`0.x`, first release 0.1.0). **Until 1.0.0, breaking changes are allowed without the required paths below:** no expand-and-contract, no fallback for an old variable name, no redirect for a moved page and no deprecation period. Two rules still apply. A breaking change is marked as described next. A migration merged into `develop` is never edited, because existing databases have already applied it, including the one local worktrees share. The required paths apply from 1.0.0.

A breaking change is marked in the PR title with `!` (for example `feat(db)!: …`), and the PR body has a **Breaking change** section that states what breaks, who is affected, and the upgrade steps. Before 1.0.0 the upgrade steps can be as short as "run `npm run db:migrate:deploy`".

## Protected surfaces

### 1. Database schema and migrations

**Where:** `apps/web/prisma/schema.prisma` and `apps/web/prisma/migrations/`

Self-hosters run `npm run db:migrate:deploy` against databases that hold real data.

- **Breaking:** editing, renaming or deleting a migration that is already on `develop`. Also: dropping or renaming a table or column, narrowing a type, adding `NOT NULL` without a default or backfill, or adding a constraint that existing data may violate.
- **Required path:**
  - Never edit a merged migration. Add a new one.
  - Use expand and contract. First add the new column or table, backfill it, and switch reads and writes. Drop the old one in a later release.
  - Destructive steps go in their own migration, with a rollback note in the PR body.
- The Better Auth tables (`users`, `sessions`, `accounts`, `verifications`) must keep the field names Better Auth expects. Change them only together with a Better Auth upgrade.

### 2. Environment variables

**Where:** `.env.example`, `apps/web/src/server/env.ts`

Current variables: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OPEN_MEMBERS_ORG_SLUG` (required), `OPEN_MEMBERS_TRUST_PROXY` (optional), and the `POSTGRES_*` variables used by Docker Compose. `OPEN_MEMBERS_ALLOW_DEMO_SEED` and `OPEN_MEMBERS_DEMO_PASSWORD` are read only by the demo seed and are never set on a deployment that holds real data; the Cloudflare demo holds synthetic data only (ADR-0001).

- **Breaking:** renaming or removing a variable, making an optional one required, or changing its format or meaning.
- **Required path:** read the old name as a fallback for at least one release, and log a deprecation warning that names the variable but never its value. Update `.env.example`, and add an upgrade note for self-hosters.

### 3. HTTP endpoints

| Route                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Contract                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /healthz`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Unauthenticated. Returns `200` with `{ "status": "ok", "database": "ok" }` when healthy, or `503` with `"status": "degraded"`. Hosting probes and the CI smoke test rely on it. |
| Page URLs (`/`, `/sign-in`, `/no-membership`, `/me`, `/me/details`, `/backoffice`, `/backoffice/members` with `?page=`, `/backoffice/transfers` with `?page=`, `?saved=`, `?settled=`, `?corrected=`, `?deleted=` and `?imported=`, `/backoffice/transfers/new`, `/backoffice/transfers/import`, `/backoffice/transfers/[transferId]/edit`, `/backoffice/transfers/[transferId]/delete`, `/backoffice/transfers/[transferId]/settle` with `?from=new` and `?settled=`, `/backoffice/transfers/settle` with `?after=` and `?settled=`, `/backoffice/transfers/settle/done` with `?settled=`) | Members bookmark them and organisations link to them.                                                                                                                           |

There is no `/api/auth/*` route. Better Auth's HTTP handler was removed by the sign-in story (#11, spec decision Q10), and sign-in and sign-out happen only through Server Actions. The session cookie's name and behaviour are Better Auth's.

The Operator panel moved from `/operator` to `/backoffice` without a redirect (#66). The product owner waived this section's redirect for that move only, because no one outside the project had access yet (brief D45). `/operator` and every path under it answer 404, and `src/app/backoffice-routes.test.ts` keeps them from coming back.

- **Breaking:** changing the `/healthz` path, status codes or existing JSON fields; renaming or removing a page URL; changing a future `api/v1/` route or response shape.
- **Required path:** you may add JSON fields to `/healthz`. Do not rename or remove existing ones. A moved page keeps a redirect from the old URL. A versioned API change goes in a new version (`api/v2/`).

### 4. `@open-members/core` public exports

**Where:** `packages/core/src/index.ts` (currently `Result`, `ok`, `err`, `Money` and its helpers, and the branded IDs)

The package is private today, but it is the seam for paid modules and the SaaS ([ADR-0002](docs/adr/0002-core-boundary.md), [architecture](docs/architecture.md#seams-for-paid-options)). CI checks that it is packable.

- **Breaking:** removing or renaming an export, changing a function signature or return type, or changing the meaning of an error code or rule for the same inputs.
- **Required path:** until the package is published, update every caller in the same PR. After it is published, deprecate first (`@deprecated` JSDoc with the replacement), remove the export in the next major version, and bump the version.

### 5. Error codes

**Where:** `area.reason` codes returned by the core and by Server Actions (for example `auth.forbidden`)

The app maps them to Polish messages, and tests assert them.

- **Breaking:** renaming a code or reusing it for a different meaning.
- **Required path:** add a new code. Retire the old one only when nothing returns or maps it.

### 6. Local development and self-hosting tooling

**Where:** root `package.json` scripts (`dev`, `build`, `check`, `test:integration`, `test:e2e`, `db:up`, `db:migrate`, `db:migrate:deploy`, `db:seed`, `env:init`), `compose.yaml` (service `postgres`), and the standalone server output (`apps/web/.next/standalone/apps/web/server.js`)

The README, CONTRIBUTING, CI and hosting docs rely on these.

- **Breaking:** renaming or removing a script, the Compose service name, or the standalone server entry point.
- **Required path:** update the README, CONTRIBUTING, `AGENTS.md`, CI and the docs in the same PR. For the standalone output, add a release note for self-hosters.

## Not protected

- Internal modules in `apps/web/src/features` and `apps/web/src/server`, and component props.
- Generated code in `apps/web/src/generated/`.
- Test helpers and fixtures.
- The `.ai/` process files, which change with `.ai/agentic.config.json`.
