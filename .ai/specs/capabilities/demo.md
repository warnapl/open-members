# Capability: demo

Someone trying Open Members finds the fictional Klub Gumowej Kaczki with its Members, settled history and demo bank export, and plays the demo scene end to end.

## Requirement: The demo seed creates the fictional club

The system SHALL, when `npm run db:seed` runs with the opt-in on an empty database, create Klub Gumowej Kaczki with one Rate of 120 zł per year, 64 Members numbered #1–#64 with fictional names, of whom only Ewa (#1) and Kuba (#2) have accounts, and Ola as an Operator with no member profile. The three accounts SHALL use `@kaczuszki.club` addresses and the chosen demo password.

### Scenario: A fresh demo database

- WHEN the seed runs on a migrated, empty database with `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and a demo password
- THEN it prints that 65 people were created and the history written, Ola lands on „Zaplecze” and the members list reads 64 Members on two pages, and Ewa and Kuba land on their Member panel with „brak opłaconej składki”

### Scenario: A demo database from before this story

- WHEN the database holds the earlier seed's Ewa, Kuba and Ola and an empty register
- THEN the seed verifies the three, creates Members #3–#64, and writes the history

### Scenario: Run again

- WHEN the seed runs a second time on the same database
- THEN it verifies every person, changes no row, and reports the history as skipped because the register is not empty

### Scenario: A taken membership number

- WHEN #17 belongs to a profile whose name differs from the demo's #17
- THEN the seed stops with `seed.conflict: number` and writes nothing

Source: .ai/specs/implemented/2026-11-28-demo-self-host.md

## Requirement: The demo seed writes a settled history into an empty register

The system SHALL, only when the demo Organization has no Transfers, write the demo history: settled Transfers dated 2021–2026 whose Allocations give the members list paid ranges, gaps, partly paid years and Members with nothing paid, and allocate nothing to Ewa or Kuba. When the register holds any Transfer, the seed SHALL write and check no history and say so.

### Scenario: The members list after seeding

- WHEN an Operator opens the members list of a freshly seeded demo and reads its two pages
- THEN Lewandowski Marek (#0003) reads „Opłacone: 2021–2025”, Kamińska Zofia (#0004) reads „Opłacone: 2023–2025” and „Częściowo: 2026 (brakuje 60,00 zł)”, Zieliński Piotr (#0005) reads „Opłacone: 2022–2023, 2025”, and Nowak Ewa (#0001) reads „Opłacone: brak”

### Scenario: A register already in use

- WHEN the demo was played and the register holds Transfers, and the seed runs again
- THEN the seed writes no Transfer and prints that the history was skipped and that a full demo needs a recreated database

Source: .ai/specs/implemented/2026-11-28-demo-self-host.md

## Requirement: The demo bank export holds the scene and more Transfers to settle

The repository SHALL ship a fictional bank export of Klub Gumowej Kaczki for November 2026 that the import reads with no error. Its preview SHALL offer the scene's 240 zł Transfer and five more dues Transfers, and leave out the expense, fee and foreign-currency rows.

### Scenario: Preview of the demo export

- WHEN Ola loads the demo export on „Importuj z pliku CSV” of a freshly seeded demo
- THEN the preview reads „Operacji w pliku: 10. Do wyboru: 7.” and „Pominięto 3 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2).”, and offers the 240 zł row from ANNA NOWAK, the five dues rows and the 50 zł donation, with none ticked

### Scenario: Further Transfers fit the seeded dues

- WHEN Ola imports the five further dues rows and opens „Rozlicz” on each, adding the Member or Members named in its title
- THEN the offered rows settle each Transfer with nothing typed: Lewandowski 2026 – 120,00 zł; Kamińska 2026 – 60,00 zł; Zieliński 2024 – 120,00 zł, and his next owing year 2026 – 120,00 zł (offered by „Dodaj rok”); Kowalski 2026 and Kowalska 2026 – 120,00 zł each; Wiśniewski Tomasz 2027 – 120,00 zł

Source: .ai/specs/implemented/2026-11-28-demo-self-host.md

## Requirement: The demo scene works end to end

The system SHALL let the demo Operator import the demo export, settle its 240 zł Transfer as 120 zł for Ewa's 2026 and 120 zł for Kuba's 2026 using the offered rows, after which Ewa and Kuba each see only their own 120 zł, and nothing of the whole Transfer.

### Scenario: The scene

- WHEN Ola imports the 240 zł row, opens „Rozlicz”, adds Nowak Ewa (#0001) and Wiśniewski Kuba (#0002) and saves the offered rows
- THEN the register reads „Rozliczony” for it, the „Składka opłacona do” value on Kuba's card reads 31.12.2026, and each of Ewa's and Kuba's „Historia wpłat” has one row of 120,00 zł with „2026 – 120,00 zł”, and neither page shows 240,00 zł, the Sender or the title

Source: .ai/specs/implemented/2026-11-28-demo-self-host.md
