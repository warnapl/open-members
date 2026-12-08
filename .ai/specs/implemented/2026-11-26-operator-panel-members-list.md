# Operator panel: an Operator sees each Member's paid dues years

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” and the `/operator…` URLs, wherever they appear. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-29-application-layout.md` (2026-11-29) — sections: members-list presentation, compact-only view, presentation controls and associated scenarios only. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/2026-12-08-members-register-add-edit.md` (2026-12-08) — sections: Scope and exclusions (its out-of-scope Member detail page and „names are not links”). Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md
Extends: .ai/specs/implemented/2026-11-26-member-panel-card.md
Extends: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-card.md — sections: Proposed Solution › PR 2 › Query, the bullet on reading the profile, Allocations and `dues_rates`, in part (`getOwnCard` loads them through the shared `loadMemberDues`); Implementation Plan › Follow-ups, the "#18 and #22" line, in part (the loader is extracted by whichever of #21's PR 2 and #22 merges second, or built here first)

Status: **Approved (revision 1), 2026-11-27.** The owner approved revision 1 on 2026-11-27, with the partial supersession of the #21 spec's PR 2 query and Follow-up it proposes. The owner answered Q1–Q3 on 2026-11-26 (all "a"); the skeleton's proposed defaults P1–P8 drew no objection and are listed below. Revision 1 applies a fresh-context scope review (11 findings, all applied).
Implemented: [#64](https://github.com/warnapl/open-members/pull/64). Moved to `implemented/` on 2026-12-01.
Story: [#22](https://github.com/warnapl/open-members/issues/22) `operator-panel/members-list` · Epic [#7](https://github.com/warnapl/open-members/issues/7) · Depends on [#13](https://github.com/warnapl/open-members/issues/13) (merged) and [#20](https://github.com/warnapl/open-members/issues/20) with [#23](https://github.com/warnapl/open-members/issues/23) (merged in PRs #51 and #54)
Design authority: [product brief](../product-brief.md) (Key flow F5; R01, R06, R09; D01, D09, D33–D36; N02) · [engineering standards](../engineering-standards.md) · [#17 spec](2026-11-26-settlement-settle-transfer.md) (section 1, Decisions in play, Follow-ups) · [#21 spec](2026-11-26-member-panel-card.md) (`formatMembershipNumber`, `getOwnCard`, Follow-ups) · [#18 spec](2026-11-26-member-panel-transfer-history.md) (Follow-ups: #22 extracts the shared loading) · [#15 spec](2026-11-24-operator-panel-add-transfer.md) (section 3, the register's paging) · [F5 discovery prototype](../../prototypes/discovery/f5-members-list/revision-001/README.md) (a reference, not an accepted design, D36)

## 📝 TLDR

An Operator (for example the treasurer) will open „Członkowie” (`/operator/members`) and see every Member of the Organization, 50 per page, sorted by last name. Each Member is one row with their number, name and fully paid dues years as text, such as „Opłacone: 2021–2023, 2025”. Partly paid years go on one line with what is still due for each, „Częściowo: 2026 (brakuje 60,00 zł)” (D33, D34). There is no search, filter or export (N02). Today the Operator panel has only the Transfer register, so the treasurer answers "has X paid?" from a spreadsheet. The years come from the #17 dues ledger through a new pure core summary, so the list does no dues arithmetic of its own. A Member who opens the list is redirected to `/me`. One implementation PR, using the Settlement work already on `main`.

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                  | Source it settles                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Q1  | **50 Members per page**, the same as the Transfer register, as one named constant `MEMBERS_PAGE_SIZE`. 500 Members is 10 pages.                                                                                           | D35: _"the page size is set in the #22 spec or its implementation"_; prototype M07. Owner: _"a"_.                    |
| Q2  | **Fully paid years are shown as ranges and single years, oldest first**: „Opłacone: 2021–2023, 2025”. A gap is visible because the #17 settle form lets the Operator pick any year from the Member's start year (#17 Q4). | D34 (_"paid years shown as text, such as a range"_); prototype M02 assumed paid years never have gaps. Owner: _"a"_. |
| Q3  | **Rows are sorted by last name, then first name, then membership number**, using the same sort keys as the Settlement Member picker. The list uses database collation (E8).                                               | Prototype M01. Without search (N02, D17) the order is how a Member is found across pages. Owner: _"a"_.              |

**Proposed defaults** (skeleton; no objection, so part of this design):

| #   | Default                                                                                                                                 | Prototype |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| P1  | Columns „Nr” (`#0000`, D09), „Nazwisko i imię”, „Lata składkowe”.                                                                       | M01       |
| P2  | No fully paid year reads „Opłacone: brak”.                                                                                              | M02       |
| P3  | No paid-through column, no arrears marker and no highlighted current year: unpaid years show by their absence.                          | M03       |
| P4  | Several partly paid years share the one „Częściowo:” line, oldest first: „Częściowo: 2025 (brakuje 60,00 zł), 2026 (brakuje 20,00 zł)”. | M05       |
| P5  | Paging mirrors the register: `?page=` too high shows the last page, anything invalid shows page 1; with one page only the total.        | M07, M08  |
| P6  | Members without an account, and Operators, are listed like everyone else. Names are not links.                                          | README    |
| P7  | Empty state „W organizacji nie ma jeszcze członków.” A Member is redirected to `/me` by the existing guard, with no new notice.         | M09, M10  |
| P8  | No E2E journey: the standards' smoke journeys do not name this list; unit, integration, surface and manual tests cover it.              | —         |

## 📝 Problem and what happens today

**Problem.** _"A Member has no self-service view of their dues: they search their bank history or ask a board member, who then searches a large Excel sheet. With 200–300 Members these questions take real board time, especially during renewals."_ [INT, issue #22] The board member needs to answer "has this Member paid for this year?" without the spreadsheet.

**Today** (code at `34ee9736`):

- The Operator panel home (`(operator)/operator/page.tsx`) links to „Przelewy” and „Mój panel” only. `/operator/members` does not exist; the standards' route table reserves it.
- `listTransfers` (`features/transfers/queries.ts`) is the paging pattern to mirror: `TRANSFERS_PAGE_SIZE = 50`, one `RepeatableRead` transaction for counts and rows, a page out of range clamped, `?page=` parsed with Zod (`page-params.ts`), and a `<nav>` pager in `transfer-register.tsx`.
- PR #51 added the core dues year, Rate schedule and ledger. PR #54 added `allocations`, `dues_rates`, `member_profiles.dues_start_date`, and the Settlement actions and picker. The picker sorts names with `Intl.Collator("pl")` in `features/settlement/queries.ts`.
- The #21 spec plans `formatMembershipNumber` and `getOwnCard`. The #18 spec hands the extraction of shared dues loading for the card and list to this story.

**Outcome (future behaviour).**

- The Operator panel home gains „Członkowie”. It opens the list with the heading „Członkowie”.
- Each row: „Nr” `#0042`, „Nazwisko i imię” „Nowak Ewa”, „Lata składkowe” with „Opłacone: 2021–2023, 2025” and, below, „Częściowo: 2026 (brakuje 60,00 zł)” when a year is partly paid. With no fully paid year: „Opłacone: brak”.
- Below the table: „Strona 2 z 5”, „Członków: 240”, „Poprzednia strona” and „Następna strona”. With one page, only the total.

## 📋 Closing #22

| Criterion                                                                                                | Proven by                                                                                                                |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| An Operator sees every Member with their fully paid years; a partly paid year is not shown as paid (R06) | `dues-summary.test.ts`, `list-members.int.test.ts`, `members-list.test.tsx`, M1                                          |
| A Member opening the list or calling it directly is refused                                              | the access capability's existing page guard and enforcement test; the authorization registry entry for `listMembers`; M3 |
| No search, filter or export (N02)                                                                        | `members-list.test.tsx` (no form control; the only links are the pager); the page reads `page` only                      |
| A partly paid year is shown apart with the amount still due (D33)                                        | `dues-summary.test.ts`, `members-list.test.tsx`, `list-members.int.test.ts`                                              |
| One row per Member, years as text, no column per year (D34)                                              | `members-list.test.tsx` (three columns)                                                                                  |
| The list is paged; the page size is set (D35)                                                            | Q1; `list-members.int.test.ts` (51 Members → 2 pages), `page-params.test.ts`                                             |

## 📋 Scope and exclusions

**In scope:**

- Core: `packages/core/src/dues-summary.ts` (`summarizeDues`) with table-driven tests.
- App: the shared loader `loadMemberDues` (`src/features/dues/queries.ts`); `formatMembershipNumber` (`src/features/members/membership-number.ts`, from the #21 spec, added here if #21's PR 2 has not merged); `listMembers`, its page params and routes; `formatPaidYears`; the `MembersList` component; the page; the „Członkowie” link on the Operator panel home; the registry entry; tests; the Delta archived into `.ai/specs/capabilities/members-list.md`.

**Out of scope** (with the source):

- Search, filters, sorting options and export (N02, D17).
- A Member detail page, `/operator/members/[memberId]` (no criterion asks for it); names are not links (prototype).
- A paid-through column, an arrears or "po terminie" marker, a highlighted current year (P3; prototype M03). D34's revisit trigger (_"if Operators find the current year hard to check"_) stays with the brief.
- Contact details: email and account state (member-details spec; prototype). Members without an account are listed like everyone else.
- A notice on the redirect for a Member (prototype M09): the existing guard redirects to `/me` without one, as for every Operator page.
- An E2E journey (P8): the standards' smoke journeys do not name this list.
- The R07 rule for Rate increases (#17 spec, Q2): the amount still due follows the ledger as it is.

## 📋 Dependencies

- **Settlement dependencies are on `main`.** PR #51 supplies `rateSchedule`, `duesLedger`, `DuesYear`, `YearDues` and `MemberDues`. PR #54 supplies `allocations`, `dues_rates` and `member_profiles.dues_start_date`. Both are required to implement the list.
- **From #13 (merged):** `requireOperator()`, the enforcement test, the authorization registry and its two-Organization world.
- **From #15 (merged):** `formatMoney`; the paging pattern of `listTransfers` and `page-params.ts`.
- **Parallel: #21's PR 2.** Whichever of #21's PR 2 and this PR merges second rebases onto the other:
  - If #21 merged first: this PR moves the dues loading out of `getOwnCard` into `loadMemberDues`, with no behaviour change (its tests stay green), and reuses `formatMembershipNumber`.
  - If this PR merges first: it adds `formatMembershipNumber` exactly as the #21 spec defines it and moves the #17 picker's number formatting („Nowak Ewa (#0001)”) into it, so both callers use one function; #21 then calls `loadMemberDues` instead of reading the three tables itself (the Supersedes line above).
  - `formatCalendarDate` is not needed here; its move stays with #21.

## 📝 Applicable domain rules

1. **A dues year is a calendar year** (R01). A Member's years start with the year of their dues start date (#17 Q3).
2. **A year is paid only when its full Rate is allocated** (R06). A partly paid year is never listed under „Opłacone”.
3. **A partly paid year is shown apart, with what is still due** (D33). What is still due is the ledger's `due` for that year: the Rate minus what was allocated, never negative. An Allocation never exceeds it (R09).
4. **One row per Member, the years as text** (D34); **the list is paged** (D35, Q1).
5. **No search, filter or export** (N02).
6. **Only Operators see the list; every read runs in the Organization context** (brief, Users; standards, ownership).
7. **The membership number is shown as `#0000`**, padded to at least four digits (D09; sign-in spec Q12).
8. **Pages and queries never compute dues years; they use the core's results** (#17 spec, approved standard, applied in its PR 2).

## 📋 Role and ownership matrix

| Caller                                             | `/operator/members`                                 | `listMembers`                                    |
| -------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------ |
| Anonymous, or no member profile                    | Redirect to `/sign-in` or `/no-membership`; no data | Not reachable (page guard first)                 |
| Member of A, or Operator of B who is a Member of A | Redirect to `/me`; no data                          | Not reachable                                    |
| Operator of A                                      | Loads                                               | A's Members only, with A's Allocations and Rates |

The page and the query take no Member id and no Organization: the Organization comes from `ctx`, and the only input is `page`.

## 📝 Research

Checked from product knowledge, not re-verified on 2026-11-26:

- **CiviCRM** lists memberships with type, status (New, Current, Grace, Expired) and end date, with search and filters. **Wild Apricot** lists members with level, status and renewal date, sortable and exportable. **Odoo Membership** shows a membership state per partner (paid, invoiced, old).
- **What they get right that we keep:** one row per person, the answer at a glance, a number to quote. Both lead with an end date or status; D34 chose the years themselves, which also show a gap and a partly paid year, which a status hides.
- **Complexity we skip:** derived statuses from today's date (the #21 card made the same call, Q3), configurable columns, sorting by column, filters, search and export (N02), and a grace period (no rule for one).

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef planned fill:#f59e0b,color:#111,stroke:#b45309

    home["Operator panel home"]:::existing
    page["/operator/members page"]:::new
    guard["requireOperator()"]:::existing
    query["listMembers(ctx, page)"]:::new
    loader["loadMemberDues (shared)"]:::new
    card["getOwnCard (#21)"]:::planned
    summary["core: summarizeDues"]:::new
    ledger["core: rateSchedule, duesLedger (#17 PR 1)"]:::existing
    db[("member_profiles, allocations, dues_rates (#17 PR 2)")]:::existing
    list["MembersList"]:::new

    home -->|"Członkowie"| page --> guard --> query
    query --> loader
    card -.->|"one Member"| loader
    loader --> db
    loader --> ledger
    query --> summary --> ledger
    page --> list
```

The list adds one read-only Operator page, one query and one pure core function; it writes nothing and adds no action. The members list and the planned `getOwnCard` (#21) use the shared loader. The merge order determines whether this PR adds the loader or extracts it from the card. Nothing else changes for the #17 callers.

## 📝 Proposed Solution

### 1. Core (`packages/core/src/dues-summary.ts`, new)

```ts
export interface PaidYearRange {
  readonly from: DuesYear;
  readonly to: DuesYear; // from <= to; a single year has from === to
}
export interface DuesSummary {
  readonly paid: readonly PaidYearRange[]; // fully paid years, as maximal runs, oldest first (Q2)
  readonly partial: readonly YearDues[]; // 0 < allocated < rate, oldest first (D33)
}
/** The years the members list shows for one Member (R06, D33, D34). */
export function summarizeDues(
  member: MemberDues,
  rates: RateSchedule,
): Result<DuesSummary, DuesLedgerError>;
```

- Builds `duesLedger(member, rates)` and returns its error unchanged.
- Looks only at years that have at least one Allocation and are not before `ledger.startYear`. A year before the start (possible only if a start date is moved forward by SQL, #17 spec section 1) is ignored, as the ledger ignores it for the paid-through date.
- A year whose `yearDues(year).due` is 0 is paid; one with `allocated > 0` and `due > 0` is partial. Consecutive paid years merge into one range; a year with nothing allocated, or a partial one, breaks a run.
- Pure and in the core because which years count as paid is R06, the same rule the ledger owns, and because the #17 spec's approved standard forbids year arithmetic in pages and queries. Range merging is year arithmetic.
- Exported from `index.ts`. Additive: nothing in the #17 API changes.
- **Tests** (table-driven, named by behaviour, ≥ 90% branch coverage): nothing allocated → no ranges, no partial; 2021–2025 paid → one range; 2021–2023 and 2025 paid, 2024 empty → two ranges; 2024 partial between paid years → two ranges and one partial; two Allocations from two Transfers completing one year → paid (R06); several partial years → all of them, oldest first; a year paid in advance (after today's year) counts like any other; an Allocation before the start year → ignored; a currency mismatch → `dues.currency_mismatch`.

### 2. Shared dues loading (`src/features/dues/queries.ts`, `import "server-only"`)

```ts
/** The Organization's Rate schedule and each listed Member's dues input, from one snapshot. */
export async function loadMemberDues(
  ctx: OrgContext,
  tx: DbTransaction,
  members: readonly { id: string; duesStartDate: CalendarDate }[],
): Promise<{ rates: RateSchedule; dues: ReadonlyMap<string, MemberDues> }>;
```

- Runs inside the caller's transaction, so profiles, Allocations and Rates come from one snapshot. Export `DbTransaction` from `src/server/db.ts` using the transaction client type that Settlement currently derives locally in `save-settlement.ts`.
- Reads the Organization's `dues_rates` rows and builds `rateSchedule`; reads the Allocations `where organizationId = ctx.organizationId and memberId in (ids)`, selecting Transfer id, Member id, year, amount, currency and Rate; groups them into one `MemberDues` per listed Member (a Member with none gets an empty list).
- A `rates.*` failure throws an error whose message is the code only, as `getOwnCard` does (#21 spec): it cannot happen after the #17 migration and seed.
- The caller passes the profiles it already read, so the loader never reads a Member outside the caller's filter. `getOwnCard` passes its one profile. Callers build the ledger or summary from `dues` and `rates` with the core.
- **Tests** (`member-dues.int.test.ts`): A's Rate rows only; Allocations grouped per listed Member; a listed Member with none gets an empty list; an Allocation of an unlisted Member of A, and one of B's Member whose profile id is passed in A's call, are never returned.

### 3. Query (`src/features/members/queries.ts`, `import "server-only"`)

```ts
export const MEMBERS_PAGE_SIZE = 50; // Q1
export async function listMembers(
  ctx: OrgContext,
  request: { page: number },
): Promise<MemberListPage>;

export interface MemberListPage {
  rows: MemberListRow[];
  page: number; // after clamping
  pageCount: number; // at least 1
  total: number;
  currency: CurrencyCode; // the Rate schedule's currency, for the amounts still due
}
export interface MemberListRow {
  membershipNumber: number; // unique in the Organization; also the row key
  firstName: string;
  lastName: string;
  paidYears: { from: number; to: number }[];
  partialYears: { year: number; dueMinor: Money }[];
}
```

- One `db.$transaction(…, { isolationLevel: "RepeatableRead" })`, as `listTransfers`: count the Organization's `member_profiles`, clamp the page to `1..pageCount`, read the page with `orderBy: [lastName, firstName, membershipNumber]` (Q3), `skip` and `take`, selecting `id`, membership number, names and `duesStartDate`. Pass the internal IDs and converted calendar dates to `loadMemberDues`, then use those IDs to look up each Member's input for `summarizeDues`.
- Every Member profile of the Organization is listed, whatever its role and whether or not it has an account (P6).
- A `summarizeDues` error throws with the code only, like the loader.
- The DTO carries the number, names and the year summary only: no profile id, email, account, role, start date or Transfer. Never `"use cache"`: the list must show a Settlement on the next load.
- `page-params.ts`: `parseMembersPageParams(params)` returns `{ page }` with the register's rule (a positive integer; anything else, including a repeated parameter, means 1; a number too large becomes the largest safe one and the query clamps it). The register's `pageParam` schema moves to a shared `src/features/paging/page-param.ts`, its second caller, and both use it; the register's behaviour does not change.
- `routes.ts`: `MEMBERS_PATH = "/operator/members"` and `membersPageHref(page)`.

### 4. Formatting (`src/features/members/`, no `server-only`)

- `formatMembershipNumber(n)` (#21 spec): `42` → `#0042`, `10000` → `#10000`. If this PR adds it, the #17 picker's label („Nowak Ewa (#0001)”) moves to it in the same step.
- `formatPaidYears(ranges)`: `[]` → „brak”; `[{2021, 2025}]` → „2021–2025” (en dash); `[{2021, 2023}, {2025, 2025}]` → „2021–2023, 2025”.
- `formatPartialYears(partial, currency)`: „2025 (brakuje 60,00 zł), 2026 (brakuje 20,00 zł)” with `formatMoney`.

### 5. Page and component

- **`(operator)/operator/members/page.tsx`**, „Członkowie” (metadata title „Członkowie · Open Members”). As the register page: `<Suspense fallback={null}>` around an async component that calls `requireOperator()` first, then awaits `searchParams`, parses them and calls `listMembers`.
- **`features/members/components/members-list.tsx`**, a Server Component modelled on `transfer-register.tsx`:
  - A table in a horizontally scrollable container (`overflow-x-auto`), with a visually hidden caption „Członkowie, strona N z M”, and the columns „Nr” (`tabular-nums`), „Nazwisko i imię” („Nowak Ewa”, wraps) and „Lata składkowe”.
  - „Lata składkowe” holds „Opłacone: …” and, only when there is a partial year, a second line „Częściowo: …” in `text-attention`. The word „Częściowo” and the amount carry the meaning, so colour is never the only signal. „Opłacone: brak” uses the foreground colour: unpaid years show by their absence (P3).
  - Below the table, `<nav aria-label="Strony listy członków">` with „Strona N z M”, „Członków: N”, and „Poprzednia strona” / „Następna strona” links (`?page=n`), each left out on the first or last page. With one page, only „Członków: N” (P5).
  - Empty: „W organizacji nie ma jeszcze członków.” and no table (P7).
  - No form, input, button or link other than the pager.
- **Operator panel home** gains „Członkowie” before „Przelewy”. `panelNavItems` does not change.
- **Paging and assistive technology,** as the register: the pager links are ordinary navigations, the caption names the page, and the metadata title stays static. The prototype's focus on the heading and its live „Strona N z M.” announcement are not adopted; the register has neither, and the two Operator lists should behave alike.
- **Surface test** (`src/features/members/surface.test.ts`), with the shared helpers in `src/test-support/source-surface.ts` (moved there by #21 or #18; moved here from the Details test if neither has merged): `server-only` first in `queries.ts` and `src/features/dues/queries.ts`; no `"use cache"`; no `actions.ts`, route handler or `"use server"` in the folder; no form control in the page or component; the page reads `searchParams.page` only and has no dynamic segment; `requireOperator()` in the page.

## 📝 Data Model

No schema change and no migration. The list reads `member_profiles` (with `dues_start_date`), `allocations` and `dues_rates` from the #17 spec. Its reads use existing indexes: `member_profiles (organization_id, …)` uniques for the count and page, and `allocations (organization_id, member_id, dues_year)` for one page's Allocations. The sort by last name runs over at most 500 rows per Organization, so no new index is added; one can come with a later PR if measured (M4).

## 📝 API Contracts

No action, route handler or public API. The one new URL is `/operator/members` with an optional `?page=`, already in the standards' route table. `listMembers` is registered in the authorization registry as `src/features/members/queries.ts#listMembers`, with `run` calling it for page 1 and `expectedForA` A's page.

## 📝 UI/UX

- Polish wording: „Członkowie” (link, heading), „Nr”, „Nazwisko i imię”, „Lata składkowe”, „Opłacone: …”, „Opłacone: brak”, „Częściowo: 2026 (brakuje 60,00 zł)”, „Strona N z M”, „Członków: N”, „Poprzednia strona”, „Następna strona”, „W organizacji nie ma jeszcze członków.”
- States: list with several pages; one page (total only); empty; a page number out of range (the last page) or invalid (page 1); an unexpected failure (the error boundary).
- Works at 360 px (the table scrolls inside its container, the page never sideways) and in dark mode; tokens only (`apps/web/AGENTS.md`, UI).
- Prototype: the [F5 discovery prototype](../../prototypes/discovery/f5-members-list/revision-001/README.md) is a reference, not an accepted design (D36). This spec adopts its M01, M02 (extended by Q2), M03, M05–M07, M08 (except that an invalid `?page=` shows page 1, as the register, instead of „Nie znaleziono strony”) and M10. It does not adopt M09's notice or the heading focus and live announcement on paging, and M04's data is replaced by the demo seed and fixture Members.

## 📝 Delta

### Capability: members-list

#### ADDED Requirement: An Operator sees every Member with their paid dues years

The system SHALL list every Member of the Operator's Organization, one row each, with the membership number as `#0000`, the last and first name, and the fully paid dues years as text, sorted by last name, first name and membership number.

##### Scenario: Paid years as a range

- WHEN Ewa's start year is 2021 and 2021–2025 are each fully paid
- THEN her row reads „Opłacone: 2021–2025”

##### Scenario: A gap in the paid years

- WHEN 2021–2023 and 2025 are fully paid and nothing is allocated for 2024
- THEN the row reads „Opłacone: 2021–2023, 2025”

##### Scenario: No fully paid year

- WHEN a Member has no fully paid year
- THEN the row reads „Opłacone: brak”

##### Scenario: Members without an account, and Operators

- WHEN a Member profile has no account, or has the Operator role
- THEN it is listed like any other Member

##### Scenario: Sort order

- WHEN the Organization has Nowak Ewa (#0002), Nowak Adam (#0005), Nowak Adam (#0003) and Kowal Jan (#0001)
- THEN the rows read Kowal Jan, Nowak Adam (#0003), Nowak Adam (#0005), Nowak Ewa

#### ADDED Requirement: A partly paid year is shown apart with what is still due

Only fully paid years SHALL appear under „Opłacone”. The system SHALL show all partly paid years on one „Częściowo:” line below „Opłacone”, in ascending year order, with the amount still due for each.

##### Scenario: Partial year

- WHEN 2021–2025 are fully paid and 60,00 zł of a 120,00 zł Rate is allocated for 2026
- THEN the row reads „Opłacone: 2021–2025” and „Częściowo: 2026 (brakuje 60,00 zł)”

##### Scenario: Several partial years

- WHEN a Member still owes 60,00 zł for 2025 and 20,00 zł for 2026 after partial payments
- THEN the row includes one line „Częściowo: 2025 (brakuje 60,00 zł), 2026 (brakuje 20,00 zł)”

##### Scenario: Top-up completes the year

- WHEN a second Settlement allocates the remaining 60,00 zł for 2026
- THEN the next load reads „Opłacone: 2021–2026” and no „Częściowo” line

#### ADDED Requirement: The members list is paged

The system SHALL show 50 Members per page with the total and, when there is more than one page, the page number and links to the previous and next page.

##### Scenario: One page

- WHEN the Organization has 12 Members
- THEN all 12 rows and „Członków: 12” are shown, with no page number and no page links

##### Scenario: Second page

- WHEN the Organization has 51 Members and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the last Member in the sort order, and „Członków: 51”

##### Scenario: Page out of range

- WHEN the Operator opens `/operator/members?page=99` or `?page=abc`
- THEN the last page or the first page is shown

##### Scenario: Empty Organization

- WHEN the Organization has no Members
- THEN the page shows „W organizacji nie ma jeszcze członków.” and no table

#### ADDED Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues, and SHALL offer no search, filter or export.

##### Scenario: Member opens the list

- WHEN a Member without the Operator role opens `/operator/members`
- THEN they are redirected to `/me` and the response holds no list data

##### Scenario: Another Organization

- WHEN Organization B has a Member with the same membership number and Allocations for the same years
- THEN the Operator of A sees only A's Members, and A's years do not count B's Allocations

##### Scenario: No search, filter or export

- WHEN an Operator opens the list
- THEN it has no input, button or link other than the page links, and a query string other than `page`, such as `?q=Nowak` or `?export=csv`, changes nothing

##### Scenario: Entry point

- WHEN an Operator opens „Panel zarządu”
- THEN it offers „Członkowie”, which opens the list

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                             | What the Operator sees                                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | A Settlement commits while the list loads                                        | The snapshot shows the state before or after it, never a mix; the next load shows the new years. Nothing is cached.                                                                                                                                                                                                                   |
| E2  | A Member is added or removed (SQL or seed) between two page loads                | Rows shift by one across pages; a Member may appear on two pages or none for that pair of loads. Accepted, as in the register.                                                                                                                                                                                                        |
| E3  | No valid `dues_rates` row, or an Allocation in another currency (only via SQL)   | The error boundary. The log holds the `rates.*` or `dues.currency_mismatch` code only, never a name or amount.                                                                                                                                                                                                                        |
| E4  | An Allocation before the Member's start year (a start date moved forward by SQL) | Ignored, as the ledger ignores it for the paid-through date (#17 spec, section 1).                                                                                                                                                                                                                                                    |
| E5  | A Rate row is changed by SQL after Settlements exist                             | A year paid at the old Rate may show as partial with the difference due, as on the card and the settle form (#17 spec, E10, R07 not built).                                                                                                                                                                                           |
| E6  | Years paid ahead (after the current year)                                        | Part of the range, for example „2021–2027”; the list does not compare with today.                                                                                                                                                                                                                                                     |
| E7  | Many separate paid runs or partial years                                         | The text wraps inside the cell; nothing is cut.                                                                                                                                                                                                                                                                                       |
| E8  | Polish letters in last names (Ł, Ś, Ż)                                           | Sorted by the database's default collation, not checked yet against Polish alphabetical order (Ą, Ć, Ł, Ś, Ż may sort among or after their base letters). `list-members.int.test.ts` pins the order the database gives for a few Polish names, so a change is visible; a Polish ICU collation is a follow-up if Operators ask for it. |
| E9  | Membership number ≥ 10000, or a very long name                                   | „#10000”; the name wraps.                                                                                                                                                                                                                                                                                                             |
| E10 | 500 Members                                                                      | 10 pages; each page reads 50 profiles and their Allocations. The browser's own find covers only the current page (D35).                                                                                                                                                                                                               |

## 📝 Verification plan

**Automated:**

- Unit: `dues-summary.test.ts` (section 1); `membership-number.test.ts` (if added here, the #21 cases); `format.test.ts` for `formatPaidYears` and `formatPartialYears`; `page-params.test.ts` for `parseMembersPageParams`; `src/features/paging/page-param.test.ts` for the moved schema (the register's `page-params.test.ts` stays unchanged and green); `members/surface.test.ts`; `members-list.test.tsx` (three columns, the two lines and `text-attention`, „Opłacone: brak”, the pager with one and several pages, the empty state, no form control and no link besides the pager).
- Integration: `member-dues.int.test.ts` (section 2); `list-members.int.test.ts` (Testcontainers): every Member of A in the Q3 order, including a few Polish names (E8), none of B; a same-numbered Member of B with Allocations for the same years does not change A's row; Allocations from two Transfers completing a year; a gap and a partial year; a Member without an account and an Operator listed; 51 Members → page 2 holds the last one, `?page=99` clamps; the row's keys are exactly the DTO fields; reading, settling through `settleTransferAction` and reading again shows the new year (nothing cached).
- Authorization registry: `listMembers`. The enforcement test classifies the new page under `(operator)` with `requireOperator()`.
- If `getOwnCard` exists when this PR is built, its `member-card.int.test.ts` stays green after the loader extraction.

**Manual QA** (risk-high), on the built standalone server with the demo seed plus fixture Members, with screenshots and the tested SHA in the PR:

- **M1.** Fixture Members covering a range, a gap, a partial year, several partial years and „brak”; then settle a Transfer that completes a partial year and reload. If #21's seed has merged, Ola shows „Opłacone: 2025” and „Częściowo: 2026 (brakuje 60,00 zł)”.
- **M2.** 360 px width, dark mode, keyboard through the pager.
- **M3.** As Ewa (Member), `/operator/members` redirects to `/me`.
- **M4.** 500 fixture Members on the built server: page 1 and page 10 each respond in under 1 s on a developer machine. Above that, the PR records the time and adds the index (Data Model) before merging.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema:** none.
- **§2 Environment variables:** none.
- **§3 HTTP:** new page `/operator/members` with `?page=`, already in the standards' route table. It becomes protected on release.
- **§4 Core exports:** new only: `PaidYearRange`, `DuesSummary`, `summarizeDues`. Nothing renamed.
- **§5 Error codes:** none new.
- **§6 Tooling:** none.

## 📝 Risks & Impact Review

- **Data scoping (risk-high).** The list is the first screen showing many Members' dues. A wrong filter would show another Organization's Members or count their Allocations. Mitigations: every read filters by `ctx.organizationId`; the loader reads Allocations only for the profiles the query already selected; a two-Organization integration test with clashing membership numbers; the registry entry; composite foreign keys from the #17 migration.
- **A wrong year misinforms the board.** A Member shown as paid could get a card they have not paid for (R06's reason). The rule lives once in the core (`duesLedger`, `summarizeDues`) with ≥ 90% branch coverage; the list adds no arithmetic.
- **Paging without search (D35, N02).** Finding a Member relies on the order (Q3); the browser's find covers one page. The owner chose paging knowing this (D35). Changing the page size is one constant.
- **Two specs touch `getOwnCard`.** The loader extraction is a refactor of #21's code if #21 merges first; its tests guard it. If this PR merges first, #21 is built on the loader. Either order works (Dependencies).
- **Collation (E8).** The order follows the database's collation, which may differ from Polish alphabetical order for letters with diacritics. Low impact at club size; pinned by a test and noted for the owner.
- **Reversibility.** Code only: no migration, no write. Reverting the PR removes the page and the link.

## 📝 Decisions in play

- **Relies on:** brief Key flow F5; R01, R06, R09; D01, D09, D17, D33–D36; N02; Glossary (paid-through date: _"Operators see paid dues years in the members list"_). #17 spec section 1, its approved standards (no year arithmetic in pages and queries) and Follow-ups; #21 spec `formatMembershipNumber` and Follow-ups; #18 spec Follow-ups. Standards: Routes, Ownership, Test placement, UI.
- **Adopts from the F5 prototype** (D36: a reference): M01, M02 (with Q2's gaps), M03, M05–M07, M08 (invalid page → page 1), M10. Not adopted: M09's notice, the paging focus and announcement, M04's data.
- **Approved with this spec:** the partial supersession of the #21 spec in the header (its `getOwnCard` reads dues through `loadMemberDues`; the loader's extraction follows the merge order). The #21 spec gets a `Superseded by` line naming those parts only.
- **Supersedes nothing else.** No brief Non-goal, Business rule or Decision changes.

## 📋 Phasing

- **One PR** `feat(web): list members with their paid dues years` (#22), using the merged Settlement implementation. Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: Core.** Build on the ledger from PR #51.

1. Add `packages/core/src/dues-summary.ts` (`summarizeDues`) with its table-driven tests; export it from `index.ts`; record branch coverage (≥ 90%) in the PR. **Exit:** `npm run check`.

**Phase 2: Data.** Prerequisite: Docker.

2. Export `DbTransaction` from `src/server/db.ts`. Add `src/features/dues/queries.ts` (`loadMemberDues`) with `member-dues.int.test.ts`. If `getOwnCard` exists, switch it to the loader with no behaviour change. **Exit:** `npm run check`, `npm run test:integration` (including `member-card.int.test.ts` when present).
3. Add `formatMembershipNumber` if #21 has not, and move the #17 picker's number formatting to it; move the register's page schema to `src/features/paging/page-param.ts` with its own test, leaving the register's tests unchanged; add `src/features/members/` `queries.ts` (`listMembers`), `page-params.ts`, `routes.ts`, `format.ts`, with their unit tests and `list-members.int.test.ts`; register `listMembers`. **Exit:** `npm run check`, `npm run test:integration` (matrix and enforcement test included).

**Phase 3: Screen.**

4. Add `MembersList` with `members-list.test.tsx`, the page, `members/surface.test.ts` (moving the surface helpers if needed), and the „Członkowie” link on the Operator panel home. **Exit:** `npm run check`, `npm run build`.

**Phase 4: Archive and QA.**

5. **Archive the Delta** into `.ai/specs/capabilities/members-list.md` (new), with this spec as the source. Run `npm run check`, `npm run build`, `npm run test:integration`, then M1–M4 with screenshots and the tested SHA in the PR. **Exit:** all green, M1–M4 passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **#21:** if this PR merges first, `getOwnCard` calls `loadMemberDues` with its one profile instead of reading the three tables itself, and reuses `formatMembershipNumber` from `src/features/members/`.
- **Later (not filed):** a Polish collation for name order, if Operators ask (E8); D34's revisit trigger (the current year hard to check) stays with the brief.
