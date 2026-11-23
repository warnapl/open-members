# Notes for coding agents

- Read [docs/standards.md](docs/standards.md) and [docs/architecture.md](docs/architecture.md) before changing code. Decisions are recorded in [docs/adr](docs/adr).
- Dues and settlement rules belong in `packages/core`, which must stay pure: no I/O, no clock, no dependencies ([ADR-0002](docs/adr/0002-core-boundary.md)). ESLint enforces this.
- Next.js 16.4 differs from older versions. Read the bundled docs in `node_modules/next/dist/docs/` before writing Next.js code (see `apps/web/AGENTS.md`).
- Every Server Action and page must call an authorization guard, and every query must filter by `organizationId`.
- Pinned versions are deliberate (TypeScript 6, Prisma 7, ESLint 9). Do not upgrade majors without updating ADR-0001.
- Run `npm run check` before finishing.
