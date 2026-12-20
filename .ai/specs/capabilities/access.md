# Capability: access

Members and Operators of the configured Organization sign in with email and password and reach only the panels their role allows.

## Requirement: Email and password sign-in

The system SHALL sign in an account with matching email and password through the sign-in form. It SHALL send an Operator to `/backoffice`, a Member who is not an Operator to `/me`, and an account with neither a Member profile nor the Operator role in the configured Organization to `/no-membership`. The Operator landing SHALL offer a Member-workspace link only to Operators who are also Members.

### Scenario: Member signs in

- WHEN a Member who is not an Operator submits correct credentials
- THEN a session is set and `/me` opens.

### Scenario: Operator signs in

- WHEN an Operator submits correct credentials
- THEN a session is set and `/backoffice` opens; „Mój panel” is offered only if they have a Member profile.

### Scenario: No role

- WHEN an account with neither role submits correct credentials
- THEN a session is set and `/no-membership` opens with its existing notice and sign-out.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: Generic refusal of wrong credentials

The system SHALL refuse a wrong password and an unknown email with the same message, and SHALL NOT create a session.

### Scenario: Wrong password or unknown email

- WHEN sign-in is attempted with a wrong password, or with an email that has no account
- THEN both attempts show „Nieprawidłowy e-mail lub hasło.” and no session row is created

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md

## Requirement: Sign-in throttling

The system SHALL refuse further sign-in attempts for an email after 5 failed attempts within 15 minutes, and, behind a trusted proxy, for a client IP after 20 failed attempts within 15 minutes.

### Scenario: Sixth attempt for one email

- WHEN 5 failed attempts for one email occur within 15 minutes
- THEN the sixth attempt, even with the correct password, shows the throttle message and creates no session

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md

## Requirement: Panel pages require a session

The system SHALL send a visitor without a valid session to `/sign-in` from every Member-panel and Operator-panel page.

### Scenario: Anonymous visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/me` or `/backoffice`
- THEN they are redirected to `/sign-in`

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md, modified by .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md

## Requirement: No sign-up control

The system SHALL show no sign-up control.

### Scenario: Sign-in page

- WHEN `/sign-in` is shown
- THEN it has no link, button or form for creating an account

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md

## Requirement: No auth HTTP endpoints

The system SHALL expose no Better Auth HTTP endpoint.

### Scenario: Direct sign-up or account change

- WHEN `POST /api/auth/sign-up/email`, `/api/auth/sign-in/email`, `/api/auth/update-user`, `/api/auth/change-email` or `/api/auth/delete-user` is called, with or without a session
- THEN the response is 404 and no user, account or session record changes

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md

## Requirement: Account without membership

The system SHALL show no panel data to an account that has neither a member profile nor the Operator role in the configured Organization, and SHALL tell it to contact its organization without naming a board.

### Scenario: Account without a profile

- WHEN an account with neither a member profile nor the Operator role in the configured Organization signs in or opens `/me`
- THEN it lands on `/no-membership`, which shows „Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.” and offers only sign-out

Source: .ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md, modified by .ai/specs/implemented/2026-11-28-access-operator-without-membership.md

## Requirement: Sign-out

The system SHALL end the session on sign-out.

### Scenario: Member signs out

- WHEN a signed-in user chooses „Wyloguj”
- THEN the session row is deleted, the cookie is cleared, they land on `/sign-in`, and replaying the old cookie on `/me` redirects to `/sign-in`

Source: .ai/specs/implemented/2026-11-23-access-sign-in.md

## Requirement: Actions require a membership session

The system SHALL refuse every Member or Operator action from a caller without a valid session, or with neither a member profile nor the Operator role in the configured Organization, with `auth.unauthenticated`, and SHALL change no data.

### Scenario: Anonymous or expired session

- WHEN an action is called with no session cookie, an expired session or an ended session
- THEN the result is `{ ok: false, error: "auth.unauthenticated" }` and no row changes

### Scenario: No role in the Organization

- WHEN an account with neither a member profile nor the Operator role in the configured Organization calls any action
- THEN the result is `auth.unauthenticated` and no row changes

Source: .ai/specs/implemented/2026-11-23-access-operator-only.md, modified by .ai/specs/implemented/2026-11-28-access-operator-without-membership.md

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

Source: .ai/specs/implemented/2026-11-23-access-operator-only.md

## Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `operatorAction` does not declare a non-empty list of named actions from the catalogue;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard, or a Backoffice page or data-loading Backoffice layout does not call `requirePermission` with exactly the named actions assigned to it;
- a named-action argument is wider than one named action per element;
- an `operatorAction` is missing from the authorization registry, or its registry entry names different named actions than its source.

### Scenario: Contributor wraps an Operator action in memberAction

- WHEN a `features/x/actions.ts` exports `memberAction("xAction", …)` that is not on the allow-list
- THEN `npm run check` fails and names the export

### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

### Scenario: Contributor adds a Backoffice page without the guard

- WHEN `app/(operator)/backoffice/x/page.tsx` does not call `requirePermission(…)`, or calls it with named actions other than those assigned to its path
- THEN `npm run check` fails and names the file

### Scenario: Contributor adds an Operator action without named actions

- WHEN a `features/x/actions.ts` exports `operatorAction("xAction", xSchema, …)` without a named-action list
- THEN `npm run check` fails and names the export

Source: .ai/specs/implemented/2026-11-23-access-operator-only.md, modified by .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md and .ai/specs/2026-12-08-access-named-actions.md

## Requirement: A refused form submission says why

The system SHALL show a refused action's reason above the form in Polish, SHALL fall back to a generic message for a code it does not know, and SHALL offer a sign-in link when the session has ended.

### Scenario: Session ended while the form was open

- WHEN an Operator's session ends and they then submit the add form
- THEN the form shows „Sesja wygasła. Zaloguj się ponownie.” with a „Zaloguj się” link to `/sign-in`, and nothing is saved

> Known gap ([#45](https://github.com/warnapl/open-members/issues/45), accepted by the owner on 2026-11-25): today the browser is sent to `/sign-in` instead, and the typed values are lost. Nothing is saved. Clearing the ended session's cookie inside the Server Action makes Next.js re-render the page, and the page guard redirects.

### Scenario: Operator role removed while the form was open

- WHEN an Operator is changed to a Member and then submits the add form
- THEN the form shows „Nie masz uprawnień do tej operacji.” and nothing is saved

Source: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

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

Source: .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md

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

Source: .ai/specs/implemented/2026-11-27-access-landing.md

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

Source: .ai/specs/implemented/2026-11-27-access-landing.md

## Requirement: An Operator who is not a Member uses only „Zaplecze”

The system SHALL let an Operator without a Member profile in the configured Organization use every Operator page and action, with Operator-specific navigation („Zaplecze”, „Członkowie”, „Przelewy”, sign-out), and SHALL give them no Member navigation, panel switch, card, membership number, dues or Member-list/picker entry. Operators who are also Members SHALL retain their own Member panel, card, dues and Member-list entry, with visible links between workspaces. Member routes SHALL redirect Operator-only accounts to `/backoffice`; Member-only actions for such accounts SHALL be refused with `auth.forbidden` without changes. An Operator only in another Organization with no role here SHALL reach `/no-membership` and receive `auth.unauthenticated` from actions.

### Scenario: Operator-only navigation

- WHEN an Operator without a Member profile opens an Operator page
- THEN the three Operator destinations and sign-out are reachable and no Member link is shown.

### Scenario: Both roles

- WHEN an Operator with a Member profile signs in
- THEN `/backoffice` opens with Operator navigation and a link to their own Member home; their card, dues and Member-list row are unchanged.

### Scenario: Operator opens Member route or action

- WHEN an Operator without a Member profile opens `/me`, `/me/payments` or `/me/details`, or calls a Member action
- THEN page requests redirect to `/backoffice` without Member data; the action refuses with `auth.forbidden`, without changes.

### Scenario: Operator-only account in member list or picker

- WHEN the members list or settle Member picker is opened
- THEN an account without a Member profile is absent.

### Scenario: Operator role only elsewhere

- WHEN an account with the Operator role only in a different Organization and no Member profile here signs in or calls an action
- THEN `/no-membership` is the landing and the action returns `auth.unauthenticated`.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: Backoffice pages require their named actions

The system SHALL redirect a signed-in user with a role in the configured Organization from a page under `/backoffice` to `/me` when they lack any of the page's named actions, and SHALL render the page for a user who holds them all.

### Scenario: Member opens the Backoffice

- WHEN a Member who is not an Operator, or an Operator of another Organization who is only a Member here, opens `/backoffice` or `/backoffice/transfers`
- THEN they are redirected to `/me`

### Scenario: Operator opens any Backoffice page

- WHEN an Operator, with or without a member profile, opens any page under `/backoffice`
- THEN the page renders as before

### Scenario: A role lacks the page's named action

- WHEN a role holds every named action except `transfers.view` and its holder opens `/backoffice/transfers`
- THEN they are redirected to `/me`

Source: .ai/specs/2026-12-08-access-named-actions.md

## Requirement: Operator actions require their named actions

The system SHALL refuse an Operator action with `auth.forbidden` when a signed-in caller with a role in the configured Organization lacks any of the action's named actions, before reading the input, and SHALL change no data.

### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization who is not an Operator calls an Operator action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

### Scenario: A role lacks one of two named actions

- WHEN a role holds every named action except `transfers.settle` and its holder calls `createTransferAndSettleAction` with valid input
- THEN the result is `auth.forbidden` and no Transfer is created

Source: .ai/specs/2026-12-08-access-named-actions.md

## Requirement: The Operator role holds every named action

The system SHALL define the named actions `members.view`, `transfers.view`, `transfers.create`, `transfers.edit`, `transfers.delete`, `transfers.import`, `transfers.settle`, `organization.edit` and `rates.edit`, SHALL give the Operator role all of them, and SHALL give the Member role none.

### Scenario: Operator after the change

- WHEN an Operator uses any Backoffice page or Operator action that worked before this change
- THEN it works exactly as before

### Scenario: The role map

- WHEN the role map is read
- THEN `operator` holds the nine named actions, including `organization.edit` and `rates.edit`, and `member` holds none

Source: .ai/specs/2026-12-08-access-named-actions.md
