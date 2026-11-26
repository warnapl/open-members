# Capability: settlement

Operators settle a Transfer by splitting its whole amount into Allocations per Member and dues year; each Member's dues and paid-through date follow from those Allocations and the Organization's Rates by year.

## Requirement: An Operator settles a Transfer across Members and dues years

The system SHALL let an Operator split one unsettled Transfer's whole amount into Allocations, each for one Member of the Organization and one dues year, and save them as the Transfer's Settlement.

### Scenario: The demo scene

- WHEN the Rate is 120 zł, Ewa and Kuba start in 2026 with nothing allocated, and the Operator allocates a 240 zł Transfer as 120 zł to Ewa for 2026 and 120 zł to Kuba for 2026 and saves
- THEN the register shows „Przelew został rozliczony.”, the row reads „Rozliczony” and is marked „Właśnie rozliczony”, „Nierozliczone” is one lower, and both Members are paid through 31.12.2026

### Scenario: From the add form

- WHEN the Operator fills in the add form and presses „Zapisz i rozlicz”
- THEN the Transfer is saved unsettled and its settle screen opens with „Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.”

### Scenario: Settling later

- WHEN the Operator opens the settle screen and leaves through „Rozlicz później” or the browser
- THEN nothing is saved, the Transfer stays „Nierozliczony” and is still counted in „Nierozliczone”

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: The settle screen shows the Transfer and every Member

The system SHALL show the Transfer's date, amount, Sender and title, and a Member picker listing every Member of the Organization, with no search; each added Member shows their dues start date, paid-through date and the amount still due per year.

### Scenario: Picker

- WHEN the Organization has 3 Members and the Operator opens the settle screen
- THEN the picker lists those 3 as „Nazwisko Imię (#0000)”, sorted by last name, and no other Organization's Member

### Scenario: Partly paid year

- WHEN a Member has 60 zł allocated to 2026 at a Rate of 120 zł and is added
- THEN the year list shows „2026 (należne 60,00 zł)”, and a fully paid year is shown disabled as „(opłacony)”

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: A Settlement allocates exactly the Transfer's amount

The system SHALL refuse a Settlement whose Allocations do not add up to the Transfer's amount, or that has none, and save nothing.

### Scenario: Remainder

- WHEN 120 zł of a 240 zł Transfer is allocated and the Operator saves
- THEN „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.” is shown, the rows are kept, and the Transfer stays unsettled

### Scenario: Nothing allocated

- WHEN the Operator saves with no Member added
- THEN „Dodaj co najmniej jednego członka.” is shown and nothing is saved

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: An Allocation never exceeds what is still due for its year

The system SHALL keep each Allocation at most at what is still due for its Member and year; the settle form SHALL move an excess to the following years that still owe something, oldest first, and the server SHALL refuse any Allocation above what is due.

### Scenario: Excess moves on

- WHEN a Member owes 120 zł for 2026 and 120 zł for 2027 and the Operator types 240 zł for 2026
- THEN the 2026 row shows 120,00 zł, a 2027 row with 120,00 zł appears, and „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.” is announced

### Scenario: Paid year skipped

- WHEN 2027 is already fully paid and the Operator types 240 zł for 2026, which owes 120 zł
- THEN the excess goes to 2028, not 2027

### Scenario: Over the due on the server

- WHEN a request allocates 130 zł to a year that owes 120 zł
- THEN it is refused with „Kwota przekracza składkę należną za rok 2026 (należne: 120,00 zł).” and nothing is saved

### Scenario: Two Settlements race for one year

- WHEN two Settlements of different Transfers each allocate 120 zł to the same Member's unpaid 2026 at the same time
- THEN one is saved and the other is refused with `settlement.exceeds_due`, and 2026 holds 120 zł

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: The paid-through date moves only when a year is fully paid

The system SHALL compute a Member's paid-through date as the last day of the latest dues year, counted from the year of their dues start date, that is fully paid with no unpaid year before it.

### Scenario: Partial then top-up

- WHEN a Member paid through 31.12.2025 gets 60 zł for 2026, and later 60 zł for 2026 from another Transfer
- THEN the paid-through date stays 31.12.2025 after the first and becomes 31.12.2026 after the second

### Scenario: Skipped year covered later

- WHEN a Member paid through 2025 with nothing for 2026 is allocated 120 zł for 2026 from a January 2027 Transfer
- THEN they are paid through 31.12.2026

### Scenario: Year before the start

- WHEN a Member's dues start on 10.01.2026 and the Operator allocates to 2025
- THEN it is refused with „Składki tego członka są należne od roku 2026.”

### Scenario: Unpaid start year

- WHEN a Member's start year owes anything
- THEN they have no paid-through date („brak”), whatever later years hold

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: A Settlement is saved whole or not at all

The system SHALL save all Allocations of a Settlement in one transaction, or none, and refuse a Settlement of a Transfer that is already settled or changed since the form loaded.

### Scenario: One Allocation fails

- WHEN the last of three Allocations fails to insert
- THEN no Allocation exists, the Transfer's `version` is unchanged, and the register shows it „Nierozliczony”

### Scenario: Refused Settlement from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and the Settlement is refused
- THEN the Transfer is still saved and unsettled, and the screen keeps the rows with the reason

### Scenario: Already settled

- WHEN a second Operator saves a Settlement of a Transfer settled after their form loaded
- THEN „Ten przelew jest już rozliczony.” is shown and nothing is written

### Scenario: Stale form

- WHEN the Transfer's `version` changed after the form loaded
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.” is shown and nothing is written

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: Only Operators settle, within their Organization

The system SHALL refuse a Settlement from anyone who is not an Operator of the Organization, and any Settlement naming a Transfer or a Member of another Organization, and save nothing.

### Scenario: Member calls the action

- WHEN a Member calls `settleTransferAction` directly with their session
- THEN the result is `auth.forbidden` and no application table changes

### Scenario: Another Organization's Member

- WHEN the Operator of A allocates part of A's Transfer to a Member of B
- THEN that row is refused with „Nie znaleziono członka. Odśwież stronę.”, the same as an unknown Member, and nothing is saved

### Scenario: Another Organization's Transfer

- WHEN the Operator of A opens or settles a Transfer of B
- THEN the page is not found and the action returns `transfer.not_found`, as for an unknown id

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: A settled Transfer shows its Allocations, read only

The system SHALL show, at a settled Transfer's settle URL, „Ten przelew jest już rozliczony.” and its Allocations (Member, dues year, amount), and SHALL offer no way to settle it again.

### Scenario: Opening a settled Transfer

- WHEN the Operator opens the settle URL of the demo Transfer after its Settlement
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, and has no form

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md

## Requirement: Rates come from the Organization's Rates by year

The system SHALL take each dues year's Rate from the Organization's Rate row with the latest start on or before 1 January of that year, the earliest row also covering earlier years, with no Rate screen; and SHALL record on each Allocation the Rate of its year when it is saved.

### Scenario: Configured Rate

- WHEN the Organization's only Rate is 100 zł and a Member owes for 2026
- THEN the settle screen shows „2026 (należne 100,00 zł)”, and allocating 100 zł pays 2026

### Scenario: A Rate for a later year

- WHEN the Organization has a Rate of 120 zł from 2026 and of 150 zł from 2028, and a Member starting in 2026 has nothing allocated
- THEN the settle screen shows „2026 (należne 120,00 zł)”, „2027 (należne 120,00 zł)” and „2028 (należne 150,00 zł)”

### Scenario: The Rate is recorded on the Allocation

- WHEN the Operator saves 120 zł to Ewa for 2026 at a Rate of 120 zł
- THEN the saved Allocation records a Rate of 120 zł

Source: .ai/specs/2026-11-26-settlement-settle-transfer.md
