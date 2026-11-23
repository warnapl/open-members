# Access: a Member signs in and lands in their own panel

Status: **Draft for approval: all open questions (Q1–Q9) answered by the owner on 2026-11-23**
Story: [#11](https://github.com/warnapl/open-members/issues/11) `access/sign-in` · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Includes task [#12](https://github.com/warnapl/open-members/issues/12) `access/sign-in/org-membership-schema`
Design authority: [product brief](product-brief.md) · [engineering standards](engineering-standards.md) · [ADR-0001](../../docs/adr/0001-tech-stack.md)

## 📝 TLDR

A Member or Operator of the one configured Organization will be able to sign in with email and password and land on their own Member panel home (`/me`). An Operator will also get a link to an empty Operator panel (`/operator`). Today the app has a Better Auth scaffold but no sign-in page, no Organization or member profile, no roles and no guard, so nobody can reach a panel. This story adds those pieces. The `OrgContext` and guards it fixes become the contract every later Member-panel and Operator-panel story builds on.

## 📝 Resolved decisions (owner, 2026-11-23)

The skeleton asked Q1–Q7 and the first full draft asked Q8–Q9. The owner chose the recommended option for every question except Q8. Each row quotes the source that was in dispute.

| #   | Decision                                                                                                                                                                                                                                                       | Disputed source                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | The stored role is `operator`. The Operator panel lives at `/operator`, and the guard and action wrapper are `requireOperator()` and `operatorAction()`. The engineering standards are updated in the implementation PR.                                       | Brief, [Terms](product-brief.md#terms): _"The engineering standards and code currently use `board` for the Operator role … aligning them is separate work."_ The owner pulled the role and route part of that work into this story. "Paid until" stays for later.                                                 |
| Q2  | Our own `Organization` and `MemberProfile` tables, with the role column on `MemberProfile`. The Better Auth organization plugin is not used. ADR-0001 is amended in the implementation PR.                                                                     | [ADR-0001](../../docs/adr/0001-tech-stack.md), Decision table: _"Better Auth: email and password, organization plugin for per-organisation roles"_, against the [standards](engineering-standards.md#data-and-migrations): UUID v7 domain keys and composite `organization_id` foreign keys.                      |
| Q3  | `MemberProfile` holds the first name, last name and membership number. The email a Member sees is the account's login email (`User.email`). Better Auth's required `User.name` is filled with "First Last".                                                    | Brief: _"Account separate from membership"_ and _"editing contact details"_ is out of scope.                                                                                                                                                                                                                      |
| Q4  | An account with no member profile in the configured Organization can sign in, then lands on `/no-membership` with sign-out only. No data is shown.                                                                                                             | None. The issue says nothing about this case.                                                                                                                                                                                                                                                                     |
| Q5  | This story builds `requireOperator()`, an empty `/operator` landing page and a navigation link that only Operators see. [#13](https://github.com/warnapl/open-members/issues/13) owns the authorization matrix and the action-wrapper enforcement test.        | #11 acceptance criterion 2 (_"can also reach the Operator panel"_) overlaps #13.                                                                                                                                                                                                                                  |
| Q6  | Sign-out is in scope. Sign-in always lands on `/me`. There is no return-to-URL parameter.                                                                                                                                                                      | None.                                                                                                                                                                                                                                                                                                             |
| Q7  | This story adds a minimal, idempotent demo seed. Account creation by an Operator is not built and needs a backlog entry.                                                                                                                                       | #11 acceptance criterion 5: _"accounts come from the demo seed or an Operator"_. No story covers the Operator half.                                                                                                                                                                                               |
| Q8  | Playwright is deferred to #21 or #25. Browser-visible behaviour in this story is covered by integration tests, unit tests and manual QA screenshots on the PR.                                                                                                 | [Standards, Test placement](engineering-standards.md#test-placement) lists E2E smoke journeys, but _"CI runs every level … once the level exists"_, so deferring is allowed.                                                                                                                                      |
| Q9  | A `publicAction(schema, handler)` wrapper builds `signInAction` and `signOutAction`. `/no-membership` is listed as a session-only route. The standards are updated in the implementation PR, and #13's wrapper test accepts `publicAction` with no allow-list. | [Standards](engineering-standards.md#server-side-role-and-ownership-checks): _"Every page, Server Action and route handler calls a guard, except the public routes `/`, `/healthz`, `/sign-in` and `/api/auth/*`"_ and _"Build each one with `memberAction(schema, handler)` or `boardAction(schema, handler)`"_. |

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues. They search their bank history for transfers or ask a board member … with 200–300 people the questions take real board time, especially during renewals."_ ([brief, Problem and audiences](product-brief.md#problem-and-audiences); [INT, „Jak działa to dziś”]). Every self-service view first needs a signed-in identity tied to one Organization.

**Outcome.**

- A Member or Operator signs in with email and password and lands on their own Member panel home.
- An Operator can also reach the Operator panel.
- A visitor without a session is sent to sign-in.
- Nobody can sign up.

## 📋 Scope and exclusions

**In scope:**

- `/sign-in` page and the `signInAction` and `signOutAction` actions.
- The data model from task #12, plus single-Organization resolution through `OPEN_MEMBERS_ORG_SLUG`.
- Guards: `requireSession()`, `requireMember()` and `requireOperator()`.
- Three page shells: `/me` (home), `/operator` (empty landing page) and `/no-membership`.
- Panel navigation with the Operator link and sign-out.
- A minimal demo seed.
- Integration test infrastructure (Testcontainers), delivered as its own PR first.
- Amendments to ADR-0001 and the engineering standards for Q1, Q2 and Q9.

**Out of scope:**

- Editing contact details ([brief, Out of scope](product-brief.md#out-of-scope-for-the-mvp), item 2).
- Public sign-up, password reset, email verification, MFA and central or SaaS sign-in (brief, Out of scope item 1; ADR-0001).
- Playwright and E2E tests (Q8: deferred to #21 or #25).
- Card content (#21), Details (#14), Transfer history (#18), and the Operator authorization matrix and action-wrapper test (#13).
- Account and member-profile creation by an Operator. There is no story for it.
- Choosing an Organization after sign-in. The model allows one account in several Organizations, but resolution uses the one configured slug ([brief, Core and the future SaaS](product-brief.md#core-and-the-future-saas)).
- The "paid until" → "paid-through date" rename in code (brief, Terms).

## 📋 Dependencies

- **Upstream:** none. The story builds on the Better Auth scaffold (`apps/web/src/server/auth.ts`) and the `init_auth` migration.
- **Downstream:**
  - #13, #14 and #21 depend directly on `OrgContext`, the guards and the routes added here.
  - #22 and every Operator story inherit the `operator` role and the `/operator` prefix.
  - #25 extends the seed.
- **Closes verification debt:** ADR-0001, _"Database-backed sign-in is **not yet verified**. It will be verified by the sign-in story's integration test."_

## 📝 Applicable domain rules

No dues rule (brief rules 1–8) applies, and `packages/core` is not touched. Sign-in and roles stay outside the core: _"Not in `packages/core`: Accounts, sign-in, roles and authorization. Organisation resolution."_ ([standards](engineering-standards.md#where-dues-logic-belongs)). The rules that do apply:

1. **Two roles per Organization.** An Operator is also a Member and keeps their own Member panel ([brief, Roles and access](product-brief.md#mvp-scope)).
2. **Server-side checks for every operation**, including direct calls. Hiding a link is never the check ([brief](product-brief.md#mvp-scope); [standards principle 2](engineering-standards.md#principles)).
3. **Organization context everywhere.** The account is separate from the membership, and roles apply per Organization ([brief, Core](product-brief.md#core-and-the-future-saas)).
4. **The membership number is shown as `#0000`** ([brief decision 9](product-brief.md#open-decisions)). This story only stores it. Formatting it belongs to #21.
5. **The Member panel never takes an ID in the URL** ([standards, Routes](engineering-standards.md#routes)).
6. **Logs hold IDs, counts and error names only**, never an email address or password ([standards, Security](engineering-standards.md#security-and-privacy-eu-gdpr)).

## 📝 Research

- **CiviCRM** and **Odoo Membership** both keep the login user separate from the contact or member record and link the two. This matches Q2 and Q3 and confirms that "account without membership" (Q4) is a normal state, not an error.
- The **OWASP Authentication Cheat Sheet**:
  - Use one generic message for an unknown user and for a wrong password.
  - Keep the response time the same whether or not the account exists.
  - Throttle attempts.
  - We adopt all three. See Edge cases E1–E3.
- **Complexity we skip:** invitations, password reset, MFA and remember-me. Leaders carry these, but the brief's demo accounts make them unnecessary for the MVP.

## 📝 Proposed Solution

Better Auth owns credentials and sessions. Our code adds three things:

1. **Organization resolution.** `src/server/org-context.ts` reads `OPEN_MEMBERS_ORG_SLUG`, which `env.ts` validates with Zod. It loads the Organization and caches it for the lifetime of the request only.
2. **Guards** in `src/server/guards.ts`. They form the Data Access Layer boundary, loaded fresh on every request so a role change applies immediately:
   - `requireSession()`: no session → `redirect("/sign-in")`. Its counterpart `redirectIfSignedIn()`, used by `/sign-in`, sends an existing session to `/me`.
   - `requireMember()`: session → configured Organization → `MemberProfile` by `(organizationId, userId)`. No profile → `redirect("/no-membership")`. Otherwise it returns `OrgContext { organizationId, userId, memberId, role }`.
   - `requireOperator()`: `requireMember()` and then `role === "operator"`, else `redirect("/me")` ([standards](engineering-standards.md#server-side-role-and-ownership-checks): _"A member opening a board page is redirected to `/me`"_).
3. **Sign-in as a progressively enhanced Server Action.** `signInAction` (built with `publicAction`) parses `{ email, password }` with Zod, checks the sign-in throttle (E3), calls `auth.api.signInEmail({ body, headers })` (the `nextCookies` plugin sets the cookie), maps every credential failure to `auth.invalid_credentials`, and on success calls `redirect("/me")`. `signOutAction` calls `auth.api.signOut` and redirects to `/sign-in`.

**Public and session-only surfaces.** `/sign-in`, `signInAction` and `signOutAction` are public; the standards already list `/sign-in` and `/api/auth/*`. `/no-membership` is session-only: it calls `requireSession()`, then `findMemberProfile(orgId, userId)` from `org-context.ts` (the same lookup `requireMember()` uses), and redirects to `/me` when a profile exists.

**Sign-in throttle.** Calls through `auth.api.*` from server code skip Better Auth's HTTP rate limiter, and that limiter is on only in production by default (confirm both against the 1.7.27 docs in Step 6). So:

- `signInAction` keeps its own small in-memory throttle: at most 5 failed attempts per (client IP, normalized email) in 15 minutes, then the throttle code until the window passes. The client IP comes from `x-forwarded-for` only when `OPEN_MEMBERS_TRUST_PROXY` is on; otherwise from the connection.
- Better Auth's limiter is turned on in every environment (`rateLimit.enabled: true`), so a direct `POST /api/auth/sign-in/email` is throttled as well.

**Alternatives rejected:**

- **Better Auth's client SDK (`authClient.signIn.email`) in a Client Component.** It needs JavaScript and splits error mapping between client and server. Standards, UI: _"Forms use Server Actions with progressive enhancement"_.
- **`proxy.ts` for the redirect.** Allowed only for optimistic redirects ([ADR-0001](../../docs/adr/0001-tech-stack.md)). It is not needed while every page calls a guard.
- **Better Auth organization plugin.** Rejected by Q2.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    n1["/sign-in page + signInAction"]:::new
    n2["Better Auth (auth.ts)"]:::existing
    n3["guards.ts: requireSession / requireMember / requireOperator"]:::new
    n4["org-context.ts (OPEN_MEMBERS_ORG_SLUG)"]:::new
    n5["/me, /operator, /no-membership pages"]:::new
    n6["Prisma: User, Session (existing) + Organization, MemberProfile"]:::new
    n1 --> n2
    n5 --> n3
    n3 --> n2
    n3 --> n4
    n3 --> n6
    n4 --> n6
```

Takeaway: pages never read the session or the database directly. They get an `OrgContext` from a guard, and the guard is the only place that combines the session, the Organization and the member profile.

**Files.** All paths are under `apps/web/src`.

| Area     | Files                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server   | `server/org-context.ts`, `server/guards.ts`, `server/env.ts` (adds `OPEN_MEMBERS_ORG_SLUG`)                                                                         |
| Features | `features/auth/actions.ts` (`signInAction`, `signOutAction`), `features/auth/schemas.ts` (`signInInputSchema`), `features/auth/components/sign-in-form.tsx`         |
| Routes   | `app/(auth)/sign-in/page.tsx`, `app/(auth)/no-membership/page.tsx`, `app/(member)/me/page.tsx`, `app/(member)/layout.tsx` (nav), `app/(operator)/operator/page.tsx` |

Session-dependent UI streams behind `<Suspense>`, because Cache Components is enabled. Layouts may call a guard to render the navigation, but **every page calls its own guard**, because layouts do not re-run on client navigation.

## 📝 Role and ownership matrix

"Other-org profile" means an account whose only member profile belongs to a different Organization than the configured one. In the MVP this happens only in tests.

| Route or operation                   | Anonymous                               | Account, no profile        | Other-org profile          | Member   | Operator                 |
| ------------------------------------ | --------------------------------------- | -------------------------- | -------------------------- | -------- | ------------------------ |
| `GET /sign-in`                       | form                                    | → `/me` → `/no-membership` | → `/me` → `/no-membership` | → `/me`  | → `/me`                  |
| `signInAction`                       | allowed (public, rate-limited)          | allowed                    | allowed                    | allowed  | allowed                  |
| `signOutAction`                      | no-op → `/sign-in`                      | allowed                    | allowed                    | allowed  | allowed                  |
| `GET /no-membership`                 | → `/sign-in`                            | page                       | page                       | → `/me`  | → `/me`                  |
| `GET /me`                            | → `/sign-in`                            | → `/no-membership`         | → `/no-membership`         | own home | own home + Operator link |
| `GET /operator`                      | → `/sign-in`                            | → `/no-membership`         | → `/no-membership`         | → `/me`  | page                     |
| `POST /api/auth/sign-up/email`       | refused, no user created                | refused                    | refused                    | refused  | refused                  |
| Other `/api/auth/*`, `/`, `/healthz` | Better Auth's or the existing behaviour | same                       | same                       | same     | same                     |

Ownership: `requireMember()` looks up the profile by `(ctx.organizationId, session.userId)` only. No request parameter can select another profile, which satisfies [Routes](engineering-standards.md#routes).

## 📝 Data Model

New in migration `add_organization_membership` (task #12). Follows [Data and migrations](engineering-standards.md#data-and-migrations).

```prisma
enum OrgRole {
  member
  operator
  @@map("org_role")
}

model Organization {
  id        String          @id @default(uuid(7)) @db.Uuid
  slug      String          @unique
  name      String
  createdAt DateTime        @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt DateTime        @updatedAt @map("updated_at") @db.Timestamptz(3)
  members   MemberProfile[]
  @@map("organizations")
}

model MemberProfile {
  id               String       @id @default(uuid(7)) @db.Uuid
  organizationId   String       @map("organization_id") @db.Uuid
  organization     Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  userId           String?      @map("user_id")          // Better Auth text id; null = member without an account
  user             User?        @relation(fields: [userId], references: [id], onDelete: Restrict)
  role             OrgRole      @default(member)
  membershipNumber Int          @map("membership_number")
  firstName        String       @map("first_name")
  lastName         String       @map("last_name")
  createdAt        DateTime     @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime     @updatedAt @map("updated_at") @db.Timestamptz(3)
  @@unique([organizationId, id])               // target for later composite FKs
  @@unique([organizationId, membershipNumber])
  @@unique([organizationId, userId])           // one profile per account per Organization
  @@map("member_profiles")
}
```

`User` gains the back-relation `memberProfiles MemberProfile[]`. Its columns do not change.

Hand-written SQL in the migration (Prisma does not model it):

- `CHECK (membership_number > 0)`
- `CHECK (length(trim(first_name)) > 0 AND length(trim(last_name)) > 0)`

**Why `userId` is nullable.** The brief describes a register of 200–300 Members, and not every Member will have an account. #22 lists Members regardless of account. This does not widen access, because only a profile with a matching `userId` passes `requireMember()`.

**Sensitive data.** The first name, last name and email are personal data. They stay in the EU database, never appear in logs, and come only from synthetic data in fixtures and the seed ([standards principle 5](engineering-standards.md#principles)). No new secrets are added. Password hashes remain Better Auth's `accounts.password`.

**Rollback.** Prisma has no down migrations. The PR body carries the down SQL (`DROP TABLE member_profiles; DROP TABLE organizations; DROP TYPE org_role;`). It is run once on a scratch database, and the result is noted in the PR, as #12's "Done when" requires. No existing table changes, so the rollback loses only seed data.

```mermaid
flowchart LR
    classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af
    entity_1["Organization"]:::newEntity
    entity_2["MemberProfile (role, membershipNumber, firstName, lastName)"]:::newEntity
    entity_3["User (id, email, name)"]:::existingEntity
    entity_4["Session (userId)"]:::existingEntity
    entity_5["Account (userId, password hash)"]:::existingEntity
    entity_1 -->|1-n| entity_2
    entity_3 -->|"1-n (0..1 per Organization)"| entity_2
    entity_3 -->|1-n| entity_4
    entity_3 -->|1-n| entity_5
```

**Configuration.**

- `OPEN_MEMBERS_ORG_SLUG` is required. `.env.example` sets it to `klub-gumowej-kaczki`.
- `OPEN_MEMBERS_ALLOW_DEMO_SEED` and `OPEN_MEMBERS_DEMO_PASSWORD` are read only by the seed (E12). `.env.example` sets the opt-in for local use and holds a clearly fake demo password, with a comment never to copy either to a deployment.
- `OPEN_MEMBERS_TRUST_PROXY` (default off) decides whether the sign-in throttle trusts `x-forwarded-for`.

## 📝 UI/UX

All text is in Polish. Every input has a label. Errors appear next to the form and use an `aria-live` region.

- **`/sign-in`.** Fields "E-mail" and "Hasło" and the button "Zaloguj się". It has no sign-up link and no "forgot password" link. Credential failure: _„Nieprawidłowy e-mail lub hasło.”_ Throttled: _„Zbyt wiele prób logowania. Spróbuj ponownie za chwilę.”_ Empty or malformed fields get field errors such as „Podaj adres e-mail.” These reveal nothing about accounts.
- **`/me`.** A minimal shell with the heading "Mój panel" and the Member's first name. The card itself belongs to #21. The navigation shows "Panel zarządu" only when `ctx.role === "operator"`, plus "Wyloguj".
- **`/operator`.** An empty landing page with the heading "Panel zarządu" and a link back to "Mój panel".
- **`/no-membership`.** _„Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się z zarządem.”_ It has a sign-out button only.

## 📝 Delta

### Capability: access

#### ADDED Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password and send it to `/me`.

##### Scenario: Member signs in

- WHEN a Member submits their correct email and password on `/sign-in`
- THEN a session is created and they land on `/me`

##### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/me`, and the navigation offers „Panel zarządu”, which opens `/operator`

#### ADDED Requirement: Generic refusal of wrong credentials

The system SHALL refuse a wrong password and an unknown email with the same message, and SHALL NOT create a session.

##### Scenario: Wrong password or unknown email

- WHEN sign-in is attempted with a wrong password, or with an email that has no account
- THEN both attempts show „Nieprawidłowy e-mail lub hasło.” and no session row is created

#### ADDED Requirement: Panel pages require a session

The system SHALL send a visitor without a valid session to `/sign-in` from every Member-panel and Operator-panel page.

##### Scenario: Anonymous visitor

- WHEN a visitor with no session, or an expired one, opens `/me` or `/operator`
- THEN they are redirected to `/sign-in`

#### ADDED Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in Member without the Operator role from `/operator` to `/me`.

##### Scenario: Member opens the Operator panel

- WHEN a Member opens `/operator`
- THEN they are redirected to `/me`

#### ADDED Requirement: No public sign-up

The system SHALL offer no sign-up and SHALL refuse sign-up requests.

##### Scenario: Sign-up attempt

- WHEN `/sign-in` is shown, or `POST /api/auth/sign-up/email` is called directly
- THEN no sign-up control is shown, the request is refused, and no user is created

#### ADDED Requirement: Account without membership

The system SHALL show no panel data to an account that has no member profile in the configured Organization.

##### Scenario: Account without a profile

- WHEN such an account signs in or opens `/me`
- THEN it lands on `/no-membership`, which offers only sign-out

#### ADDED Requirement: Sign-out

The system SHALL end the session on sign-out.

##### Scenario: Member signs out

- WHEN a signed-in user chooses „Wyloguj”
- THEN the session is deleted, they land on `/sign-in`, and opening `/me` redirects to `/sign-in`

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                     | Behaviour                                                                                                                                                                                                                                                                                                    |
| --- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | Unknown email compared with a wrong password             | The same error code and message. A test asserts that both are identical.                                                                                                                                                                                                                                     |
| E2  | Timing difference that reveals whether an account exists | Confirm that Better Auth 1.7.27 does dummy password hashing for unknown emails. If it does not, record this as an accepted MVP risk in the PR and open a follow-up. Do not hand-roll a fix.                                                                                                                  |
| E3  | Brute force                                              | Two throttles, described under Proposed Solution: our own in `signInAction` and Better Auth's on `/api/auth/sign-in/email`. A throttled form shows the throttle message. In-memory state resets on restart; that is acceptable for a single self-hosted instance.                                            |
| E4  | Session expires mid-use                                  | The next page load runs the guard and redirects to `/sign-in`. Better Auth's default session lifetime is kept.                                                                                                                                                                                               |
| E5  | Role changes or profile removed while signed in          | `OrgContext` is loaded on each request, so the change applies on the next request with no re-login.                                                                                                                                                                                                          |
| E6  | `OPEN_MEMBERS_ORG_SLUG` missing, or no matching row      | Missing → `env.ts` fails at first use with a config error. No row → the guard throws, the user sees the generic error page, and the log records only the error name `org.not_configured`. The guard never falls back to "any organization".                                                                  |
| E7  | Account with profiles in two Organizations               | Only the configured Organization's profile counts. A test covers the other-org-profile column of the matrix.                                                                                                                                                                                                 |
| E8  | Email case and whitespace (`Ewa@…`, a trailing space)    | Zod trims the email. Case handling follows Better Auth, which lower-cases on sign-in; confirm this in the integration test.                                                                                                                                                                                  |
| E9  | Membership number above 9999                             | Stored as an integer greater than 0, with no upper bound. Displaying it is #21's concern. Organizations of 20–500 Members never reach it.                                                                                                                                                                    |
| E10 | Sign-in while already signed in                          | `/sign-in` redirects to `/me`.                                                                                                                                                                                                                                                                               |
| E11 | Database down during sign-in                             | Better Auth errors, and the action returns `auth.unavailable` with „Logowanie jest chwilowo niedostępne.” The log records the error name only.                                                                                                                                                               |
| E12 | Seed run twice, or run against a real deployment         | Upsert by Organization slug, email and membership number, so it is idempotent. It runs only when `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and `OPEN_MEMBERS_DEMO_PASSWORD` are both set, and exits non-zero before writing otherwise. `NODE_ENV` alone is not trusted, because seed scripts often run with it unset. |
| E13 | Cross-site request to `signInAction`                     | Next.js Server Actions check the `Origin` header. Better Auth checks `trustedOrigins` (`BETTER_AUTH_URL`). No custom CSRF code is added.                                                                                                                                                                     |

## 📝 Verification plan

Integration tests live in `apps/web/tests/integration/` (Vitest + Testcontainers, PostgreSQL 18). They build accounts and profiles with small builder functions, not the demo seed ([standards, Test placement](engineering-standards.md#test-placement)). There are no E2E tests yet (Q8). The third column is manual QA on the PR against the seeded demo accounts, with screenshots.

| Acceptance criterion (#11)                                                                     | Integration test                                                                                                                                                                                                                                                        | Manual QA                                                       |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| AC1: a Member with correct credentials lands on the Member panel home                          | `sign-in.int.test.ts`: `signInAction` with a builder-made Member → a session row exists and the action redirects to `/me`. This closes ADR-0001's DB-backed sign-in debt. `guards.int.test.ts`: `requireMember()` returns the right `OrgContext`.                       | Sign in as Ewa → `/me` shows "Mój panel"                        |
| AC2: an Operator lands on the Member panel and can also reach the Operator panel               | `guards.int.test.ts`: `requireOperator()` passes for an Operator and redirects a Member to `/me`.                                                                                                                                                                       | Sign in as the Operator → `/me` → „Panel zarządu” → `/operator` |
| AC3: wrong credentials are refused without saying which part was wrong, and no session is made | `sign-in.int.test.ts`: a wrong password and an unknown email return the same `auth.invalid_credentials`, and the `sessions` count is unchanged (E1). The sixth failed attempt for one (IP, email) returns the throttle code, and so does the Better Auth endpoint (E3). | A wrong password shows the generic message                      |
| AC4: no session → sign-in                                                                      | `guards.int.test.ts`: no session, or an expired session, → redirect `/sign-in` for `requireMember()` and `requireOperator()`.                                                                                                                                           | Open `/me` and `/operator` anonymously → `/sign-in`             |
| AC5: no public sign-up                                                                         | `sign-up-disabled.int.test.ts`: `POST /api/auth/sign-up/email` is refused, and the `users` count is unchanged.                                                                                                                                                          | `/sign-in` has no link or button whose text matches sign-up     |
| Q4: account without membership                                                                 | `guards.int.test.ts`: no profile, or another org's profile only (E7) → `/no-membership`.                                                                                                                                                                                | (none)                                                          |
| Q6: sign-out                                                                                   | `sign-in.int.test.ts`: `signOutAction` deletes the session.                                                                                                                                                                                                             | Sign out → `/me` redirects to `/sign-in`                        |
| #12: migration and constraints                                                                 | `migrations.int.test.ts`: migrations apply on an empty database; `membership_number <= 0`, duplicate `(organization_id, membership_number)` and duplicate `(organization_id, user_id)` are rejected.                                                                    | (none)                                                          |
| Seed (E12)                                                                                     | `seed.int.test.ts`: running twice leaves the same row counts; without the opt-in or the password it exits non-zero and writes nothing.                                                                                                                                  | (none)                                                          |
| Operator-only nav link                                                                         | Unit `features/auth/panel-nav.test.ts`: `panelNavItems("member")` has no Operator entry; `panelNavItems("operator")` has one.                                                                                                                                           | Ewa's `/me` has no „Panel zarządu” link; the Operator's does    |
| `/no-membership` for a Member (matrix)                                                         | `no-membership.int.test.ts`: a session with a profile → redirect `/me`; without one → the page renders.                                                                                                                                                                 | (none)                                                          |
| E8 email case and spaces                                                                       | `sign-in.int.test.ts`: ` EWA@…` with the right password signs in.                                                                                                                                                                                                       | (none)                                                          |
| E10 already signed in                                                                          | `guards.int.test.ts`: `redirectIfSignedIn()`, called by `/sign-in`, redirects a session to `/me`.                                                                                                                                                                       | A signed-in user opening `/sign-in` → `/me`                     |
| E11 database down                                                                              | `sign-in.int.test.ts`: with the database stopped, the action returns `auth.unavailable`.                                                                                                                                                                                | (none)                                                          |
| E13 cross-site request                                                                         | Not automated: relies on Next.js and Better Auth built-ins. Manual QA confirms a POST with a foreign `Origin` header is refused.                                                                                                                                        | (none)                                                          |

Manual QA on the PR (risk-high): screenshots of `/sign-in` (empty, error and throttled states), `/me` for a Member and for an Operator, `/operator` and `/no-membership`. The screenshots use seeded synthetic accounts only.

## 📝 Risks & Impact Review

- **The `OrgContext` shape and guard names are a contract** for #13, #14, #18, #21, #22 and later stories. Changing them later touches every page. They follow the standards exactly, except for the `board` → `operator` rename (Q1).
- **The stored enum value `operator`** is hard to rename once real data exists. The owner chose to rename now (Q1).
- **Dropping the Better Auth organization plugin** (Q2) means multi-Organization SaaS membership will be our code, not the plugin's. ADR-0001 records this.
- **E2 (timing) and E3 (in-memory rate limiting)** may leave weaker protection than a production SaaS needs. Both are acceptable for a single self-hosted MVP and are recorded in the PR.

## 📝 Decisions in play

- **Relies on:**
  - Brief: Roles and access; Core (Organization context, account separate from membership).
  - Brief: Out of scope items 1 and 2; decision 9.
  - Engineering standards principles 2, 3, 5 and 7.
  - ADR-0001: Better Auth, email and password, sign-up disabled.
- **Supersedes (owner-approved 2026-11-23):**
  - ADR-0001's "organization plugin for per-organisation roles" (Q2).
  - The standards' `board` role and route naming (Q1).
  - Both documents are edited in Phase 1 of the implementation PR. Owner: the product owner.

## 📋 Phasing

Two PRs, merged in order. Each leaves the app building and `npm run check` green.

1. `test(web): add integration tests on postgresql with testcontainers`: infrastructure only (Step 2). It can ship and be reviewed on its own.
2. `feat(auth): sign in members and operators to their panels`: Steps 1 and 3–9.

## 📋 Implementation Plan

**Phase 1: Decisions and data (task #12)**

1. Amend ADR-0001 (Auth row and Consequences). In `engineering-standards.md`: rename `board` → `operator` (role, `requireOperator`, `operatorAction`, the `(operator)/operator/*` routes, examples); add `publicAction` and the session-only `/no-membership` route. Check: `npm run format:check`.
2. (Own PR, merged first.) Add Testcontainers integration infrastructure: a `vitest` integration project, a PostgreSQL 18 container helper that applies migrations, test-data builders, and a CI job. Check: one smoke integration test passes locally and in CI.
3. Add `OrgRole`, `Organization` and `MemberProfile`, then create the migration with `npm run db:migrate -w @open-members/web -- --name add_organization_membership`, adding the CHECK constraints by hand. Check: `migrations.int.test.ts`. Note the down SQL in the PR.

**Phase 2: Organization context and guards**

4. Add `OPEN_MEMBERS_ORG_SLUG` to `env.ts` and `.env.example`, and add `org-context.ts`. Check: unit test for the env schema, and an integration test for a missing Organization (E6).
5. Add `guards.ts` with `requireSession`, `requireMember` and `requireOperator`, returning `OrgContext`. Check: `guards.int.test.ts` covers every guard cell of the matrix.

**Phase 3: Sign-in, sign-out and panel shells**

6. Add the sign-in throttle and turn on Better Auth rate limiting in every environment (E3). Add `publicAction` and `features/auth` (schemas, actions, sign-in form) and `/sign-in`. Check: `sign-in.int.test.ts` and `sign-up-disabled.int.test.ts`.
7. Add `features/auth/panel-nav.ts`, the `(member)` layout with navigation, `/me`, `(operator)/operator`, `/no-membership` and sign-out. Check: guard tests, `panel-nav.test.ts`, `no-membership.int.test.ts`, and a manual run with `npm run dev`.

**Phase 4: Seed and archive**

8. Add `apps/web/prisma/seed.ts` and the `db:seed` script. The seed creates Klub Gumowej Kaczki with Ewa (#0001, member), Kuba (#0002, member) and one Operator (#0003). Accounts are created by hashing with Better Auth's password hasher and inserting `users` and credential `accounts` rows, since sign-up is disabled. Update the README demo accounts. Check: `seed.int.test.ts`.
9. Archive the Delta into `.ai/specs/capabilities/access.md`. Run `npm run check` and `npm run build`, then run the manual QA column of the verification plan and attach the screenshots.

**Follow-ups to file:**

- Account and member-profile creation by an Operator (backlog gap from Q7).
- E2 (timing), if Better Auth does not cover it.
- The Playwright smoke journey for sign-in, to land with #21 or #25 (Q8).
