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

## Set up a real install

A real club's install starts from an empty database. `npm run setup` creates the club's Organization, its Rate and the first Operator, who signs in to „Zaplecze” and is not a Member. Never run the demo seed on it.

1. Set `OPEN_MEMBERS_ORG_SLUG` to the club's slug, a lowercase kebab-case name such as `klub-testowy`. It is fixed for good: the app serves only the Organization with this slug.
2. Run `npm run db:migrate:deploy`. Setup does not migrate, and it stops with `setup.not_migrated` on a database that is missing a migration.
3. Run `npm run setup` in PowerShell, Windows Terminal, macOS or Linux. It asks for the Organization's name, the currency (`PLN`), the monthly Rate (such as `10` or `10,50`), and the first Operator's first name, last name, email and password, then shows what it will create and asks `Create? [y/N]`. The password is typed twice and never shown. It needs 16 to 128 characters with a lowercase and an uppercase letter, a digit and a special character such as `!`, `#` or `-`.
4. Sign in at the address setup prints, with the email and password you gave.

Setup reads the same configuration as the app: variables already set, then the root `.env.local`, then `.env`. It connects with `DATABASE_URL`.

Any answer can be a parameter instead; setup asks only for the rest. `npm run setup -- --help` lists them. The password is never a parameter, because npm prints the parameters and the shell keeps them in its history. A script pipes the password to `--password-stdin`, gives every other answer as a parameter, and uses `npm run --silent` so npm does not print the command:

```sh
npm run --silent setup -- --org-name "Klub Testowy" --currency PLN --monthly-rate 10 --first-name Ola --last-name Zając --email ola@example.org --password-stdin < password-file
```

Without a terminal, setup asks nothing and does not confirm, so it stops with `setup.missing_input` and lists the parameters it lacks. Git Bash (mintty) on Windows does not give Node a terminal: use PowerShell or Windows Terminal, or give every answer as a parameter.

Setup runs once. It refuses with `setup.already_set_up` when the database holds any Organization or any account, the demo club included. Whoever can run commands on the install can set it up, which is why it refuses once anything exists. To start over, recreate the database: drop it, run `npm run db:migrate:deploy`, then `npm run setup`.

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
