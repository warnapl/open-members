# Club setup: someone sets up a fresh install from the command line and signs in as its first Operator

Extends: .ai/specs/implemented/2026-11-23-access-sign-in.md
Extends: .ai/specs/implemented/2026-11-28-access-operator-without-membership.md

Status: **Approved, 2026-12-08.** The owner answered Q1–Q6 in chat on 2026-12-08, defined "complex" (Unicode lowercase and uppercase letters count; a special character is a typical ASCII symbol), and approved the spec after two fresh-context reviews whose findings are applied (_"approve, open PR"_).

Issues: #123

Story: [#123](https://github.com/warnapl/open-members/issues/123) `club-setup/first-install` · Epic [#120](https://github.com/warnapl/open-members/issues/120) · Depends on: none
Design authority: [product brief](product-brief.md) (Scope › S2; Key flows › F6 step 1; D37, D55, D57, D58, D59, D62) · [engineering standards](engineering-standards.md) (Configuration; Input validation; Data and migrations; Security and privacy)

## 📝 TLDR

Whoever installs Open Members for a real club has no way today to create the club's Organization, its Rate or its first Operator: all three come only from the demo seed, which a real install must never run. After this change, `npm run setup` takes the Organization's name, currency and monthly Rate and the first Operator's name, email and password, as parameters or at prompts, writes them in one transaction under the slug in `OPEN_MEMBERS_ORG_SLUG`, and refuses on any database that already holds an Organization or an account. The Operator then signs in to „Zaplecze” as an Operator who is not a Member (D37, D57).

## 📝 Resolved decisions (owner, 2026-12-08)

- **Q1. How the command takes its answers:** both. Each answer can be given as a command-line parameter or typed at the prompt; the command asks only for what the parameters left out.
- **Q2. The Operator's name:** the command asks for first and last name. The account stores them as `users.name`, „{first} {last}”, the way the demo seed does. The email is the sign-in, stored trimmed and lowercased, never verified (the app sends no email, D62).
- **Q3. The password:** at least 16 characters and complex, at most 128 (`MAX_SIGN_IN_PASSWORD_LENGTH`). "Complex" means at least one lowercase letter, one uppercase letter (Polish letters such as „ą” and „Ą” count), one digit and one typical special character, as defined under Proposed Solution › Password policy (the owner's reading, 2026-12-08). The rule applies where a password is set (this command, then #124 and S5), never at sign-in.
- **Q4. Migrations:** setup does not run them. It stops when a migration in `apps/web/prisma/migrations` is not applied, telling the person to run `npm run db:migrate:deploy`.
- **Q5. When setup refuses:** when the database holds any Organization or any account, the demo club under another slug included. The refusal names only what it found, never a value.
- **Q6. The password is never a parameter.** It is typed at a prompt that does not echo it or, for scripts, read from stdin with `--password-stdin` (as `docker login` does). `npm run` prints the command it runs with its parameters, and the shell keeps it in its history, so a `--password` parameter would put the password on screen, in CI logs and in the process list.

Not raised as a question: the story is one deployable capability. `npm run reset-password` (#124) is a separate story and ships on its own; it reuses this spec's password policy and hidden prompt.

## 📝 Problem Statement

A real club cannot run Open Members (D55). `getConfiguredOrganization` (`apps/web/src/server/org-context.ts`) stops every request with `org.not_configured` until a row with the configured slug exists, and the only code that creates one is the demo seed (`apps/web/prisma/demo-seed.ts`), which also creates 64 fictional Members, three accounts with one known password and 180 Transfers. Public sign-up is off (`disableSignUp: true` in `apps/web/src/server/auth.ts`), and no screen creates an Operator. Until this ships, F6 cannot start, and every later story under #120–#122 can only be tried on the demo club.

## 📝 Proposed Solution

`npm run setup` at the repository root runs a TypeScript entry in `apps/web/scripts/` with `jiti`, outside Next.js, the way `npm run db:seed` runs `prisma/seed.ts`, with its own Prisma client. The entry is thin; the logic lives in `apps/web/src/features/setup/` so the first-run screen that packaging brings (D57) can reuse it.

**Same database as the app.** Setup loads configuration exactly as the app does (`next.config.ts`, ADR-0001's Cloudflare demo amendment): variables already in the environment win, then the root `.env.local`, then `.env`. It connects with `DATABASE_URL`, the variable the app's `src/server/db.ts` uses, never `DATABASE_URL_UNPOOLED`, which only the Prisma CLI prefers; on Neon both name the same logical database, and with Compose only `DATABASE_URL` exists. So `db:migrate:deploy`, setup and sign-in reach one database. (The demo seed loads only `.env`; that is reported separately, not changed here.)

**Bootstrap privilege boundary.** Setup is the one entry point that acts before any Organization or account exists, so it has no `OrgContext` and no session. Its authority is shell access to the install plus the credentials in `DATABASE_URL`; it needs the same database privileges as the app (read `_prisma_migrations`, `organizations` and `users`; insert into the five tables below; `pg_advisory_xact_lock`), nothing more. Its global queries (whether any Organization or account exists) and its standalone Prisma client are recorded as scoped exceptions in the engineering standards' ownership and data rules; nothing else may use them. The docs say plainly that whoever can run commands on the install can set it up, which is why setup refuses once anything exists (Q5).

The command runs in a fixed order of stages, each with its own exit code, so `--help` and a wrong parameter never depend on the database:

| Stage                   | Refusal and exit code                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| 0. Parse the parameters | `--help` prints and exits 0; unknown parameter, or an invalid given value: `setup.invalid_input`, exit 2   |
| 1. Read the environment | `setup.invalid_environment`, exit 2; `.env.local` and `.env` are loaded only now                           |
| 2. Check the database   | `setup.database_unavailable`, `setup.not_migrated`, `setup.database_newer`, `setup.already_set_up`, exit 1 |
| 3. Collect the answers  | `setup.missing_input`, exit 2; Ctrl+C or Ctrl+D exits 130                                                  |
| 4. Confirm              | `setup.cancelled`, exit 1                                                                                  |
| 5. Write                | `setup.already_set_up` (lost a race) or `setup.failed`, exit 1                                             |

1. **Read the configuration.** `DATABASE_URL` and `OPEN_MEMBERS_ORG_SLUG`, validated with the same Zod schemas as `src/server/env.ts` (the slug schema is shared, see Architecture). `BETTER_AUTH_URL` is read only to print the sign-in address, when set. A problem names the variable, never its value.
2. **Check the database before asking anything** (fail fast, nothing typed in vain):
   - every migration directory in `apps/web/prisma/migrations` has a finished, not rolled-back row in `_prisma_migrations` (a rolled-back row beside a finished one for the same name counts as applied, as Prisma treats it), and the database has no applied migration the code does not know; otherwise `setup.not_migrated` or `setup.database_newer`. A database without the `_prisma_migrations` table (PostgreSQL `42P01`) is `setup.not_migrated`;
   - no row in `organizations` and none in `users`; otherwise `setup.already_set_up: organization` or `… account` (Q5).
3. **Collect the answers.** Parameters first; on an interactive terminal (stdin and stdout are both TTYs), a prompt for each missing one; otherwise every missing answer is an error that lists the missing parameters.

   | Answer                | Parameter          | Rule                                                                                                                                                          |
   | --------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Organization's name   | `--org-name`       | trimmed, 1–120 characters, no control characters; the schema #125 reuses for renaming                                                                         |
   | Currency              | `--currency`       | uppercased; accepted only from the core's currency table (`currencyFromCode`, today `PLN` only); the prompt offers `PLN` as the default                       |
   | Monthly Rate          | `--monthly-rate`   | parsed with `parseAmountText` and `toMinorUnits` (`src/features/money/amount.ts`): `10`, `10,50`, `10.50`; positive; twelve times it within `MAX_MINOR_UNITS` |
   | Operator's first name | `--first-name`     | trimmed, 1–100 characters, no control characters                                                                                                              |
   | Operator's last name  | `--last-name`      | same                                                                                                                                                          |
   | Operator's email      | `--email`          | trimmed, valid as in the sign-in form (`z.email`), at most 254 characters, stored lowercased                                                                  |
   | Password              | `--password-stdin` | a flag, not a value: the password is all of a piped or redirected stdin minus one trailing line break. Otherwise typed twice at a hidden prompt. Policy below |
   | Skip the confirmation | `--yes`            | flag                                                                                                                                                          |

   A refused typed answer is asked again with the reason; a refused parameter stops the command with exit code 2 before anything is written. `--password-stdin` refuses a terminal as stdin before reading anything (`setup.invalid_input: --password-stdin needs piped input`), so a password typed there can never be echoed; with it, stdin is not a terminal, so the command asks nothing and shows no confirmation, and every other answer must be a parameter. `--help` lists the parameters.

4. **Confirm.** On an interactive terminal, without `--yes`, the command shows what it will create (name, currency, the monthly Rate and twelve times it per year, the Operator's name and email; never the password) and asks `Create? [y/N]`. Anything but `y` or `yes` writes nothing.
5. **Write, in one transaction**, after hashing the password outside it with Better Auth's `hashPassword` (as the seed does):
   - take a transaction-level advisory lock for setup, then check the Q5 condition again, so two concurrent runs cannot both write;
   - the Organization: the slug from the environment, the name, the currency;
   - one `dues_rates` row: `valid_from` 1 January of the current year in Warsaw (`todayInWarsaw`), `amount_minor` twelve times the monthly Rate, the Organization's currency. The core's earliest step also covers every earlier year (`rateSchedule`), so every dues year has a Rate, as the acceptance criteria require. #126 adds and changes Rates from there (D58);
   - the account (`users`: a new UUID, „{first} {last}”, the lowercased email, `email_verified` false), its credential row (`accounts`: `provider_id` `credential`, `account_id` the user id, the hash), and one `organization_roles` row `operator`. No member profile (D37).
6. **Report.** Exit 0 with `Open Members is set up for "<slug>". Sign in at <BETTER_AUTH_URL>/sign-in.` (only `/sign-in` when the URL is unset). Errors print a code and a sentence of advice; a database error prints only its error name and code, never its message. The command's own output never contains the password, and contains the names or the email only in the interactive confirmation (and in the terminal's echo of what the person types). What npm and the shell do with parameters is outside the command's output; see Risks.

**Password policy.** `apps/web/src/features/auth/password-policy.ts` gains `MIN_NEW_PASSWORD_LENGTH = 16` and `newPasswordProblems(password)`, which returns every rule the password breaks (`too_short`, `too_long`, `no_lowercase`, `no_uppercase`, `no_digit`, `no_special`, `control_character`), so a prompt can list them at once.

- The minimum counts Unicode code points. The maximum counts `password.length` (UTF-16 units), exactly as the sign-in form's `max(128)` does, so a password setup accepts always passes sign-in, emoji included.
- A lowercase letter is any Unicode lowercase letter (`\p{Ll}`: `a–z`, „ą”, „ż”, „ó” …) and an uppercase letter any Unicode uppercase letter (`\p{Lu}`: `A–Z`, „Ą”, „Ż” …), counted on the text as entered; a digit is `0–9`; a special character is one of the 32 ASCII punctuation and symbol characters ``!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~`` (OWASP's list without the space). Other characters, such as a space, are allowed but count towards no class.
- Control characters (Unicode `Cc`, including line breaks and tabs) are refused, because `--password-stdin` could carry them and the browser's password field cannot type them.
- These checks run on the text as entered. Storing and checking the password follow Better Auth, which normalizes it to NFKC before hashing and before verifying (`@better-auth/utils/password`), so a „ą” typed as one character or as „a” with a combining ogonek signs in either way.
- Sign-in keeps accepting 1–128 characters: demo passwords and existing accounts are untouched.

**Hidden prompt.** A small helper in `src/features/setup/terminal.ts` reads a line in raw mode and echoes nothing (not even asterisks), handles backspace, and on Ctrl+C or Ctrl+D restores the terminal and exits with 130, having written nothing. No new dependency (engineering standards, Dependencies: prefer a few lines of our own code). #124 reuses it.

### Alternatives and prior art

- **Interactive prompts only, or params only.** The owner chose both (Q1).
- **A first-run web screen, or values from environment variables** were weighed and rejected in D57.
- **Gitea** (`gitea admin user create --admin --password …` or `--random-password`) and **Nextcloud** (`occ maintenance:install --admin-pass …`, or `--password-from-env`) accept the password as a parameter; Q6 rejects that here. **Discourse** (`rake admin:create`) prompts interactively and confirms, as step 4 does. **Mastodon** (`tootctl accounts create … --role Owner`) generates a password and prints it once. A generated password is not adopted: it would put a secret in output, which this command never does, and the owner chose a typed password with a policy (Q3).
- **Gitea's `--must-change-password`** is skipped: the app has no change-password screen, and D64 does not force a change.
- **Running the migrations from setup** was rejected (Q4); migrations on start come with packaging.

## 📝 Delta

### Capability: setup

#### ADDED Requirement: Setup creates the Organization, its Rate and the first Operator

The system SHALL, when `npm run setup` completes on a migrated, empty database, create exactly the Organization with the slug in `OPEN_MEMBERS_ORG_SLUG` and the given name and currency, one Rate of twelve times the given monthly Rate that applies to every dues year, and one account with the given name, email and password that holds the Operator role and no member profile, and nothing else.

##### Scenario: A fresh install

- WHEN someone runs `npm run setup` with `OPEN_MEMBERS_ORG_SLUG=klub-testowy` on a migrated, empty database and enters „Klub Testowy”, `PLN`, `10`, „Ola”, „Zając”, `Ola@Example.org` and a password that meets the policy, twice, and confirms
- THEN the command exits 0 and prints where to sign in; the Organization „Klub Testowy” exists with that slug and currency PLN; every dues year, earlier and later, has a Rate of 120 zł; and the database holds no member profile, Transfer or other account

##### Scenario: The first Operator signs in

- WHEN that person signs in with `ola@example.org` (in any letter case) and the password
- THEN they land on „Zaplecze” as an Operator who is not a Member: the navigation shows „Zaplecze”, „Członkowie” and „Przelewy” and sign-out, and no Member link („Mój panel”, „Historia wpłat”, „Moje dane”) or workspace switch

##### Scenario: All answers as parameters

- WHEN the command runs without a terminal, with every answer as a parameter and the password piped to `--password-stdin`
- THEN it creates the same rows without asking anything and without a confirmation

#### ADDED Requirement: Setup refuses a database in use

The system SHALL refuse, and change nothing, when the database already holds an Organization or an account, naming only which of the two it found.

##### Scenario: Run again

- WHEN `npm run setup` runs a second time on the same database
- THEN it stops with `setup.already_set_up: organization` before asking anything, exits 1, and every table is unchanged

##### Scenario: A demo database

- WHEN the database holds the demo club, under any slug
- THEN setup refuses the same way and writes nothing

##### Scenario: Two runs at once

- WHEN two runs reach the write at the same time
- THEN one creates the Organization and the other stops with `setup.already_set_up`, and exactly one Organization and one account exist

#### ADDED Requirement: Setup refuses a database that is not migrated

The system SHALL stop before asking anything, and change nothing, when a committed migration is not applied or the database has a migration the code does not know.

##### Scenario: A fresh database without migrations

- WHEN setup runs on a database where `npm run db:migrate:deploy` has not run
- THEN it stops with `setup.not_migrated`, tells the person to run `npm run db:migrate:deploy`, and exits 1

#### ADDED Requirement: Setup takes answers as parameters or at prompts, never the password as a parameter

The system SHALL take each answer from its parameter when given and otherwise ask for it at an interactive terminal, SHALL take the password only from a prompt that does not echo it or from stdin with `--password-stdin`, and SHALL stop with exit code 2 and change nothing when an answer is missing without a terminal or a parameter is invalid.

##### Scenario: Missing answers without a terminal

- WHEN setup runs without a terminal and without `--email` and `--password-stdin`
- THEN it stops with `setup.missing_input`, names `--email` and `--password-stdin`, exits 2, and writes nothing

##### Scenario: A password parameter

- WHEN setup runs with `--password secret`
- THEN it stops as for an unknown parameter and writes nothing

##### Scenario: A wrong typed answer

- WHEN someone types `10,505` as the monthly Rate at the prompt
- THEN the command says the amount has too many decimal places and asks again

#### ADDED Requirement: A password set from the command line meets the password policy

The system SHALL accept a new password only when it has at least 16 characters, is no longer than sign-in accepts (128), has at least one lowercase letter and one uppercase letter (Polish letters included), one digit and one ASCII special character (``!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~``), and no control character, and SHALL name every rule a refused password breaks.

##### Scenario: A short, simple password

- WHEN the person types `kaczka123` twice
- THEN the command says the password needs at least 16 characters, an uppercase letter and a special character, and asks again

##### Scenario: Two different entries

- WHEN the second entry differs from the first
- THEN the command says they differ and asks for both again

#### ADDED Requirement: Setup never shows the password

The system SHALL never print the password, not at the prompt, in the confirmation, in a message or in an error, and the command's own messages SHALL contain no name, email or amount outside the interactive confirmation. The terminal's echo of typed answers other than the password, and npm's banner of the parameters, are not the command's messages.

##### Scenario: Typing the password

- WHEN the person types the password at the prompt
- THEN no character of it appears in the output

##### Scenario: Declined confirmation

- WHEN the person answers anything but `y` or `yes` to `Create? [y/N]`
- THEN the command exits 1 with `setup.cancelled` and writes nothing

## 📝 Architecture

```mermaid
flowchart LR
  root["npm run setup (root, new)"] --> entry["apps/web/scripts/setup.ts (new, thin entry)"]
  entry --> cli["features/setup/cli.ts (new): args, prompts, confirmation"]
  cli --> input["features/setup/schemas.ts (new): answer rules"]
  cli --> term["features/setup/terminal.ts (new): hidden prompt"]
  cli --> run["features/setup/run-setup.ts (new): checks and the write"]
  input --> amount["features/money/amount.ts (existing)"]
  input --> policy["features/auth/password-policy.ts (extended)"]
  input --> core["@open-members/core currencyFromCode (existing)"]
  run --> pg[("PostgreSQL: organizations, dues_rates, users, accounts, organization_roles")]
  screen["first-run screen (planned, packaging)"] -.reuses.-> input
  screen -.reuses.-> run
```

Takeaway: one new feature area holds the rules and the write behind a thin command-line entry, so the planned first-run screen and #124 reuse them; nothing in the running app changes.

- **Primary module:** `apps/web/src/features/setup/`. `run-setup.ts` exports `checkSetupDatabase(db, migrationNames)` and `runSetup(db, input)`, which take the Prisma client as a parameter like `runDemoSeed`. Nothing in the area imports a `server-only` module, because those throw outside Next.js; from `src/server` it imports only `env-schemas.ts`. `cli.ts` exports `runSetupCli(io)` with every outside effect injected (argv, stdin, stdout, stderr, the two `isTTY` flags, the clock, and lazy factories for the environment, the client and the migration names), so unit tests drive it with in-memory streams and prove that `--help` and a refused parameter call no factory.
- **The entry** `apps/web/scripts/setup.ts` only wires the factories (load `.env.local` then `.env` without overriding set variables; build the Prisma client from `DATABASE_URL`; list the migration directories) and calls `runSetupCli`, which invokes them in stages 1 and 2, after the parameters are parsed; it then sets the exit code. Like `prisma/seed.ts`, it is an allowed exception to "import the Prisma client only from `src/server/db.ts`"; the engineering standards name both.
- **Scripts:** root `"setup": "npm run setup -w @open-members/web --"` (the trailing `--` forwards parameters; without it npm swallows them, as the standards warn for `db:migrate`), web `"setup": "jiti scripts/setup.ts"`. Argument parsing uses `node:util` `parseArgs` with `strict: true`, so an unknown parameter such as `--password` is refused.
- **Imports run under `jiti`,** which does not read the tsconfig `@/` alias. Everything the entry loads (`features/setup`, `features/organization/schemas.ts`, `features/auth/password-policy.ts`, `features/money/amount.ts`, `features/transfers/dates.ts`, `server/env-schemas.ts`) uses relative imports or `@open-members/core`, as the seed's imports do. The setup area imports `todayInWarsaw` from the transfers area's `dates.ts`, as the members list already does (`features/members/page-params.ts`).
- **Shared configuration schemas:** `OPEN_MEMBERS_ORG_SLUG`'s and `DATABASE_URL`'s Zod schemas move from `src/server/env.ts` into `src/server/env-schemas.ts`, a side-effect-free module with no `server-only` import (it holds rules, no secrets and no I/O). `env.ts` and the setup area both import it, so there is one rule. It is the one `src/server` module without `server-only`; the engineering standards record the exception, and its header comment says it must stay free of secrets and I/O.
- **Organization name schema:** `organizationNameSchema` in `src/features/organization/schemas.ts`, a new area #125 fills with its page and action.
- **Current consumers:** none in the app. `getConfiguredOrganization`, the guards and sign-in read the rows setup writes exactly as they read the seed's.
- **Dependencies on future work:** #124 reuses `terminal.ts`, the policy and the script shape; #125 reuses the name schema; #126 changes the Rate setup writes; packaging's first-run screen reuses `schemas.ts` and `run-setup.ts`.

## 📝 Data Model

No schema change and no migration. Setup writes existing tables only:

| Table                | Row                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `organizations`      | slug from the environment, name, currency                                                            |
| `dues_rates`         | `valid_from` 1 January of the current year, `amount_minor` 12 × monthly, the Organization's currency |
| `users`              | id (UUID), name „{first} {last}”, lowercased email, `email_verified` false                           |
| `accounts`           | `provider_id` `credential`, `account_id` = user id, Better Auth password hash                        |
| `organization_roles` | `operator`                                                                                           |

The existing CHECK constraints (`dues_rates_amount_minor_range`, `dues_rates_valid_from_first_of_year`, the currency formats) back the input rules. The monthly amount is not stored; #126 decides whether it should be.

**Sensitive data:** the Operator's name and email are personal data and the password a credential. The password exists only in memory until hashed; it never reaches argv, the environment, output or logs (Q6). The name and email appear only in the interactive confirmation the person who typed them sees, and are never logged.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                  | What the person sees                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | `OPEN_MEMBERS_ORG_SLUG` or `DATABASE_URL` missing or invalid                          | `setup.invalid_environment` naming the variable, exit 2, no connection made                                                                                                                  |
| E2  | The database is unreachable                                                           | `setup.database_unavailable` with the error's name and code, exit 1                                                                                                                          |
| E3  | Migrations missing, or the database is newer than the code                            | `setup.not_migrated` (run `npm run db:migrate:deploy`) or `setup.database_newer` (update the code), exit 1, before any question                                                              |
| E4  | An Organization or an account exists                                                  | `setup.already_set_up: organization` or `… account`, exit 1, before any question; checked again under the lock at write time                                                                 |
| E5  | A constraint refuses the write anyway (a race the lock does not cover, a broken rule) | the transaction rolls back; `setup.failed` with the error's name and code, exit 1; nothing is written                                                                                        |
| E6  | Git Bash (mintty) on Windows: Node sees no terminal                                   | the command behaves as without a terminal and lists the missing parameters; the docs say to use PowerShell or Windows Terminal, or pass every answer with `--password-stdin`                 |
| E7  | Ctrl+C or Ctrl+D at any prompt                                                        | the terminal's echo is restored, exit 130, nothing written                                                                                                                                   |
| E8  | `--password-stdin` with an empty stdin, or the password breaks the policy             | `setup.invalid_input: password` with the rules it breaks, exit 2                                                                                                                             |
| E9  | Run with `--password-stdin` but some answer missing, even on a terminal               | `setup.missing_input` listing the parameters, exit 2: stdin is taken by the password                                                                                                         |
| E10 | The Rate is entered per year by mistake (`120` meaning per year)                      | the confirmation shows both 120 zł per month and 1 440 zł per year; with `--yes` or without a terminal there is no confirmation, and #126 corrects the Rate in „Zaplecze”                    |
| E11 | Setup ran with the wrong slug                                                         | the app stops with `org.not_configured`. The fix is to set `OPEN_MEMBERS_ORG_SLUG` to the slug used; the slug is never editable (D59). Recreating the database is the only way to start over |
| E12 | The first Operator forgets the password                                               | `npm run reset-password` (#124). Until it ships, nothing in the app or the command line recovers it                                                                                          |

## 📝 Risks & Impact Review

- **Parameters are visible outside the command.** `npm run` prints the parameters in its banner, the shell keeps them in its history, and the process list shows them while setup runs, so the names and email given as `--first-name`, `--last-name` and `--email` can end up in a CI log. This is why the password is never a parameter (Q6). The docs give `npm run --silent setup -- …` as the form for scripts, which drops npm's banner; history and the process list remain the installer's own machine.
- **The first account is created outside Better Auth's sign-up.** Setup writes `users` and `accounts` itself, like the seed, so a Better Auth upgrade that changes the credential row's shape breaks it. The integration test signs in through `signInAction` with the created account, so such an upgrade fails CI rather than an install.
- **Composition rules in the policy.** NIST SP 800-63B rev. 4 advises against requiring character classes; the owner chose them (Q3). The rule lives in one function, so changing it later is one edit and its tests. Existing passwords are never re-checked.
- **`jiti` and `prisma` are dev dependencies.** Setup needs `npm install` with dev dependencies, as the seed does today. A production install that omits them cannot run setup; packaging decides how the image runs it (D57). Recorded, not solved here.
- **Hard to undo:** nothing setup writes can be removed from the app, and setup will not run again (Q5). Recreating the database is the documented way to start over, which the confirmation step and `--help` make unlikely to be needed.
- **No product decision is changed.** The design follows D37, D57, D58 and D59 and the answers above.

## 📝 Decisions in play

- D57: `npm run setup` creates the Organization and first Operator and refuses a second run; a first-run screen comes with packaging. Relied on.
- D37: the first Operator is not a Member. Relied on.
- D58: the Rate is entered per month and applied per year. Relied on; editing it is #126.
- D59: the currency and slug are set here and never edited in the app. Relied on.
- D62: no email is sent, so the email is not verified. Relied on.
- None superseded. Owner: Damian Tarnacki (product owner).

## 📋 Phasing

One phase, one implementation PR: the story is small, every step leaves the app working, and the command is useless until all of it is there. #124 follows on its own PR.

## 📋 Implementation Plan

### Phase 1: `npm run setup`

1. **Password policy.** Add `MIN_NEW_PASSWORD_LENGTH` and `newPasswordProblems` to `src/features/auth/password-policy.ts`. Check: a table-driven unit test (each rule alone, all together, „ą” counting as lowercase and „Ą” as uppercase, a space counting towards no class, each of the 32 special characters accepted, a tab and a line break refused, 128 UTF-16 units accepted, 129 refused, a password of 127 units ending in an emoji refused, and every accepted password also passing `signInInputSchema`); the sign-in tests stay green.
2. **Answer rules.** Add `src/features/organization/schemas.ts` (`organizationNameSchema`) and `src/features/setup/schemas.ts` (names, email lowercasing, currency through `currencyFromCode`, the monthly Rate to twelve times its minor units), and move the slug and database URL schemas into `src/server/env-schemas.ts`. Check: unit tests per rule, including `10,505`, `0`, an amount whose twelvefold exceeds `MAX_MINOR_UNITS`, `pln` → `PLN`, `EUR` refused; `src/server/env.test.ts` stays green unchanged.
3. **Database checks and the write.** Add `src/features/setup/run-setup.ts` with `checkSetupDatabase` and `runSetup`, the advisory lock and the second check. Check: `tests/integration/setup.int.test.ts` on the file's fresh migrated database: the exact rows and no others; `rateSchedule` gives 120 zł for a year before and after the current one; `signInAction` with the email in another letter case lands on `/backoffice`, and `requireOperator()` gives roles `["operator"]` and a null `memberId`; a second run refuses with every table unchanged (snapshot); an existing Organization under another slug refuses; an account alone refuses; two concurrent runs leave one Organization; a database without `_prisma_migrations` (a fresh `CREATE DATABASE` in the test container) gives `setup.not_migrated`; a pure unit test of the migration comparison (missing, unknown, rolled back, rolled back then finished).
4. **Hidden prompt and the command flow.** Add `src/features/setup/terminal.ts` and `cli.ts`. Check: unit tests with in-memory streams: the stage order (`--help` and an unknown parameter answer without an environment or database; missing answers answer exit 2 after the database check); "terminal" only when stdin and stdout are both TTYs; no password character in the output; Ctrl+C restores raw mode and writes nothing; parameters skip their prompts; without a terminal, missing answers list their parameters; `--password` refused as unknown; `--password-stdin` strips one trailing `\n` or `\r\n`, refuses a terminal as stdin before reading, and shows no prompt or confirmation; the configuration loader prefers set variables, then `.env.local`, then `.env` (temporary fixture files); a mismatch asks again; a declined confirmation calls no write; `--yes` skips it; the output on success holds no name, email or password.
5. **Entry and scripts.** Add `apps/web/scripts/setup.ts` and the two `setup` scripts. Check: `npm run setup -- --help` from the root prints the parameters (parameters reach the script), also with `DATABASE_URL` and `OPEN_MEMBERS_ORG_SLUG` set to invalid values (help needs no configuration); a manual run against a fresh local database, then sign-in in the browser as the new Operator; `npm run check` and `npm run build` pass.
6. **Docs.** `docs/hosting-options.md`: installs are set up with `npm run setup` from a shell until packaging brings a first-run screen (D57). `docs/development.md` and `README.md`: a "Set up a real install" section (migrate, then setup, the parameters, `npm run --silent` for scripts, the Git Bash note E6, recreate the database to start over). `.env.example`: the slug line says `npm run setup` or the demo seed creates the Organization. Engineering standards: the Commands row; the second Prisma client exception (Data and migrations); in Configuration, that the setup entry reads `DATABASE_URL` and `OPEN_MEMBERS_ORG_SLUG` itself with the shared schemas, loading `.env.local` then `.env` like the app; `env-schemas.ts` as the one `src/server` module without `server-only`; and in Server-side role and ownership checks, setup's bootstrap boundary (shell plus database credentials, global existence checks only, no `OrgContext`). The setup docs say whoever can run commands on the install can set it up. Check: `npm run format:check`.
7. **Archive the Delta** into `.ai/specs/capabilities/setup.md` (capability file shape, `Source:` this spec). Check: `npm run format:check`.

Done when `npm run check`, `npm run build` and `npm run test:integration` pass. No page or E2E journey changes, so `npm run test:e2e` is not required; the sign-in of the created account is covered by the integration test in step 3.
