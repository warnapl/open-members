# Capability: transfers

Operators record the incoming bank transfers that pay dues and see them in the Organization's Transfer register.

## Requirement: An Operator adds a Transfer by hand

The system SHALL let an Operator save a Transfer with a date, an amount in the Organization's currency, a Sender and a title, store the amount as integer minor units with that currency, then take the Operator to the Transfer register on the page that holds the new Transfer, with a confirmation and the row marked, listed as unsettled.

### Scenario: Valid Transfer

- WHEN the Operator saves the date 2026-11-20, the amount `240,00`, the Sender „Ewa Nowak” and the title „Składka 2027 Ewa i Kuba”
- THEN the register opens with „Przelew został zapisany.”, the row stores 24000 in `amount_minor` and `PLN` in `currency`, and the register lists 20.11.2026, 240,00 zł, „Ewa Nowak”, „Składka 2027 Ewa i Kuba” and „Nierozliczony”, marked „Nowy”

### Scenario: Amount formats

- WHEN the Operator saves the amount `120.5`, `120,5`, `120`, `1 234,50` or `0,01`
- THEN the Transfer is saved with 12 050, 12 050, 12 000, 123 450 or 1 minor units in `PLN`

### Scenario: Largest amount

- WHEN the Operator saves `90071992547409,91`
- THEN it is saved; `90071992547409,92` is refused with „Kwota jest za duża.”

### Scenario: Padded title

- WHEN the Operator saves a title of 140 characters with spaces before and after it
- THEN the Transfer is saved with the 140 characters only

### Scenario: Padded Sender

- WHEN the Operator saves a Sender of 140 characters with spaces before and after it
- THEN the Transfer is saved with the 140 characters only

### Scenario: Backdated Transfer is shown where it sits

- WHEN 50 Transfers dated in November exist and the Operator adds one dated in January
- THEN the register opens on page 2 of 2 with the notice and the January Transfer marked „Nowy”

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md

## Requirement: Invalid Transfer input is refused

The system SHALL refuse a Transfer with a missing, invalid or future date, an amount that is not a positive number, or an empty or too long Sender or title, show each reason next to its field, keep what the Operator typed, and save nothing.

### Scenario: Missing date

- WHEN the Operator saves without a date
- THEN „Podaj datę przelewu.” appears under the date field and no Transfer is saved

### Scenario: Future date

- WHEN the Operator saves a date after today in Europe/Warsaw
- THEN „Data przelewu nie może być późniejsza niż dzisiaj.” appears and no Transfer is saved

### Scenario: Amount not positive

- WHEN the Operator saves the amount `0`, `0,00` or `-5`
- THEN „Kwota musi być większa od zera.” appears under the amount field and no Transfer is saved

### Scenario: Amount not a number

- WHEN the Operator saves the amount `abc`, `120,50505` or `1 2,50`
- THEN „Podaj kwotę, np. 120 lub 120,50.” appears and no Transfer is saved

### Scenario: More decimals than the currency has

- WHEN the Organization's currency is `PLN` and the Operator saves the amount `120,505`
- THEN „Kwota ma za dużo miejsc po przecinku.” appears and no Transfer is saved

### Scenario: Empty title

- WHEN the Operator saves a title of only spaces
- THEN „Podaj tytuł przelewu.” appears and no Transfer is saved

### Scenario: Empty Sender

- WHEN the Operator saves without a Sender, or with a Sender of only spaces
- THEN „Podaj nadawcę przelewu.” appears under the Sender field and no Transfer is saved

### Scenario: Several rule errors at once

- WHEN the Operator saves a future date, the amount `0`, a Sender of only spaces and a title of only spaces
- THEN all four messages appear, each under its field

### Scenario: A malformed field comes first

- WHEN the Operator saves a future date, the amount `abc` and a title of only spaces
- THEN only the amount's format message appears; after correcting the amount, the date and title messages appear on the next save

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md

## Requirement: A failed save is reported without leaking data

The system SHALL report a failed save with a message that asks the Operator to check the register, and SHALL NOT put the Sender, the title, the input or the database's message in any log line or response.

### Scenario: The database refuses the insert

- WHEN the insert fails
- THEN the form shows „Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.”, and the log line holds only `transfer.save_failed`, the action name and the error's name and code

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md

## Requirement: The register lists Transfers by page with their settlement state

The system SHALL list the Organization's Transfers by date, newest first, 50 per page, each with its Sender and marked in text as settled („Rozliczony”) when it has a saved Settlement or unsettled („Nierozliczony”) otherwise, with a „Rozlicz” link on unsettled rows only, and SHALL show the number of unsettled Transfers above the list.

### Scenario: Second page

- WHEN the Organization has 51 Transfers and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the oldest Transfer only

### Scenario: Page out of range

- WHEN the Operator opens `/operator/transfers?page=99` or `?page=abc`
- THEN the last page or the first page is shown

### Scenario: Unsettled count

- WHEN the Organization has 3 Transfers and one has a saved Settlement
- THEN „Nierozliczone: 2” appears above the table

### Scenario: A saved or settled id from elsewhere

- WHEN the Operator of A opens `/operator/transfers?saved=` or `?settled=` with the id of a Transfer of Organization B, an unknown id or a malformed value
- THEN page 1 is shown with no notice and no marked row, and the response holds no data of B

### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the register shows „Nie ma jeszcze żadnych przelewów.” and a „Dodaj przelew” link, and no unsettled count

### Scenario: New Transfers are unsettled

- WHEN a Transfer has just been added
- THEN the register labels it „Nierozliczony” and offers „Rozlicz”

### Scenario: Settled Transfers offer no „Rozlicz”

- WHEN a Transfer has a saved Settlement
- THEN its row reads „Rozliczony” and has no „Rozlicz” link

### Scenario: Rolled-back Settlement

- WHEN a Settlement of a Transfer fails and is rolled back
- THEN the register still labels it „Nierozliczony”

Frozen by: `apps/web/tests/integration/list-transfers.int.test.ts` and `apps/web/src/features/transfers/components/transfer-register.test.tsx`

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md, modified by .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: Only Operators add Transfers

The system SHALL refuse a Transfer from anyone who is not an Operator of the Organization, including a direct call to the action, and save nothing.

### Scenario: Member calls the action directly

- WHEN a Member replays the add request with their own session cookie
- THEN the response is `auth.forbidden` and the Transfers are unchanged

### Scenario: Member or anonymous user opens the pages

- WHEN a Member or an anonymous user opens `/operator/transfers` or `/operator/transfers/new`
- THEN they are sent to `/me` or `/sign-in`, and the response holds no Transfer

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md

## Requirement: Adding a Transfer changes no Member's dues

The system SHALL save a new Transfer without any Allocation, so no Member's history or paid-through date changes until the Transfer is settled.

### Scenario: New Transfer

- WHEN the Operator saves a Transfer
- THEN exactly one new `transfers` row exists afterwards, and no other application table changes (sessions, verifications and the migration history are not compared)

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md
