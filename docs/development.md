# Local development

[Back to Open Members](../README.md)

## Run it locally

Install [Node.js](https://nodejs.org/) 24.12 or newer and start [Docker Desktop](https://www.docker.com/products/docker-desktop/) or an equivalent Docker setup with Compose. The repository pins the development Node.js version in [`.nvmrc`](../.nvmrc).

Run these commands from the repository root in PowerShell, Git Bash, macOS, or Linux.

```sh
npm install
npm run env:init
npm run db:up
npm run db:migrate
npm run dev
```

- `npm install` installs dependencies and generates the Prisma client.
- `npm run env:init` creates `.env` from [`.env.example`](../.env.example) when the file is missing.
- `npm run db:up` starts the PostgreSQL 18 Compose service and waits for it to be healthy.
- `npm run db:migrate` applies the committed database migrations.

Open [localhost:3000](http://localhost:3000). It has no page of its own and redirects you to sign in, or to your panel when you are signed in. To check the database connection, open the [health endpoint](http://localhost:3000/healthz): it returns `{"status":"ok","database":"ok"}`.

If startup reports “Invalid server environment” and your `.env` predates sign-in, add `OPEN_MEMBERS_ORG_SLUG=klub-gumowej-kaczki` from `.env.example`.

## Sign in to the local demo

The app uses pre-created accounts. The demo seed is off by default. Use the following settings only on a local demo database.

1. In your `.env`, set `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and choose a password in `OPEN_MEMBERS_DEMO_PASSWORD`.
2. Run `npm run db:seed` to create the fictional organization “Klub Gumowej Kaczki” (`klub-gumowej-kaczki`) with 64 Members (#1–#64), its settled dues from 2021 to 2026 (180 Transfers), and three accounts. All three use the password you chose.
   - `ewa@kaczuszki.club` (Member #1)
   - `kuba@kaczuszki.club` (Member #2)
   - `skarbnik@kaczuszki.club` (Ola, an Operator who is not a Member: no membership number, card or dues)

   The other 62 Members have no account. The seed prints `Demo seed: 65 created, 0 already present; history created (180 Transfers).`

3. Open [the sign-in page](http://localhost:3000/sign-in). Ewa and Kuba land on their Member panel at `/me`; Ola lands on „Zaplecze” at `/backoffice` and has no Member panel.
4. Play the scene in the [demo guide](demo.md): Ola imports the club's demo bank export and settles one Transfer for Ewa and Kuba.

Running the seed again verifies the demo rows and preserves passwords and roles. It writes the history only into an empty register, so on a demo that was played it prints `history skipped: the register is not empty`. It stops with `seed.conflict` if the rows disagree.

A demo database seeded before Ola stopped being a Member (D44) stops the seed with `seed.conflict: legacy`. The seed never changes existing rows, so recreate the local demo database: drop it, run `npm run db:migrate`, then `npm run db:seed`. Do not use `prisma migrate reset` on a database other worktrees share.

## Development commands

| Command                                                      | What it does                                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `npm run check`                                              | Checks formatting, lint and types, then runs unit and CI script tests                        |
| `npm run build`                                              | Builds the app for production                                                                |
| `npm run test:integration`                                   | Runs integration tests against PostgreSQL in Docker using Testcontainers                     |
| `npm run test:e2e`                                           | Runs Chromium smoke tests against the built app. Run `npm run build` first and start Docker. |
| `npm run db:down`                                            | Stops the local PostgreSQL service and keeps its data in the Docker volume                   |
| `npm run db:migrate -w @open-members/web -- --name <change>` | Creates a migration after a change to [the Prisma schema](../apps/web/prisma/schema.prisma)  |

Before the first `npm run test:e2e`, install Playwright’s Chromium with `npx playwright install chromium`.

## Repository layout

| Path                                | What it contains                                                                                                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`packages/core`](../packages/core) | Pure TypeScript membership and dues rules. See [ADR-0002](adr/0002-core-boundary.md).                                                                                                                                          |
| [`apps/web`](../apps/web)           | The Next.js app, Prisma schema, and migrations                                                                                                                                                                                 |
| [`.ai/specs`](../.ai/specs)         | The [product brief](../.ai/specs/product-brief.md), [engineering standards](../.ai/specs/engineering-standards.md), story specs still to build (built ones in [`implemented`](../.ai/specs/implemented)), and product research |
| [`docs`](.)                         | [Architecture](architecture.md), [decision records](adr), and [hosting options](hosting-options.md)                                                                                                                            |
