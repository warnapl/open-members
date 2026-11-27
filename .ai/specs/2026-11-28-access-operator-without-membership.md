# Access: an Operator who is not a Member uses only „Zaplecze”

Supersedes: .ai/specs/2026-11-23-access-sign-in.md — sections: Applicable domain rules rule 1 ("An Operator is also a Member and keeps their own Member panel"), and the Data Model's role on `member_profiles` as the only place a role lives
Supersedes: .ai/specs/2026-11-23-access-operator-only.md — sections: Applicable domain rules rule 1 ("An Operator is also a Member"), the `OrgContext` with a required `memberId`, and the wrapper's step 1 refusal "no member profile"
Supersedes: .ai/specs/2026-11-26-member-panel-card.md — sections: the demo seed's settled Transfer for Ola (Proposed Solution › PR 2 › Demo seed) and the Delta scenario „Operator opens the home page”
Extends: .ai/specs/2026-11-27-access-landing.md

Status: **Draft, awaiting the owner's approval.** Written by `om-auto-write-spec` in autonomous mode on 2026-11-28; the defaults under Resolved assumptions (Q1–Q6) are open for override until the owner approves.
Story: [#69](https://github.com/warnapl/open-members/issues/69) `access/operator-without-membership` · Task: [#70](https://github.com/warnapl/open-members/issues/70) `role-schema` (built here) · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Depends on: [#68](https://github.com/warnapl/open-members/issues/68) (merged in PR #77)
Design authority: [product brief](product-brief.md) (D37, D41, D44; N02; A02) · [d37](research/decisions/d37-operator-need-not-be-member.md), [d41](research/decisions/d41-land-on-highest-role-panel.md) and [d44](research/decisions/d44-demo-operator-not-member.md) records · [BACKWARD_COMPATIBILITY.md](../../BACKWARD_COMPATIBILITY.md) §1 Database schema

## 📝 TLDR

Today every Operator must be a Member: the role is a column on `member_profiles`, which requires a membership number and a dues start date, so an external accountant who keeps the bank account would need a fake membership. After this story, the Operator role is stored on its own, per account and Organization, in a new `organization_operators` table, and a Member is still exactly an account with a member profile. An Operator without a profile works in „Zaplecze” only: no Member panel, card or dues, no row in the members list or the settle picker, and `/me` sends them to `/backoffice` (D37, D41). An Operator who is also a Member sees no change. In the demo, Ola becomes an Operator only (D44).

## Resolved assumptions (autonomous defaults)

| #   | Question                                                                                                                                                                                                | Default applied                                                                                                                                                                                                                  | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | The story bundles the role schema (task #70), the guards and navigation, and the demo seed (D44). One spec and PR, or several?                                                                          | **One spec, one PR**, closing #69 and #70.                                                                                                                                                                                       | The table, context and guards only work together: the table without the guards gives no one access, and the guards without the table have nothing to read. #70 says it is built as part of this story. The seed (D44) could follow on its own PR, but without it no seeded account is an Operator without a profile, so no E2E journey covers the new path. It also changes the same E2E journeys that the guards change. If the PR grows too large, plan steps 6–7 can split off without changing the design. |
| Q2  | Where does the Operator role live once it can exist without a profile: a table of Operator grants, a general role table with a `role` column, or a profile whose number and start date become optional? | **A new `organization_operators` table** of Operator grants, one row per (Organization, account). Membership stays "has a member profile"; the role is derived: a grant makes an Operator, a profile without one makes a Member. | Additive only, so it is the expand step of BACKWARD_COMPATIBILITY.md §1 with nothing destructive. It has no invalid states: a general role table could hold `member` for an account with no profile. Optional profile columns would make every Member query filter out non-Members, so a missed filter leaks an accountant into the members list or dues.                                                                                                                                                      |
| Q3  | What happens to `member_profiles.role`?                                                                                                                                                                 | **Kept, no longer read.** The migration copies Operator roles into the new table; the column is dropped by a later contract migration, filed as a follow-up issue when this PR merges.                                           | Expand and contract (§1): add, backfill, switch reads now; drop in a later release, in its own migration with a rollback note. Before rolling back the app, reconcile the legacy values against the live grants so revoked access stays revoked.                                                                                                                                                                                                                                                               |
| Q4  | An existing local demo database already holds Ola's profile `#0003` and her settled demo Transfer. Should the seed delete them, refuse, or leave them?                                                  | **Leave them.** The seed verifies Ola's account and Operator grant, never deletes her old profile or Transfer, and prints one note that the database predates D44. A new demo database has no profile for Ola.                   | The seed's contract is that existing rows are never changed (sign-in spec, Demo seed contract). Deleting Allocations from a database someone uses is not reversible; a note costs nothing. Recreating the demo database shows D44.                                                                                                                                                                                                                                                                             |
| Q5  | Which error does a Member action answer to an Operator without a profile who calls it directly?                                                                                                         | **`auth.forbidden`**, logged like any refusal.                                                                                                                                                                                   | The caller is signed in and holds a role in this Organization but not the one the action needs, which is what `auth.forbidden` means for a Member calling an Operator action. `auth.unauthenticated` stays for no session or no role at all.                                                                                                                                                                                                                                                                   |
| Q6  | `/no-membership` sends anyone with a role to `/me`. Should it send an Operator without a profile straight to `/backoffice`?                                                                             | **No change.** Such an Operator who types `/no-membership` goes to `/me` and from there to `/backoffice`.                                                                                                                        | Smallest scope; no flow links to `/no-membership` for someone with a role, and the two hops end on the right page. The access-landing spec left this for #69 to revisit; using `landingPath` there is a one-line follow-up if wanted.                                                                                                                                                                                                                                                                          |

## 📝 Problem Statement

Some Organizations have their bank account kept, or their dues recorded, by someone who is not a Member, such as an external accountant (D37; A02 is the product owner's report, not an observed case). Today the product cannot give that person access without inventing a membership for them: a membership number, a dues start date, a card that shows unpaid dues, and a row in every Operator's members list and settle picker.

**What happens today** (code at `22e46d92`):

- The role is `MemberProfile.role` (`apps/web/prisma/schema.prisma`), and `membership_number` and `dues_start_date` are `NOT NULL`.
- `loadOrgContext` builds the `OrgContext` from the profile only (`src/server/guards.ts:27`); without a profile the account is treated as having no access (`/no-membership`, `auth.unauthenticated`). `OrgContext.memberId` is a required `string` (`src/server/org-context.ts:17`).
- `requireOperator()` calls `requireMember()` first (`guards.ts:133`), and the action wrapper says "An Operator is also a Member, so only `operator` needs a check" (`src/server/action-wrappers.ts:76`).
- The panel navigation, `PanelNav` in `src/features/auth/components/panel-shell.tsx:30`, calls `requireMember()`. It always shows „Mój panel”, „Historia wpłat” and „Moje dane” from `panelNavItems(role)` (`src/features/auth/panel-nav.ts`). The `(member)` and `(operator)` layouts share it.
- The members list (`src/features/members/queries.ts`) and the settle picker (`src/features/settlement/queries.ts:156`) list every `member_profiles` row of the Organization, Operators included.
- The demo seed gives Ola (`skarbnik@…`) profile `#0003` with role `operator` and one settled Transfer, so her card shows 31.12.2025 (`prisma/demo-seed.ts:49`, `DEMO_SETTLEMENT`). The E2E journeys `member-sees-card`, `member-sees-history` and `member-signs-in` rely on her being a Member.
- `AGENTS.md` and `.ai/specs/engineering-standards.md` ("Roles are per organisation") both state that an Operator is also a Member.

## 📝 Proposed Solution

1. **Store the grant, not a second membership.** A new table `organization_operators` holds one row per Operator per Organization: `(organization_id, user_id)`. A Member is still exactly an account linked to a member profile. The migration backfills a grant for every profile with `role = 'operator'` and an account. `member_profiles.role` stays for one release and is no longer read (Q3).
2. **Derive the context from both.** `loadOrgContext(userId)` reads the profile and the grant for the configured Organization. It returns `null` when there are neither, otherwise `role: grant ? "operator" : "member"` and `memberId: profile?.id ?? null`.
3. **Make "has a profile" a type.** `OrgContext.memberId` becomes `string | null`, and a new `MemberContext` (`OrgContext & { memberId: string }`) is what Member code receives. `requireMember()`, `memberAction` handlers and the Member queries (`getOwnCard`, `getOwnDetails`, `getOwnPayments`) take a `MemberContext`, so the compiler rejects passing an Operator's context without a profile to Member code.
4. **Guards.**
   - New `requireOrgContext()`: a session (else `/sign-in`) with a role in the configured Organization (else `/no-membership`). It returns the `OrgContext`. Only the shared panel chrome and the two guards below call it. Pages keep calling their group's guard, which `PANEL_GROUPS` in `src/server/enforcement.ts:370` already pins (`(member)` → `requireMember`, `(operator)` → `requireOperator`), so a page that called `requireOrgContext()` instead fails the existing check. `enforcement.ts` does not change.
   - `requireOperator()` builds on `requireOrgContext()`, not `requireMember()`; a Member still goes to `/me`.
   - `requireMember()` builds on `requireOrgContext()` and sends a context without `memberId` to `/backoffice` (D41). Every `/me` page already calls it, so `/me`, `/me/payments` and `/me/details` all redirect.
   - `resolveOrgContext()`'s refusal reason `no_profile` becomes `no_role`; the wrappers log and answer it as before.
   - `landingPath()` and `panelHome()` do not change: a grant gives `role: "operator"`, which lands on `/backoffice`.
5. **Wrappers.** `memberAction` refuses a context without `memberId` with `auth.forbidden` (Q5), after the session check and before parsing, like the Operator check. The comment "An Operator is also a Member" goes.
6. **Navigation.** `PanelNav` (`src/features/auth/components/panel-shell.tsx`) calls `requireOrgContext()`. Calling `requireMember()` there would send an Operator without a profile from `/backoffice` to `/backoffice` again, a redirect loop. `panelNavItems({ role, isMember })` returns the three Member links only when `isMember`, and „Zaplecze” only for an Operator. An Operator without a profile sees „Zaplecze” and „Wyloguj”.
7. **No change in the Operator queries.** The members list and the settle picker read `member_profiles`, so an Operator without a profile is never listed or offered. Tests pin that.
8. **Demo seed (D44).** Ola becomes an account with a credential and an Operator grant, without a profile. `DEMO_SETTLEMENT`, `seedDemoSettlement` and `SeedResult.settlementSkipped` go. On an existing demo database, Ola's old profile and Transfer stay untouched and the seed prints `seed.legacy_operator_profile` once (Q4). A new conflict key `role` covers an existing Ola account without a grant. Ewa and Kuba do not change.
9. **Docs.** `AGENTS.md` (Ownership and roles) and the engineering standards ("Roles are per organisation", the `OrgContext` line, the wrapper's step 1, "Member queries also filter by `ctx.memberId`") say that an Operator need not be a Member, that Member code takes a `MemberContext`, and that the role comes from `organization_operators`. `apps/web/AGENTS.md` names `requireOrgContext()` for the shared panel chrome.

**Alternatives considered.**

- _A general `organization_roles` table with a `role` column_ (Q2). It is more general, but today the only role besides membership is Operator, and a `member` row without a profile would be a state every reader has to handle. A later role can still become a column on `organization_operators` or a new table.
- _Optional `membership_number` and `dues_start_date` plus an `is_member` flag._ No new table, but every Member query, the dues core's input and both pickers would need a new filter, and the composite keys of `allocations` could point at a non-Member. Rejected for blast radius.
- _Better Auth's organization plugin._ Ruled out by ADR-0001; the roles are our own tables.
- _Keep reading `member_profiles.role` as well (either source makes an Operator)._ Safer for SQL written against the old column, but it leaves two places to revoke the role. No deployment outside the project exists yet (D45), so one source is read from now on, and the upgrade note says where the role lives.

**Research.** Membership and club tools that separate staff from members (CiviCRM's contacts versus CMS users with permissions, Odoo's members versus internal users, WildApricot's administrators who need not be members) keep "is a member" as a record about the person and "may administer" as an access grant on the account. Worth copying: the grant is separate and revocable without touching the membership. Worth skipping for the MVP: per-permission roles (N02).

## 📝 Delta

### Capability: access

#### ADDED Requirement: An Operator who is not a Member uses only „Zaplecze”

The system SHALL let an account that holds the Operator role in the configured Organization without a member profile there use every Operator page and action, and SHALL give it no Member panel, card, membership number or dues.

##### Scenario: Signs in

- WHEN an Operator without a member profile signs in, or opens `/` or `/sign-in` while signed in
- THEN they land on `/backoffice` and can use every Operator page and action

##### Scenario: Navigation

- WHEN that Operator opens any Operator page
- THEN the navigation shows „Zaplecze” and „Wyloguj”, without „Mój panel”, „Historia wpłat” or „Moje dane”

##### Scenario: Opens the Member panel

- WHEN that Operator opens `/me`, `/me/payments` or `/me/details`
- THEN they are redirected to `/backoffice`, and the response contains no Member's data

##### Scenario: Not a Member anywhere in the panel

- WHEN any Operator opens the members list or settles a Transfer
- THEN an Operator without a member profile has no row in the list and is not offered in the Member picker

##### Scenario: Operator who is also a Member

- WHEN an Operator with a member profile signs in
- THEN they land on `/backoffice`, the navigation offers „Mój panel”, „Historia wpłat”, „Moje dane” and „Zaplecze”, and their card, dues and members-list row are unchanged

##### Scenario: Calls a Member action directly

- WHEN an Operator without a member profile calls a Member action with valid input, without using the UI
- THEN the result is `{ ok: false, error: "auth.forbidden" }` and no row changes

##### Scenario: Operator of another Organization only

- WHEN an account holds the Operator role only in another Organization and has no profile in the configured one
- THEN it is treated as an account without membership: `/no-membership` on sign-in, `auth.unauthenticated` from every action

#### MODIFIED Requirement: Account without membership

The system SHALL show no panel data to an account that has neither a member profile nor the Operator role in the configured Organization, and SHALL tell it to contact its organization without naming a board.

##### Scenario: Account without a profile

- WHEN an account with neither a member profile nor the Operator role in the configured Organization signs in or opens `/me`
- THEN it lands on `/no-membership`, which shows „Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.” and offers only sign-out

Frozen by: `apps/web/tests/integration/no-membership.int.test.ts` and `apps/web/tests/integration/guards.int.test.ts`

#### MODIFIED Requirement: Actions require a membership session

The system SHALL refuse every Member or Operator action from a caller without a valid session, or with neither a member profile nor the Operator role in the configured Organization, with `auth.unauthenticated`, and SHALL change no data.

##### Scenario: Anonymous or expired session

- WHEN an action is called with no session cookie, an expired session or an ended session
- THEN the result is `{ ok: false, error: "auth.unauthenticated" }` and no row changes

##### Scenario: No role in the Organization

- WHEN an account with neither a member profile nor the Operator role in the configured Organization calls any action
- THEN the result is `auth.unauthenticated` and no row changes

Frozen by: `apps/web/tests/integration/action-wrappers.int.test.ts`

### Capability: member-panel

#### MODIFIED Requirement: Member panel navigation

The system SHALL offer „Mój panel”, „Historia wpłat” and „Moje dane”, in that order, to every signed-in Member on every panel page, and „Zaplecze” after them only to Operators. An Operator without a member profile SHALL see only „Zaplecze”.

##### Scenario: Member navigates to Details

- WHEN a Member on `/me` chooses „Moje dane”
- THEN `/me/details` opens, and „Mój panel” returns to `/me`

##### Scenario: Member navigates to the history

- WHEN a Member on `/me` chooses „Historia wpłat”
- THEN `/me/payments` opens

##### Scenario: Operator sees „Zaplecze”

- WHEN an Operator opens any panel page
- THEN the navigation ends with „Zaplecze”, which opens `/backoffice`; a Member who is not an Operator sees no such link

##### Scenario: Operator without a member profile

- WHEN an Operator without a member profile opens `/backoffice`
- THEN the navigation links only „Zaplecze”

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`

#### MODIFIED Requirement: Home shows the Member's own card

The system SHALL show on `/me` a card with the signed-in Member's membership number, first name, last name and „Składka opłacona do”.

##### Scenario: Member opens the home page

- WHEN Ewa, a signed-in Member with membership number 1, opens `/me`
- THEN the card shows „#0001”, „Ewa Nowak” and „Składka opłacona do”, and no other Member's data

##### Scenario: Operator who is also a Member opens the home page

- WHEN a signed-in Operator with a member profile opens `/me`
- THEN the card shows their own number, name and paid-through date

Frozen by: `apps/web/tests/integration/member-card.int.test.ts` and `apps/web/e2e/member-sees-card.spec.ts`

### Capability: members-list

#### MODIFIED Requirement: An Operator sees every Member with their paid dues years

The system SHALL list every Member of the Operator's Organization, one row each, with the membership number as `#0000`, the last and first name, and the fully paid dues years as text, sorted by last name, first name and membership number. A Member is a member profile; an Operator without one is not listed.

(Its other scenarios do not change.)

##### Scenario: Members without an account, and Operators

- WHEN a member profile has no account, or belongs to an Operator
- THEN it is listed like any other Member, and an Operator without a member profile has no row

Frozen by: `apps/web/tests/integration/list-members.int.test.ts`

## 📝 Architecture

`apps/web` only; `packages/core` is untouched (dues need a profile and get one).

| Part                                            | Change                                                                                                                                                                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema.prisma`, new migration           | `OrganizationOperator` (`organization_operators`), its backfill; a comment on `MemberProfile.role` that it is no longer read.                                                                                                    |
| `src/server/org-context.ts`                     | `OrgContext.memberId: string \| null`, new `MemberContext`; `findMemberProfile` selects `id` only; new `findOperatorGrant(organizationId, userId)`.                                                                              |
| `src/server/guards.ts`                          | `loadOrgContext` reads both; new `requireOrgContext()`; `requireMember()` → `/backoffice` without `memberId`; `requireOperator()` on `requireOrgContext()`; `no_profile` → `no_role`.                                            |
| `src/server/action-wrappers.ts`                 | `memberAction` refuses a context without `memberId` (`auth.forbidden`) and hands its handler a `MemberContext`.                                                                                                                  |
| `src/features/auth/panel-nav.ts`, `panel-shell` | `panelNavItems({ role, isMember })`; `PanelNav` calls `requireOrgContext()`.                                                                                                                                                     |
| Member queries                                  | `member-card`, `member-details`, `member-payments` take `MemberContext`; their filters do not change.                                                                                                                            |
| `prisma/demo-seed.ts`, `prisma/seed.ts`         | Ola as an Operator grant without a profile; the demo Settlement removed; the legacy note.                                                                                                                                        |
| Tests                                           | Builders (`buildOperator`), the authorization world, guard, wrapper, landing, sign-in, members-list, settle-form, seed and migration tests; E2E `member-signs-in`, `member-sees-card`, `member-sees-history`, `settle-transfer`. |
| Docs                                            | `AGENTS.md`, `apps/web/AGENTS.md`, `.ai/specs/engineering-standards.md`, any README or `docs/` line that describes Ola's card.                                                                                                   |

```mermaid
flowchart LR
  session["session (Better Auth)"] --> loc["loadOrgContext(userId)"]:::changed
  loc --> mp[("member_profiles (existing)")]
  loc --> oo[("organization_operators (new)")]:::new
  loc --> ctx["OrgContext: role, memberId | null"]:::changed
  ctx --> roc["requireOrgContext() (new)"]:::new
  roc --> rop["requireOperator()"]:::changed
  roc --> rm["requireMember() → MemberContext"]:::changed
  roc --> nav["PanelNav"]:::changed
  ctx --> lp["landingPath() (unchanged)"]
  classDef new fill:#e6f4ea,stroke:#2e7d32
  classDef changed fill:#fff4e5,stroke:#e65100
```

One function reads both tables; everything else asks the context whether the caller is an Operator and whether they have a profile.

**Later work.** A contract migration that drops `member_profiles.role` and the `org_role` type, once this has shipped in a release (Q3). Filed as a follow-up issue when this PR merges. #25 (D42) reseeds the demo Members and must keep Ola without a profile.

## 📝 Data Model

```prisma
model OrganizationOperator {
  id             String       @id @default(uuid(7)) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  // Better Auth text id. The grant ends with the account.
  userId         String       @map("user_id")
  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt      DateTime     @default(now()) @map("created_at") @db.Timestamptz(3)

  @@unique([organizationId, id])
  // One grant per account per Organization; also the lookup's index.
  @@unique([organizationId, userId])
  @@map("organization_operators")
}
```

- `Organization.operators` and `User.operatorGrants` are the back relations.
- **Migration** `add_organization_operators` (created with `npm run db:migrate -w @open-members/web -- --name add_organization_operators`), with the table creation, constraints and backfill in one explicit transaction. Add the following backfill before `COMMIT`:

  ```sql
  INSERT INTO organization_operators (id, organization_id, user_id)
  SELECT uuidv7(), organization_id, user_id
  FROM member_profiles
  WHERE role = 'operator' AND user_id IS NOT NULL;
  ```

  `uuidv7()` is built into PostgreSQL 18. A profile with `role = 'operator'` and no account gets no grant: no one can sign in as it.

- **Delete rules.** Deleting an account removes its grants (`Cascade`; a grant holds no domain data). This is deliberately unlike `MemberProfile.user` (`Restrict`, `schema.prisma:123`), which protects a Member's Allocations; deleting an account therefore silently revokes its Operator access, which is the intended outcome. Deleting an Organization with grants is blocked (`Restrict`, like profiles).
- **`(organization_id, id)` unique.** No table references it yet; it is there because the engineering standards require it of every Organization-owned table (Data and migrations, Organisation scoping), so a later composite foreign key can target it.
- **Stored access data.** Each grant links an account ID to an Organization ID and records when it was created. Nothing new is logged.
- **App rollback** (for the PR body and `migrations.int.test.ts`): stop traffic and pause grant and profile-role changes. Before starting the previous version, reconcile `member_profiles.role` in one transaction across all Organizations. Set `operator` only on profiles with a matching grant for the same Organization and linked account. Set all other profiles to `member`. Keep the grant table and migration record. Operators with profiles retain exactly their current access, including revocations and newly issued grants. Operators without profiles lose panel access while the previous version runs. Keep role provisioning paused until the new version resumes.

  A destructive down migration is only for disposable test databases. In the older migration rollback fixture, drop `organization_operators` and remove its migration record before undoing the membership schema.

- **Upgrade note.** From this release the Operator role is a row in `organization_operators`; `member_profiles.role` is ignored and will be dropped. SQL that provisions Operators inserts a grant.

## 📝 API Contracts

No route, form or action is added. Internal contracts that change:

- `OrgContext` — `{ organizationId: string; userId: string; role: OrgRole; memberId: string | null }`. `MemberContext` — the same with `memberId: string`. `role` is `"operator"` exactly when a grant exists; `memberId` is non-null exactly when a profile exists; at least one holds for any context.
- `OrgContextResult` — `{ ok: false, reason: "no_role", userId }` replaces `"no_profile"`.
- `memberAction(name, schema, handler: (ctx: MemberContext, input) => …)`. Refusal order: no session or no role → `auth.unauthenticated`; no profile → `auth.forbidden`; then the existing call-shape and parse steps.

## 📝 UI/UX

No new screen. The only visible change is the navigation of an Operator without a profile: „Zaplecze” and „Wyloguj”, and nothing that leads to a Member panel. Every other page looks the same, and an Operator who is also a Member sees the four links they see today. Mockups: none; the change removes three links from an existing bar.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                              | What the user sees                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | An Operator without a profile types `/me/payments`                                | Redirected to `/backoffice` before any query runs.                                                                                                                    |
| E2  | The same Operator opens `/no-membership`                                          | Sent to `/me`, then to `/backoffice` (Q6).                                                                                                                            |
| E3  | Their grant is deleted while they are signed in                                   | The next page sends them to `/no-membership`; an open form answers `auth.unauthenticated`, which the existing form error explains. The role is read on every request. |
| E4  | An Operator who is also a Member loses the grant                                  | They become a Member: `/backoffice` sends them to `/me`, an open Operator form answers `auth.forbidden`.                                                              |
| E5  | A profile is added by SQL for an Operator without one                             | They become an Operator who is also a Member: their row appears in the members list and the picker, and the Member links appear.                                      |
| E6  | SQL sets `member_profiles.role = 'operator'` after this release, without a grant  | The account stays a Member; the column is no longer read. The upgrade note says where the role lives.                                                                 |
| E7  | A grant exists only in another Organization                                       | The account has no role in the configured one: `/no-membership`, `auth.unauthenticated`.                                                                              |
| E8  | The settle action receives a hand-made `memberId` that is a user id or a grant id | Unchanged: `save-settlement` loads profiles by `(organizationId, id)`, so it answers as for a missing Member. A grant has no profile id to send.                      |
| E9  | The database is unreachable while the context loads                               | Unchanged: pages fail as today, `/` and `/sign-in` fail safe (access-landing spec), actions throw. Only the error name is logged.                                     |
| E10 | The app is rolled back to the previous release after the migration                | After reconciliation, active Operators with profiles keep working and revoked Operators remain Members. Operators without profiles land on `/no-membership`.          |
| E11 | `npm run db:seed` on a demo database seeded before this story                     | Succeeds, keeps Ola's old profile and Transfer, prints `seed.legacy_operator_profile` (Q4).                                                                           |

## 📝 Risks & Impact Review

- **Protected schema, additive.** One new table and a backfill; no column is dropped, renamed or narrowed. The contract step is a later migration (Q3). Not breaking under §1.
- **Authorization change, risk-high.** `requireOperator()` no longer implies a profile, and `memberAction` gains a refusal. The authorization matrix runs every Operator registry entry for both kinds of Operator, and the negative suite adds an Operator without a profile calling a Member action and a grant only in Organization B.
- **A type split catches the rest.** Any Operator code that reads `ctx.memberId` as a string fails to compile once it is `string | null`. Today no Operator feature reads it (`git grep ctx.memberId` finds only the three Member queries).
- **Demo and E2E change.** No seeded account is both Operator and Member any more (D44's stated consequence), and no seeded card shows a paid-through date until a journey settles one. The E2E journeys that used Ola as a Member move to Ewa and Kuba.
- **Two sources for one release.** Until the contract migration, `member_profiles.role` can disagree with the grants. Only the grants are read. Manual grants and revocations can make the values diverge (E3, E4, E6), so app rollback must reconcile the legacy values first.
- **Rollback.** Reconcile the legacy roles before restarting the previous version. The new table is retained for the return to the new version.

## 📝 Decisions in play

| Id                           | How this spec uses it                                                                                                     | Owner                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| D37                          | Built: the Operator role without a profile, with no Member panel, card, number or dues, and no row in the list or picker. | Damian Tarnacki (product owner) |
| D41                          | Built for D37's Operator: `/me` sends them to `/backoffice`, and their navigation shows only „Zaplecze”.                  | Damian Tarnacki                 |
| D44                          | Built: Ola is an Operator only in a new demo database; her demo Transfer is no longer seeded.                             | Damian Tarnacki                 |
| N02                          | Kept: grants come only from the seed or SQL; no screen manages them.                                                      | Damian Tarnacki                 |
| A02                          | Unchanged; this spec builds on the product owner's report.                                                                | Damian Tarnacki                 |
| BACKWARD_COMPATIBILITY.md §1 | Expand now (table, backfill, reads switched); contract later in its own migration.                                        | Maintainer                      |

## 📋 Phasing

One phase. The table, the context and the guards only work together, and the seed change needs all of them (Q1).

## 📋 Implementation Plan

Phase 1: an Operator without a member profile.

1. **Characterize.** On the unchanged code, run `tests/integration/no-membership.int.test.ts`, `guards.int.test.ts`, `action-wrappers.int.test.ts`, `list-members.int.test.ts`, `member-card.int.test.ts`, `src/features/auth/panel-nav.test.ts` and `e2e/member-sees-card.spec.ts`, and confirm they pass. They already pin today's behavior for each MODIFIED requirement, so nothing is committed in this step, as in the access-landing spec.
2. **Schema and backfill.** Add `OrganizationOperator` and the migration with its backfill. In `migrations.int.test.ts`: run the migration on a database with legacy fixtures. An Operator profile with an account gets one grant, one without an account and a Member profile get none; the unique `(organization_id, user_id)` rejects a second grant; deleting an account removes its grant; deleting an Organization with a grant is blocked. Test that app rollback reconciliation preserves active and newly issued grants for Members, keeps revoked Members at Member access, and leaves grant-only Operators without old-app access. Exercise same-account profiles and grants in different Organizations. Update the older migration rollback fixture and add the table to every `TRUNCATE` list in the tests. Add `buildOperator(organizationId)` (account and grant, no profile), and have `buildMember(…, { role: "operator" })` also create the grant. Test: `npm run check` and `npm run test:integration` pass.
3. **Context and guards.** `OrgContext`/`MemberContext`, `findOperatorGrant`, `loadOrgContext`, `requireOrgContext()`, `requireMember()`, `requireOperator()`, `no_role`. Retype the three Member queries. Tests in `org-context.int.test.ts`, `resolve-org-context.int.test.ts` and `guards.int.test.ts`: Member, Operator with a profile, Operator without one, neither, grant only in B; `requireMember()` sends the Operator without a profile to `/backoffice`, `requireOperator()` accepts them; `landingPath()` gives `/backoffice` (`landing.int.test.ts`, `sign-in.int.test.ts`); `/no-membership` sends them to `/me` (Q6). Test: `npm run check` and `npm run test:integration` pass.
4. **Wrappers.** `memberAction` refuses a context without `memberId`. No production `memberAction` exists yet (`memberActionAllowList` is empty), so the refusal is pinned with a test-only `memberAction` defined in `action-wrappers.int.test.ts`, and the authorization matrix gains Member rows only when a real Member action exists. In `action-wrappers.int.test.ts`, that action called by an Operator without a profile answers `auth.forbidden`, logs `{ event: "auth.forbidden", action, userId }` and never runs the handler; an Operator action runs for them. Authorization world: add `a.operatorWithoutProfile` and `operatorOfBGrantOnly` (a grant in B, nothing in A); the matrix runs every registry entry as both A Operators; the negative suite asserts B's grant-only account gets `auth.unauthenticated` in A with an unchanged snapshot (which now includes `organization_operators`). Test: `npm run test:integration` passes.
5. **Navigation and Operator lists.** `panelNavItems({ role, isMember })` with unit tests for the three kinds of account; `PanelNav` calls `requireOrgContext()`. An integration or E2E check renders `/backoffice` for `a.operatorWithoutProfile` without a redirect (the loop guard). `list-members.int.test.ts` and `settle-form.int.test.ts`: an Operator without a profile has no row and is not offered. Test: `npm run check` and `npm run test:integration` pass.
6. **Demo seed.** Ola as an account with a grant and no profile; remove `DEMO_SETTLEMENT` and `seedDemoSettlement`; the `role` conflict key; the legacy note. `seed.int.test.ts`: an empty database gets Ewa and Kuba with profiles and Ola with a grant only and no Transfer; a second run verifies all three; a database with the old Ola profile and Transfer keeps both and reports the note; an existing Ola account without a grant answers the `role` conflict. Delete the "Ola's demo Settlement" tests. Test: `npm run test:integration` passes.
7. **E2E.** `member-signs-in.spec.ts`: Ola lands on `/backoffice`, sees only „Zaplecze” and „Wyloguj”, and `/me`, `/me/payments` and `/me/details` send her to `/backoffice`. `member-sees-card.spec.ts`: drop Ola's card journey; Ewa's card stays. `member-sees-history.spec.ts`: Ola settles an older Transfer of 20 zł for Ewa and then a shared Transfer of 180 zł, with 60 zł for Ewa and 120 zł for Kuba, all for 2026. Ewa sees her two amounts newest first and still has no paid-through date with 80 zł paid toward the 120 zł dues. Kuba sees only his own 120 zł and his card shows 31.12.2026. Keep the URL ownership test: Ewa sees her own rows when Kuba's ID is in the query and gets a 404 when it is in the path. `settle-transfer.spec.ts`: the picker does not offer Ola. Test: `npm run build` and `npm run test:e2e` pass.
8. **Docs.** `AGENTS.md`, `apps/web/AGENTS.md` and the engineering standards (Proposed Solution step 9); fix any README or `docs/` line that says Ola has a card or that an Operator is a Member (`git grep -n "Operator is also a Member\|31.12.2025"`). Test: `npm run format:check` passes.
9. **Archive the Delta** into `.ai/specs/capabilities/access.md`, `member-panel.md` and `members-list.md`, with `Source: .ai/specs/2026-11-28-access-operator-without-membership.md` on each touched requirement.

The PR title is `feat(web): let an Operator work without a member profile`, with `Closes #69` and `Closes #70`, and the rollback SQL and upgrade note from the Data Model in its body. After it merges, file the follow-up to drop `member_profiles.role` (Q3).
