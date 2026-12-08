# Access: an Operator who is not a Member uses only „Zaplecze”

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-29-application-layout.md` (2026-11-29) — sections: navigation presentation only. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/2026-12-08-access-named-actions.md` (2026-12-08) — sections: Proposed Solution › 5. Guards, the `(operator)` → `requireOperator` pin and the `requireOperator()` bullet; 6. Wrappers, `operatorAction`'s role check. Current state: see the new spec.

Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: Applicable domain rules rule 1 ("An Operator is also a Member and keeps their own Member panel"), and the Data Model's role on `member_profiles` as the only place a role lives
Supersedes: .ai/specs/implemented/2026-11-23-access-operator-only.md — sections: Applicable domain rules rule 1 ("An Operator is also a Member"), the `OrgContext` with a required `memberId` and a single `role`, and the wrapper's step 1 refusal "no member profile"
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-card.md — sections: the demo seed's settled Transfer for Ola (Proposed Solution › PR 2 › Demo seed) and the Delta scenario „Operator opens the home page”
Extends: .ai/specs/implemented/2026-11-27-access-landing.md

Status: **Approved (revision 2), 2026-11-28.** Revision 1 was written by `om-auto-write-spec` in autonomous mode and merged in PR #79 before review. Revision 2 (2026-11-28) applies the owner's answers to Q2–Q5 given in chat the same day: a general role table, Member derived rather than stored, the old role column dropped in this story (D46), and no legacy handling in the demo seed. The owner approved revision 2 on 2026-11-28, including the autonomous defaults Q1 and Q6, before implementation (PR #80).
Implemented: [#81](https://github.com/warnapl/open-members/pull/81). Moved to `implemented/` on 2026-12-01.
Story: [#69](https://github.com/warnapl/open-members/issues/69) `access/operator-without-membership` · Task: [#70](https://github.com/warnapl/open-members/issues/70) `role-schema` (built here) · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Depends on: [#68](https://github.com/warnapl/open-members/issues/68) (merged in PR #77)
Design authority: [product brief](../product-brief.md) (D37, D41, D44, D46; N02; A02) · [d37](../research/decisions/d37-operator-need-not-be-member.md), [d41](../research/decisions/d41-land-on-highest-role-panel.md), [d44](../research/decisions/d44-demo-operator-not-member.md) and [d46](../research/decisions/d46-drop-profile-role-column-now.md) records · [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md) §1 Database schema

## 📝 TLDR

Today every Operator must be a Member: the role is a column on `member_profiles`, which requires a membership number and a dues start date, so an external accountant who keeps the bank account would need a fake membership. After this story, roles that grant access beyond membership are stored per account and Organization in a new `organization_roles` table, which can hold several roles per person. Being a Member is still exactly having a member profile, and the code derives the `member` role from it. An Operator without a profile works in „Zaplecze” only: no Member panel, card or dues, no row in the members list or the settle picker, and `/me` sends them to `/backoffice` (D37, D41). An Operator who is also a Member sees no change. `member_profiles.role` is dropped in the same story (D46). In the demo, Ola becomes an Operator only (D44).

## Resolved questions

| #   | Question                                                                                                                               | Answer                                                                                                                                                                                                                                                                                                                                                                                                                    | Source                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Q1  | The story bundles the role schema (task #70), the guards and navigation, and the demo seed (D44). One spec and PR, or several?         | **One spec, one PR**, closing #69 and #70. The table, context and guards only work together. Without D44 no seeded account is an Operator without a profile, so no E2E journey covers the new path, and it changes the same journeys the guards change. If the PR grows too large, plan steps 7–8 can split off without changing the design.                                                                              | Autonomous default       |
| Q2  | Where does the Operator role live, and does it leave room for new roles, several roles per person and permissions?                     | **`organization_roles (organization_id, user_id, role)`**, unique per (Organization, account, role), so one account can hold several roles. Its enum `organization_role` holds only `operator` today; a new role is one enum value plus code. **`member` is not stored:** it is derived from the member profile (see Proposed Solution 2). Permissions stay in code until an Organization can define its own roles (N02). | Owner, 2026-11-28        |
| Q3  | What happens to `member_profiles.role`?                                                                                                | **Dropped in this story**, by a second migration in the same PR, after the first one has copied every Operator into `organization_roles`. The old `org_role` type goes with it. This skips BACKWARD_COMPATIBILITY.md §1's "drop it in a later release" because no one outside the project runs the app yet (D46).                                                                                                         | Owner, 2026-11-28 (D46)  |
| Q4  | An existing local demo database still holds Ola's profile `#0003` and her settled demo Transfer. What does the seed do?                | **No legacy handling.** The seed creates Ola without a profile and no longer seeds her Transfer. On a database seeded before this story it stops with `SeedConflictError("legacy")`, and the developer recreates the demo database.                                                                                                                                                                                       | Owner, 2026-11-28        |
| Q5  | Which error does a Member action answer to an Operator without a profile who calls it directly? Does `auth.forbidden` reveal too much? | **`auth.forbidden`.** The action is already discoverable (Server Action ids ship in page bundles, and Next.js answers an unknown id differently), the caller is a signed-in Operator who knows their own roles, and the refusal runs before parsing, so no input shape, data or write leaks. It matches a Member calling an Operator action.                                                                              | Owner, 2026-11-28 (kept) |
| Q6  | `/no-membership` sends anyone with a role to `/me`. Should it send an Operator without a profile straight to `/backoffice`?            | **No change.** Such an Operator who types `/no-membership` goes to `/me` and from there to `/backoffice`. No flow links there for someone with a role; using `landingPath` there is a one-line follow-up if wanted.                                                                                                                                                                                                       | Autonomous default       |

## 📝 Problem Statement

Some Organizations have their bank account kept, or their dues recorded, by someone who is not a Member, such as an external accountant (D37; A02 is the product owner's report, not an observed case). Today the product cannot give that person access without inventing a membership for them: a membership number, a dues start date, a card that shows unpaid dues, and a row in every Operator's members list and settle picker.

**What happens today** (code at `63203096`):

- The role is `MemberProfile.role` (`apps/web/prisma/schema.prisma`), and `membership_number` and `dues_start_date` are `NOT NULL`.
- `loadOrgContext` builds the `OrgContext` from the profile only (`src/server/guards.ts:27`); without a profile the account is treated as having no access (`/no-membership`, `auth.unauthenticated`). `OrgContext` has one `role` and a required `memberId: string` (`src/server/org-context.ts:17`).
- `requireOperator()` calls `requireMember()` first (`guards.ts:133`), and the action wrapper says "An Operator is also a Member, so only `operator` needs a check" (`src/server/action-wrappers.ts:76`).
- The panel navigation, `PanelNav` in `src/features/auth/components/panel-shell.tsx:30`, calls `requireMember()`. It always shows „Mój panel”, „Historia wpłat” and „Moje dane” from `panelNavItems(role)` (`src/features/auth/panel-nav.ts`). The `(member)` and `(operator)` layouts share it.
- `panelHome(role)` (`src/server/panel-home.ts`) maps one role to the landing.
- The members list (`src/features/members/queries.ts`) and the settle picker (`src/features/settlement/queries.ts:156`) list every `member_profiles` row of the Organization, Operators included.
- The demo seed gives Ola (`skarbnik@…`) profile `#0003` with role `operator` and one settled Transfer, so her card shows 31.12.2025 (`prisma/demo-seed.ts`, `DEMO_PEOPLE` and `DEMO_SETTLEMENT`). The E2E journeys `member-sees-card`, `member-sees-history` and `member-signs-in` rely on her being a Member.
- `AGENTS.md` and `.ai/specs/engineering-standards.md` ("Roles are per organisation") both state that an Operator is also a Member.

## 📝 Proposed Solution

1. **Store access roles, not a second membership.** A new table `organization_roles` holds one row per role an account holds in an Organization: `(organization_id, user_id, role)`. Its enum `organization_role` has one value, `operator`. The first migration copies every profile with `role = 'operator'` and an account into it. The second migration drops `member_profiles.role` and the `org_role` type (Q3, D46).
2. **Member is derived.** A member profile linked to the account is what makes a Member, as today; it is never also stored as a role row. Storing it twice would let the two disagree: a `member` row without a profile has no card to show, and a linked profile without the row would hide a real Member's own card. Taking panel access from a Member still means unlinking the profile's account (`user_id = null`).
3. **One list of roles in code.** `OrgRole` stays `"member" | "operator"` in TypeScript. `loadOrgContext(userId)` reads the profile and the role rows for the configured Organization and returns `null` when there are neither. Otherwise it returns `roles`: `member` when a profile exists, followed by every stored role, in the fixed order `member`, `operator`. It also returns `memberId: profile?.id ?? null`. A helper `hasRole(ctx, role)` is how code asks. Landing, navigation, guards and wrappers all read the same list, so a derived role and a stored role look the same to them.
4. **Make "has a profile" a type.** `OrgContext.memberId` becomes `string | null`, and a new `MemberContext` (`OrgContext & { memberId: string }`) is what Member code receives. `requireMember()`, `memberAction` handlers and the Member queries (`getOwnCard`, `getOwnDetails`, `getOwnPayments`) take a `MemberContext`, so the compiler rejects passing an Operator's context without a profile to Member code.
5. **Guards.**
   - New `requireOrgContext()`: a session (else `/sign-in`) with at least one role in the configured Organization (else `/no-membership`). It returns the `OrgContext`. Only the shared panel chrome and the two guards below call it. Pages keep calling their group's guard, which `PANEL_GROUPS` in `src/server/enforcement.ts` already pins (`(member)` → `requireMember`, `(operator)` → `requireOperator`), so a page that called `requireOrgContext()` instead fails the existing check. `enforcement.ts` does not change.
   - `requireOperator()` builds on `requireOrgContext()`, not `requireMember()`; an account without `operator` still goes to `/me`.
   - `requireMember()` builds on `requireOrgContext()` and sends a context without `member` to `/backoffice` (D41). Every `/me` page already calls it, so `/me`, `/me/payments` and `/me/details` all redirect.
   - `resolveOrgContext()`'s refusal reason `no_profile` becomes `no_role`; the wrappers log and answer it as before.
   - `landingPath()` keeps its signature; `panelHome(roles)` takes the list and returns `/backoffice` when it holds `operator`, otherwise `/me`.
6. **Wrappers.** Each wrapper checks its required role with `hasRole`. `memberAction` refuses a context without `member` with `auth.forbidden` (Q5), after the session check and before parsing, exactly like `operatorAction` refuses one without `operator`. The comment "An Operator is also a Member" goes.
7. **Navigation.** `PanelNav` calls `requireOrgContext()`. Calling `requireMember()` there would send an Operator without a profile from `/backoffice` to `/backoffice` again, a redirect loop. `panelNavItems(roles)` returns the three Member links when `roles` holds `member`, and „Zaplecze” when it holds `operator`. An Operator without a profile sees „Zaplecze” and „Wyloguj”.
8. **No change in the Operator queries.** The members list and the settle picker read `member_profiles`, so an Operator without a profile is never listed or offered. Tests pin that.
9. **Demo seed (D44, Q4).** Ola becomes an account with a credential and an `operator` role row, without a profile. `DEMO_SETTLEMENT`, `seedDemoSettlement` and `SeedResult.settlementSkipped` go. Ewa and Kuba do not change, except that their profiles no longer carry a role. Existing rows are still never changed. A database where Ola's account has a profile, or where her demo Transfer exists, answers `SeedConflictError("legacy")`, and the runner prints that the demo database predates D44 and must be recreated. An existing Ola account without the `operator` row answers the new conflict key `role`.
10. **Docs.** `AGENTS.md` (Ownership and roles) and the engineering standards ("Roles are per organisation", the `OrgContext` line, the wrapper's step 1, "Member queries also filter by `ctx.memberId`") need to say four things. An Operator need not be a Member. Being a Member is having a profile. Stored roles live in `organization_roles`. Member code takes a `MemberContext`. `apps/web/AGENTS.md` names `requireOrgContext()` for the shared panel chrome.

**Permissions later.** When a role needs less than everything an Operator can do, the first step is a static map in code from role to permissions (for example `operator → ["transfers.settle", "members.read"]`), checked by the wrappers through `hasRole`'s successor. A permissions table is needed only when an Organization can define its own roles. That is account management, which N02 keeps out of the MVP. Nothing in this design blocks either step.

**Alternatives considered.**

- _A table of Operator grants only (`organization_operators`), revision 1._ Simpler today, but a second role would need a second table or a migration to a role column (Q2).
- _Store `member` as a role row too._ It is uniform, but it records membership twice. Every reader would have to handle the two disagreeing, and a database constraint across both tables would need a trigger. Rejected in favour of deriving it (Proposed Solution 2).
- _Optional `membership_number` and `dues_start_date` plus an `is_member` flag._ No new table, but every Member query, the dues core's input and both pickers would need a new filter, and the composite keys of `allocations` could point at a non-Member. Rejected for blast radius.
- _Better Auth's organization plugin_ (it has roles and an access-control helper). Ruled out by ADR-0001; the roles are our own tables.
- _Keep `member_profiles.role` for a release (expand, contract later)._ That is BACKWARD_COMPATIBILITY.md's default path. The owner waived it, because no deployment outside the project exists (D46, like D45).

**Research.** Membership and club tools that separate staff from members keep "is a member" as a record about the person and "may administer" as an access grant on the account. Examples are CiviCRM's contacts versus CMS users with permissions, Odoo's members versus internal users, and WildApricot's administrators, who need not be members. Access-control libraries such as CASL, and Better Auth's `createAccessControl`, start with roles mapped to permission statements in code, and only later move that map into data. Worth copying: grants are separate, combinable and revocable without touching the membership. Worth skipping for the MVP: per-Organization custom roles (N02).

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

| Part                                                           | Change                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema.prisma`, two migrations                         | `OrganizationRole` (`organization_roles`) and enum `organization_role` with their backfill; then `MemberProfile.role` and enum `org_role` removed.                                                                                                                     |
| `src/server/org-context.ts`                                    | `OrgContext` with `roles: readonly OrgRole[]` and `memberId: string \| null`; new `MemberContext` and `hasRole`; `findMemberProfile` selects `id` only; new `findStoredRoles(organizationId, userId)`.                                                                 |
| `src/server/guards.ts`, `src/server/panel-home.ts`             | `loadOrgContext` derives `roles`; new `requireOrgContext()`; `requireMember()` → `/backoffice` without `member`; `requireOperator()` on `requireOrgContext()`; `no_profile` → `no_role`; `panelHome(roles)`.                                                           |
| `src/server/action-wrappers.ts`                                | Both wrappers check `hasRole`; `memberAction` refuses without `member` (`auth.forbidden`) and hands its handler a `MemberContext`.                                                                                                                                     |
| `src/features/auth/panel-nav.ts`, `components/panel-shell.tsx` | `panelNavItems(roles)`; `PanelNav` calls `requireOrgContext()`.                                                                                                                                                                                                        |
| Member queries                                                 | `member-card`, `member-details`, `member-payments` take `MemberContext`; their filters do not change.                                                                                                                                                                  |
| `prisma/demo-seed.ts`, `prisma/seed.ts`                        | Ola as an `operator` role row without a profile; profiles written without a role; the demo Settlement removed; the `legacy` and `role` conflicts.                                                                                                                      |
| Tests                                                          | Builders (`buildOperator`, `buildMember` without a profile role), the authorization world, guard, wrapper, landing, sign-in, members-list, settle-form, seed and migration tests; E2E `member-signs-in`, `member-sees-card`, `member-sees-history`, `settle-transfer`. |
| Docs                                                           | `AGENTS.md`, `apps/web/AGENTS.md`, `.ai/specs/engineering-standards.md`, any README or `docs/` line that describes Ola's card.                                                                                                                                         |

```mermaid
flowchart LR
  session["session (Better Auth)"] --> loc["loadOrgContext(userId)"]:::changed
  loc --> mp[("member_profiles (existing): derives member")]
  loc --> orr[("organization_roles (new): stored roles")]:::new
  loc --> ctx["OrgContext: roles, memberId | null"]:::changed
  ctx --> roc["requireOrgContext() (new)"]:::new
  roc --> rop["requireOperator()"]:::changed
  roc --> rm["requireMember() → MemberContext"]:::changed
  roc --> nav["PanelNav"]:::changed
  ctx --> lp["landingPath() → panelHome(roles)"]:::changed
  classDef new fill:#e6f4ea,stroke:#2e7d32
  classDef changed fill:#fff4e5,stroke:#e65100
```

One function reads both tables and produces one list of roles. Everything else asks that list, so a new stored role is one enum value plus the code that checks it.

**Later work.** #25 (D42) reseeds the demo Members and must keep Ola without a profile. A role-to-permission map comes with the first role that needs less than an Operator.

## 📝 Data Model

```prisma
enum OrganizationRoleName {
  operator

  @@map("organization_role")
}

model OrganizationRole {
  id             String               @id @default(uuid(7)) @db.Uuid
  organizationId String               @map("organization_id") @db.Uuid
  organization   Organization         @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  // Better Auth text id. The role ends with the account.
  userId         String               @map("user_id")
  user           User                 @relation(fields: [userId], references: [id], onDelete: Cascade)
  role           OrganizationRoleName
  createdAt      DateTime             @default(now()) @map("created_at") @db.Timestamptz(3)

  @@unique([organizationId, id])
  // One row per role; an account may hold several roles.
  @@unique([organizationId, userId, role])
  @@map("organization_roles")
}
```

- `Organization.roles` and `User.organizationRoles` are the back relations. The `@@unique([organizationId, userId, role])` index also serves the lookup by `(organization_id, user_id)`.
- **There is no `member` value.** Membership is the profile (Proposed Solution 2). The TypeScript `OrgRole` (`"member" | "operator"`) is the union of the derived role and the stored ones, and a unit test pins that every stored enum value is in it.
- **Migration 1, `add_organization_roles`.** Create it with `npm run db:migrate -w @open-members/web -- --name add_organization_roles`, then append the backfill by hand:

  ```sql
  INSERT INTO organization_roles (id, organization_id, user_id, role)
  SELECT uuidv7(), organization_id, user_id, 'operator'
  FROM member_profiles
  WHERE role = 'operator' AND user_id IS NOT NULL;
  ```

  `uuidv7()` is built into PostgreSQL 18 (Prisma's `uuid(7)` default is generated by the client, so raw SQL needs it). A profile with `role = 'operator'` and no account gets no row: no one can sign in as it.

- **Migration 2, `drop_member_profile_role`** (destructive, so in its own migration, D46): `ALTER TABLE member_profiles DROP COLUMN role; DROP TYPE org_role;`.
- **Delete rules.** Deleting an account removes its roles (`Cascade`; a role holds no domain data). This is deliberately unlike `MemberProfile.user` (`Restrict`), which protects a Member's Allocations; deleting an account therefore revokes its Operator access, which is the intended outcome. Deleting an Organization with roles is blocked (`Restrict`, like profiles).
- **`(organization_id, id)` unique.** No table references it yet. It is there because the engineering standards require it of every Organization-owned table (Data and migrations, Organisation scoping), so a later composite foreign key can target it.
- **Personal data.** None: two ids, a role name and a timestamp. Nothing new is logged.
- **Rollback** (for the PR body, and kept in step with `migrations.int.test.ts`):

  ```sql
  -- Undo migration 2: restore the column from the stored roles.
  CREATE TYPE org_role AS ENUM ('member', 'operator');
  ALTER TABLE member_profiles ADD COLUMN role org_role NOT NULL DEFAULT 'member';
  UPDATE member_profiles p SET role = 'operator'
  FROM organization_roles r
  WHERE r.organization_id = p.organization_id AND r.user_id = p.user_id AND r.role = 'operator';
  DELETE FROM _prisma_migrations WHERE migration_name = '<timestamp>_drop_member_profile_role';
  -- Undo migration 1.
  DROP TABLE organization_roles;
  DROP TYPE organization_role;
  DELETE FROM _prisma_migrations WHERE migration_name = '<timestamp>_add_organization_roles';
  ```

  It loses the Operator role of every account without a profile; every Operator with a profile gets `role = 'operator'` back. The test applies it and then reapplies both migrations.

- **Local databases.** Applying the migrations to the shared dev database is fine (no other branch needs the old column, owner 2026-11-28). A demo database seeded before this story must be recreated to seed again (Q4).

## 📝 API Contracts

No route, form or action is added. Internal contracts that change:

- `OrgContext` — `{ organizationId: string; userId: string; roles: readonly OrgRole[]; memberId: string | null }`. `MemberContext` — the same with `memberId: string`. `roles` holds `member` exactly when `memberId` is non-null, followed by the stored roles; it is never empty.
- `hasRole(ctx: OrgContext, role: OrgRole): boolean`.
- `panelHome(roles: readonly OrgRole[]): "/me" | "/backoffice"`; `panelNavItems(roles: readonly OrgRole[])`.
- `OrgContextResult` — `{ ok: false, reason: "no_role", userId }` replaces `"no_profile"`.
- `memberAction(name, schema, handler: (ctx: MemberContext, input) => …)`. Refusal order: no session or no role → `auth.unauthenticated`; missing the wrapper's role → `auth.forbidden`; then the existing call-shape and parse steps.

## 📝 UI/UX

No new screen. The only visible change is the navigation of an Operator without a profile: „Zaplecze” and „Wyloguj”, and nothing that leads to a Member panel. Every other page looks the same, and an Operator who is also a Member sees the four links they see today. Mockups: none; the change removes three links from an existing bar.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                 | What the user sees                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | An Operator without a profile types `/me/payments`                                   | Redirected to `/backoffice` before any query runs.                                                                                                                    |
| E2  | The same Operator opens `/no-membership`                                             | Sent to `/me`, then to `/backoffice` (Q6).                                                                                                                            |
| E3  | Their `operator` row is deleted while they are signed in                             | The next page sends them to `/no-membership`; an open form answers `auth.unauthenticated`, which the existing form error explains. Roles are read on every request.   |
| E4  | An Operator who is also a Member loses the `operator` row                            | They become a Member: `/backoffice` sends them to `/me`, an open Operator form answers `auth.forbidden`.                                                              |
| E5  | A profile is added by SQL for an Operator without one                                | They become an Operator who is also a Member: their row appears in the members list and the picker, and the Member links appear.                                      |
| E6  | A second `operator` row is inserted for the same account and Organization            | Rejected by the unique `(organization_id, user_id, role)`.                                                                                                            |
| E7  | An `operator` row exists only in another Organization                                | The account has no role in the configured one: `/no-membership`, `auth.unauthenticated`.                                                                              |
| E8  | The settle action receives a hand-made `memberId` that is a user id or a role row id | Unchanged: `save-settlement` loads profiles by `(organizationId, id)`, so it answers as for a missing Member. A role row has no profile id to send.                   |
| E9  | The database is unreachable while the context loads                                  | Unchanged: pages fail as today, `/` and `/sign-in` fail safe (access-landing spec), actions throw. Only the error name is logged.                                     |
| E10 | The app is rolled back to the previous release                                       | The previous release needs `member_profiles.role`: run the rollback SQL first. Operators with a profile then work as before; Operators without one lose their access. |
| E11 | `npm run db:seed` on a demo database seeded before this story                        | Stops with the `legacy` conflict and the message to recreate the demo database (Q4). Nothing is written.                                                              |

## 📝 Risks & Impact Review

- **Protected schema, waived path.** Migration 1 adds a table; migration 2 drops a column and a type in its own migration with a rollback note. Skipping the release between them is D46's waiver of BACKWARD_COMPATIBILITY.md §1, justified by there being no deployment outside the project. The PR is marked breaking (`!`) and states the waiver, as #66's did for D45.
- **Authorization change, risk-high.** `requireOperator()` no longer implies a profile, and `memberAction` gains a refusal. The authorization matrix runs every Operator registry entry for both kinds of Operator. The negative suite adds two cases: an Operator without a profile calling a Member action, and an `operator` row only in Organization B.
- **A type split catches the rest.** Any Operator code that reads `ctx.memberId` as a string, or `ctx.role`, fails to compile once the fields change. Today no Operator feature reads `ctx.memberId` (`git grep ctx.memberId` finds only the three Member queries).
- **Demo and E2E change.** No seeded account is both Operator and Member any more (D44's stated consequence), and no seeded card shows a paid-through date until a journey settles one. The E2E journeys that used Ola as a Member move to Ewa and Kuba. Local demo databases must be recreated.
- **Rollback.** Revert the PR and run the rollback SQL above. Roles of Operators without a profile are lost; nothing else is.

## 📝 Decisions in play

| Id                           | How this spec uses it                                                                                                      | Owner                           |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| D37                          | Built: the Operator role without a profile, with no Member panel, card, number or dues, and no row in the list or picker.  | Damian Tarnacki (product owner) |
| D41                          | Built for D37's Operator: `/me` sends them to `/backoffice`, and their navigation shows only „Zaplecze”.                   | Damian Tarnacki                 |
| D44                          | Built: Ola is an Operator only; her demo Transfer is no longer seeded.                                                     | Damian Tarnacki                 |
| D46                          | Built: `member_profiles.role` is dropped in this story, not a release later.                                               | Damian Tarnacki                 |
| N02                          | Kept: roles come only from the seed or SQL; no screen manages them, and permissions stay in code.                          | Damian Tarnacki                 |
| A02                          | Unchanged; this spec builds on the product owner's report.                                                                 | Damian Tarnacki                 |
| BACKWARD_COMPATIBILITY.md §1 | Merged migrations untouched; the destructive step in its own migration with a rollback note; the release gap waived (D46). | Maintainer                      |

## 📋 Phasing

One phase. The table, the context and the guards only work together, and the seed change needs all of them (Q1).

## 📋 Implementation Plan

Phase 1: an Operator without a member profile.

1. **Characterize.** On the unchanged code, run `tests/integration/no-membership.int.test.ts`, `guards.int.test.ts`, `action-wrappers.int.test.ts`, `list-members.int.test.ts`, `member-card.int.test.ts`, `src/features/auth/panel-nav.test.ts` and `e2e/member-sees-card.spec.ts`, and confirm they pass. They already pin today's behavior for each MODIFIED requirement, so nothing is committed in this step, as in the access-landing spec.
2. **Migration 1: roles table and backfill.** Add `OrganizationRole` and `add_organization_roles` with its backfill. In `migrations.int.test.ts`, cover:
   - an Operator profile with an account gets one `operator` row; one without an account, and a Member profile, get none;
   - the unique `(organization_id, user_id, role)` rejects a duplicate;
   - deleting an account removes its rows;
   - deleting an Organization with rows is blocked.

   Add the table to every `TRUNCATE` list in the tests (the lists name each table, and `users` is now referenced by it). Add `buildOperator(organizationId)` (account and `operator` row, no profile), and have `buildMember(…, { role: "operator" })` also create the row. Test: `npm run check` and `npm run test:integration` pass.

3. **Context and guards.** Add `roles`, `hasRole`, `MemberContext`, `findStoredRoles`, `loadOrgContext`, `requireOrgContext()`, `requireMember()`, `requireOperator()`, `panelHome(roles)` and `no_role`, and retype the three Member queries.
   - In `org-context.int.test.ts`, `resolve-org-context.int.test.ts` and `guards.int.test.ts`, cover five accounts: a Member; an Operator with a profile (`["member", "operator"]`); an Operator without one (`["operator"]`); neither; and an `operator` row only in B.
   - `requireMember()` sends the Operator without a profile to `/backoffice`, and `requireOperator()` accepts them.
   - `landingPath()` gives `/backoffice` (`landing.int.test.ts`, `sign-in.int.test.ts`).
   - `/no-membership` sends them to `/me` (Q6).

   Test: `npm run check` and `npm run test:integration` pass.

4. **Migration 2: drop the old column.** Remove `MemberProfile.role` and enum `OrgRole` from the schema and add `drop_member_profile_role`. Remove every remaining read or write of the profile's role: the seed, the builders, `seed.int.test.ts` and `world.int.test.ts`. In `migrations.int.test.ts`, the rollback SQL followed by reapplying both migrations leaves the same `organization_roles` rows, and the restored column matches them. Test: `npm run check`, `npm run test:integration` and `git grep -n "profile.role\|role: \"member\"" -- apps/web/src apps/web/prisma` find nothing left.
5. **Wrappers.** Both wrappers check `hasRole`; `memberAction` refuses a context without `member`. No production `memberAction` exists yet (`memberActionAllowList` is empty). So the refusal is pinned with a test-only `memberAction` defined in `action-wrappers.int.test.ts`, and the authorization matrix gains Member rows only when a real Member action exists.
   - In `action-wrappers.int.test.ts`: that action, called by an Operator without a profile, answers `auth.forbidden`, logs `{ event: "auth.forbidden", action, userId }` and never runs the handler. An Operator action runs for them.
   - Authorization world: add `a.operatorWithoutProfile` and `operatorOfBRoleOnly` (an `operator` row in B, nothing in A).
   - The matrix runs every registry entry as both A Operators.
   - The negative suite asserts that B's role-only account gets `auth.unauthenticated` in A, with an unchanged snapshot that now includes `organization_roles`.

   Test: `npm run test:integration` passes.

6. **Navigation and Operator lists.** Implement `panelNavItems(roles)`, with unit tests for the three kinds of account, and have `PanelNav` call `requireOrgContext()`. An integration or E2E check renders `/backoffice` for `a.operatorWithoutProfile` without a redirect (the loop guard). In `list-members.int.test.ts` and `settle-form.int.test.ts`, an Operator without a profile has no row and is not offered. Test: `npm run check` and `npm run test:integration` pass.
7. **Demo seed.** Ola becomes an account with an `operator` row and no profile. Remove `DEMO_SETTLEMENT` and `seedDemoSettlement`, and add the `legacy` and `role` conflict keys with the runner's recreate message. In `seed.int.test.ts`:
   - an empty database gets Ewa and Kuba with profiles, and Ola with an `operator` row only and no Transfer;
   - a second run verifies all three;
   - a database where Ola's account has a profile, or where her old demo Transfer exists, answers `legacy` and writes nothing;
   - an existing Ola account without the row answers `role`.

   Delete the "Ola's demo Settlement" tests. Test: `npm run test:integration` passes.

8. **E2E.**
   - `member-signs-in.spec.ts`: Ola lands on `/backoffice` and sees only „Zaplecze” and „Wyloguj”; `/me`, `/me/payments` and `/me/details` send her to `/backoffice`.
   - `member-sees-card.spec.ts`: drop Ola's card journey; Ewa's card stays.
   - `member-sees-history.spec.ts`: Ola settles the Transfer for Kuba's and Ewa's 2026 instead of her own 2027, and each sees their own history. Assert that Kuba's card then shows 31.12.2026, so a paid-through date is still checked end to end.
   - `settle-transfer.spec.ts`: the picker does not offer Ola.

   Test: `npm run build` and `npm run test:e2e` pass.

9. **Docs.** Update `AGENTS.md`, `apps/web/AGENTS.md` and the engineering standards (Proposed Solution step 10). Fix any README or `docs/` line that says Ola has a card or that an Operator is a Member (`git grep -n "Operator is also a Member\|31.12.2025"`). Test: `npm run format:check` passes.
10. **Archive the Delta** into `.ai/specs/capabilities/access.md`, `member-panel.md` and `members-list.md`, with `Source: .ai/specs/implemented/2026-11-28-access-operator-without-membership.md` on each touched requirement.

The PR title is `feat(web)!: let an Operator work without a member profile`, marked breaking for the dropped column (D46). Its body names #69 and #70 with closing keywords, so merging the implementation closes both, and carries the rollback SQL and the D46 waiver.
