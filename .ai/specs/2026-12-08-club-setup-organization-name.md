# Club setup: an Operator renames the Organization in the Backoffice

Extends: .ai/specs/implemented/2026-11-23-access-operator-only.md
Extends: .ai/specs/implemented/2026-11-29-application-layout.md

Status: **Approved by the product owner, 2026-12-08.** The owner answered Q1–Q6 the same day (see [Resolved questions](#-resolved-questions)) and accepted the mockup, revision 1.

Issues: #125

Story: [#125](https://github.com/warnapl/open-members/issues/125) `club-setup/organization-name`, with its task [#133](https://github.com/warnapl/open-members/issues/133) `club-setup/organization-name/named-actions` · Epic [#120](https://github.com/warnapl/open-members/issues/120) · Depends on: none
Design authority: [product brief](product-brief.md) (Scope › S1 and S3; D37, D39, D41, D55, D56, D59) · [engineering standards](engineering-standards.md) (Server-side role and ownership checks; Input validation; Test placement)

## 📝 TLDR

A real club needs its own name in the app, but today the name is a database column set by the demo seed that no screen shows or changes. After this spec, an Operator changes the name on a new „Ustawienia” page in „Zaplecze”, and both workspaces show it in their brand and in every tab title, in place of "Open Members"; the currency is shown read only and the slug not at all (D59). Before that, every existing Operator page, Server Action and query is authorized by a named action such as `transfers.edit` (D56), which the Operator role holds all of, so an admin role can later be split out by remapping actions instead of rewriting checks.

## ✅ Resolved questions

Answered by the product owner on 2026-12-08:

| Q   | Question                                                                                         | Answer                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | One spec or two for #125 and #133?                                                               | One spec, two phases: named actions first (#133), then the rename (#125). Each phase ships as its own PR.                                                                                                                                                            |
| Q2  | Where does the app show the name?                                                                | In the workspace brand of both workspaces, in place of "Open Members", and in every workspace tab title, for example „Mój panel · Klub Gumowej Kaczki”. `/sign-in` and `/no-membership` keep "Open Members".                                                         |
| Q3  | Where does the form live?                                                                        | A new page `/backoffice/settings`, „Ustawienia”, in the Operator navigation. #126 adds the Rates to it.                                                                                                                                                              |
| Q4  | How fine are the named actions?                                                                  | One per area and verb: `members.view`, `transfers.view`, `transfers.edit`, `settlement.settle`, `organization.edit`, and `rates.edit`, declared now for #126.                                                                                                        |
| Q5  | #133 asks for a named action on every existing Operator page. What about the `/backoffice` home? | An approved exception: the home needs only the Operator role, because any refusal from it would loop (`/me` and `/no-membership` both lead back). Each part of the home (the unsettled count, each shortcut) shows only with its own named action. Recorded on #133. |
| Q6  | A mockup, or a waiver of the Definition of Ready item?                                           | A mockup: [.ai/prototypes/organization-name](../prototypes/organization-name/README.md), revision 1, accepted on 2026-12-08.                                                                                                                                         |

## 📝 Problem Statement

D55 makes the app usable by one real club, and D59 makes the Organization's name editable in the Backoffice. Today the only Organization is the demo seed's „Klub Gumowej Kaczki” (`npm run setup` is specified by #123 and not built), and nothing in the app reads `organizations.name`: the only queries on `organizations` look up the id by slug (`apps/web/src/server/org-context.ts:56`) and the currency (`apps/web/src/features/transfers/queries.ts:132`). The brand (`apps/web/src/features/auth/components/workspace-brand.tsx:64`) and every tab title read "Open Members". A Member cannot see which club the panel belongs to, and a club whose name was mistyped at setup needs a shell and SQL to fix it.

Every Operator check asks one question, "is this account an Operator?" (`operatorAction` in `apps/web/src/server/action-wrappers.ts`, `requireOperator()` in `apps/web/src/server/guards.ts`). D56 wants each Operator action checked by name, so that S6 can later give an admin role `organization.edit` and `rates.edit` while a treasurer or an external accountant (A02) keeps the daily work. The page and the action of this story are the first ones that an admin role would own, so the mechanism lands first.

## 📝 Proposed Solution

**Phase 1, named actions (#133).** A fixed catalog of six named actions and a map from role to the named actions it holds live in `apps/web/src/server/named-actions.ts` and `role-named-actions.ts`. For now `operator` holds all six and `member` none, so no user sees a change. Three places check them:

- `operatorAction(name, namedAction, schema, handler)` replaces its role check with the named action. A caller without it gets today's `auth.forbidden`, before the input is read.
- Operator pages call `requireNamedAction(namedAction)` instead of `requireOperator()`. A caller without it is sent to their landing (`panelHome`): a Member to `/me`, as today; an Operator lacking it to `/backoffice`. The `/backoffice` home keeps `requireOperator()`, because it is the workspace's entry and the landing for every Operator, so it can never loop; this is the owner-approved exception to #133's "every page" (Q5). Its unsettled count needs `transfers.view` and each shortcut its target's named action, and each is shown only with it.
- Every Operator query calls `assertNamedAction(ctx, namedAction)` first and throws `auth.forbidden` before any database call without it. Pages have already checked, so this never fires in normal use; it keeps a query safe when a later page reuses it.
- **A page's named action covers every query it calls, or the page asks `can` before calling the query.** Today one page crosses areas: `/backoffice/transfers/settle/done` (`settlement.settle`) shows the unsettled count (`transfers.view`), so it shows the count only with `transfers.view`, as the home does.

**Phase 2, the rename (#125).** `/backoffice/settings` („Ustawienia”, needs `organization.edit`) holds the name form and the currency, read only. `renameOrganizationAction` saves a trimmed name of 1–120 characters for the caller's Organization, taken from `ctx`. The panel chrome reads the name once per request and shows it in the brand, and each workspace page composes its whole tab title, „<page> · <name>”.

**Alternatives not taken.**

- An Organization-admin role now: D56 chose named actions with the admin role later (S6).
- A named action per Server Action or query (about fifteen): Q4. Areas match how an admin role would be split, settings versus daily work.
- A separate spec for #133: Q1.
- The name only inside „Zaplecze”: Q2. A Member would never see it.
- A static check that every Operator query is registered: the standards leave query registration to review ("Query registration is checked in review"), and changing that is not needed for D56. The runtime matrix covers every registered query.
- A database `CHECK` on the name's length: the standards keep `CHECK`s for money and currency. The name has one write path, the shared Zod schema, which #123's setup reuses.

## 📝 Market check

- **WordPress** keeps the site title under Settings › General and shows it in the admin bar and in every `<title>`, guarded by the named capability `manage_options`. Its capabilities are fine-grained (about seventy) and roles bundle them. That is the shape D56 asks for; this spec stops at six until a second role exists.
- **CiviCRM** names coarse permissions per area ("access CiviContribute", "edit contributions", "administer CiviCRM") and keeps the organization's name and address on one settings page. It confirms area-level names, and the split between daily work and administration.
- **Odoo** shows the company name in the top bar and edits it in Settings, with access rights per group. Its multi-company switcher is SaaS territory (N01) and is skipped.

What they carry that this spec skips: a logo, an address and contact details, per-language names, and an edit history. None is asked for by the brief; a logo or contact details would need a decision row.

## 📝 Delta

### Capability: access

#### ADDED Requirement: Operator actions are authorized by named actions

The system SHALL authorize every Operator page, Server Action and query by one named action from a fixed catalog: `members.view`, `transfers.view`, `transfers.edit`, `settlement.settle`, `organization.edit` and `rates.edit`. The Operator role SHALL hold every named action, and the member role none.

##### Scenario: Operators see no change

- WHEN the Operator of A opens every page under `/backoffice` and calls every Operator action with valid input
- THEN each page renders and each action succeeds, as before named actions

##### Scenario: A query is called without the named action

- WHEN code calls a registered Operator query with the context of a Member of A who is not an Operator
- THEN the query throws `auth.forbidden` before any database call

##### Scenario: A role that lacks a named action

- WHEN, under a test role map in which `operator` lacks `members.view`, an Operator opens `/backoffice/members` and then `/backoffice`
- THEN the first is redirected to `/backoffice`, which renders without „Członkowie” in the navigation or among the shortcuts

#### MODIFIED Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in user from a page under `/backoffice` when they lack the page's named action: to `/me` when they are not an Operator, and to `/backoffice` when they are an Operator without it. `/backoffice` itself SHALL require only the Operator role.

##### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/backoffice`, `/backoffice/transfers` or `/backoffice/settings`
- THEN they are redirected to `/me`

Frozen by: `apps/web/tests/integration/authorization/authorization-matrix.int.test.ts`

#### MODIFIED Requirement: Operator actions require the Operator role

The system SHALL refuse every Operator action called by a signed-in caller who does not hold the action's named action in the configured Organization with `auth.forbidden`, and SHALL change no data. Only the Operator role holds named actions.

##### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization calls an Operator action, including `renameOrganizationAction`, with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

##### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

Frozen by: `apps/web/tests/integration/authorization/authorization-matrix.int.test.ts`

#### MODIFIED Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `operatorAction` does not name a catalog named action as a string literal;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard, where an `(operator)` page other than `/backoffice` calls `requireNamedAction` with a catalog named action as a string literal;
- an `operatorAction` is missing from the authorization registry.

##### Scenario: Contributor wraps an Operator action in memberAction

- WHEN a `features/x/actions.ts` exports `memberAction("xAction", …)` that is not on the allow-list
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

##### Scenario: Contributor adds an Operator page without a named action

- WHEN `app/(operator)/backoffice/x/page.tsx` calls `requireOperator()`, or `requireNamedAction` with a name outside the catalog
- THEN `npm run check` fails and names the file

Frozen by: `apps/web/src/server/enforcement.test.ts`

#### MODIFIED Requirement: The Operator panel is „Zaplecze” at /backoffice

The system SHALL serve the Operator panel's pages under `/backoffice`, name the panel „Zaplecze”, and SHALL NOT serve any page under `/operator`.

##### Scenario: Operator opens the panel

- WHEN an Operator of „Klub Gumowej Kaczki” chooses „Zaplecze” in the navigation
- THEN `/backoffice` opens with the heading „Zaplecze” and the document title „Zaplecze · Klub Gumowej Kaczki”

##### Scenario: Operator pages live under /backoffice

- WHEN an Operator opens the members list, the Transfer register, the settings, or the add, import, edit, delete or settle page
- THEN its URL starts with `/backoffice`, and no page shows „Panel zarządu”

##### Scenario: The old URL is gone

- WHEN anyone, signed in or not, opens `/operator` or a path under it, such as `/operator/transfers?page=2`
- THEN the response is the not-found page, with no redirect

Frozen by: `apps/web/e2e/member-signs-in.spec.ts`

#### MODIFIED Requirement: An Operator who is not a Member uses only „Zaplecze”

The system SHALL let an Operator without a Member profile in the configured Organization use every Operator page and action, with Operator-specific navigation („Zaplecze”, „Członkowie”, „Przelewy”, „Ustawienia”, sign-out), and SHALL give them no Member navigation, panel switch, card, membership number, dues or Member-list/picker entry. Operators who are also Members SHALL retain their own Member panel, card, dues and Member-list entry, with visible links between workspaces. Member routes SHALL redirect Operator-only accounts to `/backoffice`; Member-only actions for such accounts SHALL be refused with `auth.forbidden` without changes. An Operator only in another Organization with no role here SHALL reach `/no-membership` and receive `auth.unauthenticated` from actions.

##### Scenario: Operator-only navigation

- WHEN an Operator without a Member profile opens an Operator page
- THEN the four Operator destinations and sign-out are reachable and no Member link is shown.

The other scenarios of this requirement are unchanged.

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`

### Capability: organization-settings

#### ADDED Requirement: An Operator renames the Organization

The system SHALL let a caller with `organization.edit` change the configured Organization's name on `/backoffice/settings` to a text of 1–120 characters after trimming, and SHALL apply it only to the caller's Organization, ignoring any Organization selector in the input.

##### Scenario: Rename

- WHEN an Operator saves „Klub Gumowej Kaczki Kraków” on `/backoffice/settings`
- THEN the page shows „Zapisano nazwę organizacji.”, the field holds the new name, and the brand and the tab title show it

##### Scenario: Invalid name

- WHEN an Operator saves a name of only spaces, or of 121 characters
- THEN the field shows „Podaj nazwę organizacji.” or „Nazwa może mieć najwyżej 120 znaków.”, and the name does not change

##### Scenario: Another Organization stays unchanged

- WHEN the Operator of A calls `renameOrganizationAction` with a valid name plus `organizationId` set to B
- THEN A's name changes and B's does not

#### ADDED Requirement: The currency and the slug are not editable in the app

The system SHALL show the Organization's currency on `/backoffice/settings` as read-only text, and SHALL offer no field or action that changes the currency or the slug.

##### Scenario: Settings page

- WHEN an Operator opens `/backoffice/settings`
- THEN it shows „Waluta: PLN” with „Waluty nie można zmienić w aplikacji.”, one text field, „Nazwa organizacji”, and no mention of the slug

##### Scenario: Extra fields are ignored

- WHEN the Operator of A calls `renameOrganizationAction` with a valid name plus `currency: "EUR"` and `slug: "other"`
- THEN only the name changes

### Capability: application-layout

#### ADDED Requirement: The workspaces show the Organization's name

The system SHALL show the configured Organization's name, in place of "Open Members", in the brand of the Member and Operator workspaces and at the end of every workspace tab title, as „<page> · <name>”. `/sign-in` and `/no-membership` SHALL keep "Open Members". A renamed Organization SHALL show its new name on the next page load.

##### Scenario: Member sees the club

- WHEN Kuba, a Member of „Klub Gumowej Kaczki”, opens `/me`
- THEN the header brand reads „Klub Gumowej Kaczki” and the tab title is „Mój panel · Klub Gumowej Kaczki”

##### Scenario: Long name at a narrow width

- WHEN the name has 120 characters and an Operator opens `/backoffice` at 360 CSS px
- THEN the brand shows one line ending in an ellipsis, the header keeps its controls on screen, and the page does not scroll sideways

##### Scenario: Signed-out pages

- WHEN a visitor opens `/sign-in`
- THEN the brand and the tab title read "Open Members"

##### Scenario: A name with a placeholder

- WHEN the Organization is named „Klub 100%s Kaczki” and an Operator opens `/backoffice/settings`
- THEN the tab title is „Ustawienia · Klub 100%s Kaczki”

#### MODIFIED Requirement: Operator navigation and overview support existing work

The system SHALL offer „Zaplecze”, „Członkowie”, „Przelewy” and „Ustawienia” in every Operator workspace page, each only to a caller who holds its named action (`members.view`, `transfers.view`, `organization.edit`; „Zaplecze” to every Operator); at narrow widths the destinations SHALL be accessible through a drawer, and at wide widths through a sidebar. The Operator home SHALL show its Organization's current unsettled Transfer count to a caller with `transfers.view`, and direct shortcuts to existing Member list, Transfer register, manual entry and CSV import routes, each to a caller with its target's named action. Failed count loading SHALL be explicitly distinguishable from zero; without `transfers.view` the count section SHALL be absent, not shown as zero or failed.

##### Scenario: Outstanding work

- WHEN an Operator opens `/backoffice` with three unsettled Transfers in their Organization
- THEN the overview shows three and an actionable route to the register, with shortcuts to add/import and members.

##### Scenario: No work or unavailable count

- WHEN there are no unsettled Transfers, or the count cannot be read
- THEN the overview shows the zero state or a clear unavailable message respectively, and shortcuts remain available.

##### Scenario: Settings in the navigation

- WHEN an Operator opens any page under `/backoffice`
- THEN „Ustawienia” is in the sidebar or the drawer, after „Przelewy”, and leads to `/backoffice/settings`

##### Scenario: Narrow menu

- WHEN an Operator at 390 CSS px opens and dismisses the drawer with keyboard or touch
- THEN all authorized destinations are reachable and focus returns appropriately; at wide width the sidebar supplies those same destinations.

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`

## 📝 Architecture

Primary module: `apps/web/src/server` (named actions, guards, wrapper). New feature folder: `apps/web/src/features/organization` (schema, queries, actions, settings form). Changed: the panel chrome (`features/auth`), the title of every workspace page, and every Operator page and query. No change to `packages/core`: neither the name nor the authorization map is a dues rule.

**Named actions** (`src/server/named-actions.ts`):

- `NAMED_ACTIONS`: the six names as a `const` tuple; `NamedAction` is its union type.
- `ROLE_NAMED_ACTIONS: Record<OrgRole, readonly NamedAction[]>`, alone in `src/server/role-named-actions.ts` so tests can mock it: `operator` → all six, `member` → none. S6 changes this map, not the call sites.
- `can(ctx, namedAction)`: whether any of `ctx.roles` holds it. The one way code asks. `hasRole` stays for workspace questions (the switch, the landing).
- `assertNamedAction(ctx, namedAction)`: throws `Error("auth.forbidden")` when `can` is false. Queries call it as their first statement.

**The map of existing work.** Each Operator action, page and query takes exactly one named action:

| Named action        | Server Actions                                                                                                                                                   | Queries                                                                                      | Pages                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `members.view`      | —                                                                                                                                                                | `listMembers`                                                                                | `/backoffice/members`                                                                |
| `transfers.view`    | —                                                                                                                                                                | `listTransfers`, `countUnsettledTransfers`                                                   | `/backoffice/transfers`; the count on `/backoffice`                                  |
| `transfers.edit`    | `createTransferAction`, `createTransferAndSettleAction`, `correctTransferAction`, `deleteTransferAction`, `previewTransferImportAction`, `importTransfersAction` | `getTransferForEdit`, `getTransferDeletion`, `listTransferMatchKeys`, `organizationCurrency` | `/backoffice/transfers/new`, `/import`, `/[transferId]/edit`, `/[transferId]/delete` |
| `settlement.settle` | `settleTransferAction`                                                                                                                                           | `getSettleForm`, `resolveSettleQueue`                                                        | `/backoffice/transfers/[transferId]/settle`, `/settle`, `/settle/done`               |
| `organization.edit` | `renameOrganizationAction` (phase 2)                                                                                                                             | `getOrganizationSettings` (phase 2)                                                          | `/backoffice/settings` (phase 2)                                                     |
| `rates.edit`        | — (#126)                                                                                                                                                         | — (#126)                                                                                     | — (#126)                                                                             |

`createTransferAndSettleAction` saves a Transfer and redirects to the settle page, which checks `settlement.settle` itself. `/backoffice` and `/backoffice/transfers/settle/done` show the unsettled count only when `can(ctx, "transfers.view")`, so neither page calls a query outside its own named action. The test fixtures `fixtureRenameProfileAction` and `fixtureListProfileIds` take `members.view`; #127 moves the rename fixture to its `members.edit`. Shared helpers that take a context but are no entry point, such as `loadMemberDues` and `registerPosition`, check nothing; their callers have.

**Reading the name.** No new query: `getConfiguredOrganization()` (`src/server/org-context.ts`), which every guard already runs once per request under React `cache()`, also selects `name`. Every role in the Organization may see its name, so showing it needs a role but no named action. It looks the Organization up by the deployment's slug only, so it cannot return another Organization's name. No `use cache`: a rename shows on the next request.

- `PanelNav` already calls `requireOrgContext()`; it then passes `(await getConfiguredOrganization()).name` to `WorkspaceBrand`. Its `name` prop is optional and defaults to "Open Members", which `/sign-in` and `/no-membership` keep. The brand truncates to one line in headers (two in the sidebar) with CSS only, so the full name stays in the DOM for screen readers.
- `workspaceName()` in `guards.ts` returns the name when the request's account holds a role in the configured Organization, and null otherwise. Like `redirectIfSignedIn`, it reads `headers()` before its `try`, so Next's dynamic-usage signal is never caught; only the session and database reads are caught, and they give null.
- Each workspace page replaces its static `metadata` with `export const generateMetadata = () => workspaceMetadata("Ustawienia")`. `workspaceMetadata(label)` (`src/server/guards.ts`) calls `workspaceName()` (no redirect; pages redirect) and returns `{ title: { absolute: "<label> · <name>" } }`, or "<label> · Open Members" for null. It does not use a layout `title.template`: the installed Next.js resolver replaces every `%s` in a template, so a name such as „Klub 100%s Kaczki” would be corrupted; an absolute title keeps it literally. No layout changes, so the panel-layout rule in `enforcement.ts` is untouched. Every panel page already defers to request time inside `<Suspense>`, so runtime metadata streams with it (Next docs, `generate-metadata.md`, "With Cache Components"); the build fails loudly if a page is not.
- After a save with JavaScript, the redirect must re-render the shared chrome, or the brand keeps the old name until the next navigation. The implementation checks this against the bundled docs and, if needed, calls `refresh()` from `next/cache` (`refresh.md`) in the action before `redirect`. The E2E saves with JavaScript and asserts the brand.

**Navigation.** Each Operator destination in `features/auth/panel-nav.ts` carries its named action, and `panelNavItems` filters by `can`. „Ustawienia” gets a sliders icon drawn like the others in `workspace-brand.tsx`, as in the mockup.

**Coordination with sibling specs.**

- #123 (first install, drafted in parallel) asks for the name at setup. Both use `organizationNameSchema` from `features/organization/schemas.ts`; whichever lands first creates it.
- #126 (Rates) adds its form to `/backoffice/settings` and uses `rates.edit`. Whether the page then needs both named actions or shows each section by its own is for #126.
- #127 (members register) adds `members.edit` to the catalog and the `operator` map.

## 📝 Data Model

No schema change. `organizations.name` (`text NOT NULL`) exists; the rename writes it with `db.organization.update({ where: { id: ctx.organizationId }, data: { name } })`, which also bumps `updated_at`. No history is kept. The rename logs nothing beyond the wrapper's refusal log, whose fields stay as the standards limit them (event, action name, account id); the name is never logged.

## 📝 API Contracts

**`renameOrganizationAction`** (`features/organization/actions.ts`), `operatorAction("renameOrganizationAction", "organization.edit", renameOrganizationSchema, …)`:

- Input: `{ name }`, as `FormData` from the browser or a plain object from a direct call. `renameOrganizationSchema = formInput(["name"], z.object({ name: organizationNameSchema }))` (`src/features/forms/form-input.ts`), so `FormData` is read field by field and only `name` is read; a `File` or a repeated `name` gets „Nieprawidłowa wartość pola.”. `organizationNameSchema` = `z.string().trim().min(1, "Podaj nazwę organizacji.").max(120, "Nazwa może mieć najwyżej 120 znaków.")`, also refusing control characters (line breaks from a direct call) with „Nazwa nie może zawierać znaków sterujących.”. Unknown keys (`organizationId`, `currency`, `slug`) are never read from `FormData` and are stripped from a plain object.
- Success: `redirect("/backoffice/settings?saved=name")`, like the Transfer forms.
- Errors: `fieldErrors.name`; `auth.unauthenticated`, `auth.forbidden` from the wrapper. A missing Organization throws `org.not_configured`, as everywhere.

**`getOrganizationSettings(ctx)`** (`organization.edit`): `{ name, currency }`.

**`workspaceName()`** (`src/server/guards.ts`): the configured Organization's name for a caller with a role, else null. **`workspaceMetadata(label)`**: the page's absolute title from it.

## 📝 UI/UX

**`/backoffice/settings`, „Ustawienia”.** One section, „Organizacja”, built from `Field`, `FieldLabel`, `Input`, `FieldError` and `Button`, copying `sign-in-form.tsx`, with `noValidate` as the standards require.

- **Without JavaScript** the page meets the same contract as the other streamed forms, and no more: the server renders the form, with the current name, into the document, and a native submit posts it to the action and lands on `?saved=name`. Cache Components stream request-time content into a hidden region that a script reveals, so with scripts off the form is in the document but not shown; `e2e/settle-suggestions.spec.ts` documents this for the settle form. Making it visible would mean rendering request-time data outside `<Suspense>`, which Cache Components refuses (engineering standards, UI). The E2E checks this contract with JavaScript disabled, as that test does.

- Field „Nazwa organizacji”, prefilled, `maxLength={120}`, `autoComplete="organization"`, with the hint „Widać ją w nagłówku aplikacji i w tytułach kart przeglądarki.”. Button „Zapisz nazwę”.
- Below it, as text: „Waluta: PLN” and, in `text-muted-foreground`, „Waluty nie można zmienić w aplikacji.”.
- After `?saved=name`: a `role="status"` line „Zapisano nazwę organizacji.” above the form, in `text-success` with the text carrying the meaning.
- A refused save shows the shared refusal messages above the form (`action-error-message.ts`).
- Tab title: „Ustawienia · <name>”.

Copy names no actor (D39).

Prototype: .ai/prototypes/organization-name/index.html (revision 1, SHA-256 `da7179713d918ab728bca70a4dd3dc3fcae665bbf98d6e699f5bfd49e82117c4`), accepted by the product owner on 2026-12-08 („approve”). Accepted scope: the settings page, „Ustawienia” in the navigation, and the name in the brand and tab titles. It shows the page at 1440 and 390 px, the empty-name error, the saved state, a 120-character name in the sidebar, the drawer and the 360 px Member header, and a name containing „%s” in the title.

## 📝 Edge Cases & Failure Scenarios

- **Only spaces, 121 characters, a line break:** the field error; nothing saved.
- **The same name saved again:** success, the status line; `updated_at` moves.
- **Two Operators rename at once:** the last save wins; the other sees the winner's name on their next load. Acceptable for one free-text field; no `version` column.
- **The Operator role is removed while the form is open:** „Nie masz uprawnień do tej operacji.”, nothing saved (existing behavior).
- **Session ended:** as today ([#45](https://github.com/warnapl/open-members/issues/45) known gap).
- **The name is markup, for example `<b>Klub</b>`:** React and Next escape it in the page and the title; it shows literally.
- **The name contains `%s`:** the title shows it literally, because titles are absolute, never templated.
- **The database is unreachable:** the panel chrome fails as it does today (`requireOrgContext()` throws); `workspaceName()` gives null, so the title falls back to "Open Members" rather than failing first.
- **A long name in the Member header at 360 px:** one line with an ellipsis; the appearance-switch narrow-header layout keeps its controls (an E2E check at 360 px).
- **An Operator without a named action (impossible until S6):** pages send them to `/backoffice`, actions answer `auth.forbidden`, the navigation hides the destination, the home hides the count and the shortcuts it lacks, and the settle completion page hides the count. Covered by unit and integration tests with a test role map, since no real role lacks one.

## 📝 Risks & Impact Review

- **Every Operator call site changes in phase 1.** The risk is a page or action mapped to the wrong named action, which no user would notice while the Operator holds all six. The map table above is the review target, and the registry records each entry's named action so a later remap shows in one diff.
- **Tab titles become per Organization.** Bookmarks and browser history show the club's name; E2E tests asserting "· Open Members" change. The product name stays on `/sign-in`, `/no-membership` and the README.
- **Reversibility.** Both phases are code only, with no migration. Reverting phase 2 brings "Open Members" back; the saved name stays in the column. Reverting phase 1 restores the role checks.
- **No new dependency, no new public route.** `/backoffice/settings` is guarded like every Operator page.
- **Product call, not a defect:** an external accountant who is an Operator can rename the club (D56 accepts this until S6).

## 📝 Decisions in play

- D56 — named actions, the Operator holds all, an admin role later (owner: product owner). This spec fixes the first catalog (Q4).
- D59 — the name is editable; the currency and the slug are not (owner: product owner).
- D55 — the real-club milestone this belongs to (owner: product owner).
- D37, D41 — an Operator need not be a Member; landing by highest role. The named-action redirect reuses `panelHome`.
- D39 — copy names no actor.

None is superseded. The `/backoffice` exception (Q5) narrows #133's "every existing Operator page", not a brief decision: D56 names actions, not pages.

## 📋 Phasing

1. **Phase 1, named actions (#133).** Operators and refused callers see no change. Ships alone; #126 and #127 build on it.
2. **Phase 2, the rename (#125).** The settings page, the brand and the tab titles. Needs phase 1.

## 📋 Implementation Plan

### Phase 1: named actions (#133)

1. **Characterize.** Confirm that the matrix's page-redirect and action-refusal cases (`authorization-matrix.int.test.ts`) and the enforcement cases (`enforcement.test.ts`) cover every current Operator page and action; add any missing one, run it green on unchanged code, and commit it alone.
2. **Catalog.** Add `src/server/named-actions.ts` (`NAMED_ACTIONS`, `can`, `assertNamedAction`) and the role map alone in `src/server/role-named-actions.ts` (`ROLE_NAMED_ACTIONS`), so tests can replace the map with `vi.mock` without touching the catalog or the checks. Unit tests: the Operator holds all six, the Member none, a dual-role context holds all, and `assertNamedAction` throws `auth.forbidden` under a test map that withholds one.
3. **Guard and page classification.** Add `requireNamedAction` to `guards.ts` (redirects: `/sign-in`, `/no-membership`, then `panelHome`) and switch every Operator page except `/backoffice` to it per the map. In the same step, change `enforcement.ts` so an `(operator)` page must call `requireNamedAction` with a catalog string literal and `/backoffice/page.tsx` is classified by path with `requireOperator`, so `npm run check` stays green; add the failing-fixture cases. The count on `/backoffice` and `/settle/done` and each home shortcut render only with their named action. The matrix's page cases stay green unchanged. Add a test that would fail if pages still checked only the role: under a test role map that withholds one named action from `operator`, the Operator of A calling `requireNamedAction` with it is redirected to `/backoffice`, for each of the six; and the home renders without „Członkowie” when `members.view` is withheld.
4. **Wrapper.** Give `operatorAction` its named-action argument, check `can` in place of `hasRole`, and update the seven actions and two fixtures. Add `namedAction` to each registry entry. The matrix's action cases stay green unchanged. Add the missing-permission case for every registered action: under a test role map that withholds that entry's named action from `operator`, the Operator of A gets `auth.forbidden` with valid input and every application table's snapshot is unchanged. A role-only check would let these calls through, so the case fails until the wrapper checks the named action.
5. **Queries.** Add `assertNamedAction` as the first statement of each registered Operator query. Add two matrix cases for every registered query, each asserting `auth.forbidden` with no database call (a spy on the client): one with a Member's context of A, and one with the Operator of A under a test role map that withholds the entry's named action.
6. **Action check.** Extend `enforcement.ts` so an `operatorAction`'s second argument is a catalog string literal, with failing-fixture cases. The static checks learn the catalog by parsing `NAMED_ACTIONS` from `src/server/named-actions.ts` with the TypeScript compiler, as they parse everything else; they never import it.
7. **Navigation.** Give each Operator destination its named action and filter `panelNavItems` by `can`; unit-test with a test map that withholds `members.view`.
8. **Docs.** Update the engineering standards (Server-side role and ownership checks), `apps/web/AGENTS.md` (Server code and authorization) and the request flow in `docs/architecture.md` (`operatorAction("settleTransferAction", "settlement.settle", schema, handler)`, and step 2 checking the named action instead of the `operator` role) to name `requireNamedAction`, the wrapper's new argument, the catalog and the role map.

### Phase 2: the rename (#125)

9. **Characterize.** The tests that pin today's brand, titles and navigation are `panel-nav.test.ts` (three Operator destinations), `e2e/member-signs-in.spec.ts` (title „Zaplecze · Open Members”) and `e2e/appearance.spec.ts` (brand "Open Members"); run them green on phase 1's code and commit any gap alone.
10. **Name rule and data.** Add `features/organization/schemas.ts` (`organizationNameSchema`, unless #123 landed it, and `renameOrganizationSchema` through `formInput`) with unit tests for trim, empty, 120 and 121 characters, a line break, `FormData` input, and a repeated `name`; `queries.ts` (`getOrganizationSettings`) and `actions.ts` (`renameOrganizationAction`); register both in the authorization registry with `formData: true`, so the matrix also runs the action with `FormData`; integration tests for rename, invalid input, and the stripped `organizationId`, `currency` and `slug`.
11. **Settings page.** Add `/backoffice/settings` and its form, „Ustawienia” in the Operator navigation with its icon, and update `panel-nav.test.ts` to the four destinations. Refusals on the route: `e2e/organization-settings.spec.ts` opens `/backoffice/settings` signed out (lands on `/sign-in`) and as Kuba, a Member who is not an Operator (lands on `/me`), and asserts no „Nazwa organizacji” field in either. An Operator of another Organization exists only in the integration world, which has two Organizations: there, the account whose only role is Operator of B calls `requireNamedAction("organization.edit")` and is sent to `/no-membership`, and `enforcement.test.ts` pins that the settings page calls exactly that guard with that literal.
12. **Brand and titles.** Select `name` in `getConfiguredOrganization()`, add `workspaceName()` and `workspaceMetadata(label)`, give `WorkspaceBrand` its optional `name` prop and pass it from `PanelNav`, replace each workspace page's static title with `workspaceMetadata`, and update `member-signs-in.spec.ts` and `appearance.spec.ts` to the Organization's name. Unit test: `workspaceMetadata` with the name „Klub 100%s Kaczki” gives „Ustawienia · Klub 100%s Kaczki”. Integration cases: with Organizations A and B, `workspaceName()` returns A's name for a Member of A and null for an account with no role in A. In `e2e/organization-settings.spec.ts`, with JavaScript: an Operator renames the club and sees the brand and title change without reloading, and a Member then sees the new name on `/me`; one run at 360 px with a 120-character name checks the header does not overflow. With JavaScript disabled, as in `settle-suggestions.spec.ts`: the form is in the document with the current name, a native submit (`dispatchEvent("click")` on „Zapisz nazwę”) lands on `?saved=name`, and the database holds the new name. The spec restores the demo name afterwards.
13. **Archive the Delta** into `.ai/specs/capabilities/access.md`, `.ai/specs/capabilities/application-layout.md` and a new `.ai/specs/capabilities/organization-settings.md`.

Each phase is done with `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e`: phase 1 changes every Operator page the E2E journeys open, and phase 2 adds pages and journeys.
