# Capability: settlement

Operators settle a Transfer by splitting its whole amount into Allocations per Member and dues year; each Member's dues and paid-through date follow from those Allocations and the Organization's Rates by year.

## Requirement: An Operator settles a Transfer across Members and dues years

The system SHALL let an Operator split one unsettled Transfer's whole amount into Allocations, each for one Member of the Organization and one dues year, and save them as the Transfer's Settlement with „Zapisz i przejdź do następnego” or „Zapisz i zamknij”.

### Scenario: The demo scene

- WHEN the Rate is 120 zł, Ewa and Kuba start in 2026 with nothing allocated, the Operator allocates a 240 zł Transfer as 120 zł to Ewa for 2026 and 120 zł to Kuba for 2026, and presses „Zapisz i zamknij”
- THEN the register shows „Przelew został rozliczony.”, the row reads „Rozliczony” and is marked „Właśnie rozliczony”, „Nierozliczone” is one lower, and both Members are paid through 31.12.2026

### Scenario: From the add form

- WHEN the Operator fills in the add form and presses „Zapisz i rozlicz”
- THEN the Transfer is saved unsettled and its settle screen opens with „Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.”

### Scenario: Settling later from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and leaves through „Rozlicz później” or the browser
- THEN nothing is saved, the Transfer stays „Nierozliczony” and is still counted in „Nierozliczone”

### Scenario: A caller that sends no `then`

- WHEN `settleTransferAction` is called with a valid Settlement and no `then` field, or an unknown value
- THEN the Settlement is saved and the caller is redirected to `/backoffice/transfers?settled=<id>`, as before this change

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: The settle screen shows the Transfer and every Member

The system SHALL show the Transfer's date, amount, Sender and title, and a searchable Member picker over every Member of the Organization; choosing a Member SHALL add them at once with their offer. Each added Member shows their dues start date, paid-through date and the amount still due per year, and a searchable „Zmień członka” selector that swaps the block's Member. A row's year list SHALL disable a year that another row of the same Member holds.

### Scenario: Picker

- WHEN the Organization has 3 Members and the Operator opens the settle screen and the picker
- THEN it lists those 3 as „Nazwisko Imię (#0000)”, sorted by last name, and no other Organization's Member

### Scenario: Search

- WHEN, in the demo club, the Operator types „wisniewski” in „Wyszukaj członka”
- THEN only Wiśniewski Kuba (#0002) and Wiśniewski Tomasz (#0008) are listed, and choosing Kuba adds his block with his offer and announces „Dodano: …”

### Scenario: Diacritics

- WHEN, in the demo club, the Operator types „lukasz”
- THEN Michalski Łukasz (#0018) is listed

### Scenario: No match

- WHEN the typed text matches no Member
- THEN „Nie znaleziono członka.” is shown and nothing is added

### Scenario: Partly paid year

- WHEN a Member has 60 zł allocated to 2026 at a Rate of 120 zł and is added
- THEN the year list shows „2026 (należne 60,00 zł)”, and a fully paid year is shown disabled as „(opłacony)”

### Scenario: A year another row holds

- WHEN a Member's first row holds 2026 and the Operator presses „Dodaj rok”
- THEN the second row's year list shows 2026 disabled as „2026 (należne 120,00 zł) – już wybrany”, while the first row can still choose 2026

### Scenario: Changing the Member

- WHEN Ewa's block holds 2026 – 120 zł of a 240 zł Transfer and the Operator searches and chooses Kuba in its „Zmień członka” selector
- THEN the block shows Kuba with his offer, 2026 – 120,00 zł if he owes 2026 in full, „Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.” is announced, Ewa is available in the picker again, and Kuba is listed in it as „– już dodany”

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: A Settlement allocates exactly the Transfer's amount

The system SHALL refuse a Settlement whose Allocations do not add up to the Transfer's amount, or that has none, and save nothing.

### Scenario: Remainder

- WHEN 120 zł of a 240 zł Transfer is allocated and the Operator saves
- THEN „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.” is shown, the rows are kept, and the Transfer stays unsettled

### Scenario: Nothing allocated

- WHEN the Operator saves with no Member added
- THEN „Dodaj co najmniej jednego członka.” is shown and nothing is saved

Source: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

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

Source: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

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

Source: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

## Requirement: A Settlement is saved whole or not at all

The system SHALL save all Allocations of a Settlement in one transaction, or none, and refuse a Settlement of a Transfer that is already settled or changed since the form loaded. A refusal SHALL keep the form and SHALL NOT move on; when the Transfer is already settled or gone, it SHALL offer „Przejdź do następnego”.

### Scenario: One Allocation fails

- WHEN the last of three Allocations fails to insert
- THEN no Allocation exists, the Transfer's `version` is unchanged, and the register shows it „Nierozliczony”

### Scenario: Refused Settlement from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and the Settlement is refused
- THEN the Transfer is still saved and unsettled, and the screen keeps the rows with the reason

### Scenario: Already settled

- WHEN a second Operator saves a Settlement of a Transfer settled after their form loaded
- THEN „Ten przelew jest już rozliczony.” is shown with „Przejdź do następnego” and „Wróć do rejestru”, and nothing is written

### Scenario: Retry after a lost response

- WHEN a `then=next` save succeeded, its response was lost, and the Operator submits the same form again
- THEN the retry is refused as already settled, the Transfer keeps exactly one set of Allocations, and „Przejdź do następnego” opens the Transfer after it

### Scenario: Stale form

- WHEN the Transfer's `version` changed after the form loaded
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.” is shown and nothing is written

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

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

Source: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

## Requirement: A settled Transfer shows its Allocations, read only

The system SHALL show, at a settled Transfer's settle URL, „Ten przelew jest już rozliczony.” and its Allocations (Member, dues year, amount), SHALL offer no way to settle it again, and SHALL offer „Przejdź do następnego”.

### Scenario: Opening a settled Transfer

- WHEN the Operator opens the settle URL of the demo Transfer after its Settlement
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, has no form, and offers „Przejdź do następnego”

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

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

Source: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

## Requirement: Deleting a settled Transfer removes its Allocations and reopens the years they paid

The system SHALL delete a settled Transfer together with all its Allocations, so each affected Member's paid-through date is computed from their remaining Allocations, and a reopened dues year is due at that year's Rate.

### Scenario: Ewa's 2026

- WHEN Ewa started in 2026, a settled Transfer paid her 2026 in full at a Rate of 120 zł, and the Operator deletes it
- THEN the Transfer and its Allocations are gone, Ewa has no paid-through date, and 2026 is due again at 120,00 zł

### Scenario: A later year stays paid but no longer counts

- WHEN Ewa started in 2026, her 2026 was paid by Transfer A and her 2027 by Transfer B, and the Operator deletes A
- THEN Ewa's 2027 Allocation remains, and she has no paid-through date („brak”), because 2026 is unpaid (R06)

### Scenario: A year's own Rate

- WHEN the Organization has a Rate of 120 zł from 2026 and of 150 zł from 2028, and a deleted Transfer had paid a Member's 2026
- THEN 2026 is due again at 120,00 zł

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: The Operator sees what deleting a settled Transfer changes before confirming

The system SHALL show, before a settled Transfer is deleted, every Allocation that goes (Member, dues year, amount) and, for each affected Member, a preview of the paid-through date before and after deletion and what each reopened year will owe. The page SHALL say that the dues figures were calculated when it opened and can change when another Transfer is settled or deleted.

### Scenario: The demo Transfer

- WHEN Ewa and Kuba were paid through 31.12.2026 by the 240 zł demo Transfer, with nothing before 2026, and the Operator opens „Usuń” on it
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, then for each „składka opłacona do 31.12.2026 → brak” and „Rok 2026 będzie znowu należny: 120,00 zł.”

### Scenario: The second half of a year

- WHEN Ola started in 2025, 2025 is fully paid, and 2026 was paid 60 zł by one Transfer and 60 zł by the settled Transfer being deleted
- THEN her line reads „składka opłacona do 31.12.2026 → 31.12.2025” and „Rok 2026 będzie znowu należny: 60,00 zł.”

### Scenario: A year that stays partly paid

- WHEN Ola started in 2025, 2025 is fully paid, and 2026 holds 60 zł from one Transfer and 30 zł from the settled Transfer being deleted
- THEN her line reads „składka opłacona do 31.12.2025 (bez zmian)” and „Rok 2026: należne wzrośnie z 30,00 zł do 60,00 zł.”

### Scenario: A second Transfer is settled after the preview loads

- WHEN an Operator opens the deletion page for a Transfer that paid 60 zł toward a 120 zł year, the preview shows 120 zł due after deletion and says that the amounts and dates can change
- AND another Operator settles a different Transfer for the remaining 60 zł before the first Operator confirms deletion
- THEN the first Operator can confirm with the displayed Transfer version, only the first Transfer and its Allocation are removed, and the Member's ledger shows 60 zł due for that year

Source: .ai/specs/implemented/2026-11-26-operator-panel-edit-transfer.md

## Requirement: Adding a Member offers their oldest unpaid year

The system SHALL fill the first row of an added Member with the oldest dues year from their start year that still owes something (R04), up to the last allocatable year, and with what that year still owes capped at the Transfer's unassigned remainder; the amount SHALL be empty when nothing remains, and the row SHALL be empty when no year owes anything. A fully paid year SHALL never be offered.

An offer on adding a Member, adding a year or changing a Member requires an available ledger and a Transfer in the Rate schedule's currency. Otherwise the system SHALL add or replace the row with empty fields. The existing save validation still applies.

### Scenario: Arrears first

- WHEN a Member is paid through 31.12.2025 with nothing allocated to 2026 and the Operator adds them to a 120 zł Transfer dated January 2027
- THEN their row shows 2026 and 120,00 zł, and „Dodano: … Proponowany rok 2026: 120,00 zł.” is announced

### Scenario: The demo scene

- WHEN the Operator adds Ewa and then Kuba, who both owe 2026 in full, to a 240 zł Transfer
- THEN each row shows 2026 and 120,00 zł, the total reads „Przypisano: 240,00 zł z 240,00 zł.”, and saving settles the Transfer with no year chosen or amount typed

### Scenario: Partly paid oldest year

- WHEN a Member's oldest unpaid year, 2026, holds 60 zł of a 120 zł Rate and 240 zł is unassigned
- THEN the row offers 2026 with 60,00 zł

### Scenario: Nothing left to assign

- WHEN the whole Transfer is already assigned and the Operator adds another Member who owes 2026
- THEN the row offers 2026 with an empty amount, and the total is unchanged

### Scenario: Raising an offered amount

- WHEN the row offers 2026 with 120,00 zł, 2027 owes 120 zł, and the Operator changes the amount to 240 zł and leaves the field
- THEN 2026 keeps 120,00 zł, a 2027 row with 120,00 zł appears, and „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.” is announced (R09)

Source: .ai/specs/implemented/2026-11-27-settlement-oldest-year-first.md

## Requirement: „Dodaj rok” offers the next year that still owes

The system SHALL fill a row added with „Dodaj rok” with the oldest year after the Member's latest row in the form that still owes something (R05), up to the last allocatable year, and with what it owes capped at the unassigned remainder; the row SHALL be empty when no such year exists.

### Scenario: Paying ahead

- WHEN a Member is paid through 31.12.2026, the Operator adds them to a 240 zł Transfer and then presses „Dodaj rok”
- THEN the first row offers 2027 with 120,00 zł and the second 2028 with 120,00 zł

### Scenario: A year paid in advance

- WHEN the Member's latest row is 2026 and 2027 is already fully paid
- THEN „Dodaj rok” offers 2028

### Scenario: Nothing owed ahead

- WHEN no year after the Member's latest row, up to the Transfer's year + 10, owes anything
- THEN „Dodaj rok” adds an empty row and „Żaden kolejny rok nie jest należny.” is announced

Source: .ai/specs/implemented/2026-11-27-settlement-oldest-year-first.md

## Requirement: Enter in a field never submits the settle form

The system SHALL save a Settlement only when a save button is pressed. Enter in the picker, a „Zmień członka” selector or an amount field SHALL NOT submit the form; in an amount field it SHALL commit the amount as leaving the field does.

### Scenario: Enter after no match

- WHEN the picker shows „Nie znaleziono członka.” and the Operator presses Enter
- THEN nothing is submitted or saved, and the form is unchanged

### Scenario: Enter in an amount field

- WHEN the Operator types 240 in a row that owes 120 zł for 2026, with 2027 owing 120 zł, and presses Enter
- THEN nothing is submitted, the row shows 120,00 zł, and a 2027 row with 120,00 zł appears (R09)

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: Saving can move on to the next unsettled Transfer

The system SHALL, after „Zapisz i przejdź do następnego” saves, open the oldest unsettled Transfer of the Organization that comes after the saved one by date, entry time and id, with „Poprzedni przelew został rozliczony.”. A refused save SHALL keep the rows and the reason and SHALL NOT move on.

### Scenario: Next

- WHEN three Transfers dated 1, 2 and 3 November are unsettled and the Operator saves the first with „Zapisz i przejdź do następnego”
- THEN the settle screen of the 2 November Transfer opens with „Poprzedni przelew został rozliczony.” and „Przelew 1 z 2 nierozliczonych”

### Scenario: Same date

- WHEN two unsettled Transfers share a date and the Operator saves the one entered first
- THEN the one entered later opens next

### Scenario: Refused

- WHEN the save is refused with „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.”
- THEN the same Transfer stays open with its rows and that message

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: Skipping leaves a Transfer unsettled

The system SHALL, on „Pomiń”, save nothing and open the next unsettled Transfer after the current one; the skipped Transfer SHALL stay unsettled and counted.

### Scenario: Skip

- WHEN the Operator presses „Pomiń” on the 1 November Transfer of three unsettled ones
- THEN the 2 November Transfer opens with „Przelew 2 z 3 nierozliczonych” and „Wcześniej na liście: 1”, and the 1 November one is still „Nierozliczony”

### Scenario: The left Transfer is deleted

- WHEN the 1 November Transfer is deleted by another Operator while the first Operator has it open, and they press „Przejdź do następnego” on the `transfer.not_found` message
- THEN the 2 November Transfer opens, not the oldest one

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: The end of the list shows a completion state

The system SHALL, when no unsettled Transfer comes after the cursor, show the completion state: „Wszystkie przelewy są rozliczone.” when none is unsettled, otherwise the number still unsettled with „Zacznij od najstarszego”.

### Scenario: All done

- WHEN the Operator saves the last unsettled Transfer with „Zapisz i przejdź do następnego”
- THEN „Wszystkie przelewy są rozliczone.” is shown with „Wróć do Zaplecza”

### Scenario: Skipped ones remain

- WHEN the Operator skipped one Transfer and saved the rest
- THEN the completion state says one is still unsettled, and „Zacznij od najstarszego” opens the skipped one

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: An Operator starts settling in order

The system SHALL offer „Rozliczaj po kolei” on the Operator overview and above the register when unsettled Transfers exist, opening the oldest one. The run SHALL be guarded and scoped like the settle screen.

### Scenario: From the overview

- WHEN an Operator with three unsettled Transfers presses „Rozliczaj po kolei” on `/backoffice`
- THEN the oldest one's settle screen opens with „Przelew 1 z 3 nierozliczonych”

### Scenario: Member, signed-out or another Organization's cursor

- WHEN a Member or a signed-out visitor opens `/backoffice/transfers/settle`, or an Operator of A opens it with the cursor of a Transfer of B
- THEN the Member and the visitor are refused like on every Operator page, and the Operator of A only ever opens A's Transfers

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: The settle screen suggests Members from the title and Sender

The system SHALL list as candidates, with their reasons in words, at most 5 Members of the Organization named in the Transfer's title or Sender or settled earlier from the same Sender. It SHALL never suggest a Member from the amount or a membership number alone. Choosing a candidate's „Dodaj” SHALL add them with their offer.

### Scenario: Initial and surname

- WHEN, in the demo club, a Transfer from „TOMASZ WIŚNIEWSKI” is titled „Składka 2027 T. Wiśniewski”
- THEN Wiśniewski Tomasz (#0008) is suggested with „imię i nazwisko w tytule” and „imię i nazwisko w nadawcy”, and Wiśniewski Kuba (#0002) is not filled in

### Scenario: Names from different people do not combine

- WHEN the Members include Jan Kowalski and Anna Kowalska but no Jan Nowak, and a 240 zł Transfer is titled „Składka Jan Nowak i Anna Kowalska”
- THEN Jan Kowalski is not filled in; Anna Kowalska is suggested with „imię i nazwisko w tytule”, and Jan Kowalski only with „nazwisko w tytule”

### Scenario: Surname only

- WHEN a Transfer from „BOGNA PSZCZÓŁKA” is titled „Składka Lewandowski”
- THEN Lewandowski Marek is a candidate with „nazwisko w tytule”, nothing is filled in, and „Sprawdź sugerowanych członków i dodaj właściwych.” is shown

### Scenario: Amount only

- WHEN a 120 zł Transfer from „FUNDACJA KACZY STAW” is titled „Darowizna”, and several Members owe exactly 120 zł
- THEN no Member is suggested and „Brak sugestii. Wyszukaj członka.” is shown

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Requirement: A complete, unambiguous suggestion is filled in for confirmation

The system SHALL fill in the form with the suggested Members' offered rows only when no name span matches more than one Member, the Sender history used (if any) is consistent, and the rows give every suggested Member a positive amount and add up to the whole amount. The Members named in the title SHALL be the ones filled in; the Sender's names count only when the title names nobody, and the Sender history only when neither does. One Member's amount SHALL NOT be spread over several years while another Member is a candidate. It SHALL save nothing until the Operator presses a save button.

### Scenario: The demo scene in one click

- WHEN Ola opens „Rozlicz” on the imported 240 zł Transfer „Składka 2026 Ewa Nowak i Kuba Wiśniewski” from „ANNA NOWAK”
- THEN the form shows Nowak Ewa 2026 – 120,00 zł and Wiśniewski Kuba 2026 – 120,00 zł, „Przypisano: 240,00 zł z 240,00 zł.”, and one press of „Zapisz i przejdź do następnego” settles it

### Scenario: Plural surname

- WHEN the 240 zł Transfer from „JAN KOWALSKI” is titled „Składka 2026 Jan i Maria Kowalscy”
- THEN the form shows Kowalski Jan 2026 – 120,00 zł and Kowalska Maria 2026 – 120,00 zł

### Scenario: One Member, two owing years

- WHEN Piotr Zieliński owes 2024 and 2026 and his 240 zł Transfer „Składki zaległe P. Zieliński” is opened
- THEN the form shows 2024 – 120,00 zł and 2026 – 120,00 zł for him

### Scenario: Consistent Sender history

- WHEN „ANNA NOWAK” sent one earlier Transfer, settled to Ewa and Kuba, both owe 2027 in full, and a new 240 zł Transfer from „Anna Nowak” is titled „Składka 2027”
- THEN the form shows Nowak Ewa 2027 – 120,00 zł and Wiśniewski Kuba 2027 – 120,00 zł, each with „nadawca jak we wcześniejszych rozliczeniach: 1”

### Scenario: Inconsistent Sender history

- WHEN one earlier Transfer from a Sender was settled to Member A and another to Member B, and a new 240 zł Transfer from that Sender names nobody
- THEN nothing is filled in, and A and B are candidates with „nadawca jak we wcześniejszych rozliczeniach: 1”

### Scenario: Ambiguous

- WHEN a Transfer is titled „Składka K. Wiśniewski” and two Members are Kuba Wiśniewski and Kamil Wiśniewski
- THEN nothing is filled in, „Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego.” is shown, and both are candidates

### Scenario: Not the whole amount

- WHEN, in the demo club, a 300 zł Transfer from „HALINA JASIŃSKA” is titled „Składka Halina Jasińska i Tadeusz Zawadzki”, and each owes 2028 in full
- THEN nothing is filled in, „Sugerowani członkowie nie pokrywają całej kwoty.” is shown, and both are candidates

### Scenario: A Sender who pays for someone else

- WHEN the Members include Zosia Kowalska and Jan Kowalski, and a Transfer from „JAN KOWALSKI” is titled „Składka Zosia Kowalska”
- THEN at 120 zł the form shows only Kowalska Zosia 2026 – 120,00 zł, and Kowalski Jan is under „Inne dopasowania” with „imię i nazwisko w nadawcy”; at 240 zł nothing is filled in, „Sprawdź sugerowanych członków i dodaj właściwych.” is shown, and both are candidates

### Scenario: One Member over several years while another is a candidate

- WHEN, in the demo club, a 240 zł Transfer is titled „Składka Jan oraz Maria Kowalscy”, which names Maria in full and Jan by the surname alone; or a 240 zł Transfer from „ANNA NOWAK”, whose earlier Transfer was settled to Ewa and Kuba, is titled „Składka Kuba Wiśniewski”
- THEN nothing is filled in, „Sprawdź sugerowanych członków i dodaj właściwych.” is shown, and both Members are candidates

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md
