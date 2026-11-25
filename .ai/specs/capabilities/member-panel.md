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
