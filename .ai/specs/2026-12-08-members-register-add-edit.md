# An Operator adds and edits a Member by hand

Extends: .ai/specs/implemented/2026-11-26-operator-panel-members-list.md
Supersedes: .ai/specs/implemented/2026-11-29-application-layout.md — sections: Delta › members-list › „Only Operators see the members list, and only their Organization's Members” (its „no … Member edit” clause); „Page compositions and actions” (its „No member details or new editing links” clause for `/backoffice/members`)
Supersedes: .ai/specs/implemented/2026-11-23-member-panel-details.md — sections: Delta › „Details shows the Member's own contact fields”
Supersedes: .ai/specs/implemented/2026-11-26-operator-panel-members-list.md — sections: Scope and exclusions (its out-of-scope Member detail page and „names are not links”)

- Issue: #127, with its task #135. Epic #121. Depends on #125 and its task #133 (named actions).
- Status: approved by the product owner on 2026-12-08. Open Questions Q1–Q5 were answered by the product owner on 2026-12-08, Q6 the same day after review. Implementation is blocked until #133 (named actions) is merged.
- Issues: #127, #135
- Decisions in play: D60, D61, D09, D56, D37, D08, N02.

## 📝 TLDR

Proposed: an Operator of a club moving off a spreadsheet adds a Member in „Zaplecze” with a membership number (one more than the highest ever given is suggested), first and last name, „Członek od”, „Składki od” and an optional email, and corrects any of them later. „Składki od” locks once anything is settled for that Member, and the email of a Member who already has a sign-in account is not changed here (D60, D61). The Member sees their own „Członek od” on „Moje dane”. Today member profiles come only from the demo seed and SQL, the profile has no joined date and no email of its own, and the members list is read only.

## 📝 Resolved decisions (product owner, 2026-12-08)

| Id  | Question                                                | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | One spec or two for adding and editing?                 | One spec, built in two phases: add first, then edit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Q2  | The email of a Member who already has a sign-in account | Shown read only and not changeable while the profile is linked to an account. Changing a sign-in address waits for S5 (#131, #132).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q3  | Where the Member sees „Członek od”                      | On „Moje dane” (`/me/details`). The card keeps D09's four values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q4  | The suggested membership number                         | One more than the highest number the Organization has ever given, kept as a counter on the Organization, so a number already given is never suggested again, even after #128 deletes the Member who held the highest one. (Two add forms opened before either saves can show the same suggestion; the second save is refused as taken.) Soft delete was rejected: it would keep a deleted person's data (D60's minimisation; D61 says deleting removes the profile). A number the Operator types is still accepted when free, because a migrated register keeps its own numbers and gaps; on the add form a number at or below the highest given gets a warning that does not block saving. (Revised by the product owner on 2026-12-08: no reuse; allow lower numbers when adding, with a warning.) |
| Q5  | Date rules for hand entry                               | „Członek od” is never after today. „Składki od” may be in the future, for example a Member confirmed in December who owes from next 1 January. The order rule is Q6.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Q6  | How „Członek od” and „Składki od” are ordered           | By year: „Członek od” may not fall in a later year than „Składki od”. A full-date rule would refuse a valid migrated Member who joined on 15.05.2025 and owes from 01.01.2025 (D61: 1 January of the last paid year). The dues ledger reads only the year. D60's import rule („Członek od” later than „Składki od”) is to be read the same way; #130's spec and the D60 record carry that wording. (Product owner, 2026-12-08, after review; refines Q5.)                                                                                                                                                                                                                                                                                                                                            |

## 📝 Problem Statement

A real club cannot run Open Members today: every member profile comes from the demo seed (D55). D60 lets Operators keep the register, superseding N02's register and contact-editing clauses. This story is its by-hand half; the import (#130), delete (#128), search (#129) and first passwords (#131) build on it [backlog.md]. Whether six fields fit the pilot club's register is A04, still untested; the collection plan asks for its column headers before the import's spec is approved. This story does not depend on the answer, because D60 fixes the fields.

What happens today (code, not prior specs):

- `MemberProfile` holds `membershipNumber`, `firstName`, `lastName`, `duesStartDate` and an optional `userId`. There is no joined date, no email column and no version column (`apps/web/prisma/schema.prisma`).
- No Server Action creates or changes a profile. The members list renders no form control and links only to itself, and `apps/web/src/features/members/surface.test.ts` enforces both.
- „Moje dane” shows the sign-in account's email (`User.email`), first and last name (`apps/web/src/features/member-details/queries.ts`).
- A Settlement locks the Members it allocates to with `FOR UPDATE` in id order (`apps/web/src/features/settlement/save-settlement.ts`), so an edit that locks the same row can check "nothing settled yet" without a race.
- The earliest Rate also covers the years before it (`packages/core/src/rate-schedule.ts`), so an early „Składki od” never leaves a year without a Rate.
- Every Operator page and action checks only the `operator` role today. #133 replaces that with named actions; its spec is not written yet.

## 📝 Prior spec drift

None material. The members-list and member-details code matches its specs. The application-layout spec's „no Member edit” clause and the member-details spec's field list are superseded by this spec, not drifted.

## 📝 Research

From general knowledge of open-source and small-club membership tools (CiviCRM, Odoo Membership, and German club tools such as Campai and WISO MeinVerein), not re-checked for this spec:

- They all treat the member number as an editable, unique key with an auto-suggested next value. Most suggest highest plus one from a sequence that never goes back; this spec keeps such a counter on the Organization (Q4).
- They separate "member since" from "billing starts" the same way D61 does. Most also carry an exit date and a status (active, resigned). That stays out here (N03, S8).
- They carry far more fields (address, birth date, bank account, custom fields). D60 rules these out for data minimisation; the form has no "more fields" affordance to tempt it.
- They usually lock billing history, not the start date. D61's lock on „Składki od” is stricter and cheaper: a changed start under existing Allocations could strand an Allocation before the start year, which the dues ledger would then have to explain.

## 📝 Proposed Solution

1. **Schema (#135).** One migration adds `joined_date` (back-filled from `dues_start_date`, capped at the migration day), a nullable `email` unique per Organization (copied from the account for linked profiles where the copy is valid and unique), and a `version` for optimistic concurrency to the profile, and `last_membership_number` (back-filled with the highest number in use) to the Organization. The demo seed sets all four.
2. **Core rules.** `packages/core/src/member-profile.ts` checks a profile's own rules: positive number, names present and at most 100 characters, „Członek od” not after today and not in a later year than „Składki od” (Q6). It also holds the D61 lock: „Składki od” may change only while the Member has no Allocations. Both are membership rules the SaaS needs unchanged, with no I/O (ADR-0002).
3. **Add.** „Dodaj członka” on the members list opens `/backoffice/members/new`, prefilled with the suggested number. `createMemberAction` saves and redirects to the list page that holds the new Member, with a notice.
4. **Edit.** Each Member's name in both list views links to `/backoffice/members/[memberId]/edit`. `updateMemberAction` saves at the version the form showed. A locked „Składki od” and a linked email are shown as read-only values with the reason.
5. **Member panel.** „Moje dane” gains a „Członek od” row.
6. **Authorization.** Both pages and actions require the named action `members.edit` through #133's mechanism. The Operator role holds it, like every other named action (D56). #128 adds its own name for deleting.

Alternatives considered:

- **A drawer or inline edit on the members list.** Rejected: the list is a paged server-rendered table that works without JavaScript, and a separate page matches the Transfer edit flow Operators already use.
- **Last write wins on edit, with no version.** Rejected: the standards block concurrent edits of a Transfer with a `version` column. Profiles get the same rule, and adding it in #135's migration costs nothing extra.
- **A unique index on `lower(email)` instead of storing it lowercased.** Rejected: storing it normalized, with a CHECK, keeps the copy from Better Auth (which stores emails lowercased) and the comparison in the app identical.
- **Splitting into two specs (add, edit).** Rejected by the product owner (Q1).

## 📝 Delta

### Capability: members-register

#### ADDED Requirement: An Operator adds a Member by hand

The system SHALL let an Operator add a Member with a membership number, first name, last name, „Członek od”, „Składki od” and an optional email. The new Member SHALL then be in the members list and the settle screen's Member picker, and owe dues from the dues year of „Składki od”.

##### Scenario: New Member with every field

- WHEN an Operator adds #0065 Anna Zielińska, „Członek od” 03.03.2026, „Składki od” 10.03.2026, email anna@example.org
- THEN they land on the members list page that holds her, with „Dodano członka: Zielińska Anna (#0065).”, and the settle screen's picker offers her

##### Scenario: Dues from „Składki od”

- WHEN a Member is added in 2026 with „Składki od” 10.03.2024 and nothing is settled for them
- THEN the compact list shows „Opłacone: brak”, the matrix window 2022–2025 („Poprzednie lata”) shows 2022–2023 as not applicable and 2024–2025 as unpaid, and settling a Transfer to them offers 2024 first

##### Scenario: Without an email

- WHEN an Operator leaves the email empty
- THEN the Member is saved with no email

#### ADDED Requirement: The add form suggests the next membership number

The system SHALL prefill the number with one more than the highest number the Organization has ever given a Member, or 1 when it never has, so a number already given is never suggested again. It SHALL accept another free number the Operator types. Two forms opened before either saves may show the same suggestion; the uniqueness rule refuses the second save.

##### Scenario: Suggestion

- WHEN the highest number ever given in the Organization is #0064, and #0010 is free
- THEN the form is prefilled with 65

##### Scenario: Highest number freed

- WHEN #0065 was the highest number ever given and that Member's profile is gone (deleted under #128, or renumbered to #0012)
- THEN the form is still prefilled with 66

##### Scenario: Operator overrides it

- WHEN the Operator replaces it with 10 and saves
- THEN the Member is saved as #0010

#### ADDED Requirement: The add form warns about a number below the highest given

The system SHALL warn, without blocking the save, when the number typed on the add form is at or below the highest number the Organization has ever given. The warning SHALL be text, not colour alone, and SHALL not appear when the Organization has never given a number.

##### Scenario: Lower number typed

- WHEN the highest number ever given is #0064 and the Operator types 10
- THEN under the field the form shows „Uwaga: ten numer jest niższy niż najwyższy dotąd nadany (#0064). Mógł należeć do innego członka.”, and „Zapisz” still saves #0010 when it is free

##### Scenario: Suggested or higher number

- WHEN the Operator keeps 65 or types 70
- THEN no warning is shown

##### Scenario: Without JavaScript

- WHEN the form runs without JavaScript
- THEN the number's hint still reads „Proponowany kolejny numer: #0065. Najwyższy dotąd nadany: #0064.”, and saving works the same

#### ADDED Requirement: Number and email are unique in the Organization

The system SHALL refuse to save a Member whose number, or whose email (compared without regard to letter case), another Member of the same Organization already has, with the reason next to the field. The same number or email in another Organization SHALL not count.

##### Scenario: Number taken

- WHEN an Operator saves 64 and #0064 exists
- THEN nothing is saved and the number field says „Ten numer członkowski ma już inny członek.”

##### Scenario: Email taken, different case

- WHEN an Operator saves ANNA@example.org and anna@example.org belongs to another Member
- THEN nothing is saved and the email field says „Ten adres e-mail ma już inny członek.”

##### Scenario: Two saves race for one number

- WHEN two Operators save the same new number at the same time
- THEN one Member is saved and the other save is refused with the number taken reason

#### ADDED Requirement: Member dates follow D61

The system SHALL refuse a „Członek od” after today (Warsaw) or in a later year than „Składki od”, and SHALL accept a „Składki od” in the future. The year-order refusal is a cross-field rule, shown in the form's `FormError`.

##### Scenario: Migrated Member who joined during the last paid year

- WHEN „Członek od” is 15.05.2025 and „Składki od” 01.01.2025
- THEN the Member is saved

##### Scenario: Joined in a later year than dues start

- WHEN „Członek od” is 01.05.2026 and „Składki od” 01.01.2025
- THEN nothing is saved and the form says „Rok w polu „Członek od” nie może być późniejszy niż rok w polu „Składki od”.”

##### Scenario: Future dues start

- WHEN on 08.12.2026 an Operator saves „Członek od” 08.12.2026 and „Składki od” 01.01.2027
- THEN the Member is saved; the matrix window 2026–2029 shows 2026 as not applicable and 2027 as a future year, not overdue

#### ADDED Requirement: An Operator edits a Member

The system SHALL let an Operator change a Member's number, names, „Członek od”, „Składki od” and email under the same rules as adding, at the version the form showed.

##### Scenario: Name corrected

- WHEN an Operator changes Kowalsky to Kowalski and saves
- THEN they land on the members list page that holds him, with „Zapisano zmiany: Kowalski Jan (#0012).”

##### Scenario: Changed meanwhile

- WHEN another Operator saved the same Member after this form opened
- THEN nothing is saved and the form says „Dane członka zmieniły się w międzyczasie. Odśwież stronę i wprowadź zmiany ponownie.”

#### ADDED Requirement: „Składki od” locks once anything is settled for the Member

The system SHALL refuse a change to „Składki od” while the Member has any Allocation, with the reason, and SHALL still save the Member's other fields when „Składki od” is unchanged.

##### Scenario: Locked field

- WHEN a Member has a settled Transfer and the Operator opens their edit page
- THEN „Składki od” is shown as a value, not a field, with „Nie można zmienić: dla tego członka rozliczono już przelew. Aby ją zmienić, usuń jego rozliczone przelewy i rozlicz je ponownie.”, and a changed last name saves

##### Scenario: Settled after the form opened

- WHEN a Transfer is settled for the Member after their edit form opened, and the Operator then changes „Składki od”
- THEN nothing is saved and „Składki od” shows the same reason

##### Scenario: The lock is the reason given, before date rules

- WHEN „Składki od” is locked at 01.01.2025, „Członek od” is 15.05.2025, and a stale form or direct call sends „Składki od” 01.01.2024
- THEN the result is `member.dues_start_locked` with the lock reason, not a date-order error

##### Scenario: Lock lifts

- WHEN every settled Transfer for the Member has been deleted
- THEN „Składki od” is editable again

#### ADDED Requirement: The email of a Member with a sign-in account is not changed here

The system SHALL show the email of a Member whose profile is linked to a sign-in account as a read-only value, and SHALL refuse any change to it, including clearing it.

##### Scenario: Linked Member

- WHEN an Operator opens Ewa's edit page and Ewa signs in with ewa@kaczuszki.club
- THEN the email is shown as text with „Tego adresu członek używa do logowania. Nie można go tu zmienić.”, and her other fields save

##### Scenario: Direct call

- WHEN a direct call to the edit action sends another email for Ewa
- THEN nothing is saved and the result is `member.email_locked`

#### ADDED Requirement: The form asks only for the fields D60 names

The system SHALL ask for no personal field beyond the membership number, first and last name, „Członek od”, „Składki od” and email: no phone, address, birth date, PESEL or custom field.

##### Scenario: Add form

- WHEN an Operator opens „Dodaj członka”
- THEN the form has exactly those six fields

#### ADDED Requirement: Only Operators add or edit, and only their Organization's Members

The system SHALL allow the add and edit pages and actions only to a caller holding the named action for editing the register in the configured Organization (D56; the Operator role holds it), and SHALL answer another Organization's Member like a missing one.

##### Scenario: Member without the Operator role

- WHEN a Member who is not an Operator opens `/backoffice/members/new` or `/backoffice/members/<id>/edit`, or calls either action
- THEN each page redirects to `/me`, each action returns `auth.forbidden`, and nothing is saved

##### Scenario: Signed-out visitor

- WHEN a visitor without a session opens either page or calls either action
- THEN each page redirects to `/sign-in`, each action returns `auth.unauthenticated`, and nothing is saved

##### Scenario: Another Organization's Member

- WHEN an Operator of A opens the edit page of, or calls `updateMemberAction` for, a Member of B
- THEN the page answers 404 and the action returns `member.not_found`, exactly as for a missing id

##### Scenario: Malformed id in the URL

- WHEN an Operator opens `/backoffice/members/abc/edit`
- THEN the page answers 404 without querying for the id

### Capability: members-list

#### MODIFIED Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues. It SHALL offer compact and matrix view selection, year-window navigation in matrix view, existing pagination, „Dodaj członka”, and a link from each Member's name to their edit page, but no search, data filter, export or allocation controls. After a Member is added or edited it SHALL show, in the view and year window the Operator came from, the page that holds that Member with a notice; `saved` wins over `page`. Unrecognized URL parameters SHALL remain ignored. The Operator home and navigation SHALL offer „Członkowie”.

##### Scenario: Denied access

- WHEN a Member without Operator role opens the list with either view parameter
- THEN the request redirects to `/me` without Member-list data.

##### Scenario: Organization isolation

- WHEN another Organization has the same member number and Allocations
- THEN neither view includes its data or counts its Allocations.

##### Scenario: View controls

- WHEN an Operator changes view or navigates a year window
- THEN the same clamped Member page is shown in that view, and no data is saved; `q` and `export` remain ignored.

##### Scenario: Register links

- WHEN an Operator opens either view
- THEN „Dodaj członka” leads to `/backoffice/members/new`, each Member's name leads to their edit page, and the rows hold no form control

##### Scenario: Back to the same view

- WHEN an Operator opens a Member's edit page from the matrix window 2022–2025 and saves
- THEN the list opens in the matrix, window 2022–2025, on the page that holds that Member, with the notice

##### Scenario: Saved notice for an unknown or malformed id

- WHEN `?saved=` is not a UUID, or names no Member of the Organization, or `?added=` is anything but `1`
- THEN the list shows its requested page with no notice (or the „Zapisano zmiany” wording instead of „Dodano”), and never an error

Phase 1 ships this requirement without the name links; Phase 2 adds them.

Frozen by: `apps/web/src/features/members/surface.test.ts`

### Capability: member-panel

#### MODIFIED Requirement: Details shows the Member's own contact fields

The system SHALL show the signed-in Member's login email, first name, last name and „Członek od” on `/me/details`.

##### Scenario: Member opens Details

- WHEN Ewa, a signed-in Member who joined on 10.01.2020, opens „Moje dane”
- THEN `/me/details` shows her email, first name, last name and „Członek od: 10.01.2020”, and no other Member's data

##### Scenario: Operator opens Details

- WHEN a signed-in Operator who is also a Member opens „Moje dane”
- THEN the same page shows the Operator's own email, first name, last name and „Członek od”

Frozen by: `apps/web/src/features/member-details/components/member-details-list.test.tsx`

## 📝 Architecture

Primary module: a new `apps/web/src/features/member-register/` area beside the read-only members list, with `actions.ts`, `schemas.ts`, `page-params.ts`, `save-member.ts`, `queries.ts`, `messages.ts` and `components/member-form.tsx`. It sits outside `src/features/members/` on purpose: that folder's `surface.test.ts` proves the list only reads, and keeps doing so. It reuses:

- `operatorAction` and #133's named-action check, `formInput`, `FormError`, `actionErrorMessage`, `Field`/`Input`/`Button` from `src/components/ui`, and the add-transfer form as the pattern.
- `todayInWarsaw`, `calendarDateToDb`/`calendarDateFromDb` (`src/features/transfers/dates.ts`) and `formatCalendarDate`.
- `formatMembershipNumber` and `memberLabel` for the notices.
- `safeErrorLabel` for logging a failed save.

```mermaid
flowchart LR
    list["members list page (existing, gains links)"] --> newPage["/backoffice/members/new (new)"]
    list --> editPage["/backoffice/members/[memberId]/edit (new)"]
    newPage --> create["createMemberAction (new)"]
    editPage --> update["updateMemberAction (new)"]
    create --> core["core member-profile rules (new)"]
    update --> core
    create --> db[("member_profiles (changed)")]
    update --> db
    update -. "reads Allocations under the profile lock" .-> alloc[("allocations (existing)")]
    settle["save-settlement (existing, locks profiles FOR UPDATE)"] -. "same row lock" .-> db
    details["/me/details (existing, gains Członek od)"] --> db
    picker["settle picker (existing)"] --> db
```

The edit and a Settlement serialize on the profile's row lock, so the D61 lock never misses an Allocation committed meanwhile. Nothing else reads the new columns until #128–#131.

Consumers and future dependencies:

- #128 (delete) adds a delete link on the edit page and its own named action. It never lowers `last_membership_number`.
- #129 (search) adds `q` to the list; the links added here keep working.
- #130 (import) reuses the core rules, the uniqueness checks and the counter update of `save-member.ts`.
- #131 (first password) links an account to a profile and needs the profile email. It owns keeping the two addresses equal from then on (D60).

## 📝 Data Model

`member_profiles` changes (one migration, `add_member_register_fields`, task #135):

| Column        | Type                         | Rule                                                                                                                                                |
| ------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `joined_date` | `date NOT NULL`              | „Członek od”, display only (D61). Added nullable, back-filled with `LEAST(dues_start_date, <migration day in Europe/Warsaw>)`, then set `NOT NULL`. |
| `email`       | `text NULL`                  | Optional (D60). Stored trimmed and lowercased. Back-filled for linked profiles under the rules below; `NULL` for the rest.                          |
| `version`     | `integer NOT NULL DEFAULT 1` | Optimistic concurrency for edits, as `transfers.version`.                                                                                           |

`organizations` gains one column in the same migration:

| Column                   | Type                         | Rule                                                                                                                                                                                           |
| ------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `last_membership_number` | `integer NOT NULL DEFAULT 0` | The highest membership number the Organization has ever given (Q4). Back-filled with `max(membership_number)` of its profiles, or 0. Raised, never lowered, by every write that sets a number. |

Constraints, hand-written in the migration SQL:

- `UNIQUE (organization_id, email)`. PostgreSQL allows several `NULL`s, so Members without an email never collide.
- `CHECK (email IS NULL OR (email = lower(btrim(email)) AND email ~ '^[^\s@]+@[^\s@]+$'))`.
- `CHECK (extract(year FROM joined_date) <= extract(year FROM dues_start_date))` (Q6). The back-fill satisfies it: `joined_date` is never later than `dues_start_date`.
- `CHECK (last_membership_number >= 0)` on `organizations`.

**Back-fill rules for existing rows.** Existing data may not fit the new constraints, so the migration decides each case instead of failing:

1. **Email, the normal case.** A linked profile gets `lower(btrim(users.email))`.
2. **Email that fails the format CHECK** (an address written by SQL or an old seed): the profile gets `NULL`.
3. **Emails that collide after normalization.** `users.email` is unique only as typed, so two accounts such as `Ewa@x.pl` and `ewa@x.pl` can both have a profile in one Organization. Every profile in such a group gets `NULL`; none is preferred, so no account is treated as the owner of the other's address.
4. **A „Składki od” in the future.** `joined_date` takes the migration day, so the core's "not after today" rule never blocks a later edit of that Member.

In cases 2 and 3 accounts are never changed: the `users` rows, sign-in and „Moje dane” (which reads `users.email`) behave exactly as before. The edit page shows such a linked profile's email as „brak” and keeps it locked (Q2); #131 reconciles it when it links accounts and profile emails. The migration reports only the number of profiles in cases 2 and 3 with `RAISE NOTICE`, never an address. This is not a breaking change: the migration always applies. The implementation PR's upgrade note says to check that notice and lists the cases.

**Rollback.** Prisma has no down migrations. The implementation PR's body carries the down SQL: drop the CHECKs, the unique constraint, and the four columns. `migrations.int.test.ts` keeps the same SQL as a constant, applies it, checks the schema is back to the previous migration, and re-applies the migration cleanly, as it does for the earlier migrations. Rolling back after Operators have used the register loses every „Członek od”, profile email and the memory of freed numbers; the PR says so.

The counter is kept by the app, not a trigger: every write that sets a membership number runs, in its own transaction, `UPDATE organizations SET last_membership_number = GREATEST(last_membership_number, $number) WHERE id = $org`. A deletion never touches it. A trigger was rejected because the project keeps rules in reviewed TypeScript and hand-written CHECKs, and has no triggers today.

The time-dependent rule („Członek od” not after today) lives only in the core, not in a CHECK.

Sensitive data: `email` is personal data. It is never logged, never put in a URL, and returned only by the edit page's query and the Member's own Details. The members list DTO keeps no email. Notices carry the member id in the URL and the name only in the rendered page.

Compatibility: adding columns with back-fills that make every existing row satisfy the new constraints is allowed under BACKWARD_COMPATIBILITY.md §1. Self-hosters run `npm run db:migrate:deploy`.

The demo seed (`apps/web/prisma/demo-data.ts`) gives every Member a `joinedDate` not after today and not in a later year than their `duesStartDate`, Ewa and Kuba their account email, and the demo Organization `last_membership_number` 64.

```mermaid
flowchart LR
    classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af

    entity_1["MemberProfile (changed): +joinedDate, +email, +version"]:::newEntity
    entity_2["Organization (changed): +lastMembershipNumber"]:::newEntity
    entity_3["User: email"]:::existingEntity
    entity_4["Allocation: memberId"]:::existingEntity

    entity_2 -->|1-n| entity_1
    entity_3 -->|"1-n (one per Organization)"| entity_1
    entity_1 -->|1-n| entity_4
```

An interactive view of the same graph: [.ai/data-model/2026-12-08-members-register-add-edit.html](../data-model/2026-12-08-members-register-add-edit.html).

## 📝 API Contracts

Both actions are built with `operatorAction` plus #133's `members.edit` check, are registered in `tests/integration/authorization/operator-registry.ts`, and return only on a refusal. Success redirects. On a refusal the form keeps what the Operator typed in its client state, as the add-transfer form does.

Both forms also send the list's `view` and `year` as hidden fields, parsed with the members list's own page-params rules (an invalid value is dropped, never refused), so the redirect returns to the same view and window.

**URL input, parsed with Zod at the page boundary** (engineering standards, "Input validation"):

- `[memberId]` on the edit page: `z.uuid()`. Anything else calls `notFound()` before any query.
- `saved` on the list: `z.uuid()`; `added`: the literal `"1"`. Anything else is ignored: no notice, no error. They are read in `src/features/members/page-params.ts` beside `page`, `view` and `year`.
- `view` and `year` on the add and edit pages (to carry them back): the list's existing rules.

**`createMemberAction(input)`**, fields read through `formInput`:

| Field                         | Parse (app, Zod)                                                                                     | Rule (core)                                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `membershipNumber`            | Trimmed; an optional leading `#`, then 1–10 digits; at most 2 147 483 647 (the column is `integer`). | `member.number_not_positive`                                                                                             |
| `firstName`, `lastName`       | Trimmed; required; no control characters.                                                            | `member.*_name_empty`, `member.*_name_too_long` (over 100)                                                               |
| `joinedDate`, `duesStartDate` | `YYYY-MM-DD` from `<input type="date">`, through `calendarDateFromIso`; year 1900 or later.          | `member.joined_in_future`, `member.joined_year_after_dues_start_year` (a cross-field rule: returned in `formErrors`, Q6) |
| `email`                       | Optional. Empty means none. Trimmed, lowercased, at most 254 characters, `z.email()`.                | —                                                                                                                        |

Then, in one `db.$transaction` at ReadCommitted: check number and email against the Organization, insert, raise `last_membership_number` to the saved number, and map a unique violation (`P2002`) on either key to `member.number_taken` or `member.email_taken`, so a race ends the same as a pre-check. Any other database error is logged with `safeErrorLabel` and returns `member.save_failed`. Success redirects to `/backoffice/members?saved=<memberId>&added=1`, plus `view` and `year` when given.

**`updateMemberAction(input)`**: the same fields plus `memberId` (UUID) and `version` (positive integer), with two differences in the schema:

- `duesStartDate` is optional. Absent means unchanged; the form leaves it out when the value is locked.
- `email` is optional. Absent means unchanged; the form leaves it out for a linked profile. Present and empty means "no email".

In one transaction, in this order, so a locked field always gives its own reason before any date rule:

1. `SELECT … FROM member_profiles WHERE organization_id = $org AND id = $id FOR UPDATE`. None: `member.not_found`.
2. `version` differs: `member.stale`.
3. A sent „Składki od” differs from the stored one and the Member has any Allocation: `member.dues_start_locked` (core `duesStartChange`).
4. Linked profile (`user_id IS NOT NULL`) and a sent email that differs from the stored one, including clearing it: `member.email_locked`.
5. Resolve absent fields to the stored values, then run the core profile rules on the result, so „Członek od” is checked against the effective „Składki od”.
6. Uniqueness as in create, excluding this Member.
7. Update with `version = version + 1`, and raise `last_membership_number` to the saved number. Success redirects to `/backoffice/members?saved=<memberId>`, plus `view` and `year` when given.

**Queries** (all take `OrgContext` first and are registered for the authorization matrix):

- `suggestMembershipNumber(ctx)`: `{ suggested, highestGiven }`. `suggested` is the smallest number above `last_membership_number` that no profile holds (normally `last_membership_number + 1`; higher only if a number was ever set without raising the counter), or `null` when none is left below 2 147 483 648 (the field is then empty). `highestGiven` is `last_membership_number`, or `null` when it is 0; the add form compares the typed number with it in the browser to show the warning. The server neither checks nor records the warning.
- `getMemberForEdit(ctx, memberId)`: number, names, both dates, email, `version`, `linked: boolean`, `duesStartLocked: boolean`. `null` for a missing or other Organization's id, and the page calls `notFound()`. Never the `userId`.
- `findSavedMemberPage(ctx, memberId)`: the list page that holds the Member, by counting profiles before it in the list's sort order inside the list's snapshot, and the Member's label for the notice; `null` for an unknown id, and the list then uses `page` as before.
- `getOwnDetails(ctx: MemberContext)` gains `joinedDate`.

Error codes (new, BACKWARD_COMPATIBILITY.md §5): `member.not_found`, `member.stale`, `member.number_taken`, `member.email_taken`, `member.email_locked`, `member.dues_start_locked`, `member.save_failed`, and the core's `member.number_not_positive`, `member.first_name_empty`, `member.first_name_too_long`, `member.last_name_empty`, `member.last_name_too_long`, `member.joined_in_future`, `member.joined_year_after_dues_start_year`. Each maps to a Polish message in `member-register/messages.ts` through a `Record` over every code.

Routes added to BACKWARD_COMPATIBILITY.md §3 by the phase that ships them: `/backoffice/members/new` and `?saved=`, `?added=` on `/backoffice/members` in Phase 1; `/backoffice/members/[memberId]/edit` in Phase 2.

## 📝 UI/UX

One form component serves both pages; it posts without JavaScript and shows `fieldErrors` under their fields and refusals in `FormError`.

- **Headings:** „Dodaj członka” and „Edytuj członka”, with the Member's label under the edit heading.
- **Fields, in order:** „Numer członkowski” (hint „Proponowany kolejny numer: #0065. Najwyższy dotąd nadany: #0064.” on the add page; the second sentence only when a number was ever given), „Imię”, „Nazwisko”, „Członek od” (hint „Dzień wypełnienia deklaracji członkowskiej.”), „Składki od” (hint „Od tego dnia członek opłaca składki. Pierwszy rok składkowy to rok tej daty.”), „E-mail (opcjonalnie)”.
- **Lower-number warning** (add only): appears under the number field as the Operator types, in `text-attention` with the word „Uwaga:”, inside an `aria-live="polite"` region linked to the input with `aria-describedby`. It disappears when the number is above the highest given. It is not an error and does not stop „Zapisz”. The edit page shows no such warning.
- **Locked values** (edit only) render as text in the same position, with the reason under them. They are never disabled inputs, so nothing looks editable that is not. The form then sends no field for them.
- **Buttons:** „Zapisz” (primary) and „Anuluj”, a link back to the list.
- **Members list:** „Dodaj członka” as a button-styled link next to the heading; the name in each row of both views is a link to the edit page. The notice above the table is a `role="status"` region: „Dodano członka: Zielińska Anna (#0065).” or „Zapisano zmiany: Kowalski Jan (#0012).”
- **„Moje dane”:** a fourth row „Członek od” with the date as DD.MM.YYYY, after „Nazwisko”.

No new UI component or dependency is needed. No prototype exists or is required; `om-ux-design` can be asked for screens separately.

## 📝 Edge Cases & Failure Scenarios

| Case                                                                                              | What happens                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two Operators add the same number or email at once                                                | The unique index decides; the loser gets the taken reason, and their form keeps the typed values.                                                                                                                                           |
| A Settlement commits for the Member while their edit form is open                                 | The edit locks the profile, sees the Allocation, and refuses a changed „Składki od” (`member.dues_start_locked`). An unchanged „Składki od” saves.                                                                                          |
| „Składki od” moved later while a settle screen for that Member is open                            | The Settlement locks the profile and reads the new start; an Allocation before it is refused with the existing `settlement.year_before_start`.                                                                                              |
| „Składki od” in a future year                                                                     | Nothing is due yet; the matrix shows the start year as future. Once the Member has an account (#131), their card shows „brak opłaconej składki” until that year is paid. Settling a Transfer to that year follows the existing year limits. |
| An Operator who is also a Member edits themself                                                   | Allowed. Their email is locked, because they sign in with it.                                                                                                                                                                               |
| The suggested number was taken before saving                                                      | `member.number_taken`; the Operator picks another.                                                                                                                                                                                          |
| The highest number is the column's maximum                                                        | No suggestion; the field is empty and the Operator types a free number.                                                                                                                                                                     |
| The Operator types a free number below the counter (a migrated gap, or a deleted Member's number) | Accepted, with the lower-number warning on the add form. Refusing it would block migrating a register that keeps its own numbers.                                                                                                           |
| The counter rises in another tab while the add form is open                                       | The warning compares with the value read when the form loaded; the save itself is unaffected.                                                                                                                                               |
| The Operator mistypes a very high number, for example 6500 for 65                                 | The counter becomes 6500 and the next suggestion is 6501. Correcting the Member's number does not lower it; the Operator types the intended number for later Members.                                                                       |
| The session expired before saving                                                                 | `auth.unauthenticated` with the sign-in link, as on other forms (the open gap #45 applies unchanged).                                                                                                                                       |
| A database error on save                                                                          | `member.save_failed`, „Nie udało się zapisać danych członka. Spróbuj ponownie.”; the log holds the event, action and error code only.                                                                                                       |
| The migration on a database with unlinked profiles                                                | They get `email = NULL` and `joined_date` = „Składki od”, or the migration day if that is in the future. Operators correct „Członek od” by hand; the import (#130) does not update existing Members (D60).                                  |
| The migration meets linked emails that are invalid or collide after lowercasing                   | Those profiles get `email = NULL`; accounts and sign-in are untouched; the migration reports only a count (Data Model, back-fill rules).                                                                                                    |

## 📝 Risks & Impact Review

- **Schema (hard to reverse after use).** Three columns, a unique constraint and two CHECKs on `member_profiles`, one column and a CHECK on `organizations`, all additive. After Operators enter data, dropping them loses „Członek od”, emails and the number counter. Risk-high by SDLC.md (personal data, migration): the PR carries a migration test up and down and the rollback plan in its body, and runs `test:integration` on an empty and a seeded database.
- **Back-fill on unexpected data.** Mixed-case or malformed account emails and future dues starts are handled by the back-fill rules instead of failing the migration; each has its own migration test.
- **Email ownership.** Until #131, only the migration writes a linked profile's email, and this form never changes it (Q2). A linked profile may have no email after the back-fill (cases 2 and 3). Nothing keeps it equal if an account's email changes another way; no such path exists today. #131 must own that invariant.
- **D60's import rule reads by year now (Q6).** #130's spec must use the same year comparison, and the D60 record gets a note when this spec is approved.
- **Dependency on #133.** The pages and actions need the named-action mechanism. If #133 slips, this story waits; it must not ship with a bare role check, because D56 requires every Operator action to be named.
- **Back-filled „Członek od” on the demo and existing installs** equals „Składki od” until corrected. On the demo it is set properly by the seed; no real install holds real data yet (D55).
- **Personal data in more places.** The email now lives on the profile too. It stays out of logs, URLs and the members list DTO.
- Product direction calls versus rule violations: none of the choices above contradicts an active decision, rule or non-goal. D60 and D61 are applied as written, except that D60's date-order rule is read by year (Q6, the product owner's answer), and Q1–Q6 are the product owner's answers.

## 📝 Decisions in play

- D60 (fields, uniqueness, suggested number, by hand first) — relied on. Its import rule „Członek od later than Składki od” is refined to compare years (Q6); on approval, the D60 record gets a one-line note pointing here.
- D61 („Członek od” display only, „Składki od” lock) — relied on.
- D09 (`#0000`) — relied on.
- D56 (named actions) — relied on, through #133.
- D37 (an Operator need not be a Member; deleting a profile keeps the account) — relied on.
- D08 (email on Details, not on the card) — relied on; Q3 keeps the card unchanged.
- N02 — its register, contact-editing and search clauses are already superseded by D60; filters and export stay out.
- None is proposed for supersession. Owner of all: Damian Tarnacki (product owner).

## 📋 Phasing

- **Phase 1 — add a Member.** Schema (#135), core rules, the add page and action, „Dodaj członka” and the saved notice on the list, „Członek od” on „Moje dane”. Ships on its own: an Operator can build a register, and every existing page keeps working. The list has no name links yet.
- **Phase 2 — edit a Member.** The edit page and action with the version check, the D61 lock and the linked-email rule, and the name links on the list that lead to it. Ships on Phase 1.

## 📋 Implementation Plan

Precondition: #133 is merged, so `members.edit` can be added to its catalogue.

### Phase 1 — add a Member

Every step leaves `npm run check` green: a step that adds something an existing test forbids changes that test's assertion in the same commit, and says so below.

### Phase 1 — add a Member

1. **Characterize.** Commit, green on the unchanged code: `apps/web/src/features/members/surface.test.ts` (no form control, links only to the list, only `page`/`view`/`year` read, no dynamic segment) and `apps/web/src/features/member-details/components/member-details-list.test.tsx` (three rows). Both already exist; add only the assertions the Delta changes if missing.
2. **Migration and seed (#135).** Add `joinedDate`, `email`, `version` to `MemberProfile` and `lastMembershipNumber` to `Organization`; create `add_member_register_fields` with the back-fills and constraints; update the demo data and seed. Tests in `migrations.int.test.ts`: on rows seeded before the migration, a linked email copied lowercased; an invalid linked email and a pair differing only by case both left `NULL`, with the `users` rows unchanged; an unlinked profile `NULL`; `joined_date` equal to „Składki od”, or the migration day for a future one; the counter equal to the highest number or 0; every CHECK and the unique index refusing bad rows; then the down SQL (kept as a constant, and copied into the PR body as the rollback plan) restoring the previous schema, and a clean re-apply. `demo-data.test.ts` checks every Member's dates.
3. **Core rules.** `packages/core/src/member-profile.ts` with `newMemberProfile(input, today)` (including the year-order rule, Q6) and `duesStartChange(current, proposed, hasAllocations)`, exported from `index.ts`. Table-driven tests in `member-profile.test.ts`, including 15.05.2025 / 01.01.2025 accepted and 2026 / 2025 refused.
4. **Named action.** Add `members.edit` to #133's catalogue, held by the Operator role. Test: the catalogue test and the authorization matrix.
5. **Create.** `src/features/member-register/` `schemas.ts`, `messages.ts`, `save-member.ts`, `queries.ts` (`suggestMembershipNumber`), `actions.ts` (`createMemberAction`), registered in `operator-registry.ts`. Being outside `src/features/members/`, it leaves that surface test untouched. Tests: schema and message unit tests (the year-order failure in `formErrors`); `members-register.int.test.ts` for save, the counter raised by a higher number and unchanged by a lower one, the suggestion after the highest profile is removed by SQL, number and email taken (case-insensitive, same values in another Organization allowed), a concurrent race on one number, extra keys such as `phone` dropped, and refused callers (anonymous: `auth.unauthenticated`; Member only: `auth.forbidden`) leaving every table unchanged.
6. **Add page.** `(operator)/backoffice/members/new/page.tsx` and `member-form.tsx`. Tests: form component test (exactly the six fields, labels, hints, field errors, the year-order error in `FormError`, typed values kept after a refusal, posts without JS; the warning shown for a number at or below the highest given, hidden above it and when nothing was ever given, never blocking submit); the enforcement test classifies the page; `guards.int.test.ts` (or the route matrix) sends an anonymous visitor to `/sign-in` and a Member to `/me`.
7. **„Dodaj członka” and the notice.** The button-styled link on the list page, `saved`/`added` parsed in `members/page-params.ts`, the `view`/`year` round trip, `findSavedMemberPage` and the notice. Same commit: in `surface.test.ts`, allow the one link to `/backoffice/members/new` on the page and add `saved`, `added` to the URL parameters the page reads; the no-form-control and no-dynamic-segment assertions stay. Tests: `members-list.test.tsx`, `page-params.test.ts` (malformed `saved` and `added` ignored), `list-members.int.test.ts` for the saved page in both views, `saved` winning over `page`, and an unknown `saved` id.
8. **„Członek od” on „Moje dane”.** `getOwnDetails` and `MemberDetailsList` gain the row; update the characterization test in the same commit. Tests: `member-details.int.test.ts`.
9. **E2E.** `e2e/operator-adds-member.spec.ts`: an Operator adds a Member with „Członek od” in 2023 and „Składki od” 01.01.2024, sees the notice, finds them in the matrix with 2023 not applicable and 2024–2025 unpaid, and opens a Transfer's settle screen where the picker offers them with 2024 as the first year.
10. **Docs for Phase 1.** BACKWARD_COMPATIBILITY.md §3: `/backoffice/members/new`, `?saved=`, `?added=`. The routes block in the engineering standards. Archive the Phase 1 part of the Delta: create `.ai/specs/capabilities/members-register.md` with the add, suggestion, warning, uniqueness, dates, fields and authorization requirements (add page only), apply the Details change to `member-panel.md`, and apply the members-list change without the name links to `members-list.md`.

### Phase 2 — edit a Member

11. **Edit query and page.** `getMemberForEdit`, `(operator)/backoffice/members/[memberId]/edit/page.tsx` with `[memberId]` parsed by `z.uuid()`, locked values rendered as text. Same commit: in `surface.test.ts`, replace "no dynamic segment" with "the only dynamic segment is `[memberId]/edit`, and its page calls `requireOperator()`". Tests: 404 for a malformed, missing and another Organization's id; component test for both locked states; anonymous visitor to `/sign-in` and Member to `/me`.
12. **Update action.** `updateMemberAction` with the order above; registered in `operator-registry.ts`. Tests in `members-register.int.test.ts`: edit saves, stale version, absent `duesStartDate` and `email` kept, „Członek od” checked against the stored „Składki od” when that is absent, a locked „Składki od” moved before „Członek od” refused as `member.dues_start_locked` (not a date-order error), „Składki od” unlocked after the Transfer is deleted, a Settlement racing an edit, a linked email refused when changed or cleared, an unlinked email cleared by an empty value, the counter kept when a Member is renumbered lower, uniqueness excluding self, `member.not_found` for another Organization, anonymous and Member-only callers refused with every table unchanged.
13. **Name links.** Each Member's name in both views links to the edit page. Same commit: `surface.test.ts` allows name links built by the edit-route helper, and no other hrefs. Tests: `members-list.test.tsx`.
14. **E2E.** Extend `operator-adds-member.spec.ts`: open the new Member from the list, correct their name, and see the notice in the view they came from.
15. **Docs for Phase 2.** BACKWARD_COMPATIBILITY.md §3: `/backoffice/members/[memberId]/edit`. Archive the rest of the Delta: the edit, lock and linked-email requirements, the authorization requirement's edit page, and the name links in `members-list.md`, with this spec as their source.

Done when `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e` pass for each phase's PR.
