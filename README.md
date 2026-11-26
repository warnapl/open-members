# Open Members

Open Members is an open-source web app that lets clubs and associations keep their member register and settle annual membership dues, so each member can check for themselves when their dues are paid until.

> **Status:** early development. The app skeleton runs. Domain features arrive story by story.

## Run it locally

You need [Node.js 26 LTS](https://nodejs.org/) (24.12 or newer works) and [Docker Desktop](https://www.docker.com/products/docker-desktop/) running. The commands work the same in PowerShell, Git Bash, macOS and Linux. Run them from the repository root.

```sh
# 1. Install dependencies (this also generates the Prisma client)
npm install

# 2. Create your local .env from .env.example (never overwrites an existing .env)
npm run env:init

# 3. Start PostgreSQL 18 (Docker Compose service "postgres") and wait until it is healthy
npm run db:up

# 4. Apply database migrations
npm run db:migrate

# 5. Run the app at http://localhost:3000
npm run dev
```

The starter page shows "Baza danych: połączona" (database connected) when everything works. `http://localhost:3000/healthz` returns `{"status":"ok","database":"ok"}`.

An `.env` created before the sign-in story lacks `OPEN_MEMBERS_ORG_SLUG`. Add `OPEN_MEMBERS_ORG_SLUG=klub-gumowej-kaczki` from `.env.example`, or the app stops with "Invalid server environment".

### Local demo: sign in

There is no public sign-up. Accounts come from a demo seed, which is **off by default** and is only for a local database:

1. In your `.env`, set `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and choose a password in `OPEN_MEMBERS_DEMO_PASSWORD`. Never set either on a deployment.
2. Run `npm run db:seed`. It creates the Organization "Klub Gumowej Kaczki" (`klub-gumowej-kaczki`) with two Members and one Operator, all using that password:
   - `ewa@klub-gumowej-kaczki.example` (Member #1)
   - `kuba@klub-gumowej-kaczki.example` (Member #2)
   - `skarbnik@klub-gumowej-kaczki.example` (Operator #3)
3. Sign in at `http://localhost:3000/sign-in`.

Running the seed again only checks the demo rows. It never resets passwords or roles, and it stops with `seed.conflict` if existing rows disagree. To remove the demo accounts, run `DELETE FROM users WHERE email LIKE '%@klub-gumowej-kaczki.example';` after deleting their member profiles.

Other useful commands:

| Command                                                      | What it does                                                                                   |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `npm run check`                                              | Format check, lint, typecheck and unit tests                                                   |
| `npm run test:integration`                                   | Integration tests against PostgreSQL in Docker (Testcontainers)                                |
| `npm run test:e2e`                                           | E2E smoke journeys in Chromium against the built app (run `npm run build` first; needs Docker) |
| `npm run build`                                              | Production build                                                                               |
| `npm run db:seed`                                            | Seed the local demo Organization (needs the opt-in, see above)                                 |
| `npm run db:down`                                            | Stop PostgreSQL (data is kept in a Docker volume)                                              |
| `npm run db:migrate -w @open-members/web -- --name <change>` | Create a migration after changing `apps/web/prisma/schema.prisma`                              |

Before the first `npm run test:e2e`, install Playwright's Chromium once with `npx playwright install chromium`.

## What is free

Everything in this repository is open source under the **GNU AGPL-3.0**: the dues rules, the member panel, the board panel, CSV import, and the files you need to host it yourself.

**Our promise:** the membership and dues workflow is free forever. Paid options (managed EU hosting, a mobile app, online payments, advanced reporting) add convenience, integrations and scale. They never take features away from the free app. See [ADR-0003](docs/adr/0003-open-core-licensing-and-cla.md).

## Repository layout

| Path                             | What it is                                                                                                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](packages/core) | `@open-members/core`: the dues rules as a pure TypeScript library ([ADR-0002](docs/adr/0002-core-boundary.md))                                              |
| [`apps/web`](apps/web)           | The Next.js web app, Prisma schema and migrations                                                                                                           |
| [`.ai/specs`](.ai/specs)         | [Product brief](.ai/specs/product-brief.md) (product interview in `research/`), [engineering standards](.ai/specs/engineering-standards.md) and story specs |
| [`docs`](docs)                   | [Architecture](docs/architecture.md), [ADRs](docs/adr), [hosting options](docs/hosting-options.md)                                                          |

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md). External contributions require signing a contributor licence agreement (CLA).

## Licence

[GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for others over a network, you must offer them its source code.
