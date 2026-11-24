# Capability: access

Members and Operators of the configured Organization sign in with email and password and reach only the panels their role allows.

## Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password through the sign-in form and send it to `/me`.

### Scenario: Member signs in

- WHEN a Member submits their correct email and password on `/sign-in`
- THEN a session cookie is set and they land on `/me`

### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/me`, and the navigation offers „Panel zarządu”, which opens `/operator`

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Generic refusal of wrong credentials

The system SHALL refuse a wrong password and an unknown email with the same message, and SHALL NOT create a session.

### Scenario: Wrong password or unknown email

- WHEN sign-in is attempted with a wrong password, or with an email that has no account
- THEN both attempts show „Nieprawidłowy e-mail lub hasło.” and no session row is created

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Sign-in throttling

The system SHALL refuse further sign-in attempts for an email after 5 failed attempts within 15 minutes, and, behind a trusted proxy, for a client IP after 20 failed attempts within 15 minutes.

### Scenario: Sixth attempt for one email

- WHEN 5 failed attempts for one email occur within 15 minutes
- THEN the sixth attempt, even with the correct password, shows the throttle message and creates no session

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Panel pages require a session

The system SHALL send a visitor without a valid session to `/sign-in` from every Member-panel and Operator-panel page.

### Scenario: Anonymous visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/me` or `/operator`
- THEN they are redirected to `/sign-in`

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in user without the Operator role in the configured Organization from `/operator` to `/me`.

### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/operator`
- THEN they are redirected to `/me`

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: No sign-up control

The system SHALL show no sign-up control.

### Scenario: Sign-in page

- WHEN `/sign-in` is shown
- THEN it has no link, button or form for creating an account

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: No auth HTTP endpoints

The system SHALL expose no Better Auth HTTP endpoint.

### Scenario: Direct sign-up or account change

- WHEN `POST /api/auth/sign-up/email`, `/api/auth/sign-in/email`, `/api/auth/update-user`, `/api/auth/change-email` or `/api/auth/delete-user` is called, with or without a session
- THEN the response is 404 and no user, account or session record changes

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Account without membership

The system SHALL show no panel data to an account that has no member profile in the configured Organization.

### Scenario: Account without a profile

- WHEN such an account signs in or opens `/me`
- THEN it lands on `/no-membership`, which offers only sign-out

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Sign-out

The system SHALL end the session on sign-out.

### Scenario: Member signs out

- WHEN a signed-in user chooses „Wyloguj”
- THEN the session row is deleted, the cookie is cleared, they land on `/sign-in`, and replaying the old cookie on `/me` redirects to `/sign-in`

Source: .ai/specs/2026-11-23-access-sign-in.md
