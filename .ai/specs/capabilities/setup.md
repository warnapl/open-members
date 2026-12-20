# Capability: setup

Whoever installs Open Members for a real club creates its Organization, its Rate and its first Operator from the command line, once, on a migrated, empty database.

## Requirement: Setup creates the Organization, its Rate and the first Operator

The system SHALL, when `npm run setup` completes on a migrated, empty database, create exactly the Organization with the slug in `OPEN_MEMBERS_ORG_SLUG` and the given name and currency, one Rate of twelve times the given monthly Rate that applies to every dues year, and one account with the given name, email and password that holds the Operator role and no member profile, and nothing else.

### Scenario: A fresh install

- WHEN someone runs `npm run setup` with `OPEN_MEMBERS_ORG_SLUG=klub-testowy` on a migrated, empty database and enters „Klub Testowy”, `PLN`, `10`, „Ola”, „Zając”, `Ola@Example.org` and a password that meets the policy, twice, and confirms
- THEN the command exits 0 and prints where to sign in; the Organization „Klub Testowy” exists with that slug and currency PLN; every dues year, earlier and later, has a Rate of 120 zł; and the database holds no member profile, Transfer or other account

### Scenario: The first Operator signs in

- WHEN that person signs in with `ola@example.org` (in any letter case) and the password
- THEN they land on „Zaplecze” as an Operator who is not a Member: the navigation shows „Zaplecze”, „Członkowie” and „Przelewy” and sign-out, and no Member link („Mój panel”, „Historia wpłat”, „Moje dane”) or workspace switch

### Scenario: All answers as parameters

- WHEN the command runs without a terminal, with every answer as a parameter and the password piped to `--password-stdin`
- THEN it creates the same rows without asking anything and without a confirmation

Source: .ai/specs/2026-12-08-club-setup-first-install.md

## Requirement: Setup refuses a database in use

The system SHALL refuse, and change nothing, when the database already holds an Organization or an account, naming only which of the two it found.

### Scenario: Run again

- WHEN `npm run setup` runs a second time on the same database
- THEN it stops with `setup.already_set_up: organization` before asking anything, exits 1, and every table is unchanged

### Scenario: A demo database

- WHEN the database holds the demo club, under any slug
- THEN setup refuses the same way and writes nothing

### Scenario: Two runs at once

- WHEN two runs reach the write at the same time
- THEN one creates the Organization and the other stops with `setup.already_set_up`, and exactly one Organization and one account exist

Source: .ai/specs/2026-12-08-club-setup-first-install.md

## Requirement: Setup refuses a database that is not migrated

The system SHALL stop before asking anything, and change nothing, when a committed migration is not applied or the database has a migration the code does not know.

### Scenario: A fresh database without migrations

- WHEN setup runs on a database where `npm run db:migrate:deploy` has not run
- THEN it stops with `setup.not_migrated`, tells the person to run `npm run db:migrate:deploy`, and exits 1

Source: .ai/specs/2026-12-08-club-setup-first-install.md

## Requirement: Setup takes answers as parameters or at prompts, never the password as a parameter

The system SHALL take each answer from its parameter when given and otherwise ask for it at an interactive terminal, SHALL take the password only from a prompt that does not echo it or from stdin with `--password-stdin`, and SHALL stop with exit code 2 and change nothing when an answer is missing without a terminal or a parameter is invalid.

### Scenario: Missing answers without a terminal

- WHEN setup runs without a terminal and without `--email` and `--password-stdin`
- THEN it stops with `setup.missing_input`, names `--email` and `--password-stdin`, exits 2, and writes nothing

### Scenario: A password parameter

- WHEN setup runs with `--password secret`
- THEN it stops as for an unknown parameter and writes nothing

### Scenario: A wrong typed answer

- WHEN someone types `10,505` as the monthly Rate at the prompt
- THEN the command says the amount has too many decimal places and asks again

Source: .ai/specs/2026-12-08-club-setup-first-install.md

## Requirement: A password set from the command line meets the password policy

The system SHALL accept a new password only when it has at least 16 characters, is no longer than sign-in accepts (128), has at least one lowercase letter and one uppercase letter (Polish letters included), one digit and one ASCII special character (``!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~``), and no control character, and SHALL name every rule a refused password breaks.

### Scenario: A short, simple password

- WHEN the person types `kaczka123` twice
- THEN the command says the password needs at least 16 characters, an uppercase letter and a special character, and asks again

### Scenario: Two different entries

- WHEN the second entry differs from the first
- THEN the command says they differ and asks for both again

Source: .ai/specs/2026-12-08-club-setup-first-install.md

## Requirement: Setup never shows the password

The system SHALL never print the password, not at the prompt, in the confirmation, in a message or in an error, and the command's own messages SHALL contain no name, email or amount outside the interactive confirmation. The terminal's echo of typed answers other than the password, and npm's banner of the parameters, are not the command's messages.

### Scenario: Typing the password

- WHEN the person types the password at the prompt
- THEN no character of it appears in the output

### Scenario: Declined confirmation

- WHEN the person answers anything but `y` or `yes` to `Create? [y/N]`
- THEN the command exits 1 with `setup.cancelled` and writes nothing

Source: .ai/specs/2026-12-08-club-setup-first-install.md
