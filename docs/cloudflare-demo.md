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

## Package and deploy

The **Cloudflare demo** GitHub Actions workflow packages the `aitl-demo` Worker on Linux and runs a Wrangler dry run and database smoke test. The packaging command selects the Worker Prisma client, which ships its WebAssembly query compiler as a module. The Worker uses server rendering with Cache Components and partial prefetching disabled because the current Workerd runtime can hang while resuming those responses. Leave **Deploy the package to the demo Worker** off for packaging only.

For a deployment, create a Hyperdrive configuration in Cloudflare for the demo database using the direct Neon connection and disable query caching. Use a GitHub environment named `aitl-demo` with these settings:

| Kind     | Name                    | Value                                               |
| -------- | ----------------------- | --------------------------------------------------- |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID                               |
| Variable | `HYPERDRIVE_ID`         | Cache-disabled demo Hyperdrive configuration ID     |
| Variable | `BETTER_AUTH_URL`       | Final HTTPS origin, with no trailing slash          |
| Secret   | `CLOUDFLARE_API_TOKEN`  | Token with permission to deploy Workers             |
| Secret   | `DATABASE_URL_UNPOOLED` | Direct Neon connection string for Prisma migrations |
| Secret   | `BETTER_AUTH_SECRET`    | Random secret of at least 32 characters             |

Enable the deploy input when running the workflow. It applies migrations, deploys the Worker and checks `/healthz` for a successful database query. Before sharing the demo, verify that both Operator and Member accounts can sign in and that a transfer settled by the Operator updates the Member's paid-through date.
