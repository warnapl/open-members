# Capability: transfers

Operators record the incoming bank transfers that pay dues, correct or delete them, and see them in the Organization's Transfer register.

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

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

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

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

## Requirement: A failed save is reported without leaking data

The system SHALL report a failed save with a message that asks the Operator to check the register, and SHALL NOT put the Sender, the title, the input or the database's message in any log line or response.

### Scenario: The database refuses the insert

- WHEN the insert fails
- THEN the form shows „Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.”, and the log line holds only `transfer.save_failed`, the action name and the error's name and code

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

## Requirement: The register lists Transfers by page with their settlement state

The system SHALL list the Organization's Transfers by date, newest first, 50 per page, each with its Sender and marked in text as settled („Rozliczony”) when it has a saved Settlement or unsettled („Nierozliczony”) otherwise, with a „Rozlicz” link on unsettled rows only, a „Edytuj” link on unsettled rows only and a „Usuń” link on every row, SHALL show the number of unsettled Transfers above the list, SHALL offer „Dodaj przelew” and „Importuj z pliku CSV”, and SHALL show „Zaimportowano N …” when opened with `?imported=N` for N from 1 to 1000.

### Scenario: Second page

- WHEN the Organization has 51 Transfers and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the oldest Transfer only

### Scenario: Page out of range

- WHEN the Operator opens `/backoffice/transfers?page=99` or `?page=abc`
- THEN the last page or the first page is shown

### Scenario: Unsettled count

- WHEN the Organization has 3 Transfers and one has a saved Settlement
- THEN „Nierozliczone: 2” appears above the table

### Scenario: A saved, settled or corrected id from elsewhere

- WHEN the Operator of A opens `/backoffice/transfers?saved=`, `?settled=` or `?corrected=` with the id of a Transfer of Organization B, an unknown id or a malformed value
- THEN page 1 is shown with no notice and no marked row, and the response holds no data of B

### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the register shows „Nie ma jeszcze żadnych przelewów.”, a „Dodaj przelew” link and an „Importuj z pliku CSV” link, and no unsettled count

### Scenario: The import link

- WHEN the Organization has Transfers
- THEN „Importuj z pliku CSV” appears beside „Dodaj przelew” and opens `/backoffice/transfers/import`

### Scenario: New Transfers are unsettled

- WHEN a Transfer has just been added
- THEN the register labels it „Nierozliczony” and offers „Rozlicz”, „Edytuj” and „Usuń”

### Scenario: Settled Transfers offer deletion only

- WHEN a Transfer has a saved Settlement
- THEN its row reads „Rozliczony” and offers „Usuń”, with no „Rozlicz” or „Edytuj”

### Scenario: Rolled-back Settlement

- WHEN a Settlement of a Transfer fails and is rolled back
- THEN the register still labels it „Nierozliczony”

### Scenario: Deleted notice

- WHEN the Operator opens `/backoffice/transfers?deleted=1&page=2`
- THEN page 2 is shown with „Przelew został usunięty.” and no marked row; any other value of `deleted` shows no notice

### Scenario: Imported notice and plural forms

- WHEN the register opens with `?imported=1`, `?imported=4`, `?imported=5` or `?imported=22`
- THEN page 1 shows „Zaimportowano 1 przelew.”, „Zaimportowano 4 przelewy.”, „Zaimportowano 5 przelewów.” or „Zaimportowano 22 przelewy.”, with no marked row

### Scenario: A bad imported value

- WHEN the register opens with `?imported=0`, `?imported=abc`, `?imported=1001` or the parameter repeated
- THEN no import notice is shown

### Scenario: One notice at a time

- WHEN the register opens with `?imported=4&saved=<id of a Transfer of A>`, or with `?imported=4&deleted=1`
- THEN only „Zaimportowano 4 przelewy.” with no marked row, or only „Przelew został usunięty.”, is shown

Frozen by: `apps/web/tests/integration/list-transfers.int.test.ts` and `apps/web/src/features/transfers/components/transfer-register.test.tsx`

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md, modified by .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md, .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md, .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md and .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md

## Requirement: Only Operators add Transfers

The system SHALL refuse a Transfer from anyone who is not an Operator of the Organization, including a direct call to the action, and save nothing.

### Scenario: Member calls the action directly

- WHEN a Member replays the add request with their own session cookie
- THEN the response is `auth.forbidden` and the Transfers are unchanged

### Scenario: Member or anonymous user opens the pages

- WHEN a Member or an anonymous user opens `/backoffice/transfers` or `/backoffice/transfers/new`
- THEN they are sent to `/me` or `/sign-in`, and the response holds no Transfer

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md, modified by .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md

## Requirement: Adding a Transfer changes no Member's dues

The system SHALL save a new Transfer without any Allocation, so no Member's history or paid-through date changes until the Transfer is settled.

### Scenario: New Transfer

- WHEN the Operator saves a Transfer
- THEN exactly one new `transfers` row exists afterwards, and no other application table changes (sessions, verifications and the migration history are not compared)

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

## Requirement: An Operator corrects an unsettled Transfer

The system SHALL let an Operator change an unsettled Transfer's date, amount, Sender and title under the rules for adding a Transfer, keep its currency, and take the Operator to the register page that holds it, with a confirmation and the row marked.

### Scenario: Correct a typo

- WHEN the Operator opens „Edytuj” on an unsettled Transfer of 240,00 zł titled „Skladka 2026” and saves the title „Składka 2026”
- THEN the register shows „Przelew został zmieniony.”, the row reads „Składka 2026”, 240,00 zł, „Nierozliczony”, marked „Edytowany”, and nothing else changed

### Scenario: Invalid correction

- WHEN the Operator saves the amount `0` or a date after today
- THEN #15's message appears under that field, the typed values are kept, and the Transfer is unchanged

### Scenario: Stored currency kept

- WHEN a Transfer was saved in `PLN` and the Organization's currency has since changed
- THEN the correction parses the amount in `PLN` and the Transfer stays in `PLN`

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: A settled Transfer cannot be corrected

The system SHALL offer no correction of a settled Transfer, refuse one on the server, and change nothing.

### Scenario: Edit URL of a settled Transfer

- WHEN the Operator opens the edit URL of a settled Transfer
- THEN the page says „Rozliczonego przelewu nie można edytować. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.”, links to its deletion, and has no form

### Scenario: Settled while the form was open

- WHEN the Transfer is settled after the correction form loaded and the Operator saves
- THEN „Ten przelew został w międzyczasie rozliczony. …” is shown and nothing is written

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: An Operator deletes a Transfer after a confirmation

The system SHALL let an Operator delete any Transfer of the Organization from a confirmation page that shows the Transfer, remove it with no trace in the app, and take the Operator to the register page it was on, with a confirmation.

### Scenario: A Transfer that is not dues

- WHEN the register has 3 unsettled Transfers and the Operator deletes one that is a donation
- THEN the register shows „Przelew został usunięty.”, no longer lists it, and shows „Nierozliczone: 2”

### Scenario: A duplicate import

- WHEN two Transfers have the same date, amount, Sender and title and the Operator deletes one
- THEN the other stays, unchanged

### Scenario: Unsettled confirmation

- WHEN the Operator opens „Usuń” on an unsettled Transfer
- THEN the page shows its date, amount, Sender and title and „Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.”, and nothing is deleted until „Usuń przelew” is pressed

### Scenario: Cancel

- WHEN the Operator presses „Anuluj”
- THEN the register opens and the Transfer is unchanged

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: A correction or deletion is saved whole, against the state the Operator saw

The system SHALL apply each correction or deletion in one transaction, only if the Transfer still has the version the Operator's page showed, and otherwise write nothing.

### Scenario: Failure after the Allocations are deleted

- WHEN deleting a settled Transfer fails after its Allocations were removed and before the Transfer was
- THEN the Allocations and the Transfer are all still there, and „Nie udało się usunąć przelewu. …” is shown

### Scenario: Settled after the confirmation loaded

- WHEN the confirmation page showed an unsettled Transfer, another Operator then settled it, and the Operator presses „Usuń przelew”
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie.” is shown and nothing is deleted

### Scenario: Already deleted

- WHEN a second Operator deletes or corrects a Transfer deleted after their page loaded
- THEN „Nie ma takiego przelewu w rejestrze.” is shown and nothing is written

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: Only Operators correct or delete Transfers, within their Organization

The system SHALL refuse a correction or deletion from anyone who is not an Operator of the Organization, and answer another Organization's Transfer as a missing one.

### Scenario: Member calls the action

- WHEN a Member calls `deleteTransferAction` or `correctTransferAction` directly with their session
- THEN the result is `auth.forbidden` and no application table changes

### Scenario: Another Organization's Transfer

- WHEN the Operator of A opens the edit or delete page of a Transfer of B, or posts its id
- THEN the page is not found and the action returns `transfer.not_found`, as for an unknown id

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: An Operator previews a bank CSV export without saving

The system SHALL read an uploaded bank CSV export with the columns `Data księgowania`, `Kwota`, `Waluta`, `Dane kontrahenta` and `Tytuł operacji`, show each row that can become a Transfer with its date, amount, Sender and title, with no row ticked, and save nothing.

### Scenario: Export loaded

- WHEN the Operator loads a `,`-separated Windows-1250 export with three lines of account details before the header, 12 operations and the five columns in any order among others
- THEN the preview shows „Operacji w pliku: 12. Do wyboru: 8.”, the 8 offered rows in file order with none ticked, and the `transfers` table is unchanged

### Scenario: UTF-8 with a BOM and quoted commas

- WHEN the same export is UTF-8 with a BOM, with quoted titles that contain commas
- THEN the rows read the same as the Windows-1250 file

### Scenario: Another separator

- WHEN the Operator loads a `;`-separated export
- THEN the file is refused with „To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.” and nothing is saved, because the only bank format uses `,`

### Scenario: Select all

- WHEN the Operator presses „Zaznacz wszystkie (8)”, unticks one row, then presses it again
- THEN all 8 are ticked, then 7 with the control partly checked and „Zaznaczono: 7 z 8 (…)”, then all 8 again, including marked rows and a donation row

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: Only the Sender's name is kept from `Dane kontrahenta`

The system SHALL keep as the Sender only the text of `Dane kontrahenta` before its first `|`, and SHALL NOT show or save anything after it.

### Scenario: Name and address

- WHEN `Dane kontrahenta` is `ANNA WIŚNIEWSKA|UL. KACZA 1|00-001 WARSZAWA`
- THEN the preview and the saved Transfer show the Sender `ANNA WIŚNIEWSKA`, and the preview's response contains neither `UL. KACZA` nor `00-001`

### Scenario: Name only

- WHEN `Dane kontrahenta` is `FUNDACJA KACZY STAW`
- THEN the Sender is `FUNDACJA KACZY STAW`

### Scenario: No name before the separator

- WHEN `Dane kontrahenta` is `|UL. KACZA 1`
- THEN the row is not offered and counts as „bez nadawcy”

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: Rows that cannot become Transfers are left out and counted

The system SHALL NOT offer a row that is outgoing or zero, in another currency than the Organization's, dated after today in Europe/Warsaw, without a Sender or title, with a Sender or title over 140 characters, or unreadable, and SHALL state how many rows it left out, per reason.

### Scenario: Mixed export

- WHEN an export holds two outgoing payments, one row in EUR and one row with an empty title among 12 operations
- THEN 8 rows are offered and the preview says „Pominięto 4 operacje, których nie można zaimportować (przelewy wychodzące lub zerowe: 2; w walucie innej niż PLN: 1; bez tytułu: 1).”

### Scenario: A row breaking two rules

- WHEN a row is in EUR and has an empty title
- THEN it counts once, as „w walucie innej niż PLN”

### Scenario: Nothing offered

- WHEN every row of an export is outgoing
- THEN the preview shows the count and „Żadnej operacji z tego pliku nie można zaimportować.”, and nothing can be imported

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: Rows that match an existing Transfer are marked

The system SHALL mark a row whose date, amount, currency, title and Sender match a Transfer of the Organization, comparing the title and the Sender without regard to letter case, surrounding spaces or repeated spaces, and SHALL keep a marked row selectable.

### Scenario: Already imported

- WHEN the register holds 20.11.2026, 120,00 zł, „Anna Wiśniewska”, „Składka 2027 A. Wiśniewska” and the export holds `2026-11-20`, `120,00`, `PLN`, `ANNA WIŚNIEWSKA`, `Składka  2027 A. Wiśniewska`
- THEN the row says „Możliwy duplikat: taki przelew jest już w rejestrze.” and can be ticked and imported

### Scenario: Polish letters are compared as written

- WHEN the register holds the title „Składka 2026” and the export row's title is `skladka 2026`, all else equal
- THEN the row is not marked

### Scenario: Identical rows in one export

- WHEN an export holds two identical rows and the register holds no matching Transfer
- THEN neither row is marked

### Scenario: Another Organization's Transfer

- WHEN only Organization B holds a Transfer identical to a row, and the Operator of A loads the export
- THEN the row is not marked

### Scenario: A settled Transfer

- WHEN the matching Transfer in the register is settled
- THEN the row is marked the same way: the mark compares with every Transfer, settled or not

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: The Operator imports only the ticked rows

The system SHALL save each ticked row as one unsettled Transfer under the same rules as a Transfer typed by hand, save all ticked rows or none, save no unticked row, and take the Operator to the register with the number imported.

### Scenario: Partial import

- WHEN the Operator ticks 4 of 8 offered rows and presses „Importuj zaznaczone (4)”
- THEN exactly 4 new `transfers` rows exist in the Organization's currency, the register opens on page 1 with „Zaimportowano 4 przelewy.”, „Nierozliczone” has risen by 4, and no other application table changed

### Scenario: Nothing ticked

- WHEN the Operator presses import with no row ticked
- THEN „Zaznacz co najmniej jeden przelew do importu.” appears and nothing is saved

### Scenario: A tampered row

- WHEN a request to the import action holds one valid row and one with a date after today
- THEN the response is `transfer_import.rows_invalid` and no row is saved

### Scenario: The save fails

- WHEN the insert fails
- THEN the preview stays with its ticks, „Nie udało się zaimportować przelewów. Sprawdź w rejestrze, czy się nie zapisały, zanim spróbujesz ponownie.” appears, no row is saved, and the log line holds only the event, the action name, the error's name and code, and the row count

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: A file that is not a usable export is refused

The system SHALL refuse a file without the five columns, with none of them, with no operations, with more than 1000 operations or over 1 MB, say why under the file field, and save nothing.

### Scenario: Missing columns

- WHEN the header has `Data księgowania`, `Kwota` and `Waluta` only
- THEN „W pliku brakuje kolumn: Dane kontrahenta, Tytuł operacji. Sprawdź, czy to eksport operacji z banku.” appears

### Scenario: Not an export

- WHEN the Operator loads a PDF renamed to `.csv`
- THEN „To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.” appears

### Scenario: No operations

- WHEN the file has the header and no data line
- THEN „Plik nie zawiera żadnych operacji.” appears

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md

## Requirement: Only Operators import Transfers

The system SHALL refuse the import page and both import actions to anyone who is not an Operator of the Organization, including direct calls, without reading the file or saving anything.

### Scenario: Member calls the import directly

- WHEN a Member calls `importTransfersAction` or `previewTransferImportAction` with their own session
- THEN the result is `auth.forbidden` and the database is unchanged

### Scenario: Member opens the page

- WHEN a Member or an anonymous user opens `/backoffice/transfers/import`
- THEN they are sent to `/me` or `/sign-in`

Source: .ai/specs/implemented/2026-11-25-operator-panel-import-csv.md, modified by .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md
