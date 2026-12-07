# Setup: a fresh install from the command line, and the Organization's name and Rates in „Zaplecze”

Status: **Draft, awaiting the product owner's approval.** Written autonomously by `om-auto-write-spec` on 2026-12-07 from issue #117. The product owner confirmed Q2 and Q3 under [Resolved assumptions](#resolved-assumptions-autonomous-defaults) on 2026-12-07, and replaced the Q4 default with a monthly-or-yearly switch the same day. The brief rows under [Decisions in play](#-decisions-in-play) must be approved before implementation starts (AGENTS.md: build a domain feature only from an approved spec).

Issue: [#117](https://github.com/warnapl/open-members/issues/117). Step 1 of the S1–S4 milestone a pilot needs (Q06); S4, the members register, comes next.

Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: Resolved decisions › Q2 (one Rate row per Organization, set with no screen); Risks › Rate changes

Supersedes: .ai/specs/implemented/2026-11-23-access-operator-only.md — sections: Proposed Solution › 2. Action wrappers (the role check in step 2), 3. Enforcement tests (the Operator page guard)

## 📝 TLDR

No real Organization can use Open Members today. The Organization, its first Operator and its Rates come only from the demo seed, and no screen changes a Rate (D01). This spec proposes three parts that each ship on their own:

- **Named permissions (S1).** Every Operator page, action and query is authorized by a named permission, such as `rates.edit`, instead of the bare Operator role. For now the Operator role holds every permission, so nothing visible changes.
- **A setup command (S2).** `npm run setup` will create the Organization named by `OPEN_MEMBERS_ORG_SLUG`, its currency, its first Rate and its first Operator, with no demo data. `npm run reset-password` will set an account's password at a hidden prompt.
- **Organization settings (S3).** In „Zaplecze”, an Operator will rename the Organization and keep its Rates. A Rate is entered per month or per year, with a switch, and stored per year. A Rate change follows R07, and a past year's Rate is locked once a Transfer has been settled against that year.

On its own this does not let a club work: there are no Members until S4.

## Resolved assumptions (autonomous defaults)

The product owner answered the issue's design questions on 2026-12-07 (issue #117, brainstorm brief). These are the questions the issue left open, plus those that came up while designing, answered with the most reversible default. Each can be overridden before approval.

| Q   | Question                                                                                        | Applied default                                                                                                                                                                                                                                                                                                                                                                                                          | Why                                                                                                                                                                                                                                                                                                                                                                                     | Confirm?                                   |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Q1  | One spec, or one per part (S1, S2, S3)? S1 and S2 each work alone; S3 needs S1.                 | One spec, three phases that each ship and archive their own Delta, in the order S1, S2, S3. Q2 and Q3 gate only Phase 3.                                                                                                                                                                                                                                                                                                 | The issue scopes them as one milestone step with one set of brief rows, and S3's new actions need S1's permissions. Archiving per phase keeps shipped behaviour recorded if Phase 3 waits on Q2 and Q3. #87's spec also shipped in phases.                                                                                                                                              | reversible                                 |
| Q2  | What does a Rate decrease do? R07 covers increases only.                                        | **New rule R10:** a year whose Allocations reach the new, lower Rate counts as fully paid. Nothing is refunded or moved; R09 then offers nothing more for that year. A partly paid year below the new Rate owes the new Rate minus what was allocated.                                                                                                                                                                   | The owner's proposal in the issue. It needs no stored state and keeps R09: an Allocation never exceeds what is still due.                                                                                                                                                                                                                                                               | confirmed by the product owner, 2026-12-07 |
| Q3  | What does "fully paid at the old Rate" mean when one year's Allocations stored different Rates? | A year counts as fully paid when its Allocations add up to at least **the Rate stored on its most recently saved Allocation**, or to at least its current Rate. Of two Allocations saved at the same instant, the higher stored Rate counts.                                                                                                                                                                             | The most recently saved Allocation records the Rate in force when the year was last paid into. Then a year paid in full stays paid after any later change (R07), and a top-up after an increase is measured against the new Rate. The highest stored Rate would wrongly reopen a year paid in full after a decrease once the Rate rises again. See [Dues rule](#dues-rule-r07-and-r10). | confirmed by the product owner, 2026-12-07 |
| Q4  | How is the Rate entered, and how is a yearly Rate that is not divisible by 12 shown?            | **The owner's decision (2026-12-07):** the form and `npm run setup` take the amount per month or per year, chosen with a switch („Miesięcznie” / „Rocznie”, per month by default). A monthly amount is stored as 12 times it; a yearly amount as entered. The Rate is still stored per year. A yearly Rate that does not divide by 12 (for example 100 zł) shows its yearly amount only, with „—” in the monthly column. | A club whose fee is set per year, such as 100 zł, could not enter it per month (8,333… zł). Storing per year needs no schema change, and money stays exact (ADR-0004); no rounding rule is invented. The unit the Operator chose is not stored: the list shows both columns.                                                                                                            | decided by the product owner, 2026-12-07   |
| Q5  | Which year is current at the turn of the year?                                                  | The Warsaw year, from `todayInWarsaw()` (`src/features/transfers/dates.ts`), as D51 and the Transfer date check use.                                                                                                                                                                                                                                                                                                     | It reuses the app's one definition of today.                                                                                                                                                                                                                                                                                                                                            | reversible                                 |
| Q6  | Which named permissions, and how fine?                                                          | Six: `organization.edit`, `rates.edit`, `members.view`, `transfers.view`, `transfers.edit`, `settlement.settle`. The Operator role holds all six.                                                                                                                                                                                                                                                                        | It is the smallest set that names every existing Operator operation by area. A later admin role remaps them, and S6 adds `operators.manage`.                                                                                                                                                                                                                                            | reversible                                 |
| Q7  | Where do the settings live?                                                                     | A new page, `/backoffice/settings`, titled „Ustawienia organizacji”, with „Ustawienia” in the Operator navigation.                                                                                                                                                                                                                                                                                                       | One page holds both forms, and a new URL breaks no existing one (BACKWARD_COMPATIBILITY.md §3 only protects existing URLs).                                                                                                                                                                                                                                                             | reversible                                 |
| Q8  | Is a Rate change "the Rate of year Y" or "the Rate from year Y onwards"?                        | **From year Y onwards**, until the next change: a `dues_rates` row, as stored today. The settings page lists the changes and allows adding, changing and removing one.                                                                                                                                                                                                                                                   | It matches the stored model and R01 ("the Rate can change between years"), so no schema change is needed. A club enters its history as one change per year in which the Rate changed.                                                                                                                                                                                                   | reversible                                 |
| Q9  | Does `reset-password` end the account's sessions?                                               | Yes, every session of that account is deleted.                                                                                                                                                                                                                                                                                                                                                                           | A reset after a lost or leaked password must sign out whoever holds the old one.                                                                                                                                                                                                                                                                                                        | reversible                                 |
| Q10 | What does `setup` do when the Operator's email already has an account?                          | It refuses and changes nothing (`setup.email_taken`).                                                                                                                                                                                                                                                                                                                                                                    | Linking an existing account to a new Organization is S6's work (managing Operators).                                                                                                                                                                                                                                                                                                    | reversible                                 |
| Q11 | What language does the CLI use?                                                                 | English, like the demo seed's output and the self-hosting docs.                                                                                                                                                                                                                                                                                                                                                          | The person who installs the app runs it in a terminal. The UI text stays Polish.                                                                                                                                                                                                                                                                                                        | reversible                                 |
| Q12 | Where does „Zaplecze” show the name?                                                            | Under the „Zaplecze” heading on `/backoffice`, and in the settings form.                                                                                                                                                                                                                                                                                                                                                 | It is enough to check a rename (issue, Done when). The Member panel and the page title are left unchanged.                                                                                                                                                                                                                                                                              | reversible                                 |

## 📝 Problem Statement

A club that installs Open Members today cannot start. `npm run db:seed` is the only thing that creates an Organization, an account or a Rate, and it creates the fictional Klub Gumowej Kaczki. It refuses without `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` (`apps/web/prisma/demo-seed.ts`). Without an Organization row, every guarded page throws `org.not_configured` (`getConfiguredOrganization`, `src/server/org-context.ts`); `/sign-in` catches it and shows a form nobody can use. Public sign-up is disabled (`src/server/auth.ts`), and the engineering standards say "accounts come only from the demo seed".

Rates have no screen (D01). `dues_rates` holds one row per Organization, written by the seed. The ledger reads every year's Rate from the current schedule (`duesLedger`, `packages/core/src/dues-ledger.ts`), so editing a row in SQL would show a year paid in full as partly paid. R07 forbids that, and `allocations.rate_minor` was stored for the rule that prevents it, which was never built (#17 spec, Q2 and Risks › Rate changes).

Authorization knows one Operator role (`operatorAction`, `requireOperator()`). The issue asks for named permissions now, so a later admin role that manages users (S6) is a remapping, not a rewrite of every check.

**Evidence limits.** The product owner chose to make the app usable by a real club next (issue #117). That is a decision, not evidence of demand. No real Organization uses the app, and A01 and A03 stay untested (brief, Riskiest assumptions).

## 📝 Proposed Solution

### 1. Named permissions (S1)

`src/server/permissions.ts` (new) holds the permissions and which stored role holds them:

```ts
export const PERMISSIONS = [
  "organization.edit",
  "rates.edit",
  "members.view",
  "transfers.view",
  "transfers.edit",
  "settlement.settle",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Which permissions each stored role holds. `member` holds none: Member code uses MemberContext. */
export const ROLE_PERMISSIONS: Readonly<Record<StoredOrgRole, readonly Permission[]>> = {
  operator: PERMISSIONS,
};

/** Whether the context holds the permission through any of its roles. */
export function can(ctx: OrgContext, permission: Permission): boolean;
```

- **Actions.** `operatorAction(name, permission, schema, handler)` takes a permission, or a non-empty array of permissions that must all be held (typed `Permission | readonly [Permission, ...Permission[]]`; an empty array throws when the module loads), in place of the bare role check in the wrapper's step 2. A caller without it gets `auth.forbidden`, as today. Steps 1 and 3–5 are unchanged. The enforcement test requires the permission argument to be a literal or an array of literals.
- **Pages.** `requirePermission(permission)` (in `guards.ts`) replaces `requireOperator()` in every `(operator)` page. A caller who holds none of `PERMISSIONS` is redirected to `/me`, as today. A caller who holds some but not this one gets `notFound()`. Today no role reaches that branch; it keeps a future role from looping between `/me` and `/backoffice`.
- **Landing and navigation stay role-based.** `panelHome` (`src/server/panel-home.ts`) and the workspace navigation keep asking `hasRole(ctx, "operator")`. That is equivalent while the Operator holds every permission; S6 moves them to permissions when a role holds only some.
- **Queries.** Operator queries keep their `OrgContext` signature. Each registry entry in `operator-registry.ts` names the permissions of the pages and actions that call it (holding any of them reaches it). The enforcement test checks that every `features/**/queries` import of an `(operator)` page is registered with that page's permission.
- **Mapping of today's operations:**

| Permission          | Actions                                                                                                                         | Queries and pages                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `transfers.view`    | —                                                                                                                               | `listTransfers`, `countUnsettledTransfers`; `/backoffice`, `/backoffice/transfers`                                                        |
| `transfers.edit`    | `createTransferAction`, `correctTransferAction`, `deleteTransferAction`, `previewTransferImportAction`, `importTransfersAction` | `getTransferForEdit`, `getTransferDeletion`, `listTransferMatchKeys`; `…/new`, `…/import`, `…/[transferId]/edit`, `…/[transferId]/delete` |
| `settlement.settle` | `settleTransferAction`; `createTransferAndSettleAction` (with `transfers.edit`)                                                 | `getSettleForm`, `resolveSettleQueue`; `…/settle`, `…/settle/done`, `…/[transferId]/settle`                                               |
| `members.view`      | —                                                                                                                               | `listMembers`; `/backoffice/members`                                                                                                      |
| `organization.edit` | `renameOrganizationAction` (S3)                                                                                                 | `getOrganizationSettings` (S3); `/backoffice/settings`                                                                                    |
| `rates.edit`        | `setRateAction`, `deleteRateAction` (S3)                                                                                        | `getOrganizationSettings` (S3)                                                                                                            |

`organizationCurrency` is called from the add form, the import and the settle completion page, so its registry entry names `transfers.edit` and `settlement.settle`. `/backoffice/settings` requires both `organization.edit` and `rates.edit`, because it shows both forms.

### 2. Setup and password reset (S2)

The setup logic is written once, in `src/features/setup/` (new). It takes the Prisma client as a parameter, like `runDemoSeed`, so the CLI and a later first-run screen can both call it. It does not import `server-only`.

- `setupInstallation(db, input)` validates the input, hashes the password before the transaction (hashing is slow), then in one transaction:
  1. refuses when an Organization with the slug exists (`setup.organization_exists`) or the email has an account (`setup.email_taken`);
  2. creates the Organization (slug, name, currency), one `dues_rates` row (`valid_from` = 1 January of the first Rate year, `amount_minor` = the yearly amount, or 12 × the monthly amount), the `users` row, its `credential` account and one `organization_roles` row with `operator`.
  - It creates no member profile, Transfer or Allocation (D37: the Operator is not a Member).
  - A unique-key conflict from a concurrent run is answered as one of the two refusals, with nothing written.
- `resetPassword(db, email, password)` finds the account by email, refuses an unknown email (`reset_password.not_found`) or an account without a credential sign-in (`reset_password.no_password`), and in one transaction stores the new hash and deletes all the account's sessions.
- Input rules, shared with S3 where they overlap:
  - organization name: trimmed, 1–120 characters (`organizationNameSchema`);
  - currency: a code `currencyFromCode` accepts, default `PLN`;
  - Rate: a period (`month` or `year`, default `month`) and a positive amount in that currency; the yearly amount (12 times a monthly one) must be within `Number.MAX_SAFE_INTEGER` minor units;
  - first Rate year: a dues year, default the current Warsaw year;
  - Operator: email (Zod `email()`), display name (trimmed, 1–120 characters), password 8–128 characters (Better Auth's default minimum; the maximum is `MAX_SIGN_IN_PASSWORD_LENGTH`).
- The CLIs are `apps/web/prisma/setup.ts` and `apps/web/prisma/reset-password.ts`, run with `jiti` like `prisma/seed.ts`.
  - Root scripts `npm run setup` and `npm run reset-password` forward to the web workspace.
  - They load the root `.env` like the seed. They need `DATABASE_URL`; `setup` also needs `OPEN_MEMBERS_ORG_SLUG`, checked with the same slug rule as `env.ts`, which exports it.
  - They prompt for each value. The password is read twice at a hidden prompt (`node:readline`, with echo muted on a TTY). When stdin is not a TTY, they read the same answers line by line, so a script can pipe them in without putting a password in the environment or the arguments.
  - On success they print what was created, with no values except the slug, and exit 0. A refusal prints its code and exits 1. They never print the email, name or password.
  - `setup` warns, without listing them, when accounts with the demo domain (`@kaczuszki.club`, D47) exist: their password is the shared demo password, and they should be deleted before real use.
  - The setup module uses relative imports only, as `demo-seed.ts` does, so `jiti` runs it outside Next.js.

### 3. Organization settings and Rates (S3)

- `getOrganizationSettings(ctx)` returns the name, the currency and the Rate changes, oldest first. Each change has its year, yearly amount, monthly amount (or null when it does not divide by 12), and whether it is locked.
- `renameOrganizationAction` (`organization.edit`) saves the name. The page redirects to `?saved=name`.
- `setRateAction` (`rates.edit`) takes `{ fromYear, period, amount }`, where `period` is `month` or `year`, and adds or replaces the `dues_rates` row for 1 January of `fromYear`. `deleteRateAction` (`rates.edit`) takes `{ fromYear }` and removes that row. Both run in one transaction:
  1. lock the Organization row (`SELECT … FROM organizations WHERE id = … FOR NO KEY UPDATE`, which still lets Transfer inserts take their foreign-key lock);
  2. read the Rate rows and build the schedule before and after the change with `rateSchedule` (refuses an empty list with `rates.empty`);
  3. read the dues years before the current Warsaw year that have at least one Allocation in this Organization;
  4. call the core's `checkRateChange(before, after, settledPastYears)`. It refuses with `rates.year_settled` and the earliest such year whose Rate would differ;
  5. write, then redirect to `?saved=rate`.
- **Settlement save takes `FOR SHARE` on the Organization row** after it claims the Transfer and before it locks the Members (`lockAndReadMembers`, `save-settlement.ts`). That way a Settlement for a past year and a Rate change for that year cannot interleave between the check and the write. The order is Transfer, Organization, Members by id. A Rate change takes only the Organization lock, so no cycle is possible.
- **The save order of Allocations comes from the database clock.** After the Member locks are held, the Settlement save reads `clock_timestamp()` once and writes it as every new Allocation's `created_at`, instead of the column default (the transaction's start time). Saves touching one Member are serialized by the Member lock, so `created_at` follows their commit order, which R07 reads as "most recently saved".
- **The dues rule** changes in the core: see [Dues rule](#dues-rule-r07-and-r10).

### Alternatives considered

- **A per-year Rate (a row for exactly one year).** Rejected: it needs a schema change or two rows per edit, and the stored model already reads a row as "from this year on" (Q8).
- **Locking every year that has Allocations, so a change is always a new row** (the #17 spec's Risks note). Rejected by the owner in the issue: a club must raise the Rate after some Members paid ahead. R07 and the stored Rate make that safe.
- **A `/setup` web wizard, or bootstrap from environment variables.** Rejected by the owner in the issue: a new public route that whoever reaches it first owns, and a password in the environment.
- **Permissions as stored rows per account.** Not needed while one role holds everything; a constant map is enough and reversible.

### Research (direction check, not user validation)

Self-hosted tools seed their first administrator from a CLI (Discourse's `rake admin:create`, Mastodon's `tootctl accounts create`, Keycloak's bootstrap admin) or from a first-run screen (Nextcloud, Gitea). CLI bootstrap avoids a race for an exposed setup URL, which matches the owner's choice. Membership tools such as CiviCRM keep fee amounts per membership type and period and record the amount due on each contribution. That matches storing the Rate on each Allocation and reading it for R07.

## 📝 Architecture

| Area                          | Change                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`               | `dues-ledger.ts`: `Allocation` gains `savedAt` (an ISO-8601 instant as text, compared as text); `duesLedger` applies R07 and R10. `rate-change.ts` (new): `checkRateChange`. Exported from `src/index.ts`.                                                                                                                                                                                                                                |
| `apps/web/src/server`         | `permissions.ts` (new); `action-wrappers.ts` (permission check); `guards.ts` (`requirePermission`; `requireOperator` is removed once no page calls it); `enforcement.ts` and its test (pages call `requirePermission` with a literal permission); `env.ts` exports the slug schema.                                                                                                                                                       |
| `apps/web/src/features`       | `setup/` (new: input schemas, `setupInstallation`, `resetPassword`); `organization/` (new: query, actions, settings page components); every existing `actions.ts` passes a permission; `settlement/save-settlement.ts` takes the Organization lock; the loaders that map Allocation rows pass `createdAt` as `savedAt` (`dues/queries.ts`, `settlement/queries.ts`, `save-settlement.ts`, `transfers/queries.ts`, `prisma/demo-seed.ts`). |
| `apps/web/src/app/(operator)` | Every page calls `requirePermission`; new `backoffice/settings/page.tsx`; `backoffice/page.tsx` shows the name.                                                                                                                                                                                                                                                                                                                           |
| `apps/web/prisma`             | `setup.ts`, `reset-password.ts` (new CLIs).                                                                                                                                                                                                                                                                                                                                                                                               |
| Docs                          | Engineering standards (authorization, accounts, and the rule that only `prisma/seed.ts` creates its own Prisma client, which now also allows the two CLIs), `apps/web/AGENTS.md`, README and `docs/development.md` (self-hosting with `npm run setup`), `docs/hosting-options.md` (the first-run screen comes with packaging), BACKWARD_COMPATIBILITY.md §5 (new error codes) and §6 (new scripts).                                       |

Current consumers: the settle form, the members list, the Member card and the Transfer deletion preview all read dues through `duesLedger`, so R07 and R10 reach every one of them with no change to the consumer. The Cloudflare demo runs no CLI and keeps using the demo seed.

Dependencies on future work: S4 (members register) makes the setup useful to a club. S6 adds managing Operators, the admin role and `operators.manage`. Packaging (a Docker image, a first-run screen) reuses `setupInstallation`.

## 📝 Data Model

No schema change and no migration. Existing columns carry everything:

- `organizations.name` (edited), `organizations.currency` (set at setup, never edited: ADR-0004, D31).
- `dues_rates` rows, one per `(organization_id, valid_from)`, already unique and checked to start on 1 January.
- `allocations.rate_minor` (the Rate when saved) and `allocations.created_at` (its order, written from `clock_timestamp()` by the Settlement save), read by R07.
- `users`, `accounts` (Better Auth's credential row with the hash), `sessions` and `organization_roles` for setup and reset.

Sensitive data: the password is only ever hashed (`better-auth/crypto` `hashPassword`, as the seed does) and never printed or logged. Email and display name are personal data and are never printed or logged by the CLIs.

## 📝 API Contracts

Server Actions (all through `operatorAction`, Organization from `ctx` only):

| Action                     | Permission          | Input                                                                                                                     | Success                                            | Refusals                                                      |
| -------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `renameOrganizationAction` | `organization.edit` | `{ name }`                                                                                                                | redirect `/backoffice/settings?saved=name`         | `fieldErrors.name`                                            |
| `setRateAction`            | `rates.edit`        | `{ fromYear, period: "month" \| "year", amount }` (amount as text, Polish decimal comma accepted as in the Transfer form) | redirect `/backoffice/settings?saved=rate`         | `fieldErrors`; `rates.year_settled`; `rates.amount_too_large` |
| `deleteRateAction`         | `rates.edit`        | `{ fromYear }`                                                                                                            | redirect `/backoffice/settings?saved=rate-deleted` | `rates.not_found`; `rates.empty`; `rates.year_settled`        |

Core:

```ts
// dues-ledger.ts
export interface Allocation {
  /* … */ readonly rate: Money;
  readonly savedAt: string;
}

// rate-change.ts
export type RateChangeError = { code: "rates.year_settled"; year: DuesYear };
/** Refuses a change that alters the Rate of any settled past year; returns the earliest. */
export function checkRateChange(
  before: RateSchedule,
  after: RateSchedule,
  settledPastYears: readonly DuesYear[],
): Result<void, RateChangeError>;
```

CLI contracts (exit 0 on success, 1 on refusal, codes printed on stderr): `setup.slug_missing`, `setup.invalid_input`, `setup.organization_exists`, `setup.email_taken`, `reset_password.not_found`, `reset_password.no_password`, `reset_password.invalid_input`.

## 📝 UI/UX

UI text is Polish. Forms work without JavaScript and show `fieldErrors` beside their fields (apps/web/AGENTS.md).

**`/backoffice/settings`, „Ustawienia organizacji”**

- **„Nazwa”:** field „Nazwa organizacji”, button „Zapisz nazwę”. Status after saving: „Zapisano nazwę organizacji.” Errors: „Podaj nazwę organizacji.”, „Nazwa może mieć najwyżej 120 znaków.”
- Read-only line: „Waluta: PLN”, with the help text „Waluty nie można zmienić po instalacji.”
- **„Stawki”:** a table with the columns „Od roku”, „Miesięcznie”, „Rocznie” and an action column.
  - Example row: „2026 · 10,00 zł · 120,00 zł · Usuń”.
  - A locked change shows „Zablokowana” instead of „Usuń”, with the reason as text, not colour alone: „Rozliczono przelew na rok 2024.”
  - The only row has no „Usuń”.
- **„Zmień stawkę”:** fields „Od roku” (default: the current year) and „Kwota”, a switch „Okres” with „Miesięcznie” (default) and „Rocznie”, and the button „Zapisz stawkę”. The switch is a radio group in a `fieldset` with a `legend`, so it works without JavaScript and with a keyboard. The amount field's description follows the choice: „zł miesięcznie” or „zł rocznie”.
  - Help text: „Stawka obowiązuje od 1 stycznia podanego roku do następnej zmiany. Rok w pełni opłacony przed podwyżką pozostaje opłacony.”
  - Status: „Zapisano stawkę od roku 2027: 12,00 zł miesięcznie (144,00 zł rocznie).” For a yearly amount that does not divide by 12: „Zapisano stawkę od roku 2027: 100,00 zł rocznie.”
  - Errors: „Stawki za rok 2024 nie można już zmienić: rozliczono przelew na ten rok.”, „Organizacja musi mieć co najmniej jedną stawkę.”, „Podaj stawkę większą od zera.”, „Stawka jest za duża.”
- Empty, loading and no-permission states: there is always at least one Rate and a name. Loading uses the page's `<Suspense>` fallback. A Member is redirected to `/me` by the guard.

**`/backoffice`**: the Organization's name as a line in `text-muted-foreground` under the „Zaplecze” heading.

**Navigation:** „Ustawienia” after the existing Operator items, in the desktop rail and the mobile menu (#86 layout).

Visual evidence was not produced: this repository has no `om-prepare-test-env` descriptor on `develop`. The page is two standard forms and a table, built from the existing `Field`, `Input`, `Button` and table patterns.

## 📝 Edge Cases & Failure Scenarios

| Case                                                                                | What happens                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup` run twice                                                                   | The second run prints `setup.organization_exists`, exits 1 and writes nothing.                                                                                                                                               |
| `setup` on the demo database                                                        | The demo slug's Organization exists, so it refuses. A different slug with the demo accounts present succeeds unless the email is taken.                                                                                      |
| `OPEN_MEMBERS_ORG_SLUG` missing or malformed                                        | `setup.slug_missing` before connecting to the database.                                                                                                                                                                      |
| Passwords typed twice differ                                                        | The CLI asks again (TTY), or exits with `setup.invalid_input` (piped).                                                                                                                                                       |
| Database unreachable                                                                | The CLI prints the error name only (as the seed does) and exits 1. Nothing is half-written: one transaction.                                                                                                                 |
| Rate raised for the current year after some Members paid it in full                 | They stay paid (R07). Members who paid part of it owe the new Rate minus what they paid.                                                                                                                                     |
| Rate lowered below what a Member paid for a year                                    | The year counts as paid (R10). Nothing is refunded; the Allocations stay as saved.                                                                                                                                           |
| A year paid only because the Rate fell, then the Rate rises again before any top-up | The year owes again: 60 zł paid at 100 zł, the Rate falls to 50 zł (paid), then rises to 100 zł, so 40 zł is due. R07 protects a year paid in full by Allocations, not by a decrease. Confirmed with Q2.                     |
| Rate change for a past year that has a settled Transfer                             | Refused on the server with `rates.year_settled`, even when the form is bypassed.                                                                                                                                             |
| Adding a Rate change for an early year when later years are settled                 | Allowed when no settled past year's Rate changes. A change from 2020 is refused only if a settled year from 2020 up to the next change (or any year before it, when it becomes the earliest row) would get a different Rate. |
| Removing the earliest Rate change                                                   | The next one then covers the earlier years too, and the same lock check applies.                                                                                                                                             |
| Removing the only Rate change                                                       | Refused with `rates.empty`; `rateSchedule` refuses an empty list.                                                                                                                                                            |
| Rate change and Settlement at the same moment                                       | The Organization row lock makes one wait; the later sees the other's result.                                                                                                                                                 |
| Settlement in a form opened before a Rate change                                    | The save recomputes dues from the new Rates (R09 against committed data). A refusal shows the existing „exceeds due” message.                                                                                                |
| Two Operators rename at once                                                        | The last save wins; names have no history.                                                                                                                                                                                   |
| `reset-password` for an Operator who is signed in                                   | All their sessions end; their next request goes to `/sign-in`.                                                                                                                                                               |
| A future role holds some permissions but not a page's                               | `notFound()`, not a redirect loop.                                                                                                                                                                                           |

## 📝 Risks & Impact Review

- **Existing installs.** The only installs hold the demo seed's single 120 zł row. With a constant Rate, R07 and R10 compute exactly what the ledger computes today, so no Member's dues or paid-through date changes on upgrade. `Allocation.savedAt` is read from the existing `created_at`. No migration and no environment variable change; the upgrade note is "none".
- **Changed dues rule (money).** R07 and R10 change computed dues whenever a Rate changes after Allocations exist. That is the point, and it is pinned by table-driven core tests, including the mixed-Rate cases in Q3. A wrong rule would show wrong paid-through dates on Member cards. Rollback: revert the core change. Nothing stored changes, so the old rule comes back exactly.
- **Authorization refactor (permissions).** Every Operator check moves at once. The authorization matrix runs every registered action and query for every caller before and after (the characterization step), so a lost check fails the suite. The risk is a page whose permission is too narrow. Today it cannot show, because the Operator holds every permission.
- **`@open-members/core` exports** (BACKWARD_COMPATIBILITY.md §4): `Allocation` gains a required field and `checkRateChange` is added. The package is unpublished, so every caller is updated in the same PR.
- **New scripts and error codes** (§5, §6): additive. `npm run setup` and `npm run reset-password` join the protected tooling list.
- **CLI with shell access.** `reset-password` can take over any account. That is acceptable: whoever can run it already holds `DATABASE_URL` and owns every row. It is documented as a host-administrator tool.
- **Docs promise a first-run screen** (`docs/hosting-options.md`). The doc is updated to say it comes with packaging. The issue accepts this contradiction.

## 📝 Decisions in play

Relied on: R01, R03, R06, R07, R09; D03 (a reopened year is due at its year's Rate, which is now its current Rate); D31 and ADR-0004 (one currency, set at setup); D37 (the first Operator is not a Member); D40 and D41 (landing); D51 (the Warsaw year); N01 (one Organization per deployment); N03 (calendar-year dues only).

Proposed superseding rows, to be written into the brief and `research/decisions/` by the spec PR once the product owner approves them (owner: product owner):

| Id              | Proposal                                                                                                                                                                                                                       | Supersedes                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| D55             | Rates are set at setup and kept by the Operator in „Zaplecze”, entered per month or per year and stored per year, each from a year onwards. A past year's Rate is locked once a Transfer has been settled against that year.   | D01                                          |
| D56             | The first Operator's account is created by `npm run setup`, and any account's password can be reset with `npm run reset-password`. Other real accounts, the members register, search, filters and export stay out until S4–S6. | N02 (accounts clause, in part)               |
| D57             | The work after 0.2.0 makes the app usable by one self-hosting club: S1–S4 first (permissions and setup, then the members register).                                                                                            | D49 (its "not chosen now" clause on a pilot) |
| R07 (clarified) | A year counts as fully paid when its Allocations reach the Rate stored on its most recently saved Allocation (the higher one when two were saved at the same instant), or its current Rate (Q3).                               | R07 (wording only)                           |
| R10             | Rate decreases: a year whose Allocations reach the new, lower Rate counts as fully paid; nothing is refunded (Q2).                                                                                                             | none                                         |

The engineering standards' "accounts come only from the demo seed; Operator provisioning is parked under #10" is updated with D56. Parked epic #10 stays open (onboarding wizard).

## 📝 Delta

### Capability: access

#### MODIFIED Requirement: Operator actions require the Operator role

The system SHALL authorize every Operator action by a named permission (`organization.edit`, `rates.edit`, `members.view`, `transfers.view`, `transfers.edit`, `settlement.settle`), all held by the Operator role. It SHALL refuse a signed-in caller who does not hold the action's permission in the configured Organization with `auth.forbidden`, and SHALL change no data.

##### Scenario: Member posts to an Operator action directly

- WHEN a Member of the configured Organization calls an Operator action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

##### Scenario: Operator elsewhere, Member here

- WHEN an account that is an Operator in another Organization but only a Member in the configured one calls an Operator action
- THEN the result is `auth.forbidden` and no row changes

##### Scenario: The Operator holds every permission

- WHEN an Operator of the configured Organization calls each existing Operator action with valid input
- THEN each succeeds exactly as before the permissions existed

Frozen by: `apps/web/tests/integration/authorization/authorization-matrix.int.test.ts`

#### MODIFIED Requirement: Operator panel requires the Operator role

The system SHALL require the page's named permission for `/backoffice` and every page under it. It SHALL redirect a signed-in user who holds no Operator permission in the configured Organization to `/me`, and SHALL answer a user who holds other Operator permissions but not the page's with the not-found page.

##### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/backoffice`, `/backoffice/transfers` or `/backoffice/settings`
- THEN they are redirected to `/me`

Frozen by: `apps/web/tests/integration/guards.int.test.ts`

#### MODIFIED Requirement: Unguarded entry points fail the checks

The system's test suite SHALL fail in any of these cases:

- a Server Action export is not built by `memberAction` or `operatorAction`, except `signInAction` and `signOutAction`;
- a `memberAction` is not on the allow-list;
- an `actions.ts` lacks `"use server"`, or `"use server"` appears elsewhere;
- a page, a route handler or a data-loading panel layout is not classified with its guard, and an `(operator)` page does not call `requirePermission` with a literal permission;
- an `operatorAction` or Operator query is missing from the authorization registry, or its registry entry names no permission.

##### Scenario: Contributor adds an Operator page without the guard

- WHEN `app/(operator)/backoffice/x/page.tsx` does not call `requirePermission(…)`
- THEN `npm run check` fails and names the file

##### Scenario: Contributor adds an unwrapped action

- WHEN a `features/x/actions.ts` exports a plain async function
- THEN `npm run check` fails and names the export

Frozen by: `apps/web/src/server/enforcement.test.ts`

### Capability: setup

#### ADDED Requirement: Setup creates the Organization and its first Operator

The system SHALL, on `npm run setup` against a database without an Organization for `OPEN_MEMBERS_ORG_SLUG`, create that Organization with the given name and currency, one Rate from the given year at the given yearly amount, or 12 times the given monthly amount, and one account with a password that holds the Operator role there and no member profile, all in one transaction, and SHALL create no Member, Transfer or Allocation.

##### Scenario: Fresh install

- WHEN a self-hoster runs `npm run setup` on an empty, migrated database and answers „Klub Szachowy Wieża”, `PLN`, per month, `15,00`, `2027`, an email, a name and a password
- THEN the command exits 0, the Organization exists with a Rate of 180,00 zł from 2027, and the new account signs in and lands on `/backoffice`

##### Scenario: No demo data

- WHEN setup has run
- THEN the database holds no member profile, Transfer or Allocation

#### ADDED Requirement: Setup refuses an existing install

The system SHALL refuse `npm run setup` when the Organization for the slug already exists, or when the Operator's email already has an account, SHALL exit with status 1 and the refusal code, and SHALL change nothing.

##### Scenario: Second run

- WHEN setup has run once and a self-hoster runs it again
- THEN it prints `setup.organization_exists`, exits 1, and no row changes

#### ADDED Requirement: An account's password can be reset from the command line

The system SHALL, on `npm run reset-password` with an existing account's email and a new password entered twice at a hidden prompt, store the new password and end every session of that account. It SHALL refuse an unknown email with `reset_password.not_found` and change nothing.

##### Scenario: Operator forgot the password

- WHEN the self-hoster resets the first Operator's password
- THEN the Operator signs in with the new password, the old one is refused, and any session they had is ended

### Capability: organization-settings

#### ADDED Requirement: An Operator renames the Organization

The system SHALL let a caller with `organization.edit` change the configured Organization's name to a trimmed text of 1–120 characters, and SHALL show the name in „Zaplecze”.

##### Scenario: Rename

- WHEN an Operator saves „Klub Gumowej Kaczki Kraków” on `/backoffice/settings`
- THEN the page shows „Zapisano nazwę organizacji.”, and `/backoffice` shows „Klub Gumowej Kaczki Kraków” under „Zaplecze”

##### Scenario: Blank name

- WHEN an Operator saves a name of only spaces
- THEN the form shows „Podaj nazwę organizacji.” and the name is unchanged

#### ADDED Requirement: An Operator sets a Rate per month or per year from a year onwards

The system SHALL let a caller with `rates.edit` add or replace the Organization's Rate from 1 January of a year, entered per month (stored as 12 times that amount per year) or per year (stored as entered), and remove a Rate change unless it is the only one. The currency SHALL NOT be editable.

##### Scenario: Raise from next year

- WHEN the Organization has 10,00 zł per month from 2026 and the Operator saves 12,00 zł from 2027
- THEN the list shows 2026 at 10,00 zł / 120,00 zł and 2027 at 12,00 zł / 144,00 zł, and a Member starting in 2026 owes 120,00 zł for 2026 and 144,00 zł for 2027

##### Scenario: A yearly fee

- WHEN the Operator chooses „Rocznie” and saves 100,00 zł from 2027
- THEN the list shows 2027 with „—” per month and 100,00 zł per year, and a Member owes 100,00 zł for 2027

##### Scenario: The only Rate cannot be removed

- WHEN the Organization has one Rate change and the Operator removes it by a direct call
- THEN the result is `rates.empty` and the Rate stays

#### ADDED Requirement: A settled past year's Rate cannot change

The system SHALL refuse, on the server, any Rate change or removal that would change the Rate of a dues year before the current Warsaw year in which a Transfer has been settled, with `rates.year_settled` naming the earliest such year.

##### Scenario: Locked past year

- WHEN it is 2026, 2024 has an Allocation, and the Operator saves a different Rate from 2024 by a direct call
- THEN the result is `rates.year_settled` for 2024, and no Rate changes

##### Scenario: Unsettled past year

- WHEN it is 2026, nothing is settled for 2023 or earlier, the earliest Rate is from 2024, and the Operator saves 8,00 zł „Miesięcznie” from 2023
- THEN the change is saved, and 2023 is due at 96,00 zł

#### ADDED Requirement: Only Operators change settings, within their Organization

The system SHALL refuse `renameOrganizationAction`, `setRateAction` and `deleteRateAction` from a signed-out caller with `auth.unauthenticated` and from a Member without the permission with `auth.forbidden`. It SHALL apply them only to the caller's configured Organization and ignore any Organization selector in the input. `getOrganizationSettings` SHALL return only that Organization's name and Rates.

##### Scenario: Another Organization's Operator

- WHEN the Operator of Organization A calls `setRateAction` with `organizationId` set to B
- THEN A's Rates change and B's do not

### Capability: settlement

#### MODIFIED Requirement: Rates come from the Organization's Rates by year

The system SHALL take each dues year's Rate from the Organization's Rate row with the latest start on or before 1 January of that year, the earliest row also covering earlier years; the rows are set at setup and kept on `/backoffice/settings`. It SHALL record on each Allocation the Rate of its year when it is saved.

##### Scenario: A Rate for a later year

- WHEN the Organization has a Rate of 120 zł from 2026 and of 150 zł from 2028, and a Member starting in 2026 has nothing allocated
- THEN the settle screen shows „2026 (należne 120,00 zł)”, „2027 (należne 120,00 zł)” and „2028 (należne 150,00 zł)”

##### Scenario: The Rate is recorded on the Allocation

- WHEN the Operator saves 120 zł to Ewa for 2026 at a Rate of 120 zł
- THEN the saved Allocation records a Rate of 120 zł

Frozen by: `apps/web/tests/integration/settle-transfer.int.test.ts`

#### MODIFIED Requirement: The paid-through date moves only when a year is fully paid

The system SHALL compute a Member's paid-through date as the last day of the latest dues year, counted from the year of their dues start date, that is fully paid with no unpaid year before it. A year SHALL count as fully paid when its Allocations add up to at least its current Rate, or to at least the Rate stored on its most recently saved Allocation, the higher stored Rate counting when two were saved at the same instant (R07, R10).

##### Scenario: Partial then top-up

- WHEN a Member paid through 31.12.2025 gets 60 zł for 2026, and later 60 zł for 2026 from another Transfer
- THEN the paid-through date stays 31.12.2025 after the first and becomes 31.12.2026 after the second

##### Scenario: Increase after a year was paid in full (R07)

- WHEN a Member paid 120 zł for 2027 at a Rate of 120 zł and the Rate from 2027 rises to 144 zł
- THEN 2027 stays paid and nothing is due for it

##### Scenario: Increase after a partial payment (R07)

- WHEN a Member paid 60 zł for 2026 at a Rate of 100 zł and the Rate from 2026 rises to 120 zł
- THEN 60 zł is due for 2026

##### Scenario: Decrease (R10)

- WHEN a Member paid 100 zł for 2026 at a Rate of 120 zł and the Rate from 2026 falls to 100 zł
- THEN 2026 counts as paid and nothing is due for it

##### Scenario: Paid in full after a decrease, then raised again

- WHEN a Member paid 60 zł for 2026 at 120 zł, the Rate fell to 100 zł, they paid the remaining 40 zł at 100 zł, and the Rate then rose back to 120 zł
- THEN 2026 stays paid

##### Scenario: Unpaid start year

- WHEN a Member's start year owes anything
- THEN they have no paid-through date („brak”), whatever later years hold

Frozen by: `packages/core/src/dues-ledger.test.ts`

## 📋 Phasing

- **Phase 1 — named permissions (S1).** Behaviour-preserving. It ships alone and archives the `access` Delta.
- **Phase 2 — setup and password reset (S2).** Ships alone and archives the `setup` Delta. After it, a club can install the app and sign in to an empty „Zaplecze”, with the Rate set at setup.
- **Phase 3 — Organization settings and Rates (S3).** Needs Phase 1. Ships the dues rule and the settings page, and archives the `organization-settings` and `settlement` Deltas.

## 📋 Implementation Plan

### Phase 1 — named permissions

1. **Characterize.** Run `authorization-matrix.int.test.ts`, `guards.int.test.ts` and `enforcement.test.ts` green on the unchanged code. Add any missing Operator query to the registry, so the matrix covers every existing operation. Commit alone.
2. Add `src/server/permissions.ts` with `PERMISSIONS`, `ROLE_PERMISSIONS` and `can`, and table-driven unit tests (Operator holds all six; Member holds none; an injected test map refuses a missing permission).
3. Give `operatorAction` a permission argument (one or an array) and check it in step 2 of the wrapper. Pass the mapped permission in all seven existing actions. Extend `action-wrappers.int.test.ts` with a test map in which a role lacks the permission → `auth.forbidden`.
4. Add `requirePermission` to `guards.ts` and switch every `(operator)` page to it. Remove `requireOperator`, update `enforcement.ts` and `enforcement.test.ts` to require a literal permission, and update the scenarios in `guards.int.test.ts`.
5. Add a `permissions` field to every registry entry (the permissions of its callers), with a matrix assertion that the Operator holds them and a Member does not, and the enforcement check that each `(operator)` page's queries are registered with its permission. Update the engineering standards' authorization section and `apps/web/AGENTS.md`.
6. **Archive the `access` Delta** into `.ai/specs/capabilities/access.md`.

### Phase 2 — setup and password reset

1. Add `src/features/setup/schemas.ts` (`organizationNameSchema`, setup and reset input) and export the slug schema from `env.ts`. Add unit tests for every rule in Proposed Solution 2.
2. Add `setupInstallation` with `tests/integration/setup.int.test.ts`: an empty database is set up with no Member, Transfer or Allocation, and the account signs in through `auth.api` and lands on `/backoffice`; a second run refuses with nothing changed; a taken email refuses; two concurrent runs leave exactly one install.
3. Add the `prisma/setup.ts` CLI, the `setup` scripts (root and web) and the prompt helper (hidden on a TTY, line by line when piped). Add a test that runs the script with piped answers against the Testcontainers database and checks the exit code and that no value is printed.
4. Add `resetPassword`, `prisma/reset-password.ts` and the `reset-password` scripts. The integration test checks that the new password signs in, the old one is refused, the sessions are gone and an unknown email changes nothing.
5. Docs: README and `docs/development.md` (install with `npm run db:migrate:deploy` then `npm run setup`), `docs/hosting-options.md` (the first-run screen comes with packaging), BACKWARD_COMPATIBILITY.md §5 and §6, and the engineering standards' accounts and Prisma-client lines.
6. **Archive the `setup` Delta** into `.ai/specs/capabilities/setup.md` (new).

### Phase 3 — Organization settings and Rates

1. **Characterize.** Add table-driven cases to `packages/core/src/dues-ledger.test.ts` that pin today's fully-paid rule against the current Rate, and confirm `settle-transfer.int.test.ts` covers "Rates come from the Organization's Rates by year". Commit alone.
2. Add `Allocation.savedAt` and the R07 and R10 rule to `duesLedger`. Update the characterization cases to the new scenarios: increase after full payment, increase after partial, decrease, decrease-then-increase, mixed stored Rates, and equal `savedAt` (the higher stored Rate counts). Map `created_at` to `savedAt` in every loader and in the demo seed. Keep branch coverage at 90% or more.
3. Add `checkRateChange` in `packages/core/src/rate-change.ts`, with tests: a change limited to future years, a settled year inside the changed range, a new earliest row covering settled earlier years, and the removal of the earliest row.
4. In `save-settlement.ts`, add the Organization `FOR SHARE` lock between the Transfer claim and the Member locks, and write `clock_timestamp()` as the new Allocations' `created_at`. The existing Settlement integration tests must stay green, and a new one checks that a later Settlement's Allocation for the same year is ordered after the earlier one.
5. Add `getOrganizationSettings`, `renameOrganizationAction`, `setRateAction` and `deleteRateAction` in `src/features/organization/`, with registry entries and integration tests: the success paths, `rates.year_settled` through a direct call, `rates.empty`, `rates.not_found`, a signed-out caller, a Member, another Organization's Operator and an Organization selector in the input.
6. Add the `/backoffice/settings` page and its components, „Ustawienia” in the Operator navigation and the name on `/backoffice`. Add component tests for the table states (locked, only row, a yearly amount that does not divide) and an E2E spec, `apps/web/e2e/organization-settings.spec.ts`: rename, and raise the Rate from next year.
7. **Archive the Delta** into `.ai/specs/capabilities/organization-settings.md` (new) and `settlement.md`.
