# Capability: access

Members and Operators of the configured Organization sign in with email and password and reach only the panels their role allows.

## Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password through the sign-in form. It SHALL send an Operator to `/backoffice`, a Member who is not an Operator to `/me`, and an account with no profile in the configured Organization to `/no-membership`.

### Scenario: Member signs in

- WHEN a Member who is not an Operator submits their correct email and password on `/sign-in`
- THEN a session cookie is set and they land on `/me`

### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/backoffice`, and the navigation offers „Mój panel”, which opens their own card at `/me`

### Scenario: Account without membership signs in

- WHEN an account with no profile in the configured Organization submits valid credentials
- THEN a session cookie is set and the action redirects directly to `/no-membership`

Source: .ai/specs/2026-11-23-access-sign-in.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md, .ai/specs/2026-11-27-access-landing.md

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

- WHEN a visitor with no session, an expired one or an ended one opens `/me` or `/backoffice`
- THEN they are redirected to `/sign-in`

Source: .ai/specs/2026-11-23-access-sign-in.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md

## Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in user without the Operator role in the configured Organization from `/backoffice` and every page under it to `/me`.

### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/backoffice` or `/backoffice/transfers`
- THEN they are redirected to `/me`

Source: .ai/specs/2026-11-23-access-sign-in.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md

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

The system SHALL show no panel data to an account that has neither a member profile nor the Operator role in the configured Organization, and SHALL tell it to contact its organization without naming a board.

### Scenario: Account without a profile

- WHEN an account with neither a member profile nor the Operator role in the configured Organization signs in or opens `/me`
- THEN it lands on `/no-membership`, which shows „Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.” and offers only sign-out

Source: .ai/specs/2026-11-27-member-panel-neutral-wording.md, modified by .ai/specs/2026-11-28-access-operator-without-membership.md

## Requirement: Sign-out

The system SHALL end the session on sign-out.

### Scenario: Member signs out

- WHEN a signed-in user chooses „Wyloguj”
- THEN the session row is deleted, the cookie is cleared, they land on `/sign-in`, and replaying the old cookie on `/me` redirects to `/sign-in`

Source: .ai/specs/2026-11-23-access-sign-in.md

## Requirement: Operator actions require the Operator role

The system SHALL refuse every Operator action called by a signed-in Member without the Operator role in the configured Organization with `auth.forbidden`, and SHALL change no data.

### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization calls an Operator action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

Source: .ai/specs/2026-11-23-access-operator-only.md

## Requirement: Actions require a membership session

The system SHALL refuse every Member or Operator action from a caller without a valid session, or with neither a member profile nor the Operator role in the configured Organization, with `auth.unauthenticated`, and SHALL change no data.

### Scenario: Anonymous or expired session

- WHEN an action is called with no session cookie, an expired session or an ended session
- THEN the result is `{ ok: false, error: "auth.unauthenticated" }` and no row changes

### Scenario: No role in the Organization

- WHEN an account with neither a member profile nor the Operator role in the configured Organization calls any action
- THEN the result is `auth.unauthenticated` and no row changes

Source: .ai/specs/2026-11-23-access-operator-only.md, modified by .ai/specs/2026-11-28-access-operator-without-membership.md

## Requirement: Operator operations stay in the Operator's Organization

The system SHALL return only the configured Organization's data from Operator reads, SHALL refuse Operator writes that target another Organization's records with the same result as for a record that does not exist, and SHALL ignore any Organization selector supplied in action input.

### Scenario: Operator reads

- WHEN the Operator of Organization A runs an Operator query while Organization B holds data
- THEN exactly A's expected rows are returned, with no id or value from B

### Scenario: Operator writes to another Organization's record

- WHEN the Operator of A calls an Operator action naming a record of B
- THEN the result is the same `<area>.not_found` as for a well-formed id that does not exist, and nothing is written in either Organization

### Scenario: Operator sends an Organization selector

- WHEN the Operator of A calls an Operator action with valid A input plus `organizationId` set to B
- THEN the outcome is the same as without the field: A's record changes and B is unchanged

Source: .ai/specs/2026-11-23-access-operator-only.md

## Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard;
- an `operatorAction` is missing from the authorization registry.

### Scenario: Contributor wraps an Operator action in memberAction

- WHEN a `features/x/actions.ts` exports `memberAction("xAction", …)` that is not on the allow-list
- THEN `npm run check` fails and names the export

### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

### Scenario: Contributor adds an Operator page without the guard

- WHEN `app/(operator)/backoffice/x/page.tsx` does not call `requireOperator()`
- THEN `npm run check` fails and names the file

Source: .ai/specs/2026-11-23-access-operator-only.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md

## Requirement: A refused form submission says why

The system SHALL show a refused action's reason above the form in Polish, SHALL fall back to a generic message for a code it does not know, and SHALL offer a sign-in link when the session has ended.

### Scenario: Session ended while the form was open

- WHEN an Operator's session ends and they then submit the add form
- THEN the form shows „Sesja wygasła. Zaloguj się ponownie.” with a „Zaloguj się” link to `/sign-in`, and nothing is saved

> Known gap ([#45](https://github.com/warnapl/open-members/issues/45), accepted by the owner on 2026-11-25): today the browser is sent to `/sign-in` instead, and the typed values are lost. Nothing is saved. Clearing the ended session's cookie inside the Server Action makes Next.js re-render the page, and the page guard redirects.

### Scenario: Operator role removed while the form was open

- WHEN an Operator is changed to a Member and then submits the add form
- THEN the form shows „Nie masz uprawnień do tej operacji.” and nothing is saved

Source: .ai/specs/2026-11-24-operator-panel-add-transfer.md

## Requirement: The Operator panel is „Zaplecze” at /backoffice

The system SHALL serve the Operator panel's pages under `/backoffice`, name the panel „Zaplecze”, and SHALL NOT serve any page under `/operator`.

### Scenario: Operator opens the panel

- WHEN an Operator chooses „Zaplecze” in the navigation
- THEN `/backoffice` opens with the heading „Zaplecze” and the document title „Zaplecze · Open Members”

### Scenario: Operator pages live under /backoffice

- WHEN an Operator opens the members list, the Transfer register, or the add, import, edit, delete or settle page
- THEN its URL starts with `/backoffice`, and no page shows „Panel zarządu”

### Scenario: The old URL is gone

- WHEN anyone, signed in or not, opens `/operator` or a path under it, such as `/operator/transfers?page=2`
- THEN the response is the not-found page, with no redirect

Source: .ai/specs/2026-11-27-operator-panel-backoffice.md

## Requirement: The start page only redirects

The system SHALL answer `/` with a redirect and no content of its own: a visitor without a valid session to `/sign-in`, an account without a profile in the configured Organization to `/no-membership`, an Operator to `/backoffice` and a Member who is not an Operator to `/me`.

### Scenario: Signed-out visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/`
- THEN they are redirected to `/sign-in`

### Scenario: Member

- WHEN a signed-in Member who is not an Operator opens `/`
- THEN they are redirected to `/me`, never to `/backoffice`

### Scenario: Operator

- WHEN a signed-in Operator opens `/`
- THEN they are redirected to `/backoffice`

### Scenario: Account without membership

- WHEN a signed-in account with no profile in the configured Organization, or with a profile only in another Organization, opens `/`
- THEN it is redirected to `/no-membership`

### Scenario: No placeholder

- WHEN anyone opens `/`
- THEN no page shows „Wersja rozwojowa”, a database status or „W przygotowaniu”, and `/healthz` answers as before

### Scenario: Database unavailable

- WHEN the session or profile cannot be checked on `/`
- THEN the visitor is redirected to `/sign-in`, and only the error name is logged

Source: .ai/specs/2026-11-27-access-landing.md

## Requirement: A signed-in visitor of the sign-in page goes to their panel

The system SHALL send a signed-in account that opens `/sign-in` to the same landing as `/`, including `/no-membership` for an account without a profile in the configured Organization. It SHALL show the form when the session check or profile lookup fails.

### Scenario: Operator opens the sign-in page

- WHEN a signed-in Operator opens `/sign-in`
- THEN they are redirected to `/backoffice`

### Scenario: Member opens the sign-in page

- WHEN a signed-in Member who is not an Operator opens `/sign-in`
- THEN they are redirected to `/me`

### Scenario: Account without membership opens the sign-in page

- WHEN a signed-in account without a profile in the configured Organization opens `/sign-in`
- THEN it is redirected to `/no-membership`

### Scenario: Session check fails

- WHEN the session cannot be checked on `/sign-in`
- THEN the form is shown, and submitting it answers `auth.unavailable`

Source: .ai/specs/2026-11-27-access-landing.md

## Requirement: An Operator who is not a Member uses only „Zaplecze”

The system SHALL let an account that holds the Operator role in the configured Organization without a member profile there use every Operator page and action, and SHALL give it no Member panel, card, membership number or dues.

### Scenario: Signs in

- WHEN an Operator without a member profile signs in, or opens `/` or `/sign-in` while signed in
- THEN they land on `/backoffice` and can use every Operator page and action

### Scenario: Navigation

- WHEN that Operator opens any Operator page
- THEN the navigation shows „Zaplecze” and „Wyloguj”, without „Mój panel”, „Historia wpłat” or „Moje dane”

### Scenario: Opens the Member panel

- WHEN that Operator opens `/me`, `/me/payments` or `/me/details`
- THEN they are redirected to `/backoffice`, and the response contains no Member's data

### Scenario: Not a Member anywhere in the panel

- WHEN any Operator opens the members list or settles a Transfer
- THEN an Operator without a member profile has no row in the list and is not offered in the Member picker

### Scenario: Operator who is also a Member

- WHEN an Operator with a member profile signs in
- THEN they land on `/backoffice`, the navigation offers „Mój panel”, „Historia wpłat”, „Moje dane” and „Zaplecze”, and their card, dues and members-list row are unchanged

### Scenario: Calls a Member action directly

- WHEN an Operator without a member profile calls a Member action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

### Scenario: Operator of another Organization only

- WHEN an account holds the Operator role only in another Organization and has no profile in the configured one
- THEN it is treated as an account without membership: `/no-membership` on sign-in, `auth.unauthenticated` from every action

Source: .ai/specs/2026-11-28-access-operator-without-membership.md
