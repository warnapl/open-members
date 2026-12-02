# Demo: someone sets up the app and runs the Klub Gumowej Kaczki demo end to end

> ⚠️ Superseded by `.ai/specs/2026-11-30-settlement-suggest-and-next.md` (2026-11-30) — sections: Delta › „The demo scene works end to end” and „Further Transfers fit the seeded dues”, in part (the Operator adds the Members by hand; D53). Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-28-access-operator-without-membership.md
Extends: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md
Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: Demo seed contract, item 2 (the demo data), the line „All emails are on a reserved `.example` domain”
Supersedes: .ai/specs/implemented/2026-11-23-member-panel-details.md — sections: Data Model, the demo seed's „synthetic `.example` emails”
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md — sections: Resolved decisions › Q4 and Verification › E2E (`e2e/member-sees-history.spec.ts`): the journey's hand-typed 180 zł Transfer is replaced by the imported demo Transfer

Status: **Approved, 2026-11-28.** The owner answered Q1–Q4 in chat on 2026-11-28. Q5 was read from the Q1 answer. A fresh-context scope review the same day split the hosted-demo step into its own PR and corrected the import wording, the unit-test location and the E2E cleanup. The owner then approved the spec, including Q5 and D47, on 2026-11-28 (_"approve, go ahead"_).
Implemented: [#83](https://github.com/warnapl/open-members/pull/83). Moved to `implemented/` on 2026-12-01.
Story: [#25](https://github.com/warnapl/open-members/issues/25) `demo/self-host` · Epic [#9](https://github.com/warnapl/open-members/issues/9) · Depends on: [#17](https://github.com/warnapl/open-members/issues/17), [#18](https://github.com/warnapl/open-members/issues/18), [#69](https://github.com/warnapl/open-members/issues/69) (all closed, code at `b5cad8b5`)
Design authority: [product brief](../product-brief.md) (Scope › Self-hosting; Demo scenario; Decision 1; D19, D22, D25–D28, D30–D32, D35, D42, D44; new D47) · [ADR-0001](../../../docs/adr/0001-tech-stack.md) (the Cloudflare demo target; Distribution) · [engineering standards](../engineering-standards.md) (principle 5; Test placement: _"Operator imports CSV and settles; member sees updated history"_)

## 📝 TLDR

Someone who wants to try Open Members will follow one demo guide, locally or on the hosted Cloudflare demo, and find Klub Gumowej Kaczki with 64 fictional Members and a few years of settled dues. Signed in as Ola, the Operator who is not a Member, they import the club's demo bank export, settle its 240 zł Transfer as 120 zł for Ewa and 120 zł for Kuba with the rows the form offers, and then see that each of them sees only their own 120 zł. Five more Transfers in the file can be settled too. Today the seed has only Ewa, Kuba and Ola and an empty register, so the Operator has to make up a Transfer, and no test plays the scene. The change is the demo seed, one demo CSV file, one E2E journey, an optional seed step in the Cloudflare demo workflow, and the guides. No schema, route or app code changes.

## 📝 Resolved decisions (owner, 2026-11-28)

| #   | Decision                                                                                                                                                                                                                                                                                                                                       | Source it settles                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | **"Self-host" in this story means the existing paths:** the local setup and the [Cloudflare demo workflow](../../../.github/workflows/cloudflare-demo.yml), which is extended where the demo needs it. The Docker image and the self-hosting compose file of ADR-0001's Distribution row are not built here and stay as ADR-0001 records them. | #25 criterion 1; ADR-0001. Owner: _"we already have cloudflare-demo workflow, we can use this, extend if needed"_.             |
| Q2  | **The demo accounts stay on `@kaczuszki.club`** (D47, superseding D42's `.example` clause). The domain is not registered and need not be: it is a fun name for the demo, and the app sends no email.                                                                                                                                           | D42; #25 criterion 5; the run log of #81. Owner: _"a, domain is free, it's only fun name for the demo, don't need to buy it"_. |
| Q3  | **The 62 added Members are profiles without accounts, with start years from 2021 to 2026 and a settled history** that gives the members list a realistic mix: paid ranges, a gap, partly paid years and nothing paid. Ewa and Kuba keep nothing allocated.                                                                                     | D42 (_"Which of the added Members have accounts, Allocations or partly paid years is left to the story spec"_). Owner: _"b"_.  |
| Q4  | **The scene's Transfer comes from a fictional demo bank export** that the Operator imports (F3). The file also holds more Transfers to settle, a donation, and rows the import leaves out.                                                                                                                                                     | Brief Demo scenario; D27, D30–D32. Owner: _"c, we can import more transfers to settle"_.                                       |
| Q5  | **The hosted demo is seeded by its workflow** through a new opt-in input, using the same seed. This is the "extend if needed" of Q1: without it, seeding Neon needs a maintainer's machine with the Neon connection in `.env.local`. Read from the Q1 answer and confirmed by the owner with the approval.                                     | Q1; [Cloudflare guide](../../../docs/cloudflare-demo.md) (_"Prepare demo users with the local demo seed"_).                    |

## 📝 Problem Statement

The brief's MVP goal is _"a working, self-hostable MVP for one Organization, with the Klub Gumowej Kaczki demo"_. Its Scope says _"The release includes setup instructions, the register of one fictional Organization, and demo accounts"_ and _"The demo Organization has 60–70 fictional Members"_ (D42). The scene is how the product is shown: _"one Transfer of 240 zł is split into two Allocations of 120 zł, one for Ewa and one for Kuba … After Settlement, Ewa and Kuba each see only their own 120 zł"_, settled by Ola, who _"is not a Member"_ (D44). The whole MVP has about 40 hours, so the demo reuses what exists.

**What happens today** (code at `b5cad8b5`):

- **Setup.** The README and the [development guide](../../../docs/development.md) give five commands and a demo seed section. The README's feature list still calls the card, history, import, settlement and members list „planned”, though all have shipped. Sign-up is off (`disableSignUp: true`, [auth.ts:17](../../../apps/web/src/server/auth.ts)) and pinned by `member-signs-in.spec.ts` and `auth-routes.test.ts`.
- **Seed** ([demo-seed.ts](../../../apps/web/prisma/demo-seed.ts)). Opt-in through `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and `OPEN_MEMBERS_DEMO_PASSWORD`. Create-or-verify in one transaction, never changing an existing row, aborting with `seed.conflict: <key type>`. It creates the Organization, one Rate (120 zł from 2025; the earliest Rate also covers earlier years, [rate-schedule.ts](../../../packages/core/src/rate-schedule.ts)), Ewa (#1, from 2026-01-10) and Kuba (#2, from 2026-02-01) with accounts, and Ola as an Operator with no member profile. No Transfers.
- **The scene.** It can be played by typing a 240 zł Transfer by hand. The E2E journey [member-sees-history.spec.ts](../../../apps/web/e2e/member-sees-history.spec.ts) settles a typed 180 zł Transfer as Kuba 2026 and Ewa 2035 and leaves it settled. The standards' journey _"Operator imports CSV and settles"_ was left to #16 (transfer history spec, Q4), and #16 shipped without Playwright (import spec, Verification), so no E2E test imports a file.
- **Hosted demo.** The [Cloudflare guide](../../../docs/cloudflare-demo.md) seeds Neon by running the local seed with Neon's `.env.local` on a maintainer's machine. The workflow migrates and deploys but never seeds.

## 📝 Prior spec drift

- [Sign-in spec](2026-11-23-access-sign-in.md), Demo seed contract, item 2: _"All emails are on a reserved `.example` domain"_ and _"One Operator, #3, `operator`"_. The code uses `@kaczuszki.club` (changed in #81 at the owner's request) and Ola has no membership number ([demo-seed.ts](../../../apps/web/prisma/demo-seed.ts), `DEMO_MEMBERS`, `DEMO_OPERATOR`). The Operator part is the operator-without-membership spec's intended change (D44). The domain is intended too (Q2, D47); this spec supersedes the line.
- [Member details spec](2026-11-23-member-panel-details.md), Data Model: _"synthetic `.example` emails"_. Same code, same resolution.
- [D42 record](../research/decisions/d42-demo-seed-60-70-members.md): _"on the reserved `.example` domain"_. Superseded by D47.

## 📝 Proposed Solution

1. **A bigger demo seed under the same contract.** `runDemoSeed` creates the 62 added Members (#3–#64) next to Ewa and Kuba, with the same create-or-verify rules. When the register is empty it also writes the club's settled history: Transfers and their Allocations from 2021 to 2026. Each Settlement in it is computed by the core's `settleTransfer`, the function the settle screen's save uses, so the seed cannot write a Settlement the app would refuse.
2. **A demo bank export**, `apps/web/prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv`, in the one bank format the import reads (D19). It holds the scene's 240 zł Transfer, five more dues Transfers that fit the seeded history, a donation that is not dues, and three rows the import leaves out.
3. **One E2E journey for the scene**, which takes over `member-sees-history.spec.ts`: Ola imports the file, settles the 240 zł Transfer with the offered rows, Ewa and Kuba each see only their own 120 zł, and Ola deletes the Transfer again so the other journeys see an untouched Ewa and Kuba.
4. **The Cloudflare demo workflow can seed** the hosted demo database (Q5), behind its own input, after the migrations and before the deploy.
5. **One demo guide**, `docs/demo.md`, that walks the scene and the further Transfers, linked from the README, the development guide and the Cloudflare guide.

**Alternatives considered.**

- _Seed the Allocations as plain rows without the core._ Less code, but a data typo would give a year paid above its Rate or before the Member's start, which the app's own screens would then show. The core costs one call per Transfer.
- _Seed the scene's 240 zł Transfer unsettled (Q4 b)._ Simpler, but the demo would not show the import, and the owner chose the import.
- _Serve the demo CSV from the app_ (for example under `public/`). A hosted-demo visitor could download it from the app, but only `/`, `/healthz` and `/sign-in` may be public (AGENTS.md, Ownership and roles). The guide links the file in the repository instead.
- _Keep `member-sees-history.spec.ts` and add a second journey._ Both settle Kuba's 2026 on the one shared E2E database, so whichever ran second would get a different offer. One journey that restores its state is simpler than ordering files.
- _A first-run screen or a Docker image for self-hosters._ Out of scope (Q1).

## 📝 Delta

### Capability: demo

#### ADDED Requirement: The demo seed creates the fictional club

The system SHALL, when `npm run db:seed` runs with the opt-in on an empty database, create Klub Gumowej Kaczki with one Rate of 120 zł per year, 64 Members numbered #1–#64 with fictional names, of whom only Ewa (#1) and Kuba (#2) have accounts, and Ola as an Operator with no member profile. The three accounts SHALL use `@kaczuszki.club` addresses and the chosen demo password.

##### Scenario: A fresh demo database

- WHEN the seed runs on a migrated, empty database with `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and a demo password
- THEN it prints that 65 people were created and the history written, Ola lands on „Zaplecze” and the members list reads 64 Members on two pages, and Ewa and Kuba land on their Member panel with „brak opłaconej składki”

##### Scenario: A demo database from before this story

- WHEN the database holds the earlier seed's Ewa, Kuba and Ola and an empty register
- THEN the seed verifies the three, creates Members #3–#64, and writes the history

##### Scenario: Run again

- WHEN the seed runs a second time on the same database
- THEN it verifies every person, changes no row, and reports the history as skipped because the register is not empty

##### Scenario: A taken membership number

- WHEN #17 belongs to a profile whose name differs from the demo's #17
- THEN the seed stops with `seed.conflict: number` and writes nothing

#### ADDED Requirement: The demo seed writes a settled history into an empty register

The system SHALL, only when the demo Organization has no Transfers, write the demo history: settled Transfers dated 2021–2026 whose Allocations give the members list paid ranges, gaps, partly paid years and Members with nothing paid, and allocate nothing to Ewa or Kuba. When the register holds any Transfer, the seed SHALL write and check no history and say so.

##### Scenario: The members list after seeding

- WHEN an Operator opens the members list of a freshly seeded demo and reads its two pages
- THEN Lewandowski Marek (#0003) reads „Opłacone: 2021–2025”, Kamińska Zofia (#0004) reads „Opłacone: 2023–2025” and „Częściowo: 2026 (brakuje 60,00 zł)”, Zieliński Piotr (#0005) reads „Opłacone: 2022–2023, 2025”, and Nowak Ewa (#0001) reads „Opłacone: brak”

##### Scenario: A register already in use

- WHEN the demo was played and the register holds Transfers, and the seed runs again
- THEN the seed writes no Transfer and prints that the history was skipped and that a full demo needs a recreated database

#### ADDED Requirement: The demo bank export holds the scene and more Transfers to settle

The repository SHALL ship a fictional bank export of Klub Gumowej Kaczki for November 2026 that the import reads with no error. Its preview SHALL offer the scene's 240 zł Transfer and five more dues Transfers, and leave out the expense, fee and foreign-currency rows.

##### Scenario: Preview of the demo export

- WHEN Ola loads the demo export on „Importuj z pliku CSV” of a freshly seeded demo
- THEN the preview reads „Operacji w pliku: 10. Do wyboru: 7.” and „Pominięto 3 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2).”, and offers the 240 zł row from ANNA NOWAK, the five dues rows and the 50 zł donation, with none ticked

##### Scenario: Further Transfers fit the seeded dues

- WHEN Ola imports the five further dues rows and opens „Rozlicz” on each, adding the Member or Members named in its title
- THEN the offered rows settle each Transfer with nothing typed: Lewandowski 2026 – 120,00 zł; Kamińska 2026 – 60,00 zł; Zieliński 2024 – 120,00 zł, and his next owing year 2026 – 120,00 zł (offered by „Dodaj rok”); Kowalski 2026 and Kowalska 2026 – 120,00 zł each; Wiśniewski Tomasz 2027 – 120,00 zł

#### ADDED Requirement: The demo scene works end to end

The system SHALL let the demo Operator import the demo export, settle its 240 zł Transfer as 120 zł for Ewa's 2026 and 120 zł for Kuba's 2026 using the offered rows, after which Ewa and Kuba each see only their own 120 zł, and nothing of the whole Transfer.

##### Scenario: The scene

- WHEN Ola imports the 240 zł row, opens „Rozlicz”, adds Nowak Ewa (#0001) and Wiśniewski Kuba (#0002) and saves the offered rows
- THEN the register reads „Rozliczony” for it, the „Składka opłacona do” value on Kuba's card reads 31.12.2026, and each of Ewa's and Kuba's „Historia wpłat” has one row of 120,00 zł with „2026 – 120,00 zł”, and neither page shows 240,00 zł, the Sender or the title

## 📝 Architecture

```mermaid
flowchart LR
  subgraph seed["apps/web/prisma (changed)"]
    data["demo-data.ts (new): roster + history"]
    run["demo-seed.ts: runDemoSeed"]
  end
  core["@open-members/core (existing): settleTransfer, rateSchedule"]
  csv["prisma/demo/…-2026-11.csv (new)"]
  imp["features/transfers/import (existing)"]
  db[(PostgreSQL)]
  wf["cloudflare-demo.yml (changed): seed input"]
  e2e["e2e/member-sees-history.spec.ts (rewritten)"]
  data --> run --> core
  run --> db
  wf -- "npm run db:seed" --> run
  e2e -- "uploads" --> csv
  csv -. "read through the UI" .-> imp --> db
```

The seed is the only writer this story adds, and it stays outside the app: it imports the core, the generated Prisma client and, as today, `src/features/auth/password-policy`, but no `server-only` module, so the settle save and the import actions stay out of reach. The CSV reaches the database only through the existing import screen. Nothing in `src/` changes.

- **`apps/web/prisma/demo-data.ts` (new).** Static, deterministic data: the roster (number, first and last name, dues start date) and the history (per Transfer: date, amount, Sender, title, and the proposed rows by membership number). No randomness and no clock, so every run and every test sees the same club. Splitting it from `demo-seed.ts` keeps the logic file readable.
- **`runDemoSeed` (changed).** Steps, in its one transaction:
  1. Organization, Rate and the legacy check, as today.
  2. People: Ewa, Kuba and Ola as today; then #3–#64 as profiles with no account. A profile that exists is verified (same first and last name, same start date, no account); anything else is `seed.conflict: number`.
  3. History, only when `transfer.count({ organizationId }) === 0`: for each history Transfer in date order, build the Member dues from the Allocations computed so far and call `settleTransfer` with `lastYear = lastAllocatableYear(date)`. A failure is a programming error: the seed throws `seed.invalid_history: <code>` and the transaction rolls back. `settleTransfer` needs each Transfer's id, so the seed generates UUID v7 ids itself (as the schema's `uuid(7)` default would) and inserts Transfers and Allocations in batches with `createMany`, each Allocation with the Rate of its year, as the settle save writes it.
  4. The result gains `history: "created" | "skipped"` and the count of Transfers; `seed.ts` prints it, with the hint to recreate the database when skipped on a demo that has more people than Transfers.
  - The interactive transaction gets an explicit `timeout` of 60 s: about 200 Transfers over Neon's network can pass Prisma's 5 s default.
- **The demo export** is checked in under `apps/web/prisma/demo/`, next to the seed whose Members it names, not under `docs/`: a change to it must run the tests that read it, and `scripts/ci/change-scope.mjs` treats `docs/` changes as docs-only.
- **Cloudflare demo workflow (changed).** A `seed` boolean input (default off) adds one step after „Apply the committed migrations to Neon” and before „Deploy the Worker”, only when `inputs.deploy && inputs.seed`: `npm run db:seed` with `DATABASE_URL` from `secrets.DATABASE_URL_UNPOOLED`, `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and `OPEN_MEMBERS_DEMO_PASSWORD` from a new `aitl-demo` environment secret. An earlier step under the same condition checks `test -n` on the secret before „Apply the committed migrations to Neon”, so a missing secret stops the job before Neon changes. The seed runs on the runner with Node, not on the Worker.

**Downstream.** The Docker image and the self-hosting compose file (ADR-0001, Distribution) stay unbuilt; when they come, the demo guide gains a third path and the seed is unchanged.

## 📝 Data Model

No schema change and no migration. The seed writes rows into existing tables (`member_profiles`, `transfers`, `allocations`); no data-model graph is generated.

**The roster** (64 Members, #1–#64, all fictional; names in `demo-data.ts`). The anchors are named because the demo export, the guide and the tests use them:

| Who                                | Start     | Settled history                           | In the members list                                         | The demo export                             |
| ---------------------------------- | --------- | ----------------------------------------- | ----------------------------------------------------------- | ------------------------------------------- |
| #1 Ewa Nowak, #2 Kuba Wiśniewski   | 2026      | none                                      | „Opłacone: brak”                                            | the scene's 240 zł                          |
| #3 Marek Lewandowski               | 2021      | 2021–2025                                 | „Opłacone: 2021–2025”                                       | 120 zł for 2026                             |
| #4 Zofia Kamińska                  | 2023      | 2023–2025, and 60 zł of 2026              | „Opłacone: 2023–2025”, „Częściowo: 2026 (brakuje 60,00 zł)” | 60 zł, „wpłata 2 z 2”                       |
| #5 Piotr Zieliński                 | 2022      | 2022–2023, 2025 (2024 never paid)         | „Opłacone: 2022–2023, 2025”                                 | 240 zł: 2024 offered first (R04), then 2026 |
| #6 Jan Kowalski, #7 Maria Kowalska | 2024      | 2024–2025, one Transfer per year for both | „Opłacone: 2024–2025”                                       | 240 zł for both, 2026                       |
| #8 Tomasz Wiśniewski               | 2021      | 2021–2026                                 | „Opłacone: 2021–2026”                                       | 120 zł for 2027, in advance (R05)           |
| #9–#64 (56 Members)                | 2021–2026 | by group, below                           |                                                             | —                                           |

The 56 others: 24 paid through 2025 (owing 2026, the renewal season), 14 paid through 2026, 2 paid through 2027 in advance, 2 with a gap, 3 with 2026 partly paid, 2 paid through 2024, 2 who started in 2024 and paid nothing, and 7 who joined in 2026 and paid nothing. With Ewa and Kuba, 11 of 64 have nothing paid.

**The history.** Mostly one 120 zł Transfer per Member per year, dated January to March of that year, Sender the payer's name in capitals (D22: the name only), title like „Składka 2023 M. Lewandowski”. A few are shared or multi-year, so Member histories show splits: one Transfer for a couple each year (#6, #7), and 240 zł in 2026 for 2026 and 2027 for the two paid in advance. About 200 Transfers, which pages the register (50 per page).

**The demo export**, `wyciag-klub-gumowej-kaczki-2026-11.csv`: UTF-8, `,`-separated, three account lines before the header, the five D19 columns among others, as `tests/fixtures/bank-exports/operations-12.csv`. Account numbers are all-zero placeholders. Rows, newest first:

| Date       | Dane kontrahenta (Sender before the first `\|`) | Tytuł operacji                           | Kwota  | Waluta | In the preview                         |
| ---------- | ----------------------------------------------- | ---------------------------------------- | ------ | ------ | -------------------------------------- |
| 2026-11-24 | ANNA NOWAK                                      | Składka 2026 Ewa Nowak i Kuba Wiśniewski | 240,00 | PLN    | offered: the scene                     |
| 2026-11-23 | MAREK LEWANDOWSKI                               | Składka 2026 M. Lewandowski              | 120,00 | PLN    | offered                                |
| 2026-11-21 | ZOFIA KAMIŃSKA                                  | Składka 2026 Z. Kamińska, wpłata 2 z 2   | 60,00  | PLN    | offered                                |
| 2026-11-19 | PIOTR ZIELIŃSKI                                 | Składki zaległe P. Zieliński             | 240,00 | PLN    | offered                                |
| 2026-11-17 | JAN KOWALSKI                                    | Składka 2026 Jan i Maria Kowalscy        | 240,00 | PLN    | offered                                |
| 2026-11-12 | TOMASZ WIŚNIEWSKI                               | Składka 2027 T. Wiśniewski               | 120,00 | PLN    | offered                                |
| 2026-11-10 | FUNDACJA KACZY STAW                             | Darowizna na działalność statutową       | 50,00  | PLN    | offered; not dues, left out (D25, D26) |
| 2026-11-08 | SKLEP PAPIERNICZY                               | Zakup kopert                             | -89,99 | PLN    | left out (D30)                         |
| 2026-11-05 | BANK FIKCYJNY                                   | Opłata za prowadzenie rachunku           | -15,00 | PLN    | left out (D30)                         |
| 2026-11-03 | HANS MUSTERMANN                                 | Mitgliedsbeitrag                         | 30,00  | EUR    | left out (D31)                         |

The dates are fixed in 2026, and no screen the scene uses compares with today (members list E6; the offer and the card read only the ledger), so the scene plays the same in 2027.

**Personal data.** All of it fictional (engineering standards, principle 5). Addresses in the export's Sender column are fictional and are cut off by the import (D22). The seed prints counts and key types only, never a name, email or amount.

## 📝 API Contracts

No route, action or query changes. The seed's command-line contract changes as follows:

- **Output on success:** `Demo seed: <n> created, <m> already present; history <created (<t> Transfers) | skipped: the register is not empty>.` Exit 0.
- **New failure:** `seed.invalid_history: <settlement code>` (a broken `demo-data.ts`; nothing is written). Exit 1. `seed.conflict: number` also covers an added Member's number held by a different profile or by a profile with an account.
- **Environment:** unchanged (`OPEN_MEMBERS_ALLOW_DEMO_SEED`, `OPEN_MEMBERS_DEMO_PASSWORD`, `DATABASE_URL`). The `.env.example` and `demo-seed.ts` wording „never run it against a deployment” becomes „never on a deployment that holds real data; the Cloudflare demo, which holds synthetic data only (ADR-0001), is seeded by its workflow”.
- **Workflow:** input `seed` (boolean, default `false`, effective only with `deploy`); secret `OPEN_MEMBERS_DEMO_PASSWORD` in the `aitl-demo` environment. An empty secret stops the job before the migrations (E7), so neither Neon nor the Worker changes.

## 📝 UI/UX

No screen changes. The demo guide, `docs/demo.md`, in English like the other guides, with the Polish labels quoted as the app shows them:

1. **Who is who.** Ola (`skarbnik@kaczuszki.club`, Operator, not a Member), Ewa (`ewa@kaczuszki.club`, #1) and Kuba (`kuba@kaczuszki.club`, #2); the password is the one chosen for the seed (local) or the one the maintainer shares (hosted). 64 Members; only Ewa and Kuba can sign in.
2. **The scene.** Download the demo export (a link to the file on GitHub). Sign in as Ola → „Przelewy” → „Importuj z pliku CSV” → choose the file → tick the 240 zł row from ANNA NOWAK → import. On that row, „Rozlicz” → add Nowak Ewa (#0001), then Wiśniewski Kuba (#0002): each row shows 2026 and 120,00 zł → „Zapisz rozliczenie”. Sign out; sign in as Ewa → „Historia wpłat” shows her 120,00 zł only; then Kuba, whose card reads 31.12.2026.
3. **More Transfers to settle** (Q4): the five other dues rows, each with the Member to add and what the form offers (the Delta's „Further Transfers” scenario), including Zieliński's oldest unpaid year first and Wiśniewski Tomasz's advance payment; the donation and why it is not dues (D25, D26); importing the file twice marks the rows as possibly imported (D28).
4. **Look around.** „Członkowie” (two pages, the mixed paid years), the register's history back to 2021, deleting a settled Transfer and its preview.
5. **Reset.** Local: recreate the database, migrate, seed. Hosted: reset the Neon branch, then run the workflow with `deploy` and `seed`.

The development guide's demo section points to it and lists the new counts. The Cloudflare guide replaces „Prepare demo users with the local demo seed” with the `seed` input, the new secret and the reset. The README's feature list is brought up to what has shipped, and „Getting started” gains one line linking the demo guide.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                | What happens                                                                                                                                                                                                                                                                                             |
| --- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Seed on a demo database from before this story, register empty                      | Ewa, Kuba and Ola verified; #3–#64 and the history created.                                                                                                                                                                                                                                              |
| E2  | Seed on a demo that has been played (any Transfer)                                  | Missing Members are created; the history is skipped and the output says a full demo needs a recreated database. The members list then shows the new Members with „Opłacone: brak”. Accepted: the seed never changes or deletes rows.                                                                     |
| E3  | A demo database from before D44                                                     | `seed.conflict: legacy`, as today.                                                                                                                                                                                                                                                                       |
| E4  | An added Member's number held by another person or a profile with an account        | `seed.conflict: number`; nothing written.                                                                                                                                                                                                                                                                |
| E5  | `demo-data.ts` holds a Settlement the core refuses                                  | `seed.invalid_history: <code>`; nothing written. A unit test runs the same check (Step 1 adds `prisma/**/*.test.ts` to the web Vitest config), so this fails in `npm test` before anyone seeds.                                                                                                          |
| E6  | The transaction passes 60 s (a slow Neon connection)                                | Prisma rolls back; `seed.failed` with the error name; nothing written. Run it again.                                                                                                                                                                                                                     |
| E7  | The workflow's `seed` input without the password secret                             | An early step under `inputs.seed` checks the secret before „Apply the committed migrations to Neon”, so the job fails before touching Neon. The seed's own `seed.no_password` stays as a second guard.                                                                                                   |
| E8  | A hosted-demo visitor deletes or settles Transfers, or the scene was already played | The next visitor finds that state. The guide's reset recreates it. Rerunning the seed alone does not undo it (E2).                                                                                                                                                                                       |
| E9  | The scene's row is imported twice                                                   | The second preview marks it as possibly imported (D28); a second 240 zł Transfer is created only if ticked, and settling it for Ewa's 2026 then offers 2027.                                                                                                                                             |
| E10 | The visitor opens the export in a spreadsheet and saves it as `;`-separated         | The import refuses it with „To nie jest eksport operacji z banku w formacie CSV. …”, because the one bank format uses `,`. The guide says to load the downloaded file as is.                                                                                                                             |
| E11 | The journey fails between settling and deleting the 240 zł Transfer                 | The journey's `afterAll` removes the demo Transfer and its Allocations through `OPEN_MEMBERS_E2E_DATABASE_URL` when the „Usuń” step did not run, so `settle-transfer.spec.ts` (which runs after it, one worker, files in order) still sees Ewa owing 2026. Each run starts from a fresh database anyway. |
| E12 | Someone registers `kaczuszki.club`                                                  | Nothing reaches them from the app, which sends no email. Mail a person sends by hand to a demo address would reach them. Accepted by the owner (D47).                                                                                                                                                    |

## 📝 Risks & Impact Review

- **Seeding a public deployment (Q5).** The workflow puts accounts with a known password on a public URL. The data is synthetic (ADR-0001: _"The demo holds synthetic data only"_), and the password is a GitHub environment secret shared only by the maintainer. The worst case is a vandalised demo (E8), undone by the reset. The opt-in stays explicit twice (the input and the secret). This changes the seed's documented rule „never against a deployment”; the owner confirmed it with this spec (Q5).
- **E2E state.** The rewritten journey is the only E2E file that settles for Ewa or Kuba, and it removes the Settlement again, by „Usuń” and, if that step did not run, in `afterAll` (E11). `settle-transfer.spec.ts` asserts that no option reads „#0003”, to show Ola is not in the picker; with #3 a Member that line changes to the name check alone.
- **Seed size.** About 200 Transfers make `npm run db:seed`, the E2E global setup and `seed.int.test.ts` slower; the batched inserts keep it to a few seconds locally (to be measured in Phase 1).
- **Contracts.** No `BACKWARD_COMPATIBILITY.md` surface changes: no schema, route, action or environment variable. The seed's output line changes, and it is read only by people.
- **Reversibility.** Everything is code and data in the repository; reverting the PR restores the three-person seed. A database already seeded keeps its rows; recreate it.
- **Product calls, not rule violations.** D47 supersedes D42's domain clause; Q5 changes who may seed. Both are the owner's.

## 📝 Decisions in play

- **Relies on:** Decision 1 (Rate in configuration, no Rate screen); D19 (CSV columns); D22 (Sender name only); D25, D26 (an unmatched or non-dues Transfer); D27, D28, D30–D32 (the import); D35 (paged members list); D42 (60–70 Members; 64 is within it); D44 (Ola is not a Member); N02 (no member editing: the roster exists only through the seed and SQL).
- **Adds, approved by the owner with this spec:** **D47** — the demo accounts use `@kaczuszki.club`; supersedes the `.example` clause of D42's record. Recorded in [d47](../research/decisions/d47-demo-domain-kaczuszki-club.md) and the brief's Decisions table with this spec. Owner: Damian Tarnacki.
- **Confirmed with the approval:** Q5, seeding the hosted demo from its workflow.

## 📋 Phasing

Two PRs. Each phase leaves the app working and `npm run check` green.

- **PR 1**, `feat(demo): seed the full demo club and play the scene end to end (#25)`: Phases 1 and 2, which belong together because the demo export only fits the seeded history. It closes #25's criteria on the local setup.
- **PR 2**, `ci(demo): seed the hosted demo from its workflow (#25)`: Phase 3 (Q5, confirmed). It needs a maintainer run with the owner's credentials outside CI, so it does not hold PR 1 back.

- **Phase 1: the club.** Roster, history and the seed changes. Shippable alone: the demo has 64 Members and a history.
- **Phase 2: the scene.** The demo export, its integration test, the rewritten E2E journey and the guides.
- **Phase 3: the hosted demo** (Q5, PR 2). The workflow input and the Cloudflare guide.

## 📋 Implementation Plan

### Phase 1: the club

1. **Roster and history data.** Add `apps/web/prisma/demo-data.ts` with the 64-Member roster and the history (Data Model). Add `prisma/**/*.test.ts` to `include` in `apps/web/vitest.config.ts` (today only `src/**`), then unit test `apps/web/prisma/demo-data.test.ts`: 64 unique numbers #1–#64; Ewa and Kuba as today; no „zarząd” (the wording test already covers seed files); replaying the history through `settleTransfer` in date order succeeds for every Transfer; the resulting summaries of #1, #3, #4, #5 and #8 match the Data Model table; the group counts match. Check: `npm run check`, and that the new test file appears in its output.
2. **Seed the added Members.** In `runDemoSeed`, create or verify #3–#64 (no account; conflict `number`). Integration tests in `seed.int.test.ts`: fresh database → 64 profiles, 3 accounts; a database with only today's three → the rest created; a #17 with another name → `seed.conflict: number` and nothing written; a #17 linked to an account → `number`. Check: `npm run test:integration`.
3. **Seed the history.** Write the history only into an empty register, through `settleTransfer`, batched, with the 60 s timeout, and the new output line. Integration tests: fresh seed → the members list through `listMembers` reads as the Delta's „The members list after seeding”, and Ewa's `getOwnCard` has no paid-through date; second run → `history: skipped`, no new Transfer, no changed row (a table hash before and after); a register with one Transfer → history skipped, Members still created; an invalid history injected through a test-only parameter → `seed.invalid_history` and nothing written. Record the seed's local run time in the PR. Check: `npm run test:integration`.
4. **E2E stays green with the bigger club.** In `settle-transfer.spec.ts`, replace the „#0003” check with the „Zając Ola” check alone. Check: `npm run build && npm run test:e2e`.

### Phase 2: the scene

5. **The demo export.** Add `apps/web/prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv` (Data Model). Integration test `demo-export.int.test.ts`: on a freshly seeded demo, the import preview of the file matches the Delta's „Preview of the demo export”; importing the five further dues rows and building each settle form's offer matches „Further Transfers fit the seeded dues”. Check: `npm run test:integration`.
6. **The scene journey.** Rewrite `e2e/member-sees-history.spec.ts` as the demo scene: Ewa's history is empty; Ola imports the 240 zł row from the demo export (Playwright's `setInputFiles`), opens „Rozlicz”, adds Ewa and Kuba and saves the offered rows without typing; the register reads „Rozliczony”; Kuba's card reads 31.12.2026 and his history one 120,00 zł row with „2026 – 120,00 zł”; Ewa's the same; neither page shows 240,00 zł, ANNA NOWAK or the title; the existing id probes (`?memberId=`, `/me/payments/<id>`) stay; finally Ola deletes the Transfer through „Usuń” and the preview reads as the settlement capability's „The demo Transfer” scenario; an `afterAll` removes the Transfer through the E2E database URL if that step did not run (E11). In `settle-transfer.spec.ts`, Kuba's offer is 2026 again whatever order the files run in: replace the dynamic lookup and its comment (lines 87–88) with 2026. Update the header comments of `member-sees-card.spec.ts` and `settle-transfer.spec.ts` that name the old journey. Check: `npm run build && npm run test:e2e`.
7. **The guides.** Add `docs/demo.md` (UI/UX); update the demo section of `docs/development.md`, the README's features and „Getting started”, and the seed wording in `.env.example` and `demo-seed.ts`. Check: `npm run format:check`; follow the guide once on a recreated local database and record the result in the PR.

### Phase 3: the hosted demo (Q5)

8. **Workflow seed step.** Add the `seed` input, the early secret check and the seed step to `.github/workflows/cloudflare-demo.yml` (Architecture), and the reset and secret to `docs/cloudflare-demo.md`. The guide says that the seed never resets a password, so a new `OPEN_MEMBERS_DEMO_PASSWORD` takes effect only after a Neon reset. Check: `actionlint` if available, otherwise a review of the YAML; a maintainer run with `deploy` and `seed` on the demo environment, then the guide's scene on the hosted URL, recorded in the PR. The run itself needs the owner's credentials and is not part of CI.

### Wrap-up

9. **Archive the Delta** into `.ai/specs/capabilities/demo.md` (new), in the capability file shape, `Source: .ai/specs/implemented/2026-11-28-demo-self-host.md`.

**Done when (PR 1):** `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e` pass, and the guide was followed once locally. **PR 2:** `npm run check` passes and the maintainer's workflow run and the scene on the hosted URL are recorded.

**Follow-ups, not in this story:** the Docker image and self-hosting compose file of ADR-0001's Distribution row, as their own story under epic #9; #25's criterion 5 still says `.example` and should be updated to D47 by whoever files or edits the issue.
