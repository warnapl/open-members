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

Source: .ai/specs/2026-11-23-member-panel-details.md

## Requirement: Details is read-only

The system SHALL offer no control and no server operation that changes the email, first name or last name.

### Scenario: Page has no edit controls

- WHEN `/me/details` is rendered
- THEN its main content, outside the shared panel navigation, contains no form, input, textarea, select, editable element or button, and the only form on the page is #11's „Wyloguj” sign-out

Source: .ai/specs/2026-11-23-member-panel-details.md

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

Source: .ai/specs/2026-11-23-member-panel-details.md

## Requirement: Details requires membership

The system SHALL show Details only to a session with a member profile in the configured Organization.

### Scenario: Anonymous visitor

- WHEN a visitor without a valid session opens `/me/details`
- THEN their browser is redirected to `/sign-in`, and the response contains no Member's data

### Scenario: Account without membership

- WHEN an account with no member profile in the configured Organization opens `/me/details`
- THEN it is redirected to `/no-membership`

Source: .ai/specs/2026-11-23-member-panel-details.md

## Requirement: Member panel navigation

The system SHALL offer „Mój panel” and „Moje dane” on every Member-panel page, and „Panel zarządu” only to Operators.

### Scenario: Member navigates to Details

- WHEN a Member on `/me` chooses „Moje dane”
- THEN `/me/details` opens, and „Mój panel” returns to `/me`

Source: .ai/specs/2026-11-23-member-panel-details.md

## Requirement: Home shows the Member's own card

The system SHALL show on `/me` a card with the signed-in Member's membership number, first name, last name and „Składka opłacona do”.

### Scenario: Member opens the home page

- WHEN Ewa, a signed-in Member with membership number 1, opens `/me`
- THEN the card shows „#0001”, „Ewa Nowak” and „Składka opłacona do”, and no other Member's data

### Scenario: Operator opens the home page

- WHEN Ola, a signed-in Operator, opens `/me`
- THEN the card shows Ola's own number, name and paid-through date

Source: .ai/specs/2026-11-26-member-panel-card.md

## Requirement: The membership number has at least four digits

The system SHALL show the membership number as `#` followed by the number padded with zeros to at least four digits.

### Scenario: Small number

- WHEN a Member's membership number is 42
- THEN the card shows „#0042”

### Scenario: Number above 9999

- WHEN a Member's membership number is 10000
- THEN the card shows „#10000”

Source: .ai/specs/2026-11-26-member-panel-card.md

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

Source: .ai/specs/2026-11-26-member-panel-card.md

## Requirement: The card never shows the email

The system SHALL keep the Member's email off the card; it is shown on Details only.

### Scenario: Card without email

- WHEN Ewa opens `/me`
- THEN the page does not contain her email

Source: .ai/specs/2026-11-26-member-panel-card.md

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

Source: .ai/specs/2026-11-26-member-panel-card.md
