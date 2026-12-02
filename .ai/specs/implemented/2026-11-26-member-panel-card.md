# Member panel: a Member's home shows their card

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” and the `/operator` URL in the manual test steps. Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-member-panel-transfer-history.md` (2026-11-26) — sections: Dependencies › Parallel and Implementation Plan › Follow-ups, the "#18 and #22" lines, in part (#18 reads no dues and extracts nothing; #22 extracts the shared loading). Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-operator-panel-members-list.md` (2026-11-26) — sections: Proposed Solution › PR 2 › Query, the bullet on reading the profile, Allocations and `dues_rates`, in part; Implementation Plan › Follow-ups, the "#18 and #22" line, in part (`getOwnCard` loads dues through the shared `loadMemberDues`, extracted by whichever of #21 PR 2 and #22 merges second). Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-access-operator-without-membership.md` (2026-11-28) — sections: the demo seed's settled Transfer for Ola (Proposed Solution › PR 2 › Demo seed) and the Delta scenario „Operator opens the home page”. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-23-member-panel-details.md
Extends: .ai/specs/implemented/2026-11-23-access-sign-in.md
Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: Data Model › Seed and builders, one sentence ("… Ola shows an unpaid 2025"); Implementation Plan › Follow-ups, #25 line, in part ("the demo Transfers stay with #25", except Ola's one demo Transfer)
Supersedes: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md — sections: Scope and exclusions, one line, in part ("Demo seed Transfers. The demo data belongs to #25.", except Ola's one demo Transfer)

Status: **Approved (revision 1), 2026-11-26.** The owner approved revision 1 on 2026-11-26, with the demo seed change and the docs amendments it proposes. The owner answered Q1–Q3 on 2026-11-26 and allowed a demo seed change. Revision 1 applies a fresh-context scope review (11 findings, all applied).
Implemented: [#60](https://github.com/warnapl/open-members/pull/60), [#55](https://github.com/warnapl/open-members/pull/55). Moved to `implemented/` on 2026-12-01.
Story: [#21](https://github.com/warnapl/open-members/issues/21) `member-panel/card` · Epic [#6](https://github.com/warnapl/open-members/issues/6) · Depends on [#11](https://github.com/warnapl/open-members/issues/11) (merged) and [#20](https://github.com/warnapl/open-members/issues/20) with [#23](https://github.com/warnapl/open-members/issues/23) (the #17 spec's PR 1 and PR 2, approved, not built)
Design authority: [product brief](../product-brief.md) (Member panel; D08, D09; R06; Glossary, paid-through date; Later: arrears view) · [engineering standards](../engineering-standards.md) · [sign-in spec](2026-11-23-access-sign-in.md) (Q8, Q12) · [#17 spec](2026-11-26-settlement-settle-transfer.md) (section 1, Seed and builders, Follow-ups for #21) · [ADR-0001](../../../docs/adr/0001-tech-stack.md) (Playwright 1.65)

## 📝 TLDR

A Member, including an Operator on their own panel, will see a card on `/me` with their membership number as `#0042`, their first and last name, and „Składka opłacona do”: the last day of the latest fully paid dues year with no unpaid year before it, or „brak opłaconej składki” when there is none. Today `/me` shows only the heading „Mój panel”, so a Member who wants to know whether they have paid still asks the board. The story ships in two PRs (Q1). PR 1 adds Playwright, deferred here by the sign-in spec (Q8), with a CI job and the sign-in smoke journey; it can merge now. PR 2 adds the card, a demo Settlement for Ola so a seeded card shows a date, and the "member sees card" journey; it waits for the #17 spec's PR 2, which adds the ledger's tables.

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                                                                      | Source it settles                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Q1  | **One spec, two PRs.** PR 1: Playwright, its CI job and the sign-in journey, with no dependency on #17. PR 2: the card and the "member sees card" journey, after the #17 spec's PR 2 merges.                                                                                  | The skill's split check: the Playwright setup works without the card. Owner: _"a"_.                                  |
| Q2  | **With no fully paid year, the line stays: „Składka opłacona do: brak opłaconej składki”,** in the attention colour, with the words carrying the meaning.                                                                                                                     | Issue #21: _"no paid-through date is shown"_. Owner: _"a"_.                                                          |
| Q3  | **The card shows the four fields only:** no "po terminie" status, no partly paid year, no amount still due.                                                                                                                                                                   | Brief, Member panel (four fields) and Later (_"an arrears balance view"_). Owner: _"a"_.                             |
| —   | **The demo seed may change.** PR 2 gives Ola, the demo Operator, one settled demo Transfer, so a seeded card shows a date. Ewa's and Kuba's 2026 stay unpaid for #25's live demo scene. The seed design is the author's; approving this spec approves it (Decisions in play). | Owner: _"we can modify seed if needed"_. #25: _"when the Operator settles a 240 zł Transfer as 120 zł plus 120 zł"_. |

## 📝 Problem and what happens today

**Problem.** _"A Member has no self-service view of their dues. They search their bank history for transfers or ask a board member."_ With 200–300 Members _"the questions take real board time, especially during renewals."_ [INT, brief, Problems]

**Today** (code at `c67c99b9`):

- `/me` (`apps/web/src/app/(member)/me/page.tsx`) calls `requireMember()` and renders „Mój panel” only; its comment reserves the card for #21.
- `/me/details` shows email, first and last name through `getOwnDetails(ctx)`, which takes no id. `features/member-details/surface.test.ts` pins that surface statically: no params, no actions, no `"use cache"`, `server-only` first.
- `MemberProfile.membershipNumber` has `CHECK (membership_number > 0)` and no upper bound (sign-in Q12). Nothing formats it yet.
- The core has no dues ledger, and `allocations`, `dues_rates` and `member_profiles.dues_start_date` do not exist. The #17 spec specifies all of them (approved); none is built.
- There is no Playwright, no `apps/web/e2e/` and no E2E job in CI. ADR-0001 pins Playwright 1.65; the standards list "member sees card" as a smoke journey and say _"CI runs every level on every ready pull request once the level exists."_
- The demo seed (`apps/web/prisma/demo-seed.ts`) creates Ewa (`#0001`, member), Kuba (`#0002`, member) and Ola Zając (`#0003`, operator), with one password from `OPEN_MEMBERS_DEMO_PASSWORD`.

No prior-spec drift: the Details and sign-in code match their specs in the parts this story touches; the #17 work is not built yet.

## 📋 Closing #21

| Criterion                                                                                           | Proven by                                                                                                                               |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| A signed-in Member's home shows the number as `#0000`, first name, last name, „Składka opłacona do” | `member-card.test.tsx`, `member-card.int.test.ts`, `e2e/member-sees-card.spec.ts`, M1                                                   |
| The card does not show the email (D08)                                                              | `member-card.int.test.ts` (exact DTO keys), `member-card.test.tsx`, `surface.test.ts`                                                   |
| 2026 fully paid, 2027 partly paid → 31.12.2026 (R06)                                                | `member-card.int.test.ts`; E2E with Ola's seeded 2025 + part of 2026 → 31.12.2025                                                       |
| No fully paid year → no date shown                                                                  | `member-card.int.test.ts` (`paidThrough: null`), `member-card.test.tsx`, E2E with Ewa                                                   |
| Another Member's card by changing an id in the address is refused                                   | `member-card/surface.test.ts` (no params, no dynamic segment), `member-card.int.test.ts`, `member-sees-card.spec.ts` with Kuba's id, M3 |
| Sign-in spec Q8: Playwright, the CI job and `e2e/member-signs-in.spec.ts`                           | PR 1                                                                                                                                    |
| Sign-in spec Q12: pad to at least four digits, `#10000` allowed                                     | `membership-number.test.ts`                                                                                                             |

## 📋 Scope and exclusions

**In scope:**

- **PR 1:** `@playwright/test` 1.65 (ADR-0001) in `apps/web`; `playwright.config.ts`; an E2E global setup that runs the built app against its own throwaway database; `e2e/member-signs-in.spec.ts`; `npm run test:e2e`; the `e2e` CI job; the docs that list the commands.
- **PR 2:** `formatMembershipNumber`; the query `getOwnCard`; the `MemberCard` component and the `/me` page; the card's surface test; Ola's demo Settlement in the seed; the "member sees card" steps; the Delta archived into `capabilities/member-panel.md`.

**Out of scope** (with the source):

- Any arrears status, partly paid year or amount still due on the card (Q3; brief, Later).
- The Member's Transfer history (#18), the members list (#22) and the demo setup instructions and live demo scene (#25).
- The Organization's name or logo on the card, a printable or downloadable card, a QR code (not in the brief; physical cards are a non-goal, N04).
- Other E2E journeys: "Operator imports CSV and settles; member sees updated history" belongs with #16, #17 and #18.
- Making the `e2e` job a required check: branch protection is the maintainer's.
- `e2e/member-sees-details.spec.ts`. The Details spec (Q4) adds it only _"if Playwright already exists when this story is implemented"_; Details merged without it, and its integration and surface tests cover it. A later PR may add it.

## 📋 Dependencies

- **PR 1:** none. It uses the merged sign-in, Details and panel navigation.
- **PR 2, readiness gate: the #17 spec's PR 2 merged.** PR 2 imports the core API of the #17 spec, section 1 (`rateSchedule`, `duesLedger`, `CalendarDate`), and reads `allocations`, `dues_rates` and `member_profiles.dues_start_date`. If that API changes in a #17 spec revision, this spec follows in a revision approved before PR 2 merges. Issue #21 names only #20 (the core), but the date also needs the tables and the start date that #23 adds in the same PR.
- **Parallel:** #18 (history) and #22 (members list) also read a Member's dues through `duesLedger`. Whichever of #18, #21 and #22 ships second extracts the shared loading of a Member's dues (standards: _"an abstraction for the second real case"_); this story does not pre-build it.

## 📝 Applicable domain rules

1. **The paid-through date is the last day of the latest dues year, counted from the year of the dues start date, that is fully paid with no unpaid year before it** (Glossary; R06; #17 Q3). The card shows `duesLedger(...).paidThrough` and computes nothing itself (#17 spec, Follow-ups).
2. **A partly paid year never moves the date** (R06). With 2026 full and part of 2027, the card says 31.12.2026.
3. **The membership number is shown as `#0000`** (D09), padded to at least four digits with no upper bound (sign-in Q12).
4. **The email is on Details, not on the card** (D08).
5. **A Member sees only their own data; the Member panel takes no id in the URL** (brief, Users; standards, Routes and Ownership).

## 📝 Research

Checked from product knowledge, not re-verified on 2026-11-26:

- **CiviCRM** shows a contact's memberships with type, status (New, Current, Grace, Expired), start and end date. **Wild Apricot** shows a member's level, status and renewal due date on their profile. Both lead with an end date, as we do with „Składka opłacona do”.
- **What we skip:** both derive a status from the end date and today. Q3 keeps that out: a past date is shown as it is, without a label. Both also hold a membership type or level; the MVP has one Rate and no levels.
- **Join It and similar club apps** show a digital membership card with a number and a QR code for check-in. N04 rules out physical cards and events, so the card here is a summary, not a pass.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef planned fill:#f59e0b,color:#111,stroke:#b45309

    page["/me page"]:::existing
    guard["requireMember()"]:::existing
    query["getOwnCard(ctx)"]:::new
    card["MemberCard"]:::new
    core["core: rateSchedule, duesLedger (#17 PR 1)"]:::planned
    db[("member_profiles, allocations, dues_rates (#17 PR 2)")]:::planned

    page --> guard --> query
    query -->|"ctx.organizationId, ctx.memberId"| db
    query --> core
    page --> card
```

The card adds one server-only read on the Member panel home and no write, action or route. It depends on the #17 work for the ledger and its tables; nothing else changes for their other callers. PR 1 adds a test harness next to the app and changes no runtime code.

## 📝 Proposed Solution

### PR 1: Playwright and the sign-in journey

**Harness.** `apps/web/playwright.config.ts`: `testDir: "e2e"`, one Chromium project, `workers: 1`, `fullyParallel: false`, `retries: 0`, `trace: "retain-on-failure"`, an HTML report kept on failure. One worker because every test shares one seeded database and the per-email sign-in throttle; the suite is a few smoke journeys, so speed does not matter.

**`e2e/support/global-setup.ts`** runs before the tests and returns a teardown:

1. Fails with a clear message when `apps/web/.next/standalone` is missing: _"Run `npm run build` first."_
2. Starts `postgres:18.7` with Testcontainers, the same image constant as the integration tests (moved to one shared module, not copied). It never touches the shared Compose database that other agents use (root AGENTS.md).
3. Applies the committed migrations with `prisma migrate deploy`, as `tests/integration/support/global-setup.ts` does.
4. Runs the demo seed runner (`prisma/seed.ts`) against that database with `OPEN_MEMBERS_ALLOW_DEMO_SEED=1` and a password generated for this run (`randomBytes`, base64url).
5. Copies `.next/static` into the standalone tree, the launch path the earlier specs' manual QA used, and starts `node .next/standalone/apps/web/server.js` on a free port, with an explicit `DATABASE_URL`, a generated `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=http://localhost:<port>`, `OPEN_MEMBERS_ORG_SLUG=klub-gumowej-kaczki`, `HOSTNAME=localhost`. Explicit variables win over the root `.env` (standards, Configuration), so a developer's `.env` cannot leak in.
6. Waits for `/healthz` to report `"database":"ok"`, up to 30 seconds.
7. Passes the base URL and the demo password to the tests through `OPEN_MEMBERS_E2E_BASE_URL` and `OPEN_MEMBERS_E2E_DEMO_PASSWORD`, set in the setup's own process, which the test workers inherit. These are read only by the harness, never by the app, and are not in `.env.example`.
8. After seeding, it reads Kuba's profile id by membership number 2 and passes it as `OPEN_MEMBERS_E2E_OTHER_MEMBER_ID`, so the id-in-the-address checks use a real other Member's id.
9. The teardown stops the server and the container. The server's output goes to `test-results/e2e-server.log`, never to the console, so nothing is printed from it on a green run.

A small `e2e/support/fixtures.ts` extends Playwright's `test` with `baseURL` from the environment and a `signIn(page, email)` helper that fills the sign-in form like a user.

**`e2e/member-signs-in.spec.ts`** (the journey the issue lists):

- Anonymous `/me` and `/operator` redirect to `/sign-in`.
- `/sign-in` has no sign-up control: no link or button whose name matches „rejestr|załóż konto|zarejestruj”, and no route `/sign-up` (404).
- Ewa signs in and lands on `/me`; the navigation has „Mój panel” and „Moje dane” and no „Panel zarządu”; `/operator` sends her back to `/me`.
- Ola (Operator) signs in; „Panel zarządu” opens `/operator`.
- „Wyloguj” ends the session: `/me` then redirects to `/sign-in`.

**Scripts.** `apps/web`: `"test:e2e": "playwright test"`; root: `"test:e2e": "npm run test:e2e -w @open-members/web"`. `npm run check` stays Docker-free and does not run E2E. `apps/web/tsconfig.json` and the ESLint config cover `e2e/` and `playwright.config.ts`; Vitest's `include` patterns already exclude `e2e/**/*.spec.ts`. `test-results/` and `playwright-report/` are git-ignored.

**CI job `e2e`** in `.github/workflows/ci.yml`, with the same `needs: changes` and `if:` as `integration`, so it runs on every ready PR that is not docs-only, and `timeout-minutes: 20`:

```yaml
- run: npm ci
- run: npx playwright install --with-deps chromium
- run: npm run build
- run: npm run test:e2e
- uses: actions/upload-artifact@<sha> # pinned to a full commit SHA, version in a comment
  if: failure()
  with: { name: e2e-report, path: "apps/web/playwright-report\napps/web/test-results" }
```

The browser download is a CI build step from Playwright's CDN, not a runtime call (standards, Security). Reports and traces hold the fictional demo data and the run's throwaway password only (principle 5).

**Docs.** Root `AGENTS.md`, "Checks and done": `npm run test:e2e` (needs Docker and `npm run build`) passes when a change touches a page or a journey the E2E tests cover. Standards, Commands: one row for `npm run test:e2e`. README, Local development: one line on installing Chromium once with `npx playwright install chromium`.

### PR 2: The card

**Formatting** (`src/features/members/membership-number.ts`, no `server-only`):

```ts
/** `42` → `#0042`, `10000` → `#10000` (D09; sign-in spec Q12). */
export function formatMembershipNumber(membershipNumber: number): string;
```

It throws for a value that is not a positive safe integer; the database's `CHECK` makes that a programming error. If the #17 spec's PR 2 has already formatted the number for its picker label („Nowak Ewa (#0001)”), this PR moves that code here and both use it.

**Query** (`src/features/member-card/queries.ts`, `import "server-only"` first):

```ts
export interface OwnCard {
  membershipNumber: number;
  firstName: string;
  lastName: string;
  paidThrough: CalendarDate | null; // null: no dues year fully paid from the start year
}
export async function getOwnCard(ctx: OrgContext): Promise<OwnCard | null>;
```

- Takes only the guard's context, never an id. One `RepeatableRead` read transaction, as `listTransfers` uses, so the profile, the Allocations and the Rates come from one snapshot:
  - the profile by `organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId` (the Details query's defence in depth), selecting the number, names and `duesStartDate`;
  - this Member's Allocations by `organizationId` and `memberId`, selecting year, amount, currency, Rate and Transfer id;
  - the Organization's `dues_rates` rows.
- Builds `rateSchedule(steps)` and `duesLedger({ memberId, organizationId, duesStartDate, allocations }, schedule)`, and returns `paidThrough`. It does no year arithmetic of its own (#17 spec, Follow-ups and proposed standard).
- Returns `null` when the profile was unlinked or deleted between the guard and the query; the page then calls `notFound()`, as Details does.
- A `rates.*` or `dues.currency_mismatch` failure cannot happen after the #17 migration and seed. If it does, the query throws an error whose message is the code only, the page shows the error boundary, and the log holds the code and no amount.
- The DTO carries exactly the four fields: no email, account, amount or Transfer. Never `"use cache"`: this is personal data, and the card must show a Settlement on the next load.

**Component** (`src/features/member-card/components/member-card.tsx`, a Server Component):

A bordered block (`rounded-lg border border-border p-6`) labelled „Karta członkowska”, holding a description list, so screen readers read each value with its label:

| `dt` (muted)          | `dd`                                                                                                                                                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| „Numer członkowski”   | `#0042`, the largest text on the card (`text-3xl font-semibold tabular-nums`)                                                                                                                                                                                              |
| „Imię i nazwisko”     | „Ewa Nowak”, `wrap-anywhere`                                                                                                                                                                                                                                               |
| „Składka opłacona do” | `31.12.2026` with `formatCalendarDate` (moved from `features/transfers/format.ts` to `src/features/dates/format.ts`, its second caller, so the card does not import the transfers feature), in the foreground colour; or „brak opłaconej składki” in `text-attention` (Q2) |

- A known date uses no status colour. Without a status (Q3), green would tell a Member whose date passed long ago that all is well.
- No form, input, button, link or editable element (the Details rule, D08's read-only profile).
- Tokens only; works at 360 px and in dark mode (`apps/web/AGENTS.md`, UI).

**Page** (`(member)/me/page.tsx`): the heading „Mój panel” moves outside `<Suspense>`, as on Details, with the fallback „Wczytywanie…”. Inside: `requireMember()`, `getOwnCard(ctx)`, `null` → `notFound()`, then `<MemberCard>`. No `params` or `searchParams`.

**Surface test** (`src/features/member-card/surface.test.ts`): the Details tripwires applied to the card's feature folder and `/me`: no form controls in the page or component, no `actions.ts`, route handler or `"use server"`, no `"use cache"`, `server-only` first in the query, no `params`/`searchParams` and no dynamic or catch-all segment under `(member)/me`, `requireMember()` in the page. The shared AST helpers move from the Details test to `src/test-support/source-surface.ts` rather than being copied (the second real case).

**Demo seed** (`prisma/demo-seed.ts`), after the #17 seed's Rate row and start dates:

- Ola (`#0003`, start date in 2025) gets one Transfer: date `2026-01-20`, 180,00 zł, Sender „OLA ZAJĄC”, title „Składka 2025 i część 2026”, settled as 120,00 zł for 2025 and 60,00 zł for 2026. The Allocations come from the core's `settleTransfer`, so the seed cannot write what the app would refuse, and they carry their `rate_minor`. Ola's card then shows 31.12.2025 with 2026 partly paid, the R06 case of this story.
- Ewa's and Kuba's dues stay untouched, so #25's live demo scene (240 zł as 120 zł + 120 zł for 2026) still settles.
- **Identity and reruns.** The seed looks for a Transfer of the demo Organization with that exact title and Sender. If it exists, it is counted as already present and nothing changes, as with the seed's other rows. Otherwise the Transfer and its Allocations are inserted in one transaction.
- **An existing demo database** whose Ola already has 2025 Allocations, or whose backfilled start date is in 2026: `settleTransfer` refuses, the seed inserts nothing for this Transfer, prints `seed.demo_settlement_skipped` with the error codes only, and still exits 0. The rest of the seed is unaffected.

**E2E.** A new `e2e/member-sees-card.spec.ts`. The issue says to extend the sign-in file; the standards name E2E files by journey (`<journey>.spec.ts`) and list "member sees card" as its own journey, so it gets its own file and reuses the `signIn` fixture.

- Ewa's card: „#0001”, „Ewa Nowak”, and „brak opłaconej składki” as the value of „Składka opłacona do”; the page does not contain her email.
- `/me?memberId=<Kuba's id>` shows Ewa's own card; `/me/<Kuba's id>` is a 404 and does not contain „Kuba”.
- Ola's card: „#0003”, „Ola Zając”, „31.12.2025”.

## 📝 Data Model

No schema change. PR 2 reads the `allocations`, `dues_rates` and `member_profiles.dues_start_date` that the #17 spec adds, and its seed inserts one `transfers` row and two `allocations` rows in the demo Organization only.

## 📝 Delta

Applies with PR 2. PR 1 changes no runtime behaviour: it adds tests, a CI job and docs.

### Capability: member-panel

#### ADDED Requirement: Home shows the Member's own card

The system SHALL show on `/me` a card with the signed-in Member's membership number, first name, last name and „Składka opłacona do”.

##### Scenario: Member opens the home page

- WHEN Ewa, a signed-in Member with membership number 1, opens `/me`
- THEN the card shows „#0001”, „Ewa Nowak” and „Składka opłacona do”, and no other Member's data

##### Scenario: Operator opens the home page

- WHEN Ola, a signed-in Operator, opens `/me`
- THEN the card shows Ola's own number, name and paid-through date

#### ADDED Requirement: The membership number has at least four digits

The system SHALL show the membership number as `#` followed by the number padded with zeros to at least four digits.

##### Scenario: Small number

- WHEN a Member's membership number is 42
- THEN the card shows „#0042”

##### Scenario: Number above 9999

- WHEN a Member's membership number is 10000
- THEN the card shows „#10000”

#### ADDED Requirement: The card's paid-through date follows the dues ledger

The system SHALL show the Member's paid-through date as `DD.MM.YYYY`, and „brak opłaconej składki” when no dues year is fully paid from the Member's start year.

##### Scenario: Next year partly paid

- WHEN a Member whose dues start in 2026 has 2026 fully paid and part of 2027
- THEN the card's „Składka opłacona do” value is „31.12.2026”

##### Scenario: No year fully paid

- WHEN no dues year of a Member is fully paid
- THEN the card's „Składka opłacona do” value is „brak opłaconej składki”, with no date

##### Scenario: Start year unpaid

- WHEN a Member's start year is partly paid and the following year is fully paid
- THEN the card's „Składka opłacona do” value is „brak opłaconej składki”

##### Scenario: A new Settlement

- WHEN an Operator settles a Transfer that completes the Member's next dues year
- THEN the Member's card shows the new date the next time `/me` loads

#### ADDED Requirement: The card never shows the email

The system SHALL keep the Member's email off the card; it is shown on Details only.

##### Scenario: Card without email

- WHEN Ewa opens `/me`
- THEN the page does not contain her email

#### ADDED Requirement: The card never shows another Member's data

The system SHALL return only the caller's own card, whatever the request's path, query or body says.

##### Scenario: Member id in the query string

- WHEN Ewa opens `/me?memberId=<Kuba's profile id>`
- THEN the card shows Ewa's own data

##### Scenario: Member id in the path

- WHEN Ewa opens `/me/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's data

##### Scenario: Direct call

- WHEN any client tries to read a card other than by loading `/me`
- THEN no Server Action or route handler exists for it, and no Member's data is returned

## 📝 UI/UX

- Polish wording: „Karta członkowska” (the card's label), „Numer członkowski”, „Imię i nazwisko”, „Składka opłacona do”, „brak opłaconej składki”. „Mój panel” stays the page heading and the navigation label.
- States: loading („Wczytywanie…”, no personal data); with a date; without a date (attention colour plus the words); profile gone (`notFound()`); an unexpected failure (the error boundary).
- A past date is shown as it is (Q3).
- There is no prototype for the Member panel. The F1, F3 and F5 discovery prototypes do not cover it.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                           | What the user sees                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | The profile is unlinked or deleted between the guard and the query             | The not-found page, as on Details.                                                                                                                                          |
| E2  | No valid `dues_rates` row, or an Allocation in another currency (only via SQL) | The error boundary. The log holds the `rates.*` or `dues.currency_mismatch` code only.                                                                                      |
| E3  | Membership number ≥ 10000, or a very long name                                 | „#10000”; the name wraps, never cut.                                                                                                                                        |
| E4  | A Settlement commits while `/me` loads                                         | The snapshot shows the state before or after it, never a mix; the next load shows the new date. Nothing is cached.                                                          |
| E5  | A start date moved forward by SQL leaves an Allocation before the start year   | The ledger ignores it for the date (#17 spec, section 1); the card follows the ledger.                                                                                      |
| E6  | The paid-through date is long past                                             | The date, without a status (Q3).                                                                                                                                            |
| E7  | `/me` with any query string, or any sub-path that is not `/me/details`         | Own card, or 404.                                                                                                                                                           |
| E8  | E2E run without Docker or without `npm run build`                              | `test:e2e` fails before any test with the Testcontainers message or „Run `npm run build` first.”                                                                            |
| E9  | E2E port already taken                                                         | The setup asks the OS for a free port. If another process takes it before the server starts, the setup tries a new port, up to three times, then fails with the server log. |
| E10 | The seed's demo Settlement is refused on an existing database                  | `seed.demo_settlement_skipped` with codes only; the seed still succeeds.                                                                                                    |

## 📝 Verification plan

**Automated:**

- Unit: `membership-number.test.ts` (1, 42, 9999, 10000; 0, −1, 1.5 and an unsafe integer throw); `member-card.test.tsx` (the four labels and values, the date format, „brak opłaconej składki” with `text-attention`, no email, no form control, button or link); `member-card/surface.test.ts`.
- Integration (`member-card.int.test.ts`, Testcontainers): 2026 full and part of 2027 → `2026-12-31`; nothing fully paid → `null`; start year partly paid and the next full → `null`; two Transfers completing one year; reading the card, settling a Transfer that completes the next year through `settleTransferAction` as the Operator, and reading it again gives the new date (nothing cached); Allocations of another Member of A and of a Member of B with the same membership number do not count; an unlinked profile → `null`; the result's keys are exactly the four fields. `seed.int.test.ts`: Ola's Transfer and two Allocations exist once after two runs; Ewa and Kuba have none; the refused path inserts nothing and reports the skip.
- E2E (`npm run test:e2e`): PR 1's `member-signs-in.spec.ts`; PR 2's `member-sees-card.spec.ts`.

**Manual QA** on PR 2 (risk-high), on the built standalone server with the demo seed, with screenshots and the tested SHA in the PR:

- **M1.** Ewa's card at desktop width and at 360 px, in light and dark mode.
- **M2.** Ola's card with 31.12.2025; Ola's „Panel zarządu” still works.
- **M3.** `/me/<Kuba's id>` gives 404; `/me?memberId=<Kuba's id>` shows Ewa's card.
- **M4.** Keyboard and a screen reader read each value with its label.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema:** none.
- **§2 Environment variables:** none. `OPEN_MEMBERS_E2E_*` are set by the test harness for its own tests and never read by the app.
- **§3 HTTP:** `/me` keeps its URL; its content grows. No new route.
- **§4 Core exports:** none.
- **§5 Error codes:** none new. The seed's `seed.demo_settlement_skipped` is a log line of a development tool, not a returned code.
- **§6 Tooling:** new `npm run test:e2e` (root and `apps/web`), a new CI job `e2e`, and the demo seed's new Transfer for Ola, which is added to an existing demo database only when it fits.

## 📝 Risks & Impact Review

- **Data scoping (risk-high).** The card is the first Member-facing view of dues. A wrong filter would show another Member's date. Mitigations: the query takes only `ctx`, filters by Organization, Member and account; an integration test with a same-numbered Member in another Organization; the static surface test; E2E and M3.
- **A wrong date misinforms a Member.** The date comes only from the core ledger, tested at ≥ 90% branch coverage by #20; the card adds no arithmetic.
- **CI time and flakiness.** The `e2e` job adds a build, a Chromium install and a container, about 4–6 minutes in parallel with the other jobs. `retries: 0` keeps a flaky test visible instead of hidden; traces are kept on failure.
- **A browser download in CI** from Playwright's CDN. A build-time dependency, like npm; no runtime third-party call.
- **The demo seed gains a settled Transfer** for the Operator. It changes the #17 spec's seed (Ola's 2025 was unpaid there) and makes one exception to _"the demo Transfers stay with #25"_ (#15 and #17 specs), and puts one settled row in the demo register. #25 still owns every other demo Transfer and settles Ewa and Kuba live. Approving this spec approves the change; the #15 and #17 specs get a `Superseded by` line naming those parts only.
- **PR 2 waits on #17's PR 2.** PR 1 does not, so E2E exists before the card does.
- **Reversibility.** Code, tests and seed data only. Reverting PR 2 restores the bare `/me`; the seeded Transfer stays in existing demo databases and can be deleted with #19.

## 📝 Decisions in play

- **Relies on:** brief Member panel, D08, D09, R06, Glossary (paid-through date), Later (arrears view), N04; sign-in spec Q8, Q12; #17 spec section 1 and Follow-ups; ADR-0001 (Playwright 1.65); standards: Routes (no id in the Member panel), Ownership, Test placement (E2E smoke journeys), UI.
- **Approved with this spec, applied in PR 1:** root `AGENTS.md` "Checks and done" and the standards' Commands table list `npm run test:e2e`.
- **Approved with this spec, applied in PR 2:** the demo seed's Settlement for Ola. It supersedes the #17 spec's sentence _"Ola shows an unpaid 2025"_, and in part the #17 Follow-up _"the demo Transfers stay with #25"_ and the #15 exclusion _"Demo seed Transfers. The demo data belongs to #25."_: one demo Transfer for Ola comes with #21; every other stays with #25.
- **Supersedes nothing else.** No brief Non-goal, Business rule or Decision changes.

## 📋 Phasing

- **PR 1** `test(web): add playwright and the sign-in smoke journey` (#21, sign-in Q8). No prerequisite.
- **PR 2** `feat(web): show the member card on the member panel home` (#21), after the #17 spec's PR 2 merges.

Each step leaves `npm run check` green.

## 📋 Implementation Plan

**PR 1, Phase 1: Playwright harness.** Prerequisite: Docker.

1. Add `@playwright/test` 1.65.x (exact) to `apps/web`, `playwright.config.ts`, `e2e/support/global-setup.ts`, `e2e/support/fixtures.ts`, the shared Postgres image constant, the `test:e2e` scripts, the tsconfig, ESLint and `.gitignore` entries, and a first test that loads `/sign-in`. **Exit:** `npm run check`; `npm run build && npm run test:e2e` green.
2. Add `e2e/member-signs-in.spec.ts` with the sign-in journey. **Exit:** `npm run test:e2e` green twice in a row (no state carried between runs).
3. Add the `e2e` CI job with the failure artefact, and the docs lines in `AGENTS.md`, the standards and the README. **Exit:** the job is green on the ready PR.

**PR 2, Phase 2: The card.** Prerequisite: the #17 spec's PR 2 merged.

4. Add `formatMembershipNumber` with its unit tests (move the picker's formatting here if #17 has one). **Exit:** `npm run check`.
5. Add `getOwnCard` and `member-card.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.
6. Move `formatCalendarDate` to `src/features/dates/format.ts` (transfers import it from there, no behaviour change). Add `MemberCard`, the `/me` page change, `member-card.test.tsx` and the card's surface test, with the shared surface helpers moved out of the Details test. **Exit:** `npm run check`, `npm run build`.
7. Add Ola's demo Settlement to the seed and extend `seed.int.test.ts`. **Exit:** `npm run test:integration`.
8. Add `e2e/member-sees-card.spec.ts`. **Exit:** `npm run build && npm run test:e2e`.

**Phase 3: Archive and QA.**

9. **Archive the Delta** into `.ai/specs/capabilities/member-panel.md`, with this spec as the source. Run `npm run check`, `npm run build`, `npm run test:integration`, `npm run test:e2e`, then M1–M4 with screenshots and the tested SHA in the PR. **Exit:** all green, M1–M4 passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **#18 and #22:** the second of #18, #21 and #22 to ship extracts the shared loading of a Member's dues (profile start date, Allocations, Rates → `duesLedger`) from `getOwnCard`.
- **#25:** the demo starts with Ola paid through 31.12.2025 and partly paid for 2026; Ewa and Kuba are unpaid for the live scene. The setup instructions mention `npm run test:e2e` as a check, not as part of self-hosting.
