# Contributing to Open Members

Thank you for helping. This guide covers what you need before opening a pull request.

## Contributor licence agreement (CLA)

Before we can merge your first pull request, you need to sign our CLA. A bot will ask you to do this on the pull request.

**Why:** Open Members is open source under the AGPL-3.0, and that will not change. The CLA also lets the project offer paid options, such as managed hosting, and license the code commercially. That income funds the free app. You keep the copyright to your contribution. Details are in [ADR-0003](docs/adr/0003-open-core-licensing-and-cla.md).

> The CLA text is being finalised with legal review. Until it is published, we cannot merge external code contributions. Issues and discussions are very welcome.

## Set up

1. Follow the [local development guide](docs/development.md#run-it-locally).
2. Run `npx next telemetry disable` once.

## Making a change

1. Read the [standards](.ai/specs/engineering-standards.md) and the [architecture](docs/architecture.md). Dues rules belong in `packages/core` ([ADR-0002](docs/adr/0002-core-boundary.md)).
2. Create a branch from `develop`: `feat/…`, `fix/…` or `docs/…`.
3. Write tests with your change. Never use real people's data in tests, screenshots or issues.
4. Run `npm run check` before pushing.
5. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`).
6. Open a small, focused pull request that explains the behaviour change. **Give it a Conventional Commit title**, such as `feat(core): add dues ledger`, at most 72 characters. Target `develop`. Pull requests are squash-merged, so the title becomes the commit message on `develop`, and CI checks it. `main` holds released code only. The full rules are in the [standards](.ai/specs/engineering-standards.md#workflow).

## Adding a dependency

Explain in the pull request why the platform or a few lines of our own code are not enough. Licences must be MIT, Apache-2.0, BSD, ISC or MPL-2.0. Pin the exact version.

## Reporting security issues

Please do not open a public issue. Use GitHub's private vulnerability reporting on this repository.
