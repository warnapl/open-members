# ADR-0005: Gitflow with `develop` as the integration branch

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** the "Trunk-based" rule in the engineering standards' Workflow section

## Context

Until 0.1.0 every pull request was squash-merged into `main`, so `main` held whatever was merged last. That suited the MVP, when nobody outside the project ran the app.

With 0.1.0 released on 2026-11-29, `main` is what self-hosters clone. The maintainer wants to collect finished work and release it when there is enough to ship, not on every merge. With one branch, unreleased work and released code can't be told apart.

## Decision

1. **`develop` is the integration branch and the repository's default branch.** Every feature, fix, docs and chore branch starts from `develop`. Its pull request targets `develop` and is squash-merged, so the PR title stays the Conventional Commit that lands there.
2. **`main` holds released code only.** It changes only through a release or a hotfix. Each release on `main` is tagged `vX.Y.Z`.
3. **A release is a pull request from `develop` to `main`, merged with a merge commit.** The maintainer decides when to release. Before the release PR, the version bump (`chore(release): set the version to X.Y.Z`) and the changelog entry land on `develop` as ordinary PRs. The release PR is titled `chore(release): X.Y.Z`, and that title becomes the merge commit's subject. The tag goes on the merge commit.
4. **A hotfix branches from `main`** (`hotfix/…`), is merged into `main` by PR and released as a patch. `main` is then merged back into `develop` by PR with a merge commit.
5. **Rulesets:** `develop` takes squash merges only, requires linear history and a PR. `main` takes merge commits (releases, back-merges) and squash merges (hotfixes), requires a PR and allows no force push or deletion.
6. Because `develop` is the default branch, the agent skills (`baseBranch` in `.ai/agentic.config.json`), Dependabot and `gh pr create` target it. A closing keyword such as `Fixes #12` closes the issue when its PR merges into `develop`.

## Consequences

- The repository's front page shows unreleased code. Self-hosters use the latest release tag (`git checkout v0.1.0`) or `main`.
- Squash-merging a release would make `main` and `develop` diverge, so release PRs must use a merge commit. Requiring linear history on `main` is dropped for the same reason.
- CI runs on pushes to both branches. (The hosted demo workflow, `cloudflare-demo.yml`, was run from `main` or a release tag. It was removed on 2026-12-20.)
- A merged migration is one merged into `develop`. It is never edited afterwards.
- Release branches (`release/x.y`) are not used: with one maintainer, `develop` is stabilised before the release PR.
