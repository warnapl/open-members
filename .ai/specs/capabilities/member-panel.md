# Capability: member-panel

A signed-in Member, including an Operator, uses their own Member panel to see their own data, read only.

## Requirement: Details shows the Member's own contact fields

The system SHALL show the signed-in Member's login email, first name and last name on `/me/details`.

### Scenario: Member opens Details

- WHEN Ewa, a signed-in Member, opens „Moje dane”
- THEN `/me/details` shows her email, first name and last name, and no other Member's data

### Scenario: Operator opens Details

- WHEN a signed-in Operator opens „Moje dane”
- THEN the same page shows the Operator's own email, first name and last name

Source: .ai/specs/implemented/2026-11-23-member-panel-details.md

## Requirement: Details is read-only

The system SHALL offer no control and no server operation that changes the email, first name or last name.

### Scenario: Page has no edit controls

- WHEN `/me/details` is rendered
- THEN its main content, outside the shared panel navigation, contains no form, input, textarea, select, editable element or button, and the only form on the page is #11's „Wyloguj” sign-out

Source: .ai/specs/implemented/2026-11-23-member-panel-details.md

## Requirement: Details never returns another Member's data

The system SHALL return only the caller's own details, whatever the request's path, query or body says.

### Scenario: Member id in the query string

- WHEN Ewa opens `/me/details?memberId=<Kuba's profile id>`
- THEN the page shows Ewa's own details

### Scenario: Member id in the path

- WHEN Ewa opens `/me/details/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's details

### Scenario: Direct call

- WHEN any client tries to read or change details other than by loading `/me/details`
- THEN no Server Action or route handler exists for it, and no Member's data is returned or changed

Source: .ai/specs/implemented/2026-11-23-member-panel-details.md

## Requirement: Details requires membership

The system SHALL show Details only to a session with a member profile in the configured Organization.

### Scenario: Anonymous visitor

- WHEN a visitor without a valid session opens `/me/details`
- THEN their browser is redirected to `/sign-in`, and the response contains no Member's data

### Scenario: Account without membership

- WHEN an account with no member profile in the configured Organization opens `/me/details`
- THEN it is redirected to `/no-membership`

Source: .ai/specs/implemented/2026-11-23-member-panel-details.md

## Requirement: Member panel navigation

The system SHALL offer every Member „Mój panel”, „Historia wpłat” and „Moje dane”, in that order, in the Member workspace. A Member who is also an Operator SHALL have a visible link to „Zaplecze” from every Member workspace page and a visible link to „Mój panel” from every Operator workspace page. An Operator without a Member profile SHALL have no Member navigation or switch. Both workspaces SHALL offer sign-out. Mobile Member navigation SHALL be bottom navigation; wide Member navigation SHALL be horizontal.

### Scenario: Member-only navigation

- WHEN a Member without the Operator role opens any Member page
- THEN the three destinations and sign-out are reachable, the current page is indicated, and no Operator switch is offered.

### Scenario: Dual role

- WHEN a dual-role caller chooses the other-workspace link
- THEN the other workspace home opens, its own destinations are offered, and the link back is available; the session and permissions are unchanged.

### Scenario: Narrow Member navigation

- WHEN a Member opens a page at 390 CSS px
- THEN the three labelled destinations remain accessible at the bottom, and the content is not obscured.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: Home shows the Member's own card

The system SHALL show on `/me` a card with the signed-in Member's membership number, first name, last name and „Składka opłacona do”.

### Scenario: Member opens the home page

- WHEN Ewa, a signed-in Member with membership number 1, opens `/me`
- THEN the card shows „#0001”, „Ewa Nowak” and „Składka opłacona do”, and no other Member's data

### Scenario: Operator who is also a Member opens the home page

- WHEN a signed-in Operator with a member profile opens `/me`
- THEN the card shows their own number, name and paid-through date

Source: .ai/specs/implemented/2026-11-26-member-panel-card.md, modified by .ai/specs/implemented/2026-11-28-access-operator-without-membership.md

## Requirement: The membership number has at least four digits

The system SHALL show the membership number as `#` followed by the number padded with zeros to at least four digits.

### Scenario: Small number

- WHEN a Member's membership number is 42
- THEN the card shows „#0042”

### Scenario: Number above 9999

- WHEN a Member's membership number is 10000
- THEN the card shows „#10000”

Source: .ai/specs/implemented/2026-11-26-member-panel-card.md

## Requirement: The card's paid-through date follows the dues ledger

The system SHALL show the Member's paid-through date as `DD.MM.YYYY`, and „brak opłaconej składki” when no dues year is fully paid from the Member's start year.

### Scenario: Next year partly paid

- WHEN a Member whose dues start in 2026 has 2026 fully paid and part of 2027
- THEN the card's „Składka opłacona do” value is „31.12.2026”

### Scenario: No year fully paid

- WHEN no dues year of a Member is fully paid
- THEN the card's „Składka opłacona do” value is „brak opłaconej składki”, with no date

### Scenario: Start year unpaid

- WHEN a Member's start year is partly paid and the following year is fully paid
- THEN the card's „Składka opłacona do” value is „brak opłaconej składki”

### Scenario: A new Settlement

- WHEN an Operator settles a Transfer that completes the Member's next dues year
- THEN the Member's card shows the new date the next time `/me` loads

Source: .ai/specs/implemented/2026-11-26-member-panel-card.md

## Requirement: The card never shows the email

The system SHALL keep the Member's email off the card; it is shown on Details only.

### Scenario: Card without email

- WHEN Ewa opens `/me`
- THEN the page does not contain her email

Source: .ai/specs/implemented/2026-11-26-member-panel-card.md

## Requirement: The card never shows another Member's data

The system SHALL return only the caller's own card, whatever the request's path, query or body says.

### Scenario: Member id in the query string

- WHEN Ewa opens `/me?memberId=<Kuba's profile id>`
- THEN the card shows Ewa's own data

### Scenario: Member id in the path

- WHEN Ewa opens `/me/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's data

### Scenario: Direct call

- WHEN any client tries to read a card other than by loading `/me`
- THEN no Server Action or route handler exists for it, and no Member's data is returned

Source: .ai/specs/implemented/2026-11-26-member-panel-card.md

## Requirement: Transfer history lists the Member's own settled Transfers

The system SHALL show on `/me/payments` one row per Transfer that has at least one Allocation to the signed-in Member, with the Transfer's date, the sum of the Member's Allocations of it, and each dues year with its amount, newest Transfer first.

### Scenario: Shared Transfer

- WHEN an Operator has settled a 240 zł Transfer as 120 zł for Ewa's 2026 and 120 zł for Kuba's 2026, and Ewa opens „Historia wpłat”
- THEN she sees one row with 120,00 zł and „2026 – 120,00 zł”, and the page contains neither 240,00 zł nor any of Kuba's data

### Scenario: One Transfer for two years

- WHEN Ola's 180 zł Transfer is settled as 120 zł for her 2025 and 60 zł for her 2026
- THEN her history shows one row with 180,00 zł, „2025 – 120,00 zł” and „2026 – 60,00 zł”

### Scenario: Operator's own history

- WHEN Ola, a signed-in Operator, opens „Historia wpłat”
- THEN she sees her own settled Transfers only

Source: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md

## Requirement: Only settled Transfers are in the history

The system SHALL keep a Transfer out of every Member's history until its Settlement is saved, and show it on the next load after.

### Scenario: Unsettled Transfer

- WHEN a Transfer has been added and not settled
- THEN it appears in no Member's history

### Scenario: Settlement saved

- WHEN an Operator saves a Settlement with an Allocation to Ewa
- THEN Ewa's history shows that Transfer the next time `/me/payments` loads

### Scenario: Settled Transfer deleted

- WHEN an Operator deletes a settled Transfer
- THEN it appears in no Member's history the next time `/me/payments` loads

### Scenario: No settled Transfer

- WHEN a Member has no Allocation
- THEN the page shows „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj po rozliczeniu.”

Source: .ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md

## Requirement: Transfer history shows only the Member's own part of a Transfer

The system SHALL show for each Transfer only its date and the Member's own Allocations, never its Sender or its title. The amount shown is always the sum of the Member's own Allocations; the Transfer's amount is never read or shown as a field of its own, so it appears only when the Member received all of it.

### Scenario: Sole recipient

- WHEN a 120 zł Transfer is settled entirely as 120 zł for Ewa's 2026, and Ewa opens „Historia wpłat”
- THEN her row shows 120,00 zł, the sum of her own Allocation

### Scenario: Title naming another Member

- WHEN a Transfer titled „Składka Ewa i Kuba” is settled for both, and Kuba opens „Historia wpłat”
- THEN the page contains neither the title nor the Sender

Source: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md

## Requirement: Transfer history never returns another Member's data

The system SHALL return only the caller's own history, whatever the request's path, query or body says.

### Scenario: Member id in the query string

- WHEN Ewa opens `/me/payments?memberId=<Kuba's profile id>`
- THEN the page shows Ewa's own history

### Scenario: Member id in the path

- WHEN Ewa opens `/me/payments/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's data

### Scenario: Direct call

- WHEN any client tries to read a history other than by loading `/me/payments`
- THEN no Server Action or route handler exists for it, and no Member's data is returned

Source: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md

## Requirement: Transfer history names no actor

The system SHALL explain the Transfer history without naming who settles Transfers.

### Scenario: Member opens the history

- WHEN a Member opens „Historia wpłat”
- THEN the note above the list reads „Tu widzisz rozliczone przelewy na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.”

Source: .ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md

## Requirement: The membership card prioritizes the paid-through value

The system SHALL present the Member's existing card fields with the paid-through value prominent, with no positive status inferred solely from the presence of a date.

### Scenario: Historical date

- WHEN a Member has a paid-through date in a past year
- THEN that date is prominent but is not described as currently paid or coloured as a success solely for being present.

### Scenario: Unpaid member

- WHEN the paid-through date is absent
- THEN the card visibly states „brak opłaconej składki”.

Source: .ai/specs/implemented/2026-11-29-application-layout.md
