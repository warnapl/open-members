# Open Members

Open Members helps clubs and associations keep their member register and settle membership dues. Members check for themselves when their dues are paid until. The board records bank transfers and assigns them to members and years.

> **Status:** early development. The first release will be a self-hostable app for one organisation, with demo data.

## What is free

Everything in this repository is open source under the **GNU AGPL-3.0**: the dues rules, the member panel, the board panel, CSV import, and the files you need to host it yourself.

**Our promise:** the membership and dues workflow is free forever. Paid options (managed EU hosting, a mobile app, online payments, advanced reporting) add convenience, integrations and scale. They never take features away from the free app. See [ADR-0003](docs/adr/0003-open-core-licensing-and-cla.md).

## Repository layout

| Path                             | What it is                                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](packages/core) | `@open-members/core`: the dues rules as a pure TypeScript library ([ADR-0002](docs/adr/0002-core-boundary.md))                     |
| [`apps/web`](apps/web)           | The Next.js web app: member panel `/me`, board panel `/board`                                                                      |
| [`docs`](docs)                   | [Architecture](docs/architecture.md), [standards](docs/standards.md), [ADRs](docs/adr), [hosting options](docs/hosting-options.md) |

## Quick start (development)

Requirements: Node.js 26 LTS (24.12 or newer works) and Docker Desktop.

```sh
npm install
npm run dev          # http://localhost:3000
npm run check        # format, lint, typecheck, unit tests
```

`npm run db:up` starts a local PostgreSQL 18 for the upcoming database features. Copy `.env.example` to `apps/web/.env.local` first.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md). External contributions require signing a contributor licence agreement (CLA).

## Licence

[GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for others over a network, you must offer them its source code.
