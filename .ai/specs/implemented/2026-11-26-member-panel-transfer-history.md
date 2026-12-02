# Member panel: a Member sees their own Transfer history

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md` (2026-11-27) — sections: the wording of the note above the list and of the empty state (P4). Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” in the navigation. Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-28-demo-self-host.md` (2026-11-28) — sections: Resolved decisions › Q4 and the E2E journey `e2e/member-sees-history.spec.ts` (now the imported demo scene). Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/implemented/2026-11-29-application-layout.md` (2026-11-29) — sections: shared panel navigation only. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-23-member-panel-details.md
Extends: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md
Extends: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md
Supersedes: .ai/specs/implemented/2026-11-26-member-panel-card.md — sections: Dependencies › Parallel and Implementation Plan › Follow-ups, the "#18 and #22" lines, in part (#18 reads no dues, so it never extracts the shared loading of a Member's dues; #22 does)
Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: Dependencies › Downstream and Implementation Plan › Follow-ups, the "#18, #21, #22" line, in part (#18 reads Allocations only, not `dues_rates`, the start date or the ledger)

Status: **Approved (revision 1), 2026-11-26.** The owner approved revision 1 on 2026-11-26, with the partial supersession of the #21 spec's Follow-up it proposes. The owner answered Q1–Q4 on 2026-11-26 (all "a"); the skeleton's defaults P1–P7 drew no objection. Revision 1 applies a fresh-context scope review (10 findings, all applied).
Implemented: [#63](https://github.com/warnapl/open-members/pull/63). Moved to `implemented/` on 2026-12-01.
Story: [#18](https://github.com/warnapl/open-members/issues/18) `member-panel/transfer-history` · Epic [#6](https://github.com/warnapl/open-members/issues/6) · Depends on [#17](https://github.com/warnapl/open-members/issues/17) (the #17 spec's PR 2, approved, not built) and, for the E2E journey, the #21 spec's PR 1 (approved, not built)
Design authority: [product brief](../product-brief.md) (Member panel; R02, R03, R06; Demo scenario; Later: arrears view) · [engineering standards](../engineering-standards.md) (Routes: `/me/payments`; Test placement: "member sees updated history") · [#15 spec](2026-11-24-operator-panel-add-transfer.md) (Q9, AC4 stage 2; Follow-ups: `formatMoney`) · [#17 spec](2026-11-26-settlement-settle-transfer.md) (Data Model, Follow-ups) · [#19 spec](2026-11-26-operator-panel-edit-transfer.md) (hard delete) · [#21 spec](2026-11-26-member-panel-card.md) (Q3, Playwright, surface helpers) · [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md)

## 📝 TLDR

A Member, including an Operator on their own panel, will open „Historia wpłat” (`/me/payments`) and see each Transfer an Operator has settled for them: its date, the amount allocated to them, and that amount per dues year. With 240 zł settled as 120 zł for Ewa and 120 zł for Kuba, Ewa sees 120 zł and nothing of Kuba's; the Sender and title are not shown, because they can name another person or the whole amount. Today the Member panel has only the home page and Details, so a Member who wants to know what the club has recorded searches their bank history or asks the board. The page reads the `allocations` table that the #17 spec adds and adds no table, write or dues rule; an unsettled or deleted Transfer has no Allocations, so it never shows.

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                                                                                         | Source it settles                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **One row per Transfer:** its date, the Member's own total, and the dues years it covers with the amount per year (Ola's 180 zł: „2025 – 120,00 zł”, „2026 – 60,00 zł”).                                                                                                                         | Brief: _"Transfer history: the Member's own Transfers"_; the Member compares it with their bank statement. Owner: _"a"_.                                                                    |
| Q2  | **Neither the Sender nor the title is shown.** The row holds the date, the years and the Member's own amounts only.                                                                                                                                                                              | Issue #18: _"she sees 120 zł, not 240 zł and not Kuba's share"_; brief: _"A Member cannot see other Members"_. A title such as „Składka Ewa i Kuba, 240 zł” would break both. Owner: _"a"_. |
| Q3  | **No year status:** no „część składki” mark and no amount still due. A partly covered year shows its amount like any other.                                                                                                                                                                      | #21 spec Q3 (the card shows four fields only); brief, Later: _"an arrears balance view"_. The card's „Składka opłacona do” carries R06. Owner: _"a"_.                                       |
| Q4  | **One E2E journey, `e2e/member-sees-history.spec.ts`:** an Operator settles a shared Transfer by hand, then each Member sees only their own part. The CSV-import step of the standards' journey _"Operator imports CSV and settles; member sees updated history"_ is added by #16 when it ships. | Standards, Test placement. Needs #21's PR 1 (Playwright). Owner: _"a"_.                                                                                                                     |

The skeleton's defaults, unchanged unless noted: **P1** route `/me/payments`, navigation and heading „Historia wpłat” between „Mój panel” and „Moje dane”; **P2** newest first, _refined: in the register's order (Transfer date, then when it was entered, then id, each descending), so both lists agree_; **P3** no paging; **P4** the empty state explains that a Transfer appears once the board settles it; **P5** `formatMoney` in each Allocation's own currency; **P6** no dues rule is called; **P7** no schema change, Server Action or route handler.

## 📝 Problem and what happens today

**Problem.** _"A Member has no self-service view of their dues. They search their bank history for transfers or ask a board member."_ With 200–300 Members _"the questions take real board time, especially during renewals."_ [INT, brief, Problems] The brief's Member panel has three parts; the third is _"Transfer history: the Member's own Transfers"_, and _"for a Transfer shared with others, the Member sees only the amount allocated to their own dues"_ [PB]. The demo's main scene ends with it: _"After Settlement, Ewa and Kuba each see only their own 120 zł in their Transfer history."_ [PB]

**Today** (code at `de0532b1`):

- The Member panel has `/me` („Mój panel”, a heading only; the card comes with #21) and `/me/details` (email, first and last name through `getOwnDetails(ctx)`, which takes no id). `panelNavItems(role)` (`src/features/auth/panel-nav.ts`) returns „Mój panel” and „Moje dane”, then „Panel zarządu” for Operators; `panel-nav.test.ts` pins the exact list.
- `features/member-details/surface.test.ts` pins the Details surface statically: no params, no actions, no `"use cache"`, `server-only` first. The #21 spec moves its helpers to `src/test-support/source-surface.ts`.
- There are no Allocations: `allocations`, `dues_rates` and `member_profiles.dues_start_date` are specified by the approved #17 spec and not built. #19 (approved, not built) hard-deletes a settled Transfer with its Allocations.
- `formatMoney(amount, currency)` (`src/features/money/format.ts`) and `formatCalendarDate` (`src/features/transfers/format.ts`; #21 moves it to `src/features/dates/format.ts`) exist.
- Playwright does not exist yet; #21's PR 1 adds it.

No prior-spec drift: the Details code matches its spec in the parts this story touches; the #17, #19 and #21 work is not built.

## 📋 Closing #18

| Criterion                                                                               | Proven by                                                                                                                              |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 240 zł as 120 zł for Ewa and 120 zł for Kuba → Ewa sees 120 zł, not 240 zł, not Kuba's  | `member-payments.int.test.ts` (exact DTO), `payment-history.test.tsx`, `e2e/member-sees-history.spec.ts`, M1                           |
| An unsettled Transfer appears in no Member's history                                    | `member-payments.int.test.ts`                                                                                                          |
| A saved Settlement shows on the Member's next load                                      | `member-payments.int.test.ts` (read, settle through `settleTransferAction`, read again), E2E                                           |
| Another Member's history requested directly is refused                                  | `member-payments/surface.test.ts` (no id, no action, no dynamic segment), `member-payments.int.test.ts`, E2E (`/me/payments/<id>`), M3 |
| #15 AC4 stage 2: before the Settlement no history shows it; after, own Allocations only | `member-payments.int.test.ts` (both Members read before and after)                                                                     |
| A deleted settled Transfer (#19) no longer shows                                        | `member-payments.int.test.ts` (the Allocations and Transfer removed as #19 removes them)                                               |
| Q2: neither the Sender nor the title is shown                                           | `member-payments/surface.test.ts` (the query's Transfer select), `e2e/member-sees-history.spec.ts`                                     |
| #15 handoff: `formatMoney` in the Allocation's own currency                             | `payment-history.test.tsx`                                                                                                             |

## 📋 Scope and exclusions

**In scope:** the query `getOwnPayments`; the `PaymentHistory` component and the `/me/payments` page; „Historia wpłat” in the panel navigation; the history's surface test; `member-payments.int.test.ts`; `e2e/member-sees-history.spec.ts`; the Delta archived into `capabilities/member-panel.md`.

**Out of scope** (with the source):

- The Sender and title (Q2); a year's status, a partly paid mark or an amount still due (Q3; brief, Later). The paid-through date is the card's (#21).
- Unsettled Transfers that may be the Member's: a Transfer is matched to Members only by its Settlement (R02: _"the title is only a hint"_).
- Paging, filters, search, export, receipts or a printable statement (P3; N02 rules out search, filters and export).
- Bank details for paying (brief, Later).
- Telling a Member that a Settlement was saved or deleted (#19 P7).
- The CSV-import step of the standards' E2E journey: #16 (Q4).
- Demo data: the #21 spec seeds Ola's settled Transfer; Ewa and Kuba stay unsettled for #25's live scene.

## 📋 Dependencies

- **Readiness gate: the #17 spec's PR 2 merged.** The query reads `allocations` and joins `transfers`; the integration tests settle through `settleTransferAction` and build rows with `tests/integration/builders/allocations.ts`. If the `allocations` columns change in a #17 spec revision, this spec follows in a revision approved before this PR merges.
- **E2E gate: the #21 spec's PR 1 merged** (Playwright, `e2e/support/fixtures.ts` with `signIn`, `OPEN_MEMBERS_E2E_OTHER_MEMBER_ID`). Its journey uses #17's settle screen.
- **Parallel:** #21's PR 2 also changes `/me`, moves `formatCalendarDate` and the surface helpers. Whichever of #18 and #21 ships second uses what the first moved; neither changes the other's behaviour. #19 deletes Allocations; this page shows the result on its next load with no work in either story.
- **Not a dues reader** (P6): this story loads no Rates, no start date and no ledger, so it has nothing to share with `getOwnCard`. It supersedes, in part, #21's Parallel dependency and Follow-up (_"#18 (history) and #22 (members list) also read a Member's dues through `duesLedger`"_; _"the second of #18, #21 and #22 to ship extracts the shared loading of a Member's dues"_): #22, the other dues reader, extracts it. It also supersedes, in part, #17's Downstream line and Follow-up that group #18 with the ledger readers.

## 📝 Applicable domain rules

1. **A Member sees only their own data; the Member panel takes no id in the URL** (brief, Users; standards, Routes and Ownership).
2. **For a shared Transfer the Member sees only the amount allocated to them** (brief, Member panel; R02).
3. **A Transfer is unsettled until its Settlement is saved, and a Settlement is whole or nothing** (Glossary; R03, R08). So a Transfer is in a Member's history exactly when it has at least one Allocation to that Member, and its Allocations to them all appear at once.
4. **A Member's history updates when the Settlement is saved** (brief, Operator panel). Nothing is cached.
5. **A settled Transfer is not corrected, only deleted, with its Allocations** (D03; #19). A deletion removes it from the history.
6. **Amounts are minor units with their currency; different currencies are never summed** (ADR-0004). All Allocations of one Transfer are in its currency (#17), so a per-Transfer total is one currency.

## 📝 Research

From product knowledge, not re-verified: **CiviCRM** (contributions with "soft credits" to the person paid for) and **Wild Apricot** ("Invoices and payments") list a member's payments by date and amount with what each settled, the shape of Q1. We skip their status, payer, method and receipts: only settled Transfers are listed, the payer is hidden (Q2), and receipts and export are out (N02).

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef changed fill:#f59e0b,color:#111,stroke:#b45309
    classDef planned fill:#d1d5db,color:#111,stroke:#6b7280,stroke-dasharray: 4 3

    nav["panelNavItems"]:::changed
    page["/me/payments page"]:::new
    guard["requireMember()"]:::existing
    query["getOwnPayments(ctx)"]:::new
    view["PaymentHistory"]:::new
    db[("allocations, transfers, member_profiles (#17 PR 2)")]:::planned

    nav -->|"Historia wpłat"| page
    page --> guard --> query
    query -->|"ctx.organizationId, ctx.memberId, ctx.userId"| db
    page --> view
```

One server-only read on a new Member-panel page, and one new navigation link. No write, action, route handler or core change; the Operator panel, the settle flow and the card are unaffected.

## 📝 Proposed Solution

### Query (`src/features/member-payments/queries.ts`, `import "server-only"` first)

```ts
export interface OwnPayment {
  transferDate: CalendarDate; // the Transfer's bank date (P2)
  currency: CurrencyCode; // the Transfer's, shared by its Allocations
  total: Money; // the sum of this Member's Allocations of this Transfer
  years: { year: number; amount: Money }[]; // this Member's Allocations of this Transfer, oldest year first
}
export async function getOwnPayments(ctx: OrgContext): Promise<OwnPayment[] | null>;
```

- Takes only the guard's context, never an id. One `RepeatableRead` read transaction, as `listTransfers` uses, so the profile check and the Allocations come from one snapshot:
  - the profile by `organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId` (the Details query's defence in depth); none → `null`, and the page calls `notFound()`;
  - this Member's Allocations by `organizationId: ctx.organizationId, memberId: ctx.memberId`, selecting `duesYear`, `amountMinor`, `currency` and the Transfer's `id`, `transferDate` and `createdAt`. The composite foreign key `(organization_id, transfer_id)` guarantees the Transfer is in the same Organization.
- Groups by Transfer id in JavaScript, in the register's order: Transfer date, `createdAt`, id, each descending (P2). Within a Transfer, years ascending. `total` uses the core's `sumMoney`; amounts go through `moneyFromMinorUnits`, as in `listTransfers`.
- The Transfer id is used for grouping only and is not in the DTO: the page never needs it, and nothing in the Member panel takes an id.
- Totals are summed within one Transfer only, whose Allocations all carry its currency (#17); nothing is summed across Transfers.
- Reads no Transfer amount, Sender or title, and no other Member's Allocation (Q2). Never `"use cache"`: this is personal and financial data, and a Settlement must show on the next load.

### Component (`src/features/member-payments/components/payment-history.tsx`, a Server Component)

- A note above the list: „Tu widzisz przelewy rozliczone przez zarząd na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.” It explains why a shared bank transfer of 240 zł shows as 120 zł.
- A table with the caption „Rozliczone wpłaty” and three columns:

| `th` (`scope="col"`) | cell                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| „Data przelewu”      | `<time dateTime="2026-01-20">20.01.2026</time>` with `formatCalendarDate`, `whitespace-nowrap`           |
| „Kwota”              | the Member's total with `formatMoney(total, currency)`, right-aligned, `tabular-nums`                    |
| „Na składki za”      | a list, one item per year: „2025 – 120,00 zł”, with `formatMoney(amount, currency)`; shown for every row |

- Empty state instead of the table (P4): „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj, gdy zarząd go rozliczy.”
- No form, input, button or link in the main content; tokens only; no status colour (Q3); fits 360 px without horizontal scrolling (the dates and amounts are short, the years wrap) and works in dark mode (`apps/web/AGENTS.md`, UI).

### Page (`src/app/(member)/me/payments/page.tsx`)

`metadata.title` „Historia wpłat · Open Members”. The heading „Historia wpłat” sits outside `<Suspense>`, as on Details, with the fallback „Wczytywanie…”. Inside: `requireMember()`, `getOwnPayments(ctx)`, `null` → `notFound()`, then `<PaymentHistory payments={…} />`. No `params` or `searchParams`; no dynamic segment under `/me/payments`.

### Navigation (`src/features/auth/panel-nav.ts`)

`PanelNavItem["href"]` gains `"/me/payments"`. The list becomes „Mój panel”, „Historia wpłat”, „Moje dane”, then „Panel zarządu” for Operators (P1). #21's `member-signs-in.spec.ts` checks that the links it names are present, not the exact list, so it is unaffected.

### Surface test (`src/features/member-payments/surface.test.ts`)

The Details tripwires applied to this feature folder and `/me/payments`: no form controls in the page or component, no `actions.ts`, route handler or `"use server"`, no `"use cache"`, `server-only` first in the query, no `params`/`searchParams`, no dynamic or catch-all segment under `(member)/me/payments` or in any ancestor directory that could match `/me/payments/<id>` (the Details test's `ROUTE_ANCESTORS` check), `requireMember()` in the page. It also checks that the query's `transfer: { select }` names only `id`, `transferDate` and `createdAt`, so the Transfer's amount, Sender and title are never read (Q2). It uses the shared helpers in `src/test-support/source-surface.ts`; if #21's PR 2 has not moved them yet, this PR moves them (the second real case).

### E2E (`e2e/member-sees-history.spec.ts`, Q4)

The journey must not change what `member-sees-card.spec.ts` asserts (Ewa without a paid year; Ola paid through 31.12.2025), whatever order the files run in. So it settles for Kuba and for Ola's 2027, which moves neither date. It types a fixed date, so it does not depend on today's year, and it asserts on table rows and year list items, not on the page text as a whole:

1. Ewa signs in and opens „Historia wpłat”: the empty state.
2. Ola (Operator) adds a Transfer dated 20.11.2026, 240,00 zł, Sender „ANNA PRZYKŁADOWA”, title „Składka Kuba i Ola”, with „Zapisz i rozlicz”, and settles it as 120,00 zł for Kuba's 2026 and 120,00 zł for her own 2027. In her own „Historia wpłat” the first row is 20.11.2026 with 120,00 zł and exactly one year item, „2027 – 120,00 zł” (if #21's seeded 20.01.2026 row is present, it comes after, which checks P2's order). The page contains neither „240,00 zł”, nor the Sender, nor the title.
3. Kuba signs in: exactly one row, 20.11.2026, 120,00 zł, with exactly one year item, „2026 – 120,00 zł”. The page contains neither „240,00 zł”, nor the Sender, nor the title.
4. Ewa signs in again, now that Kuba has a row: `/me/payments?memberId=<Kuba's id>` shows Ewa's empty state and no table row; `/me/payments/<Kuba's id>` is a 404 and contains no „120,00 zł” and no year item.

## 📝 Data Model

No schema change. The page reads `allocations`, `transfers` and `member_profiles` as the #17 spec defines them. The `@@index([organizationId, memberId, duesYear])` on `allocations` that #17 adds serves this read.

## 📝 Delta

### Capability: member-panel

#### ADDED Requirement: Transfer history lists the Member's own settled Transfers

The system SHALL show on `/me/payments` one row per Transfer that has at least one Allocation to the signed-in Member, with the Transfer's date, the sum of the Member's Allocations of it, and each dues year with its amount, newest Transfer first.

##### Scenario: Shared Transfer

- WHEN an Operator has settled a 240 zł Transfer as 120 zł for Ewa's 2026 and 120 zł for Kuba's 2026, and Ewa opens „Historia wpłat”
- THEN she sees one row with 120,00 zł and „2026 – 120,00 zł”, and the page contains neither 240,00 zł nor any of Kuba's data

##### Scenario: One Transfer for two years

- WHEN Ola's 180 zł Transfer is settled as 120 zł for her 2025 and 60 zł for her 2026
- THEN her history shows one row with 180,00 zł, „2025 – 120,00 zł” and „2026 – 60,00 zł”

##### Scenario: Operator's own history

- WHEN Ola, a signed-in Operator, opens „Historia wpłat”
- THEN she sees her own settled Transfers only

#### ADDED Requirement: Only settled Transfers are in the history

The system SHALL keep a Transfer out of every Member's history until its Settlement is saved, and show it on the next load after.

##### Scenario: Unsettled Transfer

- WHEN a Transfer has been added and not settled
- THEN it appears in no Member's history

##### Scenario: Settlement saved

- WHEN an Operator saves a Settlement with an Allocation to Ewa
- THEN Ewa's history shows that Transfer the next time `/me/payments` loads

##### Scenario: Settled Transfer deleted

- WHEN an Operator deletes a settled Transfer
- THEN it appears in no Member's history the next time `/me/payments` loads

##### Scenario: No settled Transfer

- WHEN a Member has no Allocation
- THEN the page shows „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj, gdy zarząd go rozliczy.”

#### ADDED Requirement: Transfer history shows only the Member's own part of a Transfer

The system SHALL show for each Transfer only its date and the Member's own Allocations, never its Sender or its title. The amount shown is always the sum of the Member's own Allocations; the Transfer's amount is never read or shown as a field of its own, so it appears only when the Member received all of it.

##### Scenario: Sole recipient

- WHEN a 120 zł Transfer is settled entirely as 120 zł for Ewa's 2026, and Ewa opens „Historia wpłat”
- THEN her row shows 120,00 zł, the sum of her own Allocation

##### Scenario: Title naming another Member

- WHEN a Transfer titled „Składka Ewa i Kuba” is settled for both, and Kuba opens „Historia wpłat”
- THEN the page contains neither the title nor the Sender

#### ADDED Requirement: Transfer history never returns another Member's data

The system SHALL return only the caller's own history, whatever the request's path, query or body says.

##### Scenario: Member id in the query string

- WHEN Ewa opens `/me/payments?memberId=<Kuba's profile id>`
- THEN the page shows Ewa's own history

##### Scenario: Member id in the path

- WHEN Ewa opens `/me/payments/<Kuba's profile id>`
- THEN the response is 404 and contains none of Kuba's data

##### Scenario: Direct call

- WHEN any client tries to read a history other than by loading `/me/payments`
- THEN no Server Action or route handler exists for it, and no Member's data is returned

#### MODIFIED Requirement: Member panel navigation

The system SHALL offer „Mój panel”, „Historia wpłat” and „Moje dane”, in that order, on every Member-panel page, and „Panel zarządu” after them only to Operators.

##### Scenario: Member navigates to Details

- WHEN a Member on `/me` chooses „Moje dane”
- THEN `/me/details` opens, and „Mój panel” returns to `/me`

##### Scenario: Member navigates to the history

- WHEN a Member on `/me` chooses „Historia wpłat”
- THEN `/me/payments` opens

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`

## 📝 UI/UX

- Polish wording: „Historia wpłat” (navigation, heading, page title), the note above the table, „Rozliczone wpłaty” (caption), „Data przelewu”, „Kwota”, „Na składki za”, the empty state. „Wpłata” is the Member's word for money they paid; „przelew” stays the term for the bank Transfer.
- States: loading („Wczytywanie…”, no personal data); with rows; empty; profile gone (`notFound()`); an unexpected failure (the error boundary).
- There is no prototype for the Member panel. The F1, F3 and F5 discovery prototypes do not cover it.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                   | What the user sees                                                                           |
| --- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| E1  | The profile is unlinked or deleted between the guard and the query                     | The not-found page, as on Details.                                                           |
| E2  | A Settlement or a #19 deletion commits while the page loads                            | The state before or after it; the next load shows the new state.                             |
| E3  | One Transfer settled to the Member for several years                                   | One row, the total, and one line per year (Q1).                                              |
| E4  | Two Transfers on the same date                                                         | Two rows, in the register's order.                                                           |
| E5  | A partly covered year                                                                  | Its amount, with no mark (Q3); the card's date does not move (R06).                          |
| E6  | An Allocation before the Member's start year (only if the start date was moved by SQL) | Shown as stored; the history reports Allocations and computes no dues.                       |
| E7  | An Allocation in a currency other than the Organization's, on its own Transfer         | Shown in its own currency with `formatMoney` (ADR-0004); nothing is summed across Transfers. |
| E8  | `/me/payments` with any query string, or any sub-path                                  | Own history, or 404.                                                                         |

## 📝 Verification plan

**Automated:**

- Unit: `panel-nav.test.ts` (the new order for both roles); `payment-history.test.tsx` (the note, the caption, the three headers, the date in `DD.MM.YYYY` with `dateTime`, amounts through `formatMoney` in the row's currency, one list item per year, the empty state, no form control, button or link). The component receives no Sender or title, and the E2E journey checks that the page shows neither; `member-payments/surface.test.ts`.
- Integration (`member-payments.int.test.ts`, Testcontainers): the demo scene read as Ewa and as Kuba (exactly one row each, 120,00 zł, keys exactly `transferDate`, `currency`, `total`, `years`); an asymmetric shared Transfer, 240 zł as 120 zł for Ewa's 2026 plus 60 zł for her 2027 and 60 zł for Kuba's 2026, read as each Member with the exact DTO (Ewa: 180 zł, two years; Kuba: 60 zł, one year), so a filter that returns the other Member's Allocations fails; an unsettled Transfer in no history; read, settle through `settleTransferAction` as the Operator, read again (nothing cached); #15 AC4 stage 2 for both Members before and after; a Transfer for two years as one row with years ascending; the order with two Transfers on one date; a deleted settled Transfer (Allocations then Transfer in one transaction, as #19 does) gone; Allocations of a Member of B with the same membership number and of another Member of A never returned; an unlinked profile → `null`.
- E2E (`npm run test:e2e`): `member-sees-history.spec.ts`.

**Manual QA** (risk-high), on the built standalone server with the demo seed, with screenshots and the tested SHA in the PR:

- **M1.** The shared Transfer of the E2E journey, settled by hand: Kuba's and Ola's histories at desktop width and at 360 px, in light and dark mode.
- **M2.** Ewa's empty state; „Historia wpłat” in the navigation for a Member and an Operator.
- **M3.** `/me/payments/<Kuba's id>` gives 404; `/me/payments?memberId=<Kuba's id>` shows the signed-in Member's own history.
- **M4.** Keyboard and a screen reader read each cell with its header.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema:** none.
- **§2 Environment variables:** none.
- **§3 HTTP:** a new page `/me/payments`, already in the standards' route table. No route handler.
- **§4 Core exports:** none.
- **§5 Error codes:** none.
- **§6 Tooling:** one new E2E spec file.

## 📝 Risks & Impact Review

- **Data scoping (risk-high).** The history is the first Member-facing view of financial data. A wrong filter would show another Member's Allocations, or a shared Transfer's whole amount. Mitigations: the query takes only `ctx` and filters by Organization, Member and account; it never selects the Transfer's amount, Sender or title (checked by the surface test); integration tests with a shared Transfer and a same-numbered Member in another Organization; E2E and M3.
- **A Member may not recognise a shared Transfer.** Without the Sender and title (Q2), Ewa sees 120 zł where her bank shows 240 zł. The note above the table says why; the date matches her bank statement.
- **A partly covered year may read as paid** (Q3). The card's „Składka opłacona do” is the authority (R06); an arrears view is Later in the brief.
- **E2E order coupling.** The journey settles only years that do not move any date the card journey checks; it runs against the per-run throwaway database of #21's harness.
- **Reversibility.** Code and tests only. Reverting removes the page and the link; no data changes.

## 📝 Decisions in play

- **Relies on:** brief Member panel, Users (_"A Member cannot see other Members"_), Demo scenario, R02, R03, R06, R08, D03, N02, Later (arrears view, bank details); #15 spec Q9 (AC4 stage 2) and its `formatMoney` handoff; #17 spec Data Model and Follow-ups; #19 spec (hard delete); #21 spec Q3, PR 1 and its surface helpers; standards Routes, Ownership, Test placement, UI, Security and privacy; ADR-0004.
- **Supersedes, in part, for #18 only** (see Dependencies): the #21 spec's Parallel dependency and Follow-up on the shared loading of a Member's dues, and the #17 spec's Downstream line and Follow-up that list #18 as a ledger reader. The rest of that #17 Follow-up, _"never store a paid-through date or compute dues years themselves"_, still holds: the history reads no dues and computes none.
- **No brief change.** No Non-goal, Business rule or Decision changes.

## 📋 Phasing

One PR, `feat(web): show a member their own transfer history` (#18), after the #17 spec's PR 2 and the #21 spec's PR 1 merge. One capability: the page, its link and its journey are not useful apart. Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: The history.** Prerequisite: the #17 spec's PR 2 merged.

1. Add `getOwnPayments` and `member-payments.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.
2. If #21's PR 2 has not moved them yet, move `formatCalendarDate` to `src/features/dates/format.ts` and the surface helpers to `src/test-support/source-surface.ts`, with no behaviour change (their callers' tests stay green). Add `PaymentHistory` with `payment-history.test.tsx`, the `/me/payments` page and `member-payments/surface.test.ts`. **Exit:** `npm run check`, `npm run build`.
3. **Characterize:** `panel-nav.test.ts` already pins today's list; confirm it is green before the change, so it is the `Frozen by:` test. **Change:** add `/me/payments` and „Historia wpłat” to `panelNavItems` and update the test to the MODIFIED scenarios. The link goes in only once the page shows the history. **Exit:** `npm run check`, `npm run build`.

**Phase 2: Journey, archive and QA.** Prerequisite: the #21 spec's PR 1 merged.

4. Add `e2e/member-sees-history.spec.ts`. **Exit:** `npm run build && npm run test:e2e` green, twice in a row.
5. **Archive the Delta** into `.ai/specs/capabilities/member-panel.md` (add the four requirements, replace „Member panel navigation”, add this spec as a source). Run `npm run check`, `npm run build`, `npm run test:integration`, `npm run test:e2e`, then M1–M4 with screenshots and the tested SHA in the PR. **Exit:** all green, M1–M4 passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **#16:** extend `member-sees-history.spec.ts` (or add the standards' full journey) with the CSV-import step: an imported row, settled, shows in the Member's history (Q4).
- **#22:** the second reader of a Member's dues after #21; it extracts the shared loading from `getOwnCard`.
- **#25:** after the live demo scene, Ewa's and Kuba's histories each show 120,00 zł; the demo script can open them.
