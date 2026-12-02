# 0.2.0 (2026-12-02)

## Highlights

This release focuses on improving the interface. Members and Operators now work in separate workspaces with their own navigation, and anyone with both roles can switch between them. Both workspaces offer a light, dark or system appearance. Settling Transfers takes fewer steps: the settle screen suggests Members from the Transfer's title and Sender, finds Members by name, and moves straight on to the next unsettled Transfer.

## ✨ Features

- ✨ Members and Operators get distinct workspaces, with a switch for dual-role accounts and a „Zaplecze” overview (fixes #86). (#97) _(@warnaa)_
- ✨ Operators search Members by name in the settle form, ignoring case and Polish letters. (#99) _(@warnaa)_
- ✨ Operators settle waiting Transfers one after another, oldest first, without returning to the register. (#100) _(@warnaa)_
- ✨ Members and Operators choose a light, dark or system appearance in both workspaces (fixes #101). (#104) _(@warnaa)_
- ✨ The settle screen suggests Members from a Transfer's title and Sender and fills in the form when the match is unambiguous (fixes #87). (#106) _(@warnaa)_

## 🔒 Security

- 🔒 Update `cross-spawn` to 7.1.2 to fix a command injection advisory (GHSA-ghv9-86vm-4v8m). (#105) _(@warnaa)_

## 🛠️ Improvements

- 🛠️ Bump `@types/node` from 24.19.2 to 26.6.6. (#93)
- 🛠️ Bump `@testcontainers/postgresql` from 12.2.1 to 12.2.2. (#94)
- 🛠️ Bump `wrangler` from 4.164.0 to 4.166.0. (#95)
- 🛠️ Move specs whose work has all merged to `.ai/specs/implemented/`. (#102) _(@warnaa)_
- 🛠️ Patch `ws` and `terser` for new advisories, and flag stale npm overrides. (#108) _(@warnaa)_

## 📝 Specs & Documentation

- 📝 Adopt gitflow: `develop` integrates new work and `main` holds released code only. (#90) _(@warnaa)_
- 📝 Record the approved application layout spec. (#91) _(@warnaa)_
- 📝 Record in the product brief that the MVP shipped as 0.1.0, and what comes next. (#92) _(@warnaa)_
- 📝 Add the settle workbench spec: Member search, settling in order and suggestions. (#98) _(@warnaa)_
- 📝 Add the appearance switch story spec. (#103) _(@warnaa)_
- 📝 Refresh the README features and screenshots for the new workspaces. (#109) _(@warnaa)_

## 👥 Contributors

- @warnaa

---

# 0.1.0 (2026-11-29)

## Highlights

The first release delivers the MVP, so you can try out the core dues rules and the first flows in the app. Operators work in „Zaplecze”: they add Transfers by hand or import them from a bank CSV export, settle them across Members and dues years, and correct or delete them. Members see their own details, member card and Transfer history. A seeded demo club shows these flows end to end. This is an early 0.x release, so the app may still change in breaking ways before 1.0.0.

## ✨ Features

- ✨ Scaffold the TypeScript monorepo with a runnable Next.js app, a PostgreSQL development database and the founding ADRs. (#1) _(@warnaa)_
- ✨ Set up shadcn/ui and the design tokens the forms use (fixes #30). (#32) _(@warnaa)_
- ✨ Members and Operators sign in with email and password and land on their panels (fixes #11, #12). (#34) _(@warnaa)_
- ✨ Block coding agents from reading the local `.env` with a pre-tool hook for Claude Code and Codex. (#38) _(@warnaa)_
- ✨ A Member sees their own details, read only (fixes #14). (#43) _(@warnaa)_
- ✨ Operators add Transfers by hand and see them in the register (fixes #15). (#44) _(@warnaa)_
- ✨ Add the dues ledger and settlement rules to the core: dues years, Rates and paid-through dates (fixes #20). (#51) _(@warnaa)_
- ✨ Operators settle a Transfer across Members and dues years (fixes #17, #23). (#54) _(@warnaa)_
- ✨ Operators correct and delete Transfers in the register (fixes #19). (#59) _(@warnaa)_
- ✨ A Member sees their member card on the Member panel home (fixes #21). (#60) _(@warnaa)_
- ✨ Deploy a demo to Cloudflare Workers, connected to the Neon database through Hyperdrive. (#61) _(@warnaa)_
- ✨ A Member sees their own Transfer history (fixes #18). (#63) _(@warnaa)_
- ✨ Operators list Members with the dues years each has paid (fixes #22). (#64) _(@warnaa)_
- ✨ Operators import Transfers from a bank CSV export (fixes #16). (#65) _(@warnaa)_
- ✨ The Operator panel is now „Zaplecze” at `/backoffice` (fixes #66). (#73) _(@warnaa)_
- ✨ Member-facing copy no longer names a board (fixes #67). (#76) _(@warnaa)_
- ✨ Each person lands on the panel of their highest role after signing in (fixes #68). (#77) _(@warnaa)_
- ✨ Settling a Transfer offers the oldest unpaid dues year first (fixes #24). (#78) _(@warnaa)_
- ✨ An Operator without a member profile can work in „Zaplecze” (fixes #69, #70). (#81) _(@warnaa)_
- ✨ The demo seed creates a full club of 64 Members and 180 settled Transfers, and an E2E test plays the demo scene end to end. (#83) _(@warnaa)_

## 🔒 Security

- 🔒 Enforce Operator-only access on the server for every Operator page and action (fixes #13). (#36) _(@warnaa)_

## 🐛 Fixes

- 🔧 Fix the Cloudflare demo deploy failing on a missing local Hyperdrive connection string. (#62) _(@warnaa)_
- 🐛 Fix the flaky demo-scene E2E journey that matched a hidden import-preview row. (#85) _(@warnaa)_

## 🛠️ Improvements

- 🛠️ Add integration tests on PostgreSQL with Testcontainers. (#33) _(@warnaa)_
- 🛠️ Add Playwright and the sign-in smoke E2E journey. (#55) _(@warnaa)_

## 📝 Specs & Documentation

- 📝 Configure the agent PR pipeline: validation gate, labels and browser QA. (#3) _(@warnaa)_
- 📝 Add discovery gates, brief decisions and the MVP backlog. (#26) _(@warnaa)_
- 📝 Add the sign-in story spec. (#28) _(@warnaa)_
- 📝 Add the Operator-only access story spec. (#29) _(@warnaa)_
- 📝 Add the member details story spec. (#31) _(@warnaa)_
- 📝 Add key flow F1 and the add-transfer story spec. (#37) _(@warnaa)_
- 📝 Split the agent notes into root and module `AGENTS.md` files. (#39) _(@warnaa)_
- 📝 Add Operator key flows F2–F5 and a standard brief layout. (#40) _(@warnaa)_
- 📝 Add the F1, F3 and F5 discovery prototypes and brief decisions D29–D36. (#41) _(@warnaa)_
- 📝 Record the prompt injection test results. (#42) _(@warnaa)_
- 📝 Add the CSV import story spec. (#46) _(@warnaa)_
- 📝 Add the settle transfer story spec. (#47) _(@warnaa)_
- 📝 Add the edit transfer story spec. (#48) _(@warnaa)_
- 📝 Add the member card story spec. (#49) _(@warnaa)_
- 📝 Add the transfer history story spec. (#50) _(@warnaa)_
- 📝 Approve revision 2 of the CSV import story spec. (#52) _(@warnaa)_
- 📝 Add the dues ledger to the glossary. (#53) _(@warnaa)_
- 📝 Refresh the README. (#56) _(@warnaa)_
- 📝 Add the members list story spec. (#57) _(@warnaa)_
- 📝 Add the oldest-year-first story spec. (#58) _(@warnaa)_
- 📝 Record in the brief that an Operator need not be a Member, with „Zaplecze” and the landing page. (#71) _(@warnaa)_
- 📝 Add the „Zaplecze” story spec. (#72) _(@warnaa)_
- 📝 Add the neutral wording story spec. (#74) _(@warnaa)_
- 📝 Add the access landing story spec. (#75) _(@warnaa)_
- 📝 Add the Operator without membership story spec. (#79) _(@warnaa)_
- 📝 Revise the Operator without membership story spec. (#80) _(@warnaa)_
- 📝 Add the demo self-host story spec. (#82) _(@warnaa)_
- 📝 Add screenshots of the main features to the README. (#84) _(@warnaa)_

## 🚀 CI/CD & Infrastructure

- 🚀 Skip the PR title length limit for Dependabot. (#4) _(@warnaa)_
- 🚀 Skip CI on draft PRs, run only the format check on docs-only PRs, and audit production dependencies. (#27) _(@warnaa)_

## 👥 Contributors

- @warnaa
