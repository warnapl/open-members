# ADR-0001: Technology stack

- **Status:** Accepted
- **Date:** 2026-11-23

## Context

Open Members is an open-source membership and dues app for Polish clubs and associations (20–500 members). The MVP is a self-hostable web app for one organisation. The North Star is a multi-organisation SaaS built on the same core. Constraints:

- A 40-hour capstone budget for the MVP.
- Server-side role and ownership checks that hold even when an operation is called directly.
- A relational database with migrations and atomic transactions (a settlement is saved whole or not at all).
- CSV import, automated tests and GitHub Actions CI.
- Cheap, simple hosting for small organisations, with **all personal data kept in the EU** (see [hosting options](../hosting-options.md)).
- A large potential contributor pool for the open-source project.

Two stacks were compared: ASP.NET Core 10 (Razor Pages, Identity, EF Core) and TypeScript on Node.js (Next.js, Better Auth, Prisma). ASP.NET Core needed less integration work and changes less often. The TypeScript stack has a much larger contributor pool (Stack Overflow 2026: Node.js 46.4%, ASP.NET Core 19.9%), uses one language from database to UI, and lets a future mobile app and HTTP API share types and validation schemas.

## Decision

We use **TypeScript on Node.js**, managed with **npm workspaces**.

| Concern                    | Choice                                                                                                                  | Version (verified 2026-11-23)                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Runtime                    | Node.js LTS                                                                                                             | 26 in CI and Docker; >= 24.12 supported locally |
| Language                   | TypeScript                                                                                                              | **6.0.x** (not 7, see below)                    |
| App framework              | Next.js App Router, React Server Components, Server Actions                                                             | 16.4 / React 19.3                               |
| Auth                       | Better Auth: email and password, through its server API only (no HTTP route); our own tables for per-organisation roles | 1.7.x                                           |
| Database                   | PostgreSQL                                                                                                              | 18                                              |
| ORM and migrations         | Prisma ORM with `@prisma/adapter-pg`, Prisma Migrate                                                                    | **7.10.x** (not 8, see below)                   |
| Validation                 | Zod at every input boundary; plain TypeScript invariants in the core                                                    | 4.x                                             |
| CSV                        | `papaparse` (see the CSV amendment below; `csv-parse` was the original choice)                                          | 5.7.1, exact                                    |
| Unit and integration tests | Vitest (projects), Testcontainers for PostgreSQL                                                                        | 5.x / 12.x                                      |
| E2E tests                  | Playwright                                                                                                              | 1.65                                            |
| Lint and format            | ESLint with `eslint-config-next` and type-aware `typescript-eslint`; Prettier                                           | 9.39 / 8.x / 3.x                                |
| UI                         | Tailwind CSS, shadcn/ui components                                                                                      | 4.x                                             |
| UI text                    | next-intl, Polish first                                                                                                 | 4.x                                             |
| CI                         | GitHub Actions, actions pinned to commit SHAs                                                                           |                                                 |
| Distribution               | Docker image from Next.js `output: "standalone"`, amd64 and arm64, published to GHCR; `compose.yaml` with PostgreSQL    |                                                 |

**Pins held back on purpose:**

- **TypeScript 6.0, not 7.0.** `typescript-eslint` 8.73 declares `typescript >=4.8.4 <6.1.0`. Its type-aware rules, such as `no-floating-promises`, matter for server code. Move to 7 when `typescript-eslint` supports it.
- **Prisma 7.10, not 8.** The npm `latest` tag for `prisma` currently points to `8.0.0-rc.35`, a release candidate, and Better Auth 1.7 declares `prisma ^5 || ^6 || ^7`. Always install with an explicit version.
- **ESLint 9, not 10.** `eslint-plugin-react`, `eslint-plugin-jsx-a11y` and `eslint-plugin-import`, which `eslint-config-next` 16.4 uses, do not declare ESLint 10 support. npm flags ESLint 9 as no longer supported. The risk is acceptable for a development-only tool. Revisit monthly.
- **Drizzle not chosen.** Drizzle ORM 1.0 is still a release candidate with breaking changes to its migration format.

**Security overrides (root `package.json` `overrides`):**

- `effect` is forced to `3.22.5`. `@prisma/config` 7.10.1, used only by the Prisma CLI at development time, pins `effect@3.20.0`. That version is affected by GHSA-7589-6fvf-x4pw, a high-severity ReDoS. Remove the override when Prisma ships a patched `@prisma/config`.
- `ws` is forced to `8.23.1` under `miniflare`, which `wrangler` uses for local development. `miniflare` pins `ws@8.21.0`, which is affected by GHSA-37g9-w4hg-h9qr, a high-severity memory-exhaustion DoS. Remove the override when `miniflare` asks for `ws` 8.23.1 or newer.
- `terser` is forced to `5.51.4` under `@node-minify/terser`, which `@opennextjs/aws` uses to minify the Cloudflare bundle. It pins `terser@5.46.0`, which is affected by GHSA-6jpm-p5cq-9q44, a moderate-severity source leak in source maps. Remove the override when `@node-minify/terser` asks for `terser` 5.51.4 or newer.

`scripts/ci/stale-overrides.mjs` runs in CI's „Dependency audit” job. It fails once every package that depends on an overridden package asks for the patched version or newer, which is usually on the pull request that upgrades the parent.

**Setup decisions (2026-11-23, app skeleton):**

- **One `.env` at the repository root** is read by Docker Compose, by the Prisma CLI (`prisma.config.ts`) and by Next.js (`next.config.ts`), using Node's `process.loadEnvFile`. Variables already in the environment win.
- **The Prisma client is generated** with the `prisma-client` generator into `apps/web/src/generated/prisma`. It is git-ignored and regenerated on `npm install`.
- **The Better Auth core tables** (users, sessions, accounts, verifications) form the first migration, mapped to snake_case. The schema was written from Better Auth 1.7.27's `getAuthTables()`, because the 1.7 CLI (`auth` package) needs the generated client to load the config. Public sign-up is disabled, and Better Auth telemetry is off explicitly (it is also off by default).
- **All timestamps are `timestamptz`.**
- **The local PostgreSQL image is pinned to `postgres:18.7`** (Debian, for full locale support), bound to `127.0.0.1`.

**Next.js usage decisions:**

- **Data Access Layer.** All data access goes through a server-only Data Access Layer that performs authorization and returns minimal DTOs, as recommended in the bundled Next.js 16.4 docs (`guides/data-security.md`). `proxy.ts` may only do optimistic redirects. It is never the security boundary.
- **Server Actions are public endpoints.** They are reachable by direct POST, so every action authenticates, authorizes and validates its input itself (see [engineering standards](../../.ai/specs/engineering-standards.md#server-side-role-and-ownership-checks)).
- **Cache Components stays enabled** (the 16.4 default). Session-dependent UI streams behind `<Suspense>`. If it costs more than about two hours of the capstone budget, disable `cacheComponents`. The app is almost entirely per-user and gains little from caching.
- `forbidden()` and `unauthorized()` are still experimental in 16.4 and are not used.

**UI setup decisions (2026-11-24, #30):**

- **shadcn/ui preset `b1Gx2Y6a8`, chosen by the maintainer:** `base-luma` style, zinc base colour, cyan theme. Re-apply it with `npx shadcn@4.23.0 init --preset b1Gx2Y6a8` from `apps/web`, then restore the deviations below. Its components are built on **Base UI** (`@base-ui/react`, MIT), so every later shadcn component uses Base UI, not Radix. Switching later means re-adding components.
- **Deviations from the preset:** the font stays Geist (the preset uses Inter). In dark mode, `--primary` and `--primary-foreground` use the preset's lighter cyan pair from its dark sidebar palette: the preset's dark primary is 2.74:1 as text on the dark background. A unit test holds status text, primary text and button text to at least 4.5:1 in both modes.
- **Runtime dependencies added:** `@base-ui/react` (button and input primitives), `class-variance-authority` (component variants, Apache-2.0) and `cn` (class merging, MIT, no dependencies; shadcn's replacement for `clsx` with `tailwind-merge`). The `shadcn` CLI is not a dependency. Run it pinned, `npx shadcn@4.23.0 add <component>`, from `apps/web`.
- **Not added until a component needs them:** `lucide-react` (icons), `tw-animate-css` and `shadcn/tailwind.css` (animations and `data-open`-style variants for overlays).
- **Dark mode follows the operating system** (`prefers-color-scheme`), as Tailwind's default `dark:` variant does. There is no theme toggle and no `.dark` class. _Amended 2026-12-01 (#101, owner request; [appearance-switch spec](../../.ai/specs/2026-12-01-appearance-switch.md)): a signed-in account can choose Jasny or Ciemny with a „Wygląd” button in its workspace. `data-theme` on `<html>` and a custom `dark` variant in `globals.css` select the dark tokens and the `dark:` utilities; Systemowy, the default, still follows the operating system. There is still no `.dark` class._
- **Status colours** are `success` and `attention` tokens, with `destructive` for errors and `muted-foreground` for muted text. Their values were proposed in #30 for confirmation in review.
- **Copied components may be edited.** `label` and `field` dropped `"use client"` so form errors render without JavaScript, and `field` keeps only the parts a form needs.

**Auth amendments (2026-11-23, sign-in story #11, approved by the owner; [spec](../../.ai/specs/implemented/2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)):**

- **No Better Auth organization plugin (Q2).** Organizations, member profiles and the per-organisation role (`member` or `operator`) are our own `Organization` and `MemberProfile` tables. They follow the standards: UUID v7 keys and composite `organization_id` foreign keys, which the plugin's schema does not.
- **No Better Auth HTTP route (Q10).** The `/api/auth/[...all]` catch-all is removed. Our code calls Better Auth only through its server API (`auth.api.*`), from the two Server Actions `signInAction` and `signOutAction`. That closes the account-changing endpoints (user update, email change, account deletion), which the read-only profile forbids. A future client SDK, OAuth or mobile sign-in must add the route back with an explicit allow-list and its own throttle policy.

**Cloudflare demo amendments (2026-11-27, #61):**

- **A second, demo-only deployment target.** The Klub Gumowej Kaczki demo runs as a Cloudflare Worker, packaged with OpenNext and backed by a Neon PostgreSQL database through Hyperdrive ([guide](../cloudflare-demo.md)). The Docker image stays the self-hosting distribution. The demo holds synthetic data only, because Workers and Hyperdrive do not keep data in the EU.
- **Configuration amends the single `.env`.** Next.js and the Prisma CLI read the root `.env.local` first, then `.env`, so `neon init` can point local commands at Neon without editing the Compose settings. Variables already in the environment still win. The Prisma CLI prefers `DATABASE_URL_UNPOOLED`, Neon's direct endpoint, unless `DATABASE_URL` is set in the environment. Docker Compose reads only `.env`. The agent hooks protect both files.
- **A second Prisma client.** The `workerClient` generator (`runtime = "workerd"`) writes `apps/web/src/generated/prisma-worker`, and the Worker build aliases `@/generated/prisma/client` to it. On a Worker, `src/server/db.ts` creates one client per request from the `HYPERDRIVE` binding.
- **Cache Components and partial prefetching are off in the Worker build only** (`OPEN_MEMBERS_WORKER_BUILD=1`). Workerd hung while resuming those responses on sign-in. The Node build keeps them on.
- **Dependencies added:** `@opennextjs/cloudflare` (MIT) at runtime, because `src/server/db.ts` reads the Hyperdrive binding through `getCloudflareContext()`. Development only: `wrangler` (MIT or Apache-2.0) and, at the root, `@neon/config` (Apache-2.0, the configuration file read by the Neon CLI).

**CSV amendment (2026-11-27, bank CSV import #16, approved by the owner; [spec](../../.ai/specs/implemented/2026-11-25-operator-panel-import-csv.md#-resolved-decisions-owner-2026-11-26), Q7):**

- **`papaparse` replaces `csv-parse`**, which was never installed. The owner chose it "to avoid reinventing the wheel": it is MIT-licensed, has no runtime dependencies and parses a string in memory, which is all the import needs. It is pinned exactly at `5.7.1` (released 2026-11-11), with `@types/papaparse` `5.5.2` as a development dependency; the types lag the library, and the API used (`Papa.parse` on a string with `delimiter` and `skipEmptyLines`, array mode) is unchanged across those versions.
- **Only the server imports it**, in `apps/web/src/features/transfers/import/read-bank-export.ts`, on Operator-supplied files of at most 1 MB and 1000 operations. The separator is always set from the bank format, never guessed.

## Consequences

**Positive**

- One language and type system from the database to the UI. A future HTTP API and mobile app can share Zod schemas and types.
- The largest contributor pool and the widest choice of hosting.
- Our own `Organization` and `MemberProfile` tables model "one account, different roles in several organisations", which the SaaS stage needs, with UUID v7 keys and composite `organization_id` foreign keys.

**Negative, accepted**

- More integration work than an integrated framework: about 8–11 hours of setup instead of 5–7. Better Auth ships no UI, so we build the sign-in pages.
- Faster-moving dependencies. Security patches must be applied promptly. React Server Components had a CVSS 10 remote code execution flaw (CVE-2025-55182, December 2025). Mitigations: Dependabot, exact pins, a release checklist, and a documented update path for self-hosters.
- npm supply-chain risk. Mitigations: lockfile, `npm ci`, exact versions, a 7-day Dependabot cooldown, and review before adding any dependency.
- JavaScript has no decimal type, so money is integer minor units with an ISO 4217 currency on every row ([ADR-0004](0004-money-minor-units-and-currency.md); originally "integer grosze").
- The maintainer knows TypeScript and Node.js but is new to Next.js. We accept the learning cost.

## Revisit when

- `typescript-eslint` supports TypeScript 7, `eslint-config-next` supports ESLint 10, or Prisma 8 reaches stable and Better Auth supports it.
- Cache Components causes friction beyond the budget above.
- A Workerd or OpenNext release resumes Cache Components responses reliably, so the Worker build can match the Node build again.

## Assumptions and verification

- Better Auth 1.7 with Prisma 7.10 and PostgreSQL 18: database-backed sign-in and sign-out through the server API, with the session cookie set and cleared by `nextCookies`, are verified by `apps/web/tests/integration/sign-in.int.test.ts` (2026-11-24, #11). The HTTP route handler is removed (see the auth amendments above).
- `postgres:18` image layout (volume at `/var/lib/postgresql`): confirmed with `postgres:18.7` on 2026-11-23.
- Testcontainers 12.2 (`@testcontainers/postgresql`, pinned exactly) with `postgres:18.7` and Vitest 5: starts the container, applies the committed migrations with `prisma migrate deploy`, and gives each test file its own database copied from a migrated template. Confirmed locally (Docker Desktop on Windows) on 2026-11-24.
- Stack Overflow 2026 figures come from a secondary source (Visual Studio Magazine).
