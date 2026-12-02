# Access: a Member signs in and lands in their own panel

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md` (2026-11-27) — sections: the wording of the `/no-membership` notice. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” and the `/operator` URL, wherever they appear. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-access-landing.md` (2026-11-27) — sections: the landing on `/me` after sign-in (Q6, `signInAction`, `redirectIfSignedIn()`), E10, and the role matrix rows `GET /sign-in` and `/`. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-access-operator-without-membership.md` (2026-11-28) — sections: Applicable domain rules rule 1 ("An Operator is also a Member and keeps their own Member panel"), and the Data Model's role on `member_profiles` as the only place a role lives. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-demo-self-host.md` (2026-11-28) — sections: Demo seed contract, item 2 (the demo data and the `.example` domain; D47). Current state: see the new spec.

Status: **Approved by the owner on 2026-11-23 (revision 2).** Owner answers to Q1–Q12 were given on 2026-11-23. Revision 2 applies an external review of revision 1.
Implemented: [#34](https://github.com/warnapl/open-members/pull/34), [#33](https://github.com/warnapl/open-members/pull/33). Moved to `implemented/` on 2026-12-01.
Story: [#11](https://github.com/warnapl/open-members/issues/11) `access/sign-in` · Epic [#5](https://github.com/warnapl/open-members/issues/5) · Includes task [#12](https://github.com/warnapl/open-members/issues/12) `access/sign-in/org-membership-schema`
Design authority: [product brief](../product-brief.md) · [engineering standards](../engineering-standards.md) · [ADR-0001](../../../docs/adr/0001-tech-stack.md)

## 📝 TLDR

A Member or Operator of the one configured Organization will be able to sign in with email and password through the `/sign-in` form and land on their own Member panel home (`/me`). An Operator will also get a link to an empty Operator panel (`/operator`). Today the app has a Better Auth scaffold whose HTTP handler exposes every Better Auth endpoint, but it has no sign-in page, no Organization or member profile, no roles and no guard. This story adds those pieces and closes the HTTP surface, so the form is the only way to obtain or end a session. The `OrgContext` and guards it fixes become the contract every later Member-panel and Operator-panel story builds on.

## 📝 Resolved decisions (owner, 2026-11-23)

The owner answered Q1–Q7 on the skeleton, Q8–Q9 on revision 1, and Q10–Q12 on the review. Each row quotes the source that was in dispute. Q11 replaces Q9.

| #   | Decision                                                                                                                                                                                                                                                                                                                             | Disputed source                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | The stored role is `operator`. The Operator panel lives at `/operator`, and the guard is `requireOperator()`. The engineering standards, and the brief's Terms note that refers to `board`, are updated in the implementation PR.                                                                                                    | Brief, [Terms](../product-brief.md#terms): _"The engineering standards and code currently use `board` for the Operator role … aligning them is separate work."_ The owner pulled the role and route part of that work into this story. "Paid until" stays for later.                                                    |
| Q2  | Our own `Organization` and `MemberProfile` tables, with the role column on `MemberProfile`. The Better Auth organization plugin is not used. ADR-0001 is amended.                                                                                                                                                                    | [ADR-0001](../../../docs/adr/0001-tech-stack.md), Decision table: _"Better Auth: email and password, organization plugin for per-organisation roles"_, against the [standards](../engineering-standards.md#data-and-migrations): UUID v7 domain keys and composite `organization_id` foreign keys.                      |
| Q3  | `MemberProfile` holds the first name, last name and membership number. The email a Member sees is the account's login email (`User.email`). Better Auth's required `User.name` is filled with "First Last".                                                                                                                          | Brief: _"Account separate from membership"_ and _"editing contact details"_ is out of scope.                                                                                                                                                                                                                            |
| Q4  | An account with no member profile in the configured Organization can sign in, then lands on `/no-membership` with sign-out only. No data is shown.                                                                                                                                                                                   | None. The issue says nothing about this case.                                                                                                                                                                                                                                                                           |
| Q5  | This story builds `requireOperator()`, an empty `/operator` page and a navigation link that only Operators see. [#13](https://github.com/warnapl/open-members/issues/13) owns the `memberAction`/`operatorAction` wrappers, their enforcement test and the full Operator authorization matrix.                                       | #11 acceptance criterion 2 (_"can also reach the Operator panel"_) overlaps #13.                                                                                                                                                                                                                                        |
| Q6  | Sign-out is in scope. Sign-in always lands on `/me`. There is no return-to-URL parameter.                                                                                                                                                                                                                                            | None.                                                                                                                                                                                                                                                                                                                   |
| Q7  | This story adds a minimal demo seed. Accounts come only from the seed in the MVP. Operator provisioning comes after the MVP, because the brief excludes _"A real member register and real accounts"_.                                                                                                                                | #11 acceptance criterion 5: _"accounts come from the demo seed or an Operator"_. That wording should be aligned (see Follow-ups).                                                                                                                                                                                       |
| Q8  | Playwright is deferred to #21 or #25. Browser behaviour is covered by integration tests, unit tests and a manual QA script on the PR that checks the cookie round trip.                                                                                                                                                              | [Standards, Test placement](../engineering-standards.md#test-placement) lists E2E smoke journeys, but _"CI runs every level … once the level exists"_.                                                                                                                                                                  |
| Q9  | _Replaced by Q11._ It proposed a general `publicAction` wrapper.                                                                                                                                                                                                                                                                     | Superseded after the review of revision 1 found that a general public wrapper would let any future action skip authentication and still pass #13's test.                                                                                                                                                                |
| Q10 | **Form-only sign-in. The Better Auth HTTP surface is closed.** Sessions are created and ended only by our two Server Actions. The `/api/auth/[...all]` catch-all route is removed, so no Better Auth endpoint is reachable over HTTP: not sign-in, sign-up, user update, email change nor account deletion.                          | The review of revision 1 found that the catch-all route exposed account-changing endpoints (user update, email change, account deletion), against _"The profile is read-only"_. The [standards](../engineering-standards.md#server-side-role-and-ownership-checks) list `/api/auth/*` as public. That entry is removed. |
| Q11 | `signInAction` and `signOutAction` are hand-written in `features/auth/actions.ts`, with no general public wrapper. #13's enforcement test allow-lists exactly these two exports from that file. Every other action must use `memberAction` or `operatorAction`. `/no-membership` is listed in the standards as a session-only route. | [Standards](../engineering-standards.md#server-side-role-and-ownership-checks): _"Build each one with `memberAction(schema, handler)` or `boardAction(schema, handler)`"_.                                                                                                                                              |
| Q12 | Membership numbers have no upper bound: `CHECK (membership_number > 0)`. Display pads to at least four digits (`#0042`, `#10000`). That display rule is a note for #21.                                                                                                                                                              | [Brief decision 9](../product-brief.md#open-decisions): _"fixed as `#0000` for the MVP"_. The review's finding 7 proposed `1–9999`. The owner chose no bound.                                                                                                                                                           |

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues. They search their bank history for transfers or ask a board member … with 200–300 people the questions take real board time, especially during renewals."_ ([brief, Problem and audiences](../product-brief.md#problem-and-audiences); [INT, „Jak działa to dziś”]). Every self-service view first needs a signed-in identity tied to one Organization.

**Outcome.**

- A Member or Operator signs in on the form and lands on their own Member panel home.
- An Operator can also reach the Operator panel.
- A visitor without a session is sent to sign-in.
- Nobody can sign up, and nobody can change their account over HTTP.

## 📋 Scope and exclusions

**In scope:**

- The `/sign-in` page and the `signInAction` and `signOutAction` actions, with a sign-in throttle.
- Removing the Better Auth HTTP catch-all route (Q10).
- The data model from task #12, plus single-Organization resolution through `OPEN_MEMBERS_ORG_SLUG`.
- Guards: `requireSession()`, `redirectIfSignedIn()`, `requireMember()` and `requireOperator()`.
- Three page shells and their guard coverage: `/me`, `/operator` and `/no-membership`. Panel navigation with the Operator link and sign-out.
- A minimal demo seed that is off by default.
- Amendments to ADR-0001, the engineering standards and the brief's Terms note for Q1, Q2, Q10 and Q11.

**Out of scope:**

- Editing contact details or any account field ([brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp), item 2).
- Public sign-up, password reset, email verification, MFA, and central or SaaS sign-in (brief, Out of scope item 1; ADR-0001).
- The `memberAction`/`operatorAction` wrappers, their enforcement test and the full Operator authorization matrix (#13).
- Card content and the greeting (#21), Details (#14), Transfer history (#18).
- Account provisioning by an Operator, and removing members. The brief excludes real accounts from the MVP.
- Playwright and E2E tests (Q8).
- Choosing an Organization after sign-in ([brief, Core and the future SaaS](../product-brief.md#core-and-the-future-saas)).
- The "paid until" → "paid-through date" rename in code.

## 📋 Dependencies

- **Upstream:** a prerequisite PR adds the integration-test infrastructure (Phase 0). The story builds on the Better Auth scaffold (`apps/web/src/server/auth.ts`) and the `init_auth` migration.
- **Downstream:**
  - #13, #14 and #21 depend directly on `OrgContext`, the guards and the routes added here.
  - #22 and every Operator story inherit the `operator` role and the `/operator` prefix.
  - #25 extends the seed.
  - Any future Better Auth client or OAuth flow must reintroduce the HTTP route with an explicit allow-list (Q10).
- **Closes verification debt:** ADR-0001 says _"Database-backed sign-in is **not yet verified**. It will be verified by the sign-in story's integration test."_

## 📝 Applicable domain rules

No dues rule (brief rules 1–8) applies, and `packages/core` is not touched. The standards say _"Not in `packages/core`: Accounts, sign-in, roles and authorization. Organisation resolution."_ ([standards](../engineering-standards.md#where-dues-logic-belongs)). The rules that apply:

1. **Two roles per Organization.** An Operator is also a Member and keeps their own Member panel ([brief, Roles and access](../product-brief.md#mvp-scope)).
2. **Server-side checks for every operation**, including direct calls. Hiding a link is never the check ([brief](../product-brief.md#mvp-scope); [standards principle 2](../engineering-standards.md#principles)).
3. **Organization context everywhere.** The account is separate from the membership, and roles apply per Organization ([brief, Core](../product-brief.md#core-and-the-future-saas)).
4. **"The profile is read-only"** ([brief, Member panel](../product-brief.md#mvp-scope)). This is why the account-mutation endpoints are closed (Q10).
5. **The membership number is shown as `#0000`** ([brief decision 9](../product-brief.md#open-decisions)). This story stores it (Q12), and #21 formats it.
6. **The Member panel never takes an ID in the URL** ([standards, Routes](../engineering-standards.md#routes)).
7. **Logs hold IDs, counts and error names only**, never an email address, IP address or password ([standards, Security](../engineering-standards.md#security-and-privacy-eu-gdpr)).

## 📝 Research

- **CiviCRM** and **Odoo Membership** keep the login user separate from the contact or member record and link the two. This matches Q2 and Q3, and makes "account without membership" (Q4) a normal state.
- **The OWASP Authentication Cheat Sheet** recommends a generic message for unknown users and wrong passwords, uniform response time, and throttling. We adopt all three (E1–E3).
- **Complexity we skip:** invitations, password reset, MFA and remember-me.

## 📝 Proposed Solution

Better Auth owns credentials and sessions, but only through its server API (`auth.api.*`). Its HTTP router is not mounted. Better Auth builds the server API separately from the HTTP router, so removing the route does not affect `auth.api` (confirmed by reading the Better Auth 1.7.27 source during review). The `nextCookies` plugin writes and clears the session cookie on `auth.api` calls made from Server Actions.

1. **Organization resolution.** `src/server/org-context.ts` reads `OPEN_MEMBERS_ORG_SLUG` (validated by `env.ts`) and loads the Organization once per request. It also exports `findMemberProfile(organizationId, userId)`.
2. **Guards** in `src/server/guards.ts`. This is the Data Access Layer boundary, loaded fresh on every request:
   - `requireSession()` returns `SessionIdentity { userId }`. With no valid session it calls `redirect("/sign-in")`.
   - `redirectIfSignedIn()`, used by `/sign-in`, sends an existing session to `/me`.
   - `requireMember()` checks the session, then the configured Organization, then `findMemberProfile`. With no profile it calls `redirect("/no-membership")`. Otherwise it returns `OrgContext { organizationId, userId, memberId, role }`. Only the membership guards return `OrgContext`.
   - `requireOperator()` calls `requireMember()`, then requires `role === "operator"`. Otherwise it calls `redirect("/me")` ([standards](../engineering-standards.md#server-side-role-and-ownership-checks): _"A member opening a board page is redirected to `/me`"_).
3. **`signInAction`** (Q11, hand-written):
   1. Parses `{ email, password }` with Zod. The email is trimmed.
   2. Checks the throttle.
   3. Calls `auth.api.signInEmail({ body, headers })`.
   4. Maps every credential failure to `auth.invalid_credentials`.
   5. Records failures in the throttle.
   6. On success, calls `redirect("/me")`.

   **`signOutAction`** calls `auth.api.signOut({ headers })` and redirects to `/sign-in`. With no session it does nothing and still redirects to `/sign-in`.

4. **The HTTP surface is closed** (Q10). `apps/web/src/app/api/auth/[...all]/route.ts` is deleted, and `/api/auth/*` returns 404. A unit test scans `src/app` and fails if any route segment under `api/auth` appears.

**Sign-in throttle** (`features/auth/sign-in-throttle.ts`, pure, with an injected clock):

- **What counts:** failed credential attempts only. Validation errors are not counted. A successful sign-in clears that email's counter.
- **Per normalized email:** after 5 failures within a 15-minute window that starts at the first failure, every attempt returns `auth.throttled` until the window ends, even one with the correct password.
- **Per client IP:** applies only when `OPEN_MEMBERS_TRUST_PROXY=1`. The IP is the last address in `x-forwarded-for`, the one the trusted reverse proxy appended. After 20 failures within 15 minutes across any emails, attempts from that IP return `auth.throttled` until the window ends.
- **Without a trusted proxy:** the per-IP limit is skipped, because Next's `headers()` exposes no socket address. Only the per-email limit applies. A spoofed `x-forwarded-for` is ignored.
- **State:**
  - It lives in an in-process `Map` capped at 10,000 keys. When full, the oldest entry is evicted first.
  - Expired entries are dropped on access.
  - State resets on restart.
  - No email or IP address is logged. A throttled event logs `auth.throttled` and the key type only.
- **Accepted trade-off:** an attacker can lock a known email out for 15 minutes. That is acceptable for a small self-hosted Organization and is recorded in Risks.

**Alternatives rejected:**

- **Keep the HTTP route and disable paths with `disabledPaths`.** That means listing every Better Auth endpoint and keeping the list current. Nothing in the MVP needs the HTTP route.
- **Better Auth's client SDK.** It needs the HTTP route and JavaScript. The standards ask that forms use Server Actions with progressive enhancement.
- **A general `publicAction` wrapper.** Rejected by Q11.
- **`proxy.ts` for redirects.** It is optimistic only ([ADR-0001](../../../docs/adr/0001-tech-stack.md)), and every page already calls a guard.
- **The Better Auth organization plugin.** Rejected by Q2.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef removed fill:#fee2e2,color:#7f1d1d,stroke:#b91c1c
    n0["/api/auth/[...all] route (removed)"]:::removed
    n1["/sign-in page + signInAction / signOutAction + throttle"]:::new
    n2["Better Auth server API (auth.api)"]:::existing
    n3["guards.ts"]:::new
    n4["org-context.ts"]:::new
    n5["/me, /operator, /no-membership pages"]:::new
    n6["Prisma: User, Session, Account + Organization, MemberProfile"]:::new
    n1 --> n2
    n5 --> n3
    n3 --> n2
    n3 --> n4
    n4 --> n6
```

Takeaway: the only ways in are the two Server Actions and pages that call a guard. Pages never read the session or the database directly.

**Files** (under `apps/web/src`):

| Area     | Files                                                                                                                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server   | `server/org-context.ts`, `server/guards.ts`, and `server/env.ts` (adds `OPEN_MEMBERS_ORG_SLUG` and `OPEN_MEMBERS_TRUST_PROXY`)                                                                                    |
| Features | `features/auth/actions.ts`, `features/auth/schemas.ts`, `features/auth/sign-in-throttle.ts`, `features/auth/panel-nav.ts`, `features/auth/components/sign-in-form.tsx`                                            |
| Routes   | `app/(auth)/sign-in/page.tsx`, `app/(auth)/no-membership/page.tsx`, `app/(member)/me/page.tsx`, `app/(member)/layout.tsx` (nav), `app/(operator)/operator/page.tsx`. `app/api/auth/[...all]/route.ts` is removed. |

Session-dependent UI streams behind `<Suspense>`, because Cache Components is enabled. Layouts may call a guard to render navigation, but **every page calls its own guard**, because layouts do not re-run on client navigation.

## 📝 Role and ownership matrix

"Other-org profile" means an account whose only member profile is in another Organization. "Other-org Operator" means an account that is an Operator in another Organization and only a Member in the configured one.

| Route or operation   | Anonymous          | Account, no profile        | Other-org profile          | Member  | Other-org Operator | Operator             |
| -------------------- | ------------------ | -------------------------- | -------------------------- | ------- | ------------------ | -------------------- |
| `GET /sign-in`       | form               | → `/me` → `/no-membership` | → `/me` → `/no-membership` | → `/me` | → `/me`            | → `/me`              |
| `signInAction`       | allowed, throttled | allowed                    | allowed                    | allowed | allowed            | allowed              |
| `signOutAction`      | no-op → `/sign-in` | ends session               | ends session               | ends    | ends               | ends                 |
| `GET /no-membership` | → `/sign-in`       | page                       | page                       | → `/me` | → `/me`            | → `/me`              |
| `GET /me`            | → `/sign-in`       | → `/no-membership`         | → `/no-membership`         | home    | home, no Op link   | home + Operator link |
| `GET /operator`      | → `/sign-in`       | → `/no-membership`         | → `/no-membership`         | → `/me` | → `/me`            | page                 |
| Any `/api/auth/*`    | 404                | 404                        | 404                        | 404     | 404                | 404                  |
| `/`, `/healthz`      | unchanged (public) | unchanged                  | unchanged                  | same    | same               | same                 |

**Ownership.** `requireMember()` looks up the profile by `(ctx.organizationId, session.userId)` only, and no request parameter can select another profile ([Routes](../engineering-standards.md#routes)). **#11 owns** the routes above and their guard tests. **#13 owns** the action wrappers, the enforcement test (allow-listing the two auth actions, Q11) and cross-Organization checks for Operator operations.

## 📝 Data Model

New in migration `add_organization_membership` (task #12). It follows [Data and migrations](../engineering-standards.md#data-and-migrations).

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

The migration adds hand-written SQL, because Prisma does not model CHECK constraints:

- `CHECK (membership_number > 0)`. There is no upper bound (Q12).
- `CHECK (length(trim(first_name)) > 0 AND length(trim(last_name)) > 0)`

**Effects of edits and deletes:**

- `onDelete: Restrict` means a linked profile blocks deleting its account or its Organization.
- The MVP has no member removal, account deletion or Organization deletion. Better Auth's delete endpoint is unreachable (Q10).
- An unlinked profile (`user_id` null) is valid, and no session can use it.

**Why `userId` is nullable.** A register of 200–300 Members includes people without accounts, and #22 lists all of them. This does not widen access, because only a profile with a matching `userId` passes `requireMember()`.

**Sensitive data.** First name, last name and email are personal data. They stay in the EU database and never appear in logs. Fixtures and the seed use only synthetic values ([standards principle 5](../engineering-standards.md#principles)). Password hashes stay in Better Auth's `accounts.password`.

**Rollback.** Prisma has no down migrations, so the PR body carries the down SQL:

```sql
DROP TABLE member_profiles;
DROP TABLE organizations;
DROP TYPE org_role;
```

- This drops every Organization and member profile. On a seeded install it **leaves the demo users, their credential accounts and their sessions in the auth tables**. Those accounts can still sign in, and without profiles they reach only `/no-membership`.
- To remove them too, the PR documents a second statement that deletes the demo users by their seed emails. This cascades to their sessions and accounts.
- `migrations.int.test.ts` runs up, then down, then up again on a database that already holds non-demo auth rows plus seeded data. It asserts that pre-existing auth rows are untouched and that the second up succeeds.

```mermaid
flowchart LR
    classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af
    entity_1["Organization"]:::newEntity
    entity_2["MemberProfile (role, membershipNumber, firstName, lastName)"]:::newEntity
    entity_3["User (id, email, name)"]:::existingEntity
    entity_4["Session (userId)"]:::existingEntity
    entity_5["Account (userId, providerId, password hash)"]:::existingEntity
    entity_1 -->|1-n| entity_2
    entity_3 -->|"1-n (0..1 per Organization)"| entity_2
    entity_3 -->|1-n| entity_4
    entity_3 -->|1-n| entity_5
```

**Configuration:**

- `OPEN_MEMBERS_ORG_SLUG` is required. `.env.example` sets it to `klub-gumowej-kaczki`.
- `OPEN_MEMBERS_TRUST_PROXY` defaults to off. Set it to `1` only behind a reverse proxy that overwrites `x-forwarded-for`.
- `OPEN_MEMBERS_ALLOW_DEMO_SEED` and `OPEN_MEMBERS_DEMO_PASSWORD` are read only by the seed. **Seeding is off by default.** `.env.example` lists both commented out, with a warning never to set them on a deployment. The README's local demo setup tells the developer to set them by hand.

## 📝 Demo seed contract

`apps/web/prisma/seed.ts`, run with `npm run db:seed`:

1. **Preconditions.** It runs only when `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and a non-empty `OPEN_MEMBERS_DEMO_PASSWORD` are both set. Otherwise it exits non-zero before connecting.
2. **Demo data:**
   - Organization `klub-gumowej-kaczki`, "Klub Gumowej Kaczki".
   - Ewa, #1, `member`.
   - Kuba, #2, `member`.
   - One Operator, #3, `operator`.
   - All emails are on a reserved `.example` domain.
3. **Create or verify, in one transaction.** For the Organization and for each person, the seed checks the existing rows:

   | Existing rows                                                                                                                                                            | What the seed does                                                                                                                                                                         |
   | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
   | None of the rows exist                                                                                                                                                   | Creates the `User` (`name` = "First Last"), a credential `Account` (`providerId = "credential"`, `accountId = User.id`, password hashed with Better Auth's hasher) and the `MemberProfile` |
   | All exist, are linked to each other and match the demo values (names, number, role)                                                                                      | Leaves them alone. The password is **not** reset                                                                                                                                           |
   | Any other combination, e.g. the email exists but is unlinked or linked elsewhere, the number belongs to someone else, the role differs, or the Organization name differs | Aborts the whole transaction with `seed.conflict` and the key type (email, number or slug), never the value. Nothing is written                                                            |

4. **Never** changes credentials, account links or roles of existing rows.

## 📝 UI/UX

All text is in Polish. Every input has a label. Errors appear next to the form and use an `aria-live` region.

- **`/sign-in`:**
  - Fields "E-mail" and "Hasło", and the button "Zaloguj się". No sign-up or "forgot password" link.
  - Credential failure: _„Nieprawidłowy e-mail lub hasło.”_
  - Throttled: _„Zbyt wiele prób logowania. Spróbuj ponownie za chwilę.”_
  - Unavailable: _„Logowanie jest chwilowo niedostępne.”_
  - Empty or malformed fields show field errors that reveal nothing about accounts.
- **`/me`:** a minimal shell with the heading "Mój panel" and no personal data. The greeting and card belong to #21. The navigation shows "Panel zarządu" only when `ctx.role === "operator"`, plus "Wyloguj".
- **`/operator`:** an empty page with the heading "Panel zarządu" and a link to "Mój panel".
- **`/no-membership`:** _„Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się z zarządem.”_ and a sign-out button only.

## 📝 Delta

### Capability: access

#### ADDED Requirement: Email and password sign-in

The system SHALL sign in an account with a matching email and password through the sign-in form and send it to `/me`.

##### Scenario: Member signs in

- WHEN a Member submits their correct email and password on `/sign-in`
- THEN a session cookie is set and they land on `/me`

##### Scenario: Operator signs in

- WHEN an Operator signs in
- THEN they land on `/me`, and the navigation offers „Panel zarządu”, which opens `/operator`

#### ADDED Requirement: Generic refusal of wrong credentials

The system SHALL refuse a wrong password and an unknown email with the same message, and SHALL NOT create a session.

##### Scenario: Wrong password or unknown email

- WHEN sign-in is attempted with a wrong password, or with an email that has no account
- THEN both attempts show „Nieprawidłowy e-mail lub hasło.” and no session row is created

#### ADDED Requirement: Sign-in throttling

The system SHALL refuse further sign-in attempts for an email after 5 failed attempts within 15 minutes, and, behind a trusted proxy, for a client IP after 20 failed attempts within 15 minutes.

##### Scenario: Sixth attempt for one email

- WHEN 5 failed attempts for one email occur within 15 minutes
- THEN the sixth attempt, even with the correct password, shows the throttle message and creates no session

#### ADDED Requirement: Panel pages require a session

The system SHALL send a visitor without a valid session to `/sign-in` from every Member-panel and Operator-panel page.

##### Scenario: Anonymous visitor

- WHEN a visitor with no session, an expired one or an ended one opens `/me` or `/operator`
- THEN they are redirected to `/sign-in`

#### ADDED Requirement: Operator panel requires the Operator role

The system SHALL redirect a signed-in user without the Operator role in the configured Organization from `/operator` to `/me`.

##### Scenario: Member opens the Operator panel

- WHEN a Member, or an Operator of another Organization who is only a Member here, opens `/operator`
- THEN they are redirected to `/me`

#### ADDED Requirement: No sign-up control

The system SHALL show no sign-up control.

##### Scenario: Sign-in page

- WHEN `/sign-in` is shown
- THEN it has no link, button or form for creating an account

#### ADDED Requirement: No auth HTTP endpoints

The system SHALL expose no Better Auth HTTP endpoint.

##### Scenario: Direct sign-up or account change

- WHEN `POST /api/auth/sign-up/email`, `/api/auth/sign-in/email`, `/api/auth/update-user`, `/api/auth/change-email` or `/api/auth/delete-user` is called, with or without a session
- THEN the response is 404 and no user, account or session record changes

#### ADDED Requirement: Account without membership

The system SHALL show no panel data to an account that has no member profile in the configured Organization.

##### Scenario: Account without a profile

- WHEN such an account signs in or opens `/me`
- THEN it lands on `/no-membership`, which offers only sign-out

#### ADDED Requirement: Sign-out

The system SHALL end the session on sign-out.

##### Scenario: Member signs out

- WHEN a signed-in user chooses „Wyloguj”
- THEN the session row is deleted, the cookie is cleared, they land on `/sign-in`, and replaying the old cookie on `/me` redirects to `/sign-in`

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                | Behaviour                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Unknown email vs wrong password                                     | The same error code and message. A test asserts that they are identical.                                                                                                                                                                                      |
| E2  | Timing difference reveals whether an account exists                 | Better Auth 1.7.27's `signInEmail` hashes a password even when no matching user or credential exists (confirmed by reading the Better Auth 1.7.27 source during review). This reduces the timing gap. Identical end-to-end latency is not proven (see Risks). |
| E3  | Brute force                                                         | The sign-in throttle (Proposed Solution). A throttled form shows the throttle message.                                                                                                                                                                        |
| E4  | Session expires mid-use                                             | The next request runs the guard and redirects to `/sign-in`. Better Auth's default session lifetime is kept.                                                                                                                                                  |
| E5a | Operator downgraded to Member while signed in                       | On the next request, `/operator` redirects to `/me`, and `/me` still works. The session survives.                                                                                                                                                             |
| E5b | Profile unlinked (`user_id` set to null) or deleted while signed in | On the next request, panel pages redirect to `/no-membership`. The account and its session survive. Removal is not an MVP feature, so this only happens through direct database edits or tests.                                                               |
| E6  | `OPEN_MEMBERS_ORG_SLUG` missing, or no matching row                 | Missing: `env.ts` fails at first use. No row: the guard throws and the generic error page appears. The log records `org.not_configured` only. There is never a fallback to "any organization".                                                                |
| E7  | Account with profiles in two Organizations                          | Only the configured Organization's profile and role count.                                                                                                                                                                                                    |
| E8  | Email case and whitespace (`␠EWA@…`)                                | Zod trims the email. Better Auth 1.7.27 lower-cases the email for lookup (confirmed by reading the Better Auth 1.7.27 source during review).                                                                                                                  |
| E9  | Membership number ≥ 10000                                           | Accepted (Q12). #21 displays it padded to at least four digits.                                                                                                                                                                                               |
| E10 | Sign-in while already signed in                                     | `/sign-in` redirects to `/me`.                                                                                                                                                                                                                                |
| E11 | Database down during sign-in                                        | The action returns `auth.unavailable` with the unavailable message. The log records the error name only.                                                                                                                                                      |
| E12 | Seed run twice, partly fails, or collides with existing rows        | The seed contract above applies: verify without changes, roll back fully, or abort with `seed.conflict`.                                                                                                                                                      |
| E13 | Cross-site POST to a Server Action                                  | Next.js compares the request's `Origin` with its host and rejects a mismatch. Better Auth's origin checks no longer apply, because its HTTP router is not mounted. No custom CSRF code is added.                                                              |
| E14 | Spoofed `x-forwarded-for`                                           | It is ignored unless `OPEN_MEMBERS_TRUST_PROXY=1`. When trusted, only the last hop is used.                                                                                                                                                                   |

## 📝 Verification plan

**Test layers:**

- **Integration tests** live in `apps/web/tests/integration/` (Vitest + Testcontainers, PostgreSQL 18). They build data with builder functions, except `seed.int.test.ts`, which tests the seed itself.
- **Unit tests** sit next to their subjects.
- **There are no E2E tests yet (Q8).** The manual QA script below verifies the browser cookie round trip that integration tests cannot.

| Acceptance criterion or rule                                                                   | Automated test                                                                                                                                                                                                                                                                                                                                                                                                                           | Manual QA |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| AC1: a Member signs in and lands on the Member panel home                                      | `sign-in.int.test.ts`: `signInAction` with a builder-made Member creates a session row and redirects to `/me`. This closes ADR-0001's sign-in debt. `guards.int.test.ts`: `requireMember()` returns the right `OrgContext`.                                                                                                                                                                                                              | M1, M2    |
| AC2: an Operator lands on the Member panel and can reach the Operator panel                    | `guards.int.test.ts`: `requireOperator()` passes for an Operator. `panel-nav.test.ts` (unit): `panelNavItems("operator")` includes the Operator link and `panelNavItems("member")` does not.                                                                                                                                                                                                                                             | M3        |
| AC3: wrong credentials are refused without saying which part was wrong, and no session is made | `sign-in.int.test.ts`: a wrong password and an unknown email return the same `auth.invalid_credentials`, and the `sessions` count is unchanged.                                                                                                                                                                                                                                                                                          | M4        |
| AC4: no session → sign-in                                                                      | `guards.int.test.ts`: no session, an expired session and a deleted session each redirect to `/sign-in` from `requireMember()` and `requireOperator()`.                                                                                                                                                                                                                                                                                   | M5, M8    |
| AC5a: no sign-up control                                                                       | `sign-in-page.test.tsx` (unit render): the page has no sign-up link, button or form.                                                                                                                                                                                                                                                                                                                                                     | M1        |
| AC5b: no direct sign-up or account change                                                      | `auth-routes.test.ts` (unit): no route file exists under `src/app/api/auth`.                                                                                                                                                                                                                                                                                                                                                             | M9        |
| Throttle                                                                                       | `sign-in-throttle.test.ts` (unit, injected clock): the 5th failure for an email still returns `invalid_credentials`. The 6th is throttled even with the correct password. It is allowed again after 15 minutes. A success clears the counter. The per-IP limit applies at 21 failures only when the proxy is trusted. The 10,001st key evicts the oldest. `sign-in.int.test.ts`: the action returns `auth.throttled` on the 6th attempt. | M4        |
| Q4 and E7: account without membership                                                          | `guards.int.test.ts`: no profile, an other-org profile only, or an unlinked profile redirects to `/no-membership`.                                                                                                                                                                                                                                                                                                                       | M6        |
| Other-org Operator                                                                             | `guards.int.test.ts`: an account that is an Operator in Organization B and a Member in the configured A is redirected from `requireOperator()` to `/me`.                                                                                                                                                                                                                                                                                 | (none)    |
| E5a and E5b: changes mid-session                                                               | `guards.int.test.ts`: after a downgrade, `requireOperator()` redirects to `/me` while `requireMember()` passes and the session row remains. After unlinking, `requireMember()` redirects to `/no-membership` and the session row remains.                                                                                                                                                                                                | (none)    |
| `/no-membership` access                                                                        | `no-membership.int.test.ts`: a session with a profile redirects to `/me`, and one without a profile renders the page.                                                                                                                                                                                                                                                                                                                    | M6        |
| Q6: sign-out                                                                                   | `sign-in.int.test.ts`: `signOutAction` deletes the session row. Without a session it redirects to `/sign-in` and throws nothing.                                                                                                                                                                                                                                                                                                         | M7, M8    |
| #12: migration and constraints                                                                 | `migrations.int.test.ts`: up/down/up with pre-existing auth rows and seeded data. Rejects `membership_number` 0 and −1 and accepts 1, 9999 and 10000. Rejects a blank or whitespace-only first or last name. Rejects duplicate `(organization_id, membership_number)` and `(organization_id, user_id)`. Accepts a profile with `user_id` null.                                                                                           | (none)    |
| Seed                                                                                           | `seed.int.test.ts`: refuses to run without the opt-in or the password. A fresh run creates the expected rows. A rerun leaves values, links and password hashes unchanged. A pre-existing unlinked user with Ewa's email makes it abort with nothing written. A forced failure on the third person writes nothing. Seeded Ewa and the Operator can sign in through `signInAction`, and the Operator gets `role = operator`.               | M2, M3    |
| E8                                                                                             | `sign-in.int.test.ts`: `␠EWA@…` with the right password signs in.                                                                                                                                                                                                                                                                                                                                                                        | (none)    |
| E10                                                                                            | `guards.int.test.ts`: `redirectIfSignedIn()` sends a session to `/me`.                                                                                                                                                                                                                                                                                                                                                                   | M2        |
| E11                                                                                            | `sign-in.int.test.ts`: with the database stopped, the action returns `auth.unavailable`.                                                                                                                                                                                                                                                                                                                                                 | (none)    |
| E13                                                                                            | Not automated, because it relies on the Next.js built-in.                                                                                                                                                                                                                                                                                                                                                                                | M10       |

**Manual QA script** (on the PR, against `npm run build && npm run start` with the seeded demo, screenshots attached; risk-high):

1. **M1.** Open `/sign-in`. Empty state, no sign-up control.
2. **M2.** Sign in as Ewa. The browser holds the session cookie, the page is `/me`, and there is no „Panel zarządu”. Reopening `/sign-in` returns to `/me`.
3. **M3.** Sign in as the Operator. On `/me`, „Panel zarządu” opens `/operator`.
4. **M4.** Wrong password shows the generic message. The sixth failure shows the throttle message.
5. **M5.** In a private window, opening `/me` and `/operator` directly redirects to `/sign-in`. As Ewa, opening `/operator` directly redirects to `/me`.
6. **M6.** A demo account without a profile (created for QA by a builder script, not by the seed) lands on `/no-membership`. Sign-out works there.
7. **M7.** „Wyloguj” lands on `/sign-in`, and the cookie is cleared.
8. **M8.** Replay the pre-sign-out cookie with `curl` on `/me`: the response redirects to `/sign-in`.
9. **M9.** `curl -X POST` to `/api/auth/sign-up/email` and to `/api/auth/update-user` returns 404.
10. **M10.** `curl` a Server Action POST with a foreign `Origin` header: it is rejected.

## 📝 Risks & Impact Review

- **The `OrgContext` shape, guard names and allow-listed action names are a contract** for #13, #14, #18, #21, #22 and later stories.
- **The stored enum value `operator`** is hard to rename once real data exists. It was chosen deliberately (Q1).
- **Closing the HTTP route (Q10)** means any future client SDK, OAuth or mobile sign-in must reopen it with an explicit allow-list and its own throttle policy.
- **Dropping the Better Auth organization plugin (Q2)** means multi-Organization membership will be our code. ADR-0001 records this.
- **The throttle is in memory and keyed per email.** It resets on restart, and it allows a 15-minute lockout of a known email. Timing uniformity (E2) is not proven end to end. These are acceptable for a single self-hosted MVP, and a SaaS needs a shared store and a review.
- **A rollback on a seeded install leaves demo auth rows** unless the documented cleanup statement is run.

## 📝 Decisions in play

- **Relies on:**
  - Brief: Roles and access; "The profile is read-only"; Core (Organization context, account separate from membership); Out of scope items 1 and 2; decision 9.
  - Engineering standards principles 2, 3, 5 and 7.
  - ADR-0001: Better Auth, email and password, sign-up disabled.
- **Supersedes (owner-approved 2026-11-23), edited in Step 1:**
  - ADR-0001: the organization plugin (Q2) and the public Better Auth route handler (Q10).
  - Standards: `board` naming (Q1), the public `/api/auth/*` entry (Q10), and the action-wrapper exception for the two auth actions plus the session-only `/no-membership` route (Q11).
  - Brief, Terms: the sentence about the `board` role (Q1).

## 📋 Phasing

Two PRs, merged in order. Each leaves the app building and `npm run check` green.

1. **Phase 0:** `test(web): add integration tests on postgresql with testcontainers`.
2. **Phases 1–4:** `feat(auth): sign in members and operators to their panels`.

## 📋 Implementation Plan

**Phase 0: Test infrastructure (own PR, merged first)**

1. Add a Vitest integration project, a PostgreSQL 18 Testcontainers helper that applies the committed migrations, test-data builders for `User` and credential `Account`, and a CI job. Check: a smoke test applies `init_auth` on an empty database and inserts and reads a builder-made user, locally and in CI.

**Phase 1: Decisions and data (task #12)**

2. Update ADR-0001, `engineering-standards.md` and the brief's Terms note as listed in Decisions in play. Check: `npm run format:check`.
3. Add `OrgRole`, `Organization` and `MemberProfile`. Create the migration with `npm run db:migrate -w @open-members/web -- --name add_organization_membership` and add the CHECK constraints by hand. Check: `migrations.int.test.ts`. Put the down SQL and the demo-user cleanup statement in the PR body.

**Phase 2: Organization context and guards**

4. Add `OPEN_MEMBERS_ORG_SLUG` and `OPEN_MEMBERS_TRUST_PROXY` to `env.ts` and `.env.example`, and add `org-context.ts` with `findMemberProfile`. Check: env schema unit test, and an integration test for a missing Organization (E6).
5. Add `guards.ts`: `requireSession()` returns `SessionIdentity`, `redirectIfSignedIn()`, and `requireMember()` and `requireOperator()` return `OrgContext`. Check: `guards.int.test.ts` covers every guard row of the matrix, including E5a, E5b and the other-org Operator.

**Phase 3: Sign-in, sign-out, closed HTTP surface and shells**

6. Add `sign-in-throttle.ts` with its unit tests. Check: `sign-in-throttle.test.ts`.
7. Add `features/auth` schemas and the two hand-written actions, the sign-in form and `/sign-in`. Check: `sign-in.int.test.ts` and `sign-in-page.test.tsx`.
8. Delete `app/api/auth/[...all]/route.ts`. Check: `auth-routes.test.ts`, and `npm run build` still succeeds.
9. Add `panel-nav.ts`, the `(member)` layout, `/me`, `(operator)/operator` and `/no-membership`. Check: `panel-nav.test.ts`, `no-membership.int.test.ts` and the guard tests.

**Phase 4: Seed and archive**

10. Add `apps/web/prisma/seed.ts`, the `db:seed` script and the README's local demo setup, following the seed contract. Check: `seed.int.test.ts`.
11. Archive the Delta into `.ai/specs/capabilities/access.md`. Run `npm run check` and `npm run build`, then run manual QA M1–M10 and attach the screenshots.

**Follow-ups (need owner approval before any tracker edits):**

- Change #11's acceptance criterion 5 to _"accounts come from the demo seed"_ (Q7).
- Update #13's implementation notes: the `operator` naming and `/operator` routes (Q1), and the two-action allow-list (Q11).
- Record post-MVP Operator account provisioning under the `later` epic (#10).
- Add the Playwright smoke journey for sign-in with #21 or #25 (Q8).
- Note for #21: pad membership numbers to at least four digits (Q12).
