# Deploy the Cloudflare demo

The demo uses the existing Better Auth installation and a separate Neon PostgreSQL database for the fictional Klub Gumowej Kaczki.

## Connect Neon

From the repository root, with Neon CLI access to the demo project:

```sh
neon init -y --no-agent-setup --org-id <org-id> --project-id <project-id> --branch production --services postgres
neon deploy
```

Neon writes the connection variables to the git-ignored root `.env.local`, or to an existing `.env`. The Node server reads the pooled `DATABASE_URL`. The Prisma CLI prefers `DATABASE_URL_UNPOOLED` from the local files for migrations. A `DATABASE_URL` explicitly set in the process environment takes precedence, so tests and CI can select a different database. Supply `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `OPEN_MEMBERS_ORG_SLUG=klub-gumowej-kaczki` for a local app run.

While `.env.local` exists, every local command that reads the root settings uses Neon instead of the Compose database. That includes `npm run dev`, `npm run db:seed` and `npm run db:migrate`. Apply migrations to Neon only with `npm run db:migrate:deploy`. `db:migrate` runs `prisma migrate dev`, which can offer to reset a database that has drifted. To go back to local development, rename or delete `.env.local`. The [agent hooks](agent-hooks.md) block agents from reading it.

Run `npm run db:migrate:deploy` to apply the committed migrations. Prepare demo users with the [local demo seed](development.md#sign-in-to-the-local-demo) and import only synthetic data into the migrated demo database. The [demo guide](demo.md) walks visitors through the club.

## Package

`npm run cloudflare:build -w @open-members/web` packages the `aitl-demo` Worker. It selects the Worker Prisma client, which ships its WebAssembly query compiler as a module. The Worker uses server rendering with Cache Components and partial prefetching disabled because the current Workerd runtime can hang while resuming those responses. `npm run cloudflare:preview -w @open-members/web` runs the package locally with Wrangler.

The repository no longer has a GitHub Actions workflow that packages or deploys the Worker; it was removed on 2026-12-20. Before sharing a demo, verify that both Operator and Member accounts can sign in and that a transfer settled by the Operator updates the Member's paid-through date.
