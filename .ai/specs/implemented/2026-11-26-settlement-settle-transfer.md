# Settlement: an Operator settles a Transfer

> ⚠️ Superseded by `.ai/specs/2026-12-07-setup-cli-and-org-settings.md` (2026-12-07) — sections: Resolved decisions › Q2 (one Rate row per Organization, set with no screen); Risks › Rate changes. Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/2026-11-30-settlement-suggest-and-next.md` (2026-11-30) — sections: Resolved decisions › Q5 (where the Operator lands after saving); Proposed Solution › 5. Pages and components, the Member picker without search, „Zapisz rozliczenie” and „Rozlicz później” outside the add-form arrival (D53, D54). Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the `/operator…` URLs, wherever they appear. Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-member-panel-card.md` (2026-11-26) — sections: Data Model › Seed and builders, the sentence on Ola's unpaid 2025; Implementation Plan › Follow-ups, #25 line, in part (Ola's one demo Transfer). Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-member-panel-transfer-history.md` (2026-11-26) — sections: Dependencies › Downstream and Implementation Plan › Follow-ups, the "#18, #21, #22" line, in part (#18 reads Allocations only, not `dues_rates`, the start date or the ledger). Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-settlement-oldest-year-first.md` (2026-11-27) — sections: Resolved decisions › Q4; Proposed Solution › 5. Pages and components, the Member block's empty rows; Dependencies › Downstream and Implementation Plan › Follow-ups, the #24 lines, in part. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md

Status: **Approved (revision 2), 2026-11-26.** The owner approved revision 2 on 2026-11-26, with the glossary term and the three standards amendments it proposes. The owner answered Q1–Q8 on 2026-11-26. Revision 2, at the owner's request, stores Rates by year and records each Allocation's Rate (Q2), and keeps names period-neutral.
Implemented: [#54](https://github.com/warnapl/open-members/pull/54), [#51](https://github.com/warnapl/open-members/pull/51). Moved to `implemented/` on 2026-12-01.
Story: [#17](https://github.com/warnapl/open-members/issues/17) `settlement/settle-transfer`, with its tasks [#20](https://github.com/warnapl/open-members/issues/20) (dues ledger) and [#23](https://github.com/warnapl/open-members/issues/23) (atomic save) · Epic [#8](https://github.com/warnapl/open-members/issues/8) · Depends on [#15](https://github.com/warnapl/open-members/issues/15) (merged as `da011a66`)
Design authority: [product brief](../product-brief.md) (Key flow F2; R01–R06, R08, R09; D01, D03, D12, D14–D17, D24–D26, D29, D36; N02, N03) · [engineering standards](../engineering-standards.md) · [#15 spec](2026-11-24-operator-panel-add-transfer.md) (Q1, Q14, Q16, Follow-ups) · [ADR-0002](../../../docs/adr/0002-core-boundary.md) · [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md)
Reference, not an accepted design (D36): [F1 discovery prototype, revision 001](../../prototypes/discovery/f1-add-transfer-and-settle/revision-001/README.md). Its settle screen is this story's screen; Q7 adopts the assumptions listed there.

## 📝 TLDR

An Operator (for example the treasurer) will be able to open „Rozlicz” on an unsettled Transfer, or press „Zapisz i rozlicz” on the add form, pick Members by hand from a list of all Members, and split the Transfer's whole amount into Allocations per Member and dues year. Saving stores every Allocation or none, turns the Transfer „Rozliczony” and moves a Member's paid-through date whenever a year's full Rate is covered. Today a Transfer can only be added and listed: every Transfer shows „Nierozliczony”, and there are no Allocations, no Rate and no dues rules. The story ships in two PRs (Q1): first the dues ledger and Settlement rules in the core (#20), then the `allocations` table with the atomic save (#23) and the settle screen with its two entry points (#17). It also gives each Member a dues start date (Q3) and the Organization a table of Rates by year, `dues_rates`, with one 120 zł row in the MVP (Q2).

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source it settles                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **One spec, two PRs.** PR 1 is the core: dues years, the Rate schedule, the dues ledger and the Settlement rules (#20). PR 2 is the data, the save and the screen (#23 and #17). PR 1 lets the #21 (card), #22 (members list) and #24 specs be written against a merged core API; their app work also needs PR 2's table and columns.                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Issues #20 and #23: _"This task ships with #17 unless the spec splits it into its own PR."_ Owner: _"a"_.                                                                                                                 |
| Q2  | **Rates are stored by year in `dues_rates`, and each Allocation records its year's Rate** (revision 2). A row holds `valid_from` (a 1 January), `amount_minor` and `currency`. A year's Rate comes from the row with the latest `valid_from` on or before that year's 1 January; the earliest row also covers the years before it, so no year is without a Rate. The MVP has one row per Organization, set by the migration and the demo seed, with no screen. `allocations.rate_minor` stores the Rate of the Allocation's year when it is saved, so a later Rate change can keep R07 without guessing history; the rule that reads it waits for the Rate-change story (R07 is not built here). Names are period-neutral where the thing is not a year (see Risks, Monthly dues periods). | D01: _"hard-coded in the Organization's configuration and applies to every dues year"_; R07; D03: _"due at the Rate of the year in which it was due"_. Owner: _"a"_, revised by the owner on 2026-11-26 to Rates by year. |
| Q3  | **Each Member has a dues start date, `member_profiles.dues_start_date` (a calendar date, not only a year),** filled by the migration and the seed, with no screen. The Member's first dues year is the year of that date, at the full Rate: a pro-rated first year stays out of the MVP (N03), so in this story the date matters only through its year. Its day and month are kept for a later pro-rating rule and are shown on the settle screen. A year before the start year is not due and cannot be allocated. _The pro-rating reading is the author's: N03 binds._                                                                                                                                                                                                                   | The paid-through date's definition, _"no unpaid year before it"_, needs a start. Owner: _"b but make the date specific, not only year"_.                                                                                  |
| Q4  | **The form fills nothing in when a Member is added.** The Operator chooses the year and types the amount. Offering the oldest unpaid year (R04) and the following years (R05) is #24.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Issue #24. Owner: _"a"_.                                                                                                                                                                                                  |
| Q5  | **After saving, the Operator lands in the register** on the page that holds the Transfer, with „Przelew został rozliczony.” and the row marked „Właśnie rozliczony”, mirroring #15 Q14.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Brief, F2: _"where the Operator lands after saving"_; prototype P02. Owner: _"a"_.                                                                                                                                        |
| Q6  | **The settle screen shows the Transfer's date, amount, Sender and title.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Brief, F2 and D14: the treasurer matches by title and Sender; prototype P01. Owner: _"a"_.                                                                                                                                |
| Q7  | **The prototype's settle-screen behaviour and wording are adopted:** P03 (the picker), P05 (save always enabled, a running total), P06 (the partial-year note), P07 (the same Member and year twice, or a zero amount, refused), P08 (a refused save keeps the inputs), P11 (the arrival notice and „Rozlicz później”), P13 (each Member block shows the start, „Składka opłacona do” and the amount still due per year) and P14 (a settled Transfer's settle URL says so), with P10 as decided in R09.                                                                                                                                                                                                                                                                                    | Prototype README, Assumptions. Owner: _"a"_.                                                                                                                                                                              |
| Q8  | **A settled Transfer's settle URL lists its Allocations, read only:** Member, dues year and amount.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No criterion asks for it; D03 fixes a wrong Settlement by deletion, so the Operator needs to see what was saved. Owner: _"b"_.                                                                                            |

The skeleton's proposed defaults drew no objection. Revision 1 changes one of them because of Q3: the years offered run from the Member's start year, not from the Transfer's year − 10, up to the Transfer's year + 10.

## 📝 Problem and user outcome

**Problem.** _"A Member has no self-service view of their dues … with 200–300 people the questions take real board time, especially during renewals."_ [INT] In the treasurer's spreadsheet there is _"no clear list of transfers still to be settled"_ [INT-2]. #15 gave the Operator that list; this story lets them work through it. Until a Transfer is settled no paid-through date can move, so #18 (history), #21 (card) and #22 (members list) have nothing to show.

**What happens today** (code at `9527aca6`; the #15 code matches its spec, so there is no prior-spec drift):

- `listTransfers` returns `settled: false` for every row and `unsettledTotal = total` (`apps/web/src/features/transfers/queries.ts`), as #15 Q1 planned.
- The add form has one button, „Zapisz przelew”, and a comment where „Zapisz i rozlicz” goes (`add-transfer-form.tsx`). The register has no „Rozlicz” link.
- `transfers.version` exists, unused.
- The core has `Money`, `CurrencyCode`, `CalendarDate`, `newTransfer()` and branded ids, but no dues year, Rate, Allocation or ledger. No table holds a Rate or a Member's start.

**Outcome (future behaviour).**

- In the register, each unsettled row has „Rozlicz”. The add form gains „Zapisz i rozlicz”, which saves the Transfer and opens its settle screen with „Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.”
- The settle screen shows the Transfer's date, amount, Sender and title. The Operator picks a Member from a list of every Member and presses „Dodaj członka”. The Member's block shows „Składki należne od: 10.01.2026” and „Składka opłacona do: …”, and one row with a year and an amount.
- Typing 240 zł for a year that owes 120 zł keeps 120 zł there and moves 120 zł to the next year that owes something, with „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.”
- „Zapisz rozliczenie” saves only when the rows add up to the whole amount; otherwise „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.” and nothing is saved.
- After saving, the register shows „Przelew został rozliczony.”, the row reads „Rozliczony” and „Nierozliczone” is one lower. „Rozlicz później” leaves it unsettled.
- Opening the settle URL of a settled Transfer shows „Ten przelew jest już rozliczony.” and its Allocations.

## 📋 Closing #17, #20 and #23

| Criterion                                                                                                   | Proven by                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| #17: 240 zł as 120 zł to Ewa and 120 zł to Kuba for 2026 → settled, both paid through 31.12.2026            | `settle-transfer.int.test.ts` (the demo scene, against the configured Rate) and M1                                                 |
| #17: the Rate comes from the Organization's configuration; no Rate screen                                   | Q2; `settle-transfer.int.test.ts` reads it from `dues_rates`, including a second row for a later year                              |
| #17: Allocations that do not add up are refused; the Transfer stays unsettled                               | `settlement.test.ts`, `settle-transfer.int.test.ts`                                                                                |
| #17: 60 zł does not move the date; a later 60 zł from another Transfer does                                 | `dues-ledger.test.ts`, `settle-transfer.int.test.ts`                                                                               |
| #17, #23, R08: one failed Allocation saves none                                                             | `settle-transfer.int.test.ts` (a forced failure on the last insert, and a rule failure after the version bump)                     |
| #17: another Organization's Member, or a Member calling settle, is refused                                  | `settlement.test.ts` (two Organizations), the authorization matrix, `settle-transfer.int.test.ts`                                  |
| #17, #15 AC3 stage 2: settled shows „Rozliczony”; a rolled-back one stays „Nierozliczony”                   | `list-transfers.int.test.ts`, `settle-transfer.int.test.ts`                                                                        |
| #17: „Rozlicz” on unsettled rows only                                                                       | `transfer-register.test.tsx`                                                                                                       |
| #17, D12, D16: „Zapisz i rozlicz”; a refused Settlement leaves the Transfer saved                           | `create-transfer.int.test.ts`, `settle-transfer.int.test.ts`                                                                       |
| #17, D15, D17: the picker lists every Member, no search                                                     | `settle-form.int.test.ts`, `settle-transfer-form.test.tsx`                                                                         |
| #17, D24: one Transfer per Settlement                                                                       | the action takes one `transferId`                                                                                                  |
| #17, D25: leaving without saving keeps it unsettled and counted                                             | `transfer-register.test.tsx`, M1                                                                                                   |
| #17, Q16: the count drops by one                                                                            | `list-transfers.int.test.ts`                                                                                                       |
| #17, #20, #23, R09: an amount above what is due moves on; an over-due Allocation is never saved             | `dues-ledger.test.ts` (`spreadExcess`), `settlement.test.ts`, `settle-transfer.int.test.ts` (including two concurrent Settlements) |
| #20: R01, R03–R06 covered, with the brief's examples; no I/O; Rate is an input; R07 not built               | core unit tests; the core lint rules                                                                                               |
| #23: the migration applies, with a rollback plan                                                            | `migrations.int.test.ts`; Data Model, Rollback                                                                                     |
| #23: Allocations store `amount_minor BIGINT` and `currency` with the `transfers` checks and a composite key | `migrations.int.test.ts` (raw inserts)                                                                                             |
| #23: one Organization cannot read or write another's Allocations                                            | the authorization matrix, composite foreign keys in `migrations.int.test.ts`                                                       |

## 📋 Scope and exclusions

**In scope:**

- **PR 1 (#20):** `packages/core/src/dues-year.ts`, `rate-schedule.ts`, `dues-ledger.ts` and `settlement.ts`, with table-driven tests and ≥ 90% branch coverage.
- **PR 2 (#23, #17):** the migration `add_allocations_and_dues`, with the `allocations` table (with `rate_minor`), the `dues_rates` table and `member_profiles.dues_start_date`; the demo seed and the test builders; `settled` and `unsettledTotal` derived from Allocations; the register's „Rozlicz” link and settled notice; „Zapisz i rozlicz”; the query `getSettleForm`; the actions `settleTransferAction` and `createTransferAndSettleAction`; the settle page and its client form; Polish messages for the new codes; registry entries for all three operations.

**Out of scope** (with the source):

- Offering the oldest unpaid year or the following years when a Member is added: #24 (Q4).
- A suggested match from the title or Sender (D15); search in the picker (D17, N02). A native `<select>` jumps to a typed first letter; that is the browser's behaviour, not search.
- Settling several Transfers at once (D24); notes, reminders or a "waiting" status (D25).
- A Rate screen, changing a Rate, and the R07 rule for Rate increases (D01, R07); this story only stores each Allocation's Rate for that rule. A pro-rated first year, resignations and removals (N03).
- A screen to set or change a Member's dues start date (N02).
- Correcting or deleting a settled Transfer: #19 (D03). Handoff under Follow-ups.
- The Member's history (#18), the card (#21) and the members list (#22). This story stores what they read and exposes nothing to Members.

## 📋 Dependencies

- **Readiness gate for PR 2: PR 1 merged.** PR 2 imports the core API of section 1. Any change to that API, whether during PR 1's review or after it merges, is a revision of this spec, approved before the PR that carries it merges; the package is unpublished, so its callers move in the same PR.
- **From #15 (merged):** `transfers` with `version`, `createTransferInputSchema`, `checkTransfer`, the insert and its safe failure path, `listTransfers` and its page lookup for `?saved=`, `parseAmountText` and `toMinorUnits` (`features/money/amount.ts`, no `server-only`), `formatMoney`, `formatCalendarDate`, `actionErrorMessage`, the registry's `successRedirect`.
- **From #13 (merged):** `operatorAction`, the authorization matrix and its `crossOrgTargetInput` and `missingTargetInput`.
- **Parallel:** #16 (import) changes the register's notice and adds a link; both stories touch `transfer-register.tsx` and `listTransfers`. Whichever merges second rebases; neither changes the other's behaviour.
- **Downstream:** #24 adds the offer, and the ledger's oldest unpaid year that it needs; #18, #21 and #22 read `allocations`, `dues_rates` and the start date through the core ledger; #19 deletes Allocations with a settled Transfer.

## 📝 Applicable domain rules

1. **A dues year is a calendar year; the Rate can differ between years** (R01). Rates are stored by year (`dues_rates`, Q2) and passed to the core as a Rate schedule; in the MVP one row covers every year (D01).
2. **One Transfer can be split across Members and years; the title is only a hint** (R02).
3. **A Settlement allocates the whole amount; one Allocation may cover part of a year** (R03).
4. **Money covers the oldest unpaid year first; advance payments cover the following years** (R04, R05). In this story they shape only the direction of R09's move; the offer is #24.
5. **The paid-through date moves to the end of a year only when that year's full Rate is allocated, with no unpaid year before it** (R06). A Member's years start with the year of their dues start date (Q3).
6. **A Settlement is saved whole or not at all** (R08); a refused Settlement started from the add form leaves the Transfer saved (D16).
7. **An Allocation never exceeds what is still due for its year; the form moves the excess to the following years, oldest first** (R09, D29).
8. **A Settlement covers one Transfer** (D24). **A settled Transfer is not settled again or corrected** (D03).
9. **Members are picked by hand from all Members, without search** (D15, D17).
10. **Every read and write runs in the Organization context; an Allocation to another Organization's Member is refused** (brief, Core acceptance check; standards, ownership).
11. **Amounts are minor units with their currency; amounts in different currencies are never combined** (ADR-0004).

## 📋 Role and ownership matrix

| Caller                                             | `/operator/transfers/[transferId]/settle`           | `settleTransferAction`, `createTransferAndSettleAction`  | `getSettleForm`                   |
| -------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------- | --------------------------------- |
| Anonymous, or no member profile                    | Redirect to `/sign-in` or `/no-membership`; no data | `auth.unauthenticated`, nothing saved                    | Not reachable (page guard first)  |
| Member of A, or Operator of B who is a Member of A | Redirect to `/me`; no data                          | `auth.forbidden`, nothing saved                          | Not reachable                     |
| Operator of A, Transfer of A                       | Loads                                               | Settles it, or saves and redirects                       | A's Transfer and A's Members only |
| Operator of A, Transfer of B or unknown id         | `notFound()`                                        | `transfer.not_found`, nothing saved                      | `null`                            |
| Operator of A, a Member of B in the Allocations    | —                                                   | `settlement.member_not_found` on that row, nothing saved | —                                 |

A Member of B and an unknown Member id give the same answer. The action takes `transferId` and Member ids as input but never an Organization; the Organization comes from `ctx`.

## 📝 Research

Checked from product knowledge, not re-verified on 2026-11-26:

- **Odoo** matches one bank payment against several open invoices and allows a partial match that leaves the payment or an invoice open. We keep the split (R02) and drop the open remainder: R03 settles the whole amount, and R09 moves an excess to the following years instead of keeping a credit balance.
- **CiviCRM** stores a membership's join date and start date beside its end date, and keeps a contribution "partially paid" until its balance is paid. That supports a stored start date (Q3) and R06: a partly paid year is shown with what is still due, not as paid.
- **GnuCash** and **Firefly III** split one transaction into several splits that must balance before it is saved, the same shape as R03 with a running total and a remainder message (P05).
- **Complexity we skip:** stored invoices or dues receivables (dues are computed from the Rate and the Allocations), credit balances, write-offs, and automatic matching rules (D15, N04).

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef changed fill:#f59e0b,color:#111,stroke:#b45309

    register["register (#15)"]:::changed
    addForm["add form (#15)"]:::changed
    page["settle page"]:::new
    form["SettleTransferForm (client)"]:::new
    query["getSettleForm()"]:::new
    settle["settleTransferAction"]:::new
    createSettle["createTransferAndSettleAction"]:::new
    core["core: dues ledger, spreadExcess, settleTransfer"]:::new
    db[("transfers, allocations, dues_rates, member_profiles")]:::changed

    register -->|"Rozlicz"| page
    addForm -->|"Zapisz i rozlicz"| createSettle -->|"redirect ?from=new"| page
    page --> query --> db
    page --> form
    form -->|"live: spreadExcess, totals"| core
    form -->|"Zapisz rozliczenie"| settle
    settle -->|"in one transaction: re-check"| core
    settle -->|"insert Allocations"| db
    settle -->|"redirect ?settled=id"| register
```

The core runs twice on purpose: in the browser, to move an excess and show totals while the Operator types; and on the server, inside the save's transaction, on freshly read data. Only the server's result is saved. The core is pure TypeScript with no I/O, so the client component imports it directly; nothing else of the core's callers changes. The register and the add form change only at the extension points #15 named.

## 📝 Proposed Solution

### 1. Core (`packages/core/src/`, PR 1, #20)

```ts
// dues-year.ts (R01)
export type DuesYear = number & { readonly [duesYearBrand]: true }; // 1900..9999, as CalendarDate
export type DuesYearError = "dues_year.invalid";
export function duesYearFromNumber(value: number): Result<DuesYear, DuesYearError>;
export function duesYearOf(date: CalendarDate): DuesYear;
export function lastDayOfDuesYear(year: DuesYear): CalendarDate; // "YYYY-12-31"
export function lastAllocatableYear(transferDate: CalendarDate): DuesYear; // the Transfer's year + 10, at most 9999 (P10)

// rate-schedule.ts (R01, D01, Q2)
export interface RateStep {
  readonly validFrom: CalendarDate; // a 1 January (R01)
  readonly rate: Money; // positive
  readonly currency: CurrencyCode;
}
export interface RateSchedule {
  readonly currency: CurrencyCode;
  rateFor(year: DuesYear): Money; // the latest step on or before 1 January of `year`; the earliest step also covers earlier years
}
export type RateScheduleError =
  | "rates.empty"
  | "rates.invalid_step" // validFrom not a 1 January, or rate not positive
  | "rates.duplicate_step"
  | "rates.currency_mismatch";
export function rateSchedule(steps: readonly RateStep[]): Result<RateSchedule, RateScheduleError>;

// dues-ledger.ts (R03–R06, R09)
export interface Allocation {
  readonly transferId: TransferId;
  readonly memberId: MemberId;
  readonly duesYear: DuesYear;
  readonly amount: Money; // positive, minor units of `currency`
  readonly currency: CurrencyCode;
  readonly rate: Money; // the Rate of `duesYear` when saved (Q2); read by the R07 rule later
}
export interface MemberDues {
  readonly memberId: MemberId;
  readonly organizationId: OrganizationId;
  readonly duesStartDate: CalendarDate; // Q3
  readonly allocations: readonly Allocation[]; // this Member's, from every Transfer
}
export interface YearDues {
  readonly year: DuesYear;
  readonly rate: Money;
  readonly allocated: Money;
  readonly due: Money; // rate − allocated, never negative
}
export interface DuesLedger {
  readonly startYear: DuesYear;
  readonly paidThrough: CalendarDate | null; // null: the start year is not fully paid
  yearDues(year: DuesYear): YearDues; // a year before startYear has rate and due 0
}
export type DuesLedgerError = "dues.currency_mismatch";
export function duesLedger(
  member: MemberDues,
  rates: RateSchedule,
): Result<DuesLedger, DuesLedgerError>;

export interface SpreadRow {
  readonly year: DuesYear;
  readonly amount: Money;
}
export function spreadExcess(
  ledger: DuesLedger,
  pending: readonly SpreadRow[], // this Member's other rows in the form
  row: SpreadRow,
  lastYear: DuesYear,
): { readonly rows: readonly SpreadRow[]; readonly moved: readonly SpreadRow[] };

// settlement.ts (R02, R03, R08, R09, D24, ADR-0004)
export interface ProposedAllocation {
  readonly memberId: MemberId;
  readonly duesYear: DuesYear;
  readonly amount: Money;
}
export type SettlementErrorCode =
  | "settlement.empty"
  | "settlement.sum_mismatch"
  | "settlement.amount_not_positive"
  | "settlement.duplicate_year"
  | "settlement.year_before_start"
  | "settlement.year_out_of_range"
  | "settlement.exceeds_due"
  | "settlement.member_not_found"
  | "settlement.currency_mismatch";
export interface SettlementIssue {
  readonly code: SettlementErrorCode;
  readonly row: number | null; // index into `proposed`; null for the whole Settlement
}
export interface TransferSettled {
  readonly type: "TransferSettled";
  readonly transferId: TransferId;
  readonly memberIds: readonly MemberId[];
}
export function settleTransfer(input: {
  transfer: {
    id: TransferId;
    organizationId: OrganizationId;
    amount: Money;
    currency: CurrencyCode;
  };
  proposed: readonly ProposedAllocation[];
  members: ReadonlyMap<MemberId, MemberDues>; // must hold every proposed Member
  rates: RateSchedule;
  lastYear: DuesYear; // the newest year that may be allocated
}): Result<
  { allocations: readonly Allocation[]; events: readonly TransferSettled[] },
  readonly SettlementIssue[]
>;
```

- **`duesLedger`** sums the Member's Allocations per year (refusing a currency other than the schedule's), starts at the year of `duesStartDate` (Q3), and walks forward: `paidThrough` is the last day of the last year in the unbroken run of fully paid years from `startYear`, or `null` when `startYear` owes something. It needs no `today`: R04 and R05 are expressed by year order, not by the calendar. `settleTransfer` refuses an Allocation before `startYear`. One can still appear if a start date is later moved forward by SQL; the ledger then reports it in that year's `allocated` but never lets it count towards `paidThrough`.
- **`spreadExcess`** is R09's move. It caps `row` at what is still due for its year after the Member's `pending` rows, then gives the excess to the following years up to `lastYear`, oldest first, skipping years with nothing due. A year that already has a pending row is topped up, not duplicated. An excess left after `lastYear` stays on the original row, which saving then refuses (`settlement.exceeds_due`; prototype P10). `moved` lists what went where, for the status message.
- **`settleTransfer`** returns every failed rule, so the form shows them together: no rows (`empty`); a non-positive amount; the same Member and year twice (P07); a year before the Member's start year or after `lastYear`; a Member missing from `members` or of another Organization (both `member_not_found`, so another Organization's Member looks like a missing one); the Transfer's currency differing from the schedule's; any row above what is still due after the Member's existing Allocations and the rows before it (R09); and the sum differing from the Transfer's amount (R03, checked only when the rows are otherwise valid). Success returns the new Allocations in the Transfer's currency and one `TransferSettled` event; the app saves the Allocations in one transaction and ignores the event until a consumer exists. The event is returned now because the standards require it: _"Settling a transfer returns the complete new allocation set and the domain events"_ ([standards, rules for core code](../engineering-standards.md#where-dues-logic-belongs); ADR-0002).
- **`rateSchedule`** sorts the steps by `validFrom` and refuses an empty list, a step that is not a 1 January or not positive, two steps on one date, and steps in different currencies. `settleTransfer` sets each new Allocation's `rate` to `rates.rateFor(duesYear)`. `duesLedger` does not read `rate` in this story: with one Rate row the result is the same, and R07 belongs to the Rate-change story.
- **Callers do no year arithmetic.** The pages and queries use `lastAllocatableYear`, the ledger's `startYear`, `yearDues` and `paidThrough`, never their own sums or year counts (proposed standard, Decisions in play).
- **Not in the core:** whether the Transfer is already settled or stale. That is the database's state at save time, checked by the action (section 4).
- **Tests.** Table-driven, named by behaviour, ≥ 90% branch coverage on `dues-ledger.ts` and `settlement.ts`. They include the brief's examples: paid through 2025, nothing for 2026, a January 2027 Transfer covers 2026 (R04); two 60 zł Allocations from two Transfers complete a year (R06); 240 zł for one year spreads to the next (R09); the demo scene; a two-Organization rejection (ADR-0002); a currency mismatch; a start date in mid-year that still owes the full Rate (N03); a second Rate step from 2028 that leaves 2026 and 2027 unchanged; every `RateScheduleError`; each new Allocation carrying its year's Rate.

### 2. Data (PR 2, #23)

See Data Model. `listTransfers` derives `settled` as "has at least one Allocation" and `unsettledTotal` as the count of Transfers with none, in its existing `RepeatableRead` snapshot (#15 Q1, Q16). The DTO field `settled` and the register's labels do not change.

### 3. The settle form's data (`src/features/settlement/queries.ts`)

```ts
export async function getSettleForm(
  ctx: OrgContext,
  transferId: string,
): Promise<SettleForm | null>;

type SettleForm =
  | {
      kind: "unsettled";
      transfer: SettleTransfer; // id, version, date, amount, currency, sender, title (Q6)
      rates: RateStep[]; // the Organization's dues_rates rows (Q2)
      lastYear: DuesYear; // lastAllocatableYear(transfer date)
      members: SettleMember[]; // every Member of ctx.organizationId (D15)
    }
  | { kind: "settled"; transfer: SettleTransfer; allocations: SettledAllocation[] }; // Q8

type SettleMember = {
  id: string;
  label: string; // „Nowak Ewa (#0001)” (P03)
  duesStartDate: CalendarDate; // Q3
  allocatedByYear: [year: number, amountMinor: number, rateMinor: number][]; // sums over every Transfer; rateMinor is the year's stored Rate
};
type SettledAllocation = { memberLabel: string; duesYear: DuesYear; amountMinor: Money };
```

- One read transaction, filtered by `ctx.organizationId` everywhere. A Transfer of another Organization, or an unknown or malformed id, returns `null`, and the page calls `notFound()`.
- Members are sorted by last name, first name, then membership number. `allocatedByYear` comes from one `groupBy` over `allocations` by Member and year, with the sum of `amount_minor` and the maximum of `rate_minor` (one value while Rates never change; the Rate-change story decides which stored Rate counts for R07). At 500 Members this is a few thousand small rows; the form needs it to show each Member's dues and run `spreadExcess` without another request.
- The client builds the schedule with `rateSchedule(rates)`, rebuilds each picked Member's `MemberDues` from `allocatedByYear` and calls `duesLedger`, so the numbers on screen and on the server come from the same function.
- An Organization without a valid `dues_rates` row cannot happen after the migration and the seed. If it does, `getSettleForm` throws and the page shows the error boundary, and the action returns `settlement.save_failed`; both log the `rates.*` code only.
- The DTO carries names, membership numbers, start dates and sums only: no email, account or Transfer of another Member. Operators may see paid dues years (brief, Glossary: "Operators see paid dues years in the members list").

### 4. Actions (`src/features/settlement/actions.ts`, `src/features/transfers/actions.ts`)

```ts
export const settleTransferAction = operatorAction(
  "settleTransferAction",
  settleTransferInputSchema, // { transferId: uuid, version: int ≥ 1, allocations: JSON text }
  async (ctx, input) => …, // redirect(transferSettledHref(id)) on success (Q5)
);

export const createTransferAndSettleAction = operatorAction(
  "createTransferAndSettleAction",
  createTransferInputSchema, // #15's schema, unchanged
  async (ctx, fields) => …, // #15's checks and insert, then redirect(settleHref(id, "new"))
);
```

**Input.** The form posts `FormData` with `transferId`, `version` and one hidden field `allocations` holding JSON: an array of at most 100 `{ memberId, duesYear, amount }`, where `amount` is the text as typed. `formInput` reads only those three fields, and a repeated field is refused as in #15. The schema parses the JSON with a guard (invalid JSON is a root error), each `memberId` as a UUID, `duesYear` as an integer, and each `amount` with #15's `parseAmountText`. The handler converts amounts with `toMinorUnits` in the Transfer's currency. Row errors come back as `fieldErrors` keyed `allocations.<row>.member`, `.year` or `.amount`; whole-Settlement errors as `formErrors`. Sending the rows as one JSON field keeps the registry's string-valued `ActionInput` and #15's `formInput` unchanged.

**The save** runs in one `db.$transaction(async (tx) => …)` at the default `ReadCommitted` level:

1. **Claim the Transfer.** `tx.transfer.updateMany({ where: { organizationId: ctx.organizationId, id, version, allocations: { none: {} } }, data: { version: { increment: 1 } } })`. This also locks the row. If it updates nothing, one read tells the three cases apart: no such Transfer in this Organization → `transfer.not_found`; it has Allocations → `settlement.already_settled`; otherwise → `settlement.stale`.
2. **Lock the Members.** `SELECT id FROM member_profiles WHERE organization_id = $1 AND id = ANY($2) ORDER BY id FOR UPDATE` through `tx.$queryRaw`. Two Settlements touching one Member then run one after the other, so R09 is checked against committed Allocations, and the fixed lock order rules out a deadlock.
3. **Read** those Members' start dates and all their Allocations, and the Organization's `dues_rates` rows.
4. **Decide** with `settleTransfer(…)`. On failure, throw a private `SettlementRefused` carrying the issues, so the version bump rolls back; catch it outside the transaction and return the issues as form errors.
5. **Write** the returned Allocations, each with its `rate_minor`, with `tx.allocation.createMany`.

After commit the action redirects to `/operator/transfers?settled=<id>` (Q5). The redirect sits outside the transaction and outside the safe failure boundary, as in #15.

**Safe failure.** A database error inside the transaction rolls everything back and is logged as `{ event: "settlement.save_failed", action, error: safeErrorLabel(error) }`: no amount, Member or Transfer text. The result is `settlement.save_failed`.

**`createTransferAndSettleAction`** shares #15's stage-2 check and insert. To avoid copying them, Phase 4 moves both into one private `insertTransfer(ctx, fields)` in `src/features/transfers/save-transfer.ts`, which `createTransferAction` keeps calling, so #15's behaviour and tests do not change. On success it redirects to `/operator/transfers/<id>/settle?from=new`. The Transfer is then saved whatever happens on the settle screen (D16).

**Error codes and messages** (Polish, from the prototype where it has them):

| Code                             | Where      | Message                                                                                                                                           |
| -------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settlement.empty`               | form       | „Dodaj co najmniej jednego członka.”                                                                                                              |
| `settlement.sum_mismatch`        | form       | „Przypisz całą kwotę przelewu. Pozostało do przypisania: X.” or „Przypisania przekraczają kwotę przelewu o X.” (P05)                              |
| `settlement.amount_not_positive` | row amount | „Podaj kwotę większą od zera.” (P07); #15's parser messages for malformed text                                                                    |
| `settlement.duplicate_year`      | row year   | „Rok 2026 jest już przypisany temu członkowi.” (P07)                                                                                              |
| `settlement.year_before_start`   | row year   | „Składki tego członka są należne od roku 2026.”                                                                                                   |
| `settlement.year_out_of_range`   | row year   | „Wybierz rok z listy.”                                                                                                                            |
| `settlement.exceeds_due`         | row amount | „Kwota przekracza składkę należną za rok 2026 (należne: 60,00 zł).” (P10)                                                                         |
| `settlement.member_not_found`    | row member | „Nie znaleziono członka. Odśwież stronę.”                                                                                                         |
| `settlement.currency_mismatch`   | form       | „Waluta przelewu różni się od waluty składki. Tego przelewu nie można rozliczyć.”                                                                 |
| `settlement.already_settled`     | form       | „Ten przelew jest już rozliczony.” with a link to the register                                                                                    |
| `settlement.stale`               | form       | „Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.”                                                                       |
| `transfer.not_found`             | form       | „Nie ma takiego przelewu w rejestrze.” (P14)                                                                                                      |
| `settlement.save_failed`         | form       | „Nie udało się zapisać rozliczenia. Nic nie zostało zapisane, a przelew pozostaje nierozliczony. Spróbuj ponownie albo rozlicz go później.” (P08) |

The messages are a `Record` over the core's `SettlementErrorCode` and the action codes, so a new code without a message fails type-checking. „X” and the years come from the row, formatted with `formatMoney`.

### 5. Pages and components

- **`(operator)/operator/transfers/[transferId]/settle/page.tsx`**, „Rozlicz przelew”. Inside `<Suspense>`: `requireOperator()`, then the `transferId` param parsed as a UUID (else `notFound()`), then `getSettleForm` (`null` → `notFound()`), and `from` parsed as the literal `new` or ignored.
  - **Unsettled:** the arrival notice when `from=new` (P11); the Transfer's date, amount, Sender and title (Q6); `SettleTransferForm`.
  - **Settled (Q8, P14):** „Ten przelew jest już rozliczony.”, the Transfer's details, and a table Członek, Rok, Kwota of its Allocations, with a „Wróć do rejestru” link. No form.
- **`features/settlement/components/settle-transfer-form.tsx`** (client), `useActionState(settleTransferAction, null)`, `noValidate`:
  - **Picker (P03):** one labelled `<select>` „Członek” of every Member, „Nowak Ewa (#0001)”, and a „Dodaj członka” button. A Member already added stays in the list, disabled, with „– już dodany”. Pressing it with nothing chosen shows „Wybierz członka z listy.” Focus returns to the picker after adding.
  - **Member block (P13):** the label, „Składki należne od: 10.01.2026”, „Składka opłacona do: 31.12.2025” (or „brak”), and rows. Adding a Member adds one empty row (Q4). „Dodaj rok” adds another empty row; „Usuń” removes a row; „Usuń członka” removes the block.
  - **Row:** „Rok”, a `<select>` from the Member's start year to `lastYear`, each option with what is still due („2026 (należne 60,00 zł)”), fully paid years disabled („2025 (opłacony)”); and „Kwota (zł)”, a text input with #15's grammar.
  - **R09 (P10):** when an amount field loses focus, or its year changes, the form runs `spreadExcess` for that Member and updates the rows. A move is announced in a `role="status"` region: „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.”
  - **Notes (P06):** under each row with a valid year and amount, „Rok 2027 pozostanie nieopłacony: brakuje 60,00 zł.” or „Rok 2026 zostanie opłacony.”
  - **Totals (P05):** above the buttons, „Przypisano: 120,00 zł z 240,00 zł. Pozostało do przypisania: 120,00 zł.” „Zapisz rozliczenie” is always enabled and disabled only while pending („Zapisywanie…”).
  - **Errors:** row `fieldErrors` under their control with `aria-invalid` and `aria-describedby`; `formErrors` in `FormError`. A refused save keeps every row (P08). An edit clears a stale form-level error (prototype fix 2).
  - **„Rozlicz później”:** a link, to `/operator/transfers?saved=<id>` when `from=new` (P11), otherwise to `/operator/transfers`. Nothing is saved (D25).
  - Client-side checks only shape the screen; the server decides.
- **Register (`transfer-register.tsx`):** a „Rozlicz” link in the Status cell of each unsettled row, with the visually hidden suffix of its date and amount so links are distinguishable; the `?settled=<id>` notice „Przelew został rozliczony.” and the row mark „Właśnie rozliczony”, built like `?saved=`. `listTransfers` gains an optional `settledId` handled exactly as `savedId`; when both are given, `saved` wins and `settled` is ignored.
- **Add form:** „Zapisz i rozlicz” in the button row, a second submit button with `formAction` bound to `createTransferAndSettleAction`. Both buttons are disabled while either is pending (P15).
- **Routes** (`features/transfers/routes.ts`): `settleHref(id, from?)` and `transferSettledHref(id)`.
- **Without JavaScript** the settle screen does not work: adding Members and rows needs it, as #15's streamed panels do. A native POST to `settleTransferAction` with valid fields still settles and gets a 303 (M5).

## 📝 Data Model

Migration `add_allocations_and_dues` (`npm run db:migrate -w @open-members/web -- --name add_allocations_and_dues`):

```prisma
model Allocation {
  id             String        @id @default(uuid(7)) @db.Uuid
  organizationId String        @map("organization_id") @db.Uuid
  transferId     String        @map("transfer_id") @db.Uuid
  memberId       String        @map("member_id") @db.Uuid
  duesYear       Int           @map("dues_year")
  // Minor units of `currency`, the Transfer's currency (ADR-0004).
  amountMinor    BigInt        @map("amount_minor")
  currency       String        @db.Char(3)
  // The Rate of `duesYear` when saved, in `currency` (Q2). Read by the R07 rule later.
  rateMinor      BigInt        @map("rate_minor")
  createdAt      DateTime      @default(now()) @map("created_at") @db.Timestamptz(3)
  transfer       Transfer      @relation(fields: [organizationId, transferId], references: [organizationId, id], onDelete: Restrict)
  member         MemberProfile @relation(fields: [organizationId, memberId], references: [organizationId, id], onDelete: Restrict)

  // P07: one Allocation per Member and year within a Transfer.
  @@unique([organizationId, transferId, memberId, duesYear])
  // The ledger's read: one Member's Allocations by year.
  @@index([organizationId, memberId, duesYear])
  @@map("allocations")
}

model DuesRate {
  id             String       @id @default(uuid(7)) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  // A 1 January in the MVP (R01). A date, so the name stays right for other periods.
  validFrom      DateTime     @map("valid_from") @db.Date
  // Minor units of `currency`, the Organization's currency (ADR-0004).
  amountMinor    BigInt       @map("amount_minor")
  currency       String       @db.Char(3)
  createdAt      DateTime     @default(now()) @map("created_at") @db.Timestamptz(3)
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)

  @@unique([organizationId, validFrom])
  @@map("dues_rates")
}
```

- `Transfer` and `MemberProfile` gain `allocations Allocation[]`. The `Organization` relation is reached through the composite keys; no separate foreign key to `organizations` is needed because both parents already have one.
- `Organization` gains `duesRates DuesRate[]` (Q2). It gets no Rate column.
- `MemberProfile` gains `duesStartDate DateTime @map("dues_start_date") @db.Date` (Q3).

**Hand-written SQL:**

- `allocations_amount_minor_range`: `amount_minor BETWEEN 1 AND 9007199254740991`; `allocations_currency_format`: `currency ~ '^[A-Z]{3}$'`; `allocations_dues_year_range`: `dues_year BETWEEN 1900 AND 9999`; `allocations_rate_minor_range`: `rate_minor BETWEEN 1 AND 9007199254740991`.
- `dues_rates_amount_minor_range`: `amount_minor BETWEEN 1 AND 9007199254740991`; `dues_rates_currency_format`: `currency ~ '^[A-Z]{3}$'`; `dues_rates_valid_from_first_of_year`: `EXTRACT(MONTH FROM valid_from) = 1 AND EXTRACT(DAY FROM valid_from) = 1 AND valid_from BETWEEN '1900-01-01' AND '9999-01-01'` (R01; a later period story drops it).
- `member_profiles_dues_start_date_range`: `dues_start_date BETWEEN '1900-01-01' AND '9999-12-31'`.
- **Backfill:** `dues_rates` gets one row per existing Organization: 12000 (the brief's baseline Rate, 120 zł) in the Organization's `currency`, valid from 1 January of the year of its `created_at` in `Europe/Warsaw`. `allocations` starts empty, so `rate_minor` is `NOT NULL` from the start. `dues_start_date` is added nullable, set to `(created_at AT TIME ZONE 'Europe/Warsaw')::date`, then made `NOT NULL`. Existing local databases keep working; nothing outside development exists yet.
- **Not in the database:** that every Organization has a Rate row, and that a Rate's currency is the Organization's (`rateSchedule` and `settleTransfer` check both); R03's sum and R09's cap. They span rows and are checked by the core inside the locked transaction (section 4). The composite keys enforce the Organization rule independently of the core (ADR-0002, Consequences).

**Seed and builders.** The demo seed creates the Organization with one `dues_rates` row of 12000 from 2025-01-01 and gives Ewa, Kuba and Ola start dates in 2026, 2026 and 2025, so the demo scene ends with Ewa and Kuba paid through 31.12.2026 and Ola shows an unpaid 2025. The seed never changes existing rows, and it compares only its identity keys, so an existing demo database keeps its backfilled values. `buildOrganization` creates one Rate row (12000 from 2026-01-01) unless a test asks for none; `buildMemberProfile` takes an optional `duesStartDate` (default `2026-01-01`); `tests/integration/builders/dues-rates.ts` (`buildDuesRate`) and `builders/allocations.ts` are new.

**Rollback.** The migration is additive apart from the `dues_start_date` backfill. Rolling the code back keeps the migration. The old app's runtime ignores the new tables and column, but the old demo seed and test builders cannot insert a Member profile without the new `NOT NULL` column, so a rollback of the code is for running an existing database, not for seeding a new one. A down-migration (drop `allocations` and `dues_rates`, drop the column) is written in the PR body, not committed, and loses every Settlement, so it is for a database with no real data only.

```mermaid
flowchart LR
    classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef changedEntity fill:#f59e0b,color:#111,stroke:#b45309

    entity_1["Allocation (new): duesYear, amountMinor, currency, rateMinor"]:::newEntity
    entity_5["DuesRate (new): validFrom, amountMinor, currency"]:::newEntity
    entity_2["Transfer: version, amountMinor, currency"]:::existingEntity
    entity_3["MemberProfile: + duesStartDate"]:::changedEntity
    entity_4["Organization: currency"]:::existingEntity

    entity_2 -->|"1-n, (organization_id, transfer_id)"| entity_1
    entity_3 -->|"1-n, (organization_id, member_id)"| entity_1
    entity_4 -->|1-n| entity_2
    entity_4 -->|1-n| entity_3
    entity_4 -->|1-n| entity_5
```

A Transfer is settled exactly when it has Allocations; a Member's dues are computed from the Organization's Rates by year, the Member's start date and their Allocations, and never stored.

## 📝 Delta

### Capability: settlement

#### ADDED Requirement: An Operator settles a Transfer across Members and dues years

The system SHALL let an Operator split one unsettled Transfer's whole amount into Allocations, each for one Member of the Organization and one dues year, and save them as the Transfer's Settlement.

##### Scenario: The demo scene

- WHEN the Rate is 120 zł, Ewa and Kuba start in 2026 with nothing allocated, and the Operator allocates a 240 zł Transfer as 120 zł to Ewa for 2026 and 120 zł to Kuba for 2026 and saves
- THEN the register shows „Przelew został rozliczony.”, the row reads „Rozliczony” and is marked „Właśnie rozliczony”, „Nierozliczone” is one lower, and both Members are paid through 31.12.2026

##### Scenario: From the add form

- WHEN the Operator fills in the add form and presses „Zapisz i rozlicz”
- THEN the Transfer is saved unsettled and its settle screen opens with „Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.”

##### Scenario: Settling later

- WHEN the Operator opens the settle screen and leaves through „Rozlicz później” or the browser
- THEN nothing is saved, the Transfer stays „Nierozliczony” and is still counted in „Nierozliczone”

#### ADDED Requirement: The settle screen shows the Transfer and every Member

The system SHALL show the Transfer's date, amount, Sender and title, and a Member picker listing every Member of the Organization, with no search; each added Member shows their dues start date, paid-through date and the amount still due per year.

##### Scenario: Picker

- WHEN the Organization has 3 Members and the Operator opens the settle screen
- THEN the picker lists those 3 as „Nazwisko Imię (#0000)”, sorted by last name, and no other Organization's Member

##### Scenario: Partly paid year

- WHEN a Member has 60 zł allocated to 2026 at a Rate of 120 zł and is added
- THEN the year list shows „2026 (należne 60,00 zł)”, and a fully paid year is shown disabled as „(opłacony)”

#### ADDED Requirement: A Settlement allocates exactly the Transfer's amount

The system SHALL refuse a Settlement whose Allocations do not add up to the Transfer's amount, or that has none, and save nothing.

##### Scenario: Remainder

- WHEN 120 zł of a 240 zł Transfer is allocated and the Operator saves
- THEN „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.” is shown, the rows are kept, and the Transfer stays unsettled

##### Scenario: Nothing allocated

- WHEN the Operator saves with no Member added
- THEN „Dodaj co najmniej jednego członka.” is shown and nothing is saved

#### ADDED Requirement: An Allocation never exceeds what is still due for its year

The system SHALL keep each Allocation at most at what is still due for its Member and year; the settle form SHALL move an excess to the following years that still owe something, oldest first, and the server SHALL refuse any Allocation above what is due.

##### Scenario: Excess moves on

- WHEN a Member owes 120 zł for 2026 and 120 zł for 2027 and the Operator types 240 zł for 2026
- THEN the 2026 row shows 120,00 zł, a 2027 row with 120,00 zł appears, and „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.” is announced

##### Scenario: Paid year skipped

- WHEN 2027 is already fully paid and the Operator types 240 zł for 2026, which owes 120 zł
- THEN the excess goes to 2028, not 2027

##### Scenario: Over the due on the server

- WHEN a request allocates 130 zł to a year that owes 120 zł
- THEN it is refused with „Kwota przekracza składkę należną za rok 2026 (należne: 120,00 zł).” and nothing is saved

##### Scenario: Two Settlements race for one year

- WHEN two Settlements of different Transfers each allocate 120 zł to the same Member's unpaid 2026 at the same time
- THEN one is saved and the other is refused with `settlement.exceeds_due`, and 2026 holds 120 zł

#### ADDED Requirement: The paid-through date moves only when a year is fully paid

The system SHALL compute a Member's paid-through date as the last day of the latest dues year, counted from the year of their dues start date, that is fully paid with no unpaid year before it.

##### Scenario: Partial then top-up

- WHEN a Member paid through 31.12.2025 gets 60 zł for 2026, and later 60 zł for 2026 from another Transfer
- THEN the paid-through date stays 31.12.2025 after the first and becomes 31.12.2026 after the second

##### Scenario: Skipped year covered later

- WHEN a Member paid through 2025 with nothing for 2026 is allocated 120 zł for 2026 from a January 2027 Transfer
- THEN they are paid through 31.12.2026

##### Scenario: Year before the start

- WHEN a Member's dues start on 10.01.2026 and the Operator allocates to 2025
- THEN it is refused with „Składki tego członka są należne od roku 2026.”

##### Scenario: Unpaid start year

- WHEN a Member's start year owes anything
- THEN they have no paid-through date („brak”), whatever later years hold

#### ADDED Requirement: A Settlement is saved whole or not at all

The system SHALL save all Allocations of a Settlement in one transaction, or none, and refuse a Settlement of a Transfer that is already settled or changed since the form loaded.

##### Scenario: One Allocation fails

- WHEN the last of three Allocations fails to insert
- THEN no Allocation exists, the Transfer's `version` is unchanged, and the register shows it „Nierozliczony”

##### Scenario: Refused Settlement from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and the Settlement is refused
- THEN the Transfer is still saved and unsettled, and the screen keeps the rows with the reason

##### Scenario: Already settled

- WHEN a second Operator saves a Settlement of a Transfer settled after their form loaded
- THEN „Ten przelew jest już rozliczony.” is shown and nothing is written

##### Scenario: Stale form

- WHEN the Transfer's `version` changed after the form loaded
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.” is shown and nothing is written

#### ADDED Requirement: Only Operators settle, within their Organization

The system SHALL refuse a Settlement from anyone who is not an Operator of the Organization, and any Settlement naming a Transfer or a Member of another Organization, and save nothing.

##### Scenario: Member calls the action

- WHEN a Member calls `settleTransferAction` directly with their session
- THEN the result is `auth.forbidden` and no application table changes

##### Scenario: Another Organization's Member

- WHEN the Operator of A allocates part of A's Transfer to a Member of B
- THEN that row is refused with „Nie znaleziono członka. Odśwież stronę.”, the same as an unknown Member, and nothing is saved

##### Scenario: Another Organization's Transfer

- WHEN the Operator of A opens or settles a Transfer of B
- THEN the page is not found and the action returns `transfer.not_found`, as for an unknown id

#### ADDED Requirement: A settled Transfer shows its Allocations, read only

The system SHALL show, at a settled Transfer's settle URL, „Ten przelew jest już rozliczony.” and its Allocations (Member, dues year, amount), and SHALL offer no way to settle it again.

##### Scenario: Opening a settled Transfer

- WHEN the Operator opens the settle URL of the demo Transfer after its Settlement
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, and has no form

#### ADDED Requirement: Rates come from the Organization's Rates by year

The system SHALL take each dues year's Rate from the Organization's Rate row with the latest start on or before 1 January of that year, the earliest row also covering earlier years, with no Rate screen; and SHALL record on each Allocation the Rate of its year when it is saved.

##### Scenario: Configured Rate

- WHEN the Organization's only Rate is 100 zł and a Member owes for 2026
- THEN the settle screen shows „2026 (należne 100,00 zł)”, and allocating 100 zł pays 2026

##### Scenario: A Rate for a later year

- WHEN the Organization has a Rate of 120 zł from 2026 and of 150 zł from 2028, and a Member starting in 2026 has nothing allocated
- THEN the settle screen shows „2026 (należne 120,00 zł)”, „2027 (należne 120,00 zł)” and „2028 (należne 150,00 zł)”

##### Scenario: The Rate is recorded on the Allocation

- WHEN the Operator saves 120 zł to Ewa for 2026 at a Rate of 120 zł
- THEN the saved Allocation records a Rate of 120 zł

### Capability: transfers

#### MODIFIED Requirement: The register lists Transfers by page with their settlement state

The system SHALL list the Organization's Transfers by date, newest first, 50 per page, each with its Sender and marked in text as settled („Rozliczony”) when it has a saved Settlement or unsettled („Nierozliczony”) otherwise, with a „Rozlicz” link on unsettled rows only, and SHALL show the number of unsettled Transfers above the list.

##### Scenario: Second page

- WHEN the Organization has 51 Transfers and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the oldest Transfer only

##### Scenario: Page out of range

- WHEN the Operator opens `/operator/transfers?page=99` or `?page=abc`
- THEN the last page or the first page is shown

##### Scenario: Unsettled count

- WHEN the Organization has 3 Transfers and one has a saved Settlement
- THEN „Nierozliczone: 2” appears above the table

##### Scenario: A saved or settled id from elsewhere

- WHEN the Operator of A opens `/operator/transfers?saved=` or `?settled=` with the id of a Transfer of Organization B, an unknown id or a malformed value
- THEN page 1 is shown with no notice and no marked row, and the response holds no data of B

##### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the register shows „Nie ma jeszcze żadnych przelewów.” and a „Dodaj przelew” link, and no unsettled count

##### Scenario: New Transfers are unsettled

- WHEN a Transfer has just been added
- THEN the register labels it „Nierozliczony” and offers „Rozlicz”

##### Scenario: Settled Transfers offer no „Rozlicz”

- WHEN a Transfer has a saved Settlement
- THEN its row reads „Rozliczony” and has no „Rozlicz” link

##### Scenario: Rolled-back Settlement

- WHEN a Settlement of a Transfer fails and is rolled back
- THEN the register still labels it „Nierozliczony”

Frozen by: `apps/web/tests/integration/list-transfers.int.test.ts` and `apps/web/src/features/transfers/components/transfer-register.test.tsx`

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                         | What the Operator sees                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | The commit succeeds but the reply is lost                                    | The P08 message, which is then wrong. A retry gets „Ten przelew jest już rozliczony.”; the register shows the truth. Accepted, as #15 accepted it for a lost save reply.                                                                                                             |
| E2  | Two Operators settle the same Transfer                                       | The first wins; the second gets `settlement.already_settled` (step 1 serialises them on the Transfer row).                                                                                                                                                                           |
| E3  | Two Settlements of different Transfers over-pay one Member's year            | Serialised by the Member lock; the later one gets `settlement.exceeds_due` with the fresh amount due.                                                                                                                                                                                |
| E4  | An excess spills past the Transfer's year + 10                               | It stays on the original row; saving is refused with `exceeds_due` (P10). With a 120 zł Rate this needs over 1 300 zł for one Member.                                                                                                                                                |
| E5  | A Member's start year is after `lastYear`                                    | Their year list is empty; the row says „Wybierz rok z listy.” on save. Rare: a start date more than ten years after the Transfer.                                                                                                                                                    |
| E6  | The Transfer's currency differs from the Organization's (a currency changed) | `settlement.currency_mismatch` at the form level; nothing can be saved. No MVP path changes a currency.                                                                                                                                                                              |
| E7  | `allocations` JSON is malformed, too long (> 100 rows) or not an array       | Root `formErrors` „Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.”; nothing saved.                                                                                                                                                                            |
| E8  | A Member is added twice, or the same year twice for one Member               | The picker disables a Member already added; a repeated year is refused per row (P07).                                                                                                                                                                                                |
| E9  | The Transfer is deleted (#19) while the form is open                         | `transfer.not_found` on save.                                                                                                                                                                                                                                                        |
| E10 | A Rate row is added or changed by SQL after Settlements exist                | A new row for later years changes nothing before it. Changing a row whose years have Allocations reprices them, and a year paid in advance whose Rate rises shows as partly paid, against R07, until the Rate-change story's rule reads `rate_minor`. Out of scope (R07); see Risks. |
| E11 | 500 Members                                                                  | The picker is one long `<select>` (D17); the page carries about 500 Members' sums. M4 times it.                                                                                                                                                                                      |
| E12 | A database error mid-transaction                                             | Rollback; `settlement.save_failed` with P08's message; the log holds the event, action and error label only.                                                                                                                                                                         |

## 📝 Verification plan

**Automated** (PR 2's integration tests need Docker):

- `settle-transfer.int.test.ts`: the demo scene; R03, R09, R06 across two Transfers; a forced failure on the last insert (a `CHECK`-violating row injected through a test seam) leaves nothing; a rule failure after the claim leaves `version` unchanged; stale, already settled, unknown and foreign Transfer; a Member of B; two concurrent Settlements on one Member's year (`Promise.all`, exactly one wins); `createTransferAndSettleAction` redirects and a refused Settlement after it leaves the Transfer; each saved Allocation's `rate_minor`, with a second Rate row for a later year; logs carry no Sender, title or amount.
- `settle-form.int.test.ts`: `getSettleForm` returns every Member of A sorted, none of B, the sums and stored Rates per year, A's Rate rows only, the settled shape with its Allocations, and `null` for B's Transfer.
- `list-transfers.int.test.ts`: `settled` and `unsettledTotal` from Allocations; `settledId` handled like `savedId`.
- `migrations.int.test.ts`: raw inserts violating each new `CHECK` and each composite foreign key (an Allocation to B's Member or B's Transfer) are refused; the backfills.
- Authorization registry: `settleTransferAction` (with `crossOrgTargetInput`, `missingTargetInput`, `formData` and `successRedirect`), `createTransferAndSettleAction` (with `successRedirect`) and `getSettleForm`.
- Unit tests: the core (PR 1); `settle-transfer-form.test.tsx` (picker, rows, spread announcement, totals, errors); `transfer-register.test.tsx` („Rozlicz” on unsettled rows only, the settled notice); the schema and error messages.

**Manual QA** on the standalone server, demo seed, screenshots in the PR:

- **M1.** The demo scene from „Zapisz i rozlicz”; then „Rozlicz później” from the register on another Transfer.
- **M2.** R09: type 240 zł for one year and hear or read the status message; R03 remainder; a refused save keeps the rows.
- **M3.** A settled Transfer's settle URL; another Organization's id gives the not-found page.
- **M4.** 500 fixture Members: the page loads and a Member is found by keyboard type-ahead in the `<select>`; record the time to add one Member.
- **M5.** A native `multipart/form-data` POST of a valid Settlement without the `Next-Action` header gets a 303 to `?settled=<id>`.
- **M6.** Keyboard only and 360 px width on the settle screen and the register.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema:** one migration. Two new tables (`allocations`; `dues_rates`, backfilled with one row per Organization) and one new `NOT NULL` column with a backfill (`member_profiles.dues_start_date`); no existing column changes. Rollback keeps the migration.
- **§2 Environment variables:** none (Q2 keeps Rates in the database).
- **§3 HTTP:** the new page URL `/operator/transfers/[transferId]/settle` (with `?from=new`), already in the [standards' route table](../engineering-standards.md#routes), and `?settled=` on the register. Both become protected on release.
- **§4 Core exports (PR 1):** new only: `DuesYear`, `DuesYearError`, `duesYearFromNumber`, `duesYearOf`, `lastDayOfDuesYear`, `lastAllocatableYear`, `RateStep`, `RateSchedule`, `RateScheduleError`, `rateSchedule`, `Allocation`, `MemberDues`, `YearDues`, `DuesLedger`, `DuesLedgerError`, `duesLedger`, `SpreadRow`, `spreadExcess`, `ProposedAllocation`, `SettlementErrorCode`, `SettlementIssue`, `TransferSettled`, `settleTransfer`. Nothing renamed.
- **§5 Error codes:** new: the core's `dues_year.invalid`, `dues.currency_mismatch`, the `rates.*` codes and the `settlement.*` codes above; the action codes `settlement.already_settled`, `settlement.stale`, `settlement.save_failed` and `transfer.not_found`.
- **§6 Tooling:** the demo seed sets the start dates and the Rate row for new rows only.

## 📝 Risks & Impact Review

- **Money and schema (risk-high).** Allocations are the record behind every paid-through date. A wrong cap or sum lets a Member look paid or unpaid. Mitigations: the rules live once in the core with ≥ 90% branch coverage; the server re-checks inside a locked transaction; composite keys stop cross-Organization rows in the database.
- **Rate changes (D01, R07).** Dues are computed, so a Rate row decides every year it covers. A new row for later years leaves earlier years as they were. Changing an existing row, or raising the Rate for a year already paid in advance, would show a fully paid year as partly paid (120 zł paid, 30 zł due at 150 zł), against R07, until the R07 rule reads `allocations.rate_minor`. Acceptable because the MVP has one row and no path to change it (D01, D03). The Rate-change story builds that rule and refuses editing a row whose years have Allocations, so a change is always a new row.
- **Monthly dues periods (N03).** Out of the MVP; the shape keeps them possible. Names are period-neutral where the thing is not a year (`dues_rates`, `valid_from`, `rate_minor`, the ledger's dates), and pages and queries use only the core ledger's results (proposed standard below). A later migration would replace `allocations.dues_year` with `period_start` and `period_end` dates, filled with `make_date(dues_year, 1, 1)` and `make_date(dues_year, 12, 31)` (exact for every row, and yearly history stays valid), and drop the 1 January CHECK on `valid_from`. The real cost is the code (`DuesYear` becomes a period type; R06 and R09 per period; the year picker; the reports) and the product rules for an Organization that switches mid-year, which need the owner.
- **The dues start date (Q3)** is new member data with no screen. A wrong date shifts a Member's paid-through date. It is set by the seed and SQL only, like the rest of the MVP's member register (N02). Pro-rating stays out (N03), so only its year counts today.
- **Backfilled start dates.** Existing local databases get the profile's creation date. A demo database seeded before this migration therefore shows the seed day's year; re-seeding a fresh database gives the designed demo dates.
- **R09 runs in the browser.** If the client and server disagree (a stale page), the server wins and reports `exceeds_due`; no wrong row is saved.
- **The page needs JavaScript.** Same level as the #15 pages; M5 proves the server contract.
- **500 Members in one `<select>` (D17).** M4 measures it; D17's review trigger is after the MVP.
- **Two PRs (Q1).** PR 1 exports a core API with no app caller until PR 2. A change to it follows the rule in Dependencies: a spec revision, approved first.
- **#19 depends on this shape.** Deleting a settled Transfer must delete its Allocations first (the foreign key is `RESTRICT`); handoff below.
- **Reversibility.** Code and an additive migration. A Settlement itself is not reversible in the app: D03 says delete and re-enter (#19).

## 📝 Decisions in play

- **Relies on:** brief Key flow F2; R01–R06, R08, R09; R07 only through the stored Rate (Q2); D01, D03, D12, D14–D17, D24–D26, D29, D36; N02, N03; Glossary (Allocation, Settlement, Rate, paid-through date); Core acceptance check. [ADR-0002](../../../docs/adr/0002-core-boundary.md), [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md). Engineering standards: principles 1–5 and 7; Where dues logic belongs; ownership; Data and migrations (`version`, composite keys, `$transaction`). #15 spec Q1, Q14, Q16 and Follow-ups.
- **Approved with this spec (2026-11-26), applied in PR 2:**
  - A glossary term in the brief: **Dues start date** („składki należne od”): the date from which a Member owes dues; the first dues year is that date's year, at the full Rate (Q3, N03).
  - Engineering standards: "Where dues logic belongs" gains _"the R09 spread of an excess to the following years (`spreadExcess`)"_; "Data and migrations" gains _"A write that checks a rule across rows locks the rows it reads (`FOR UPDATE`, in id order) inside the transaction"_; and "Where dues logic belongs" also gains _"Pages and queries never compute dues years or periods; they use the core ledger's results"_. All three in PR 2.
- **Supersedes:** nothing. The prototype's P10 cap at 2035 becomes the Transfer's year + 10 (`lastAllocatableYear`).

## 📋 Phasing

- **PR 1** `feat(core): add dues ledger and settlement rules` (#20). Unblocks writing the #21, #22 and #24 specs; their implementations also need PR 2.
- **PR 2** `feat(web): settle a transfer across members and dues years` (#17, #23), after PR 1 merges.

Each step leaves `npm run check` green.

## 📋 Implementation Plan

**PR 1, Phase 1: Core (#20).** Prerequisite: none.

1. Add `dues-year.ts` (with `lastAllocatableYear`) and `rate-schedule.ts` (`rateSchedule` with several steps) with tests. **Exit:** `npm run check`.
2. Add `dues-ledger.ts` (`duesLedger`, `spreadExcess`) with table-driven tests for R01, R03–R06 and R09, the brief's examples and a mid-year start date. **Exit:** `npm run check`.
3. Add `settlement.ts` (`settleTransfer`) with tests for every error code, the demo scene and the two-Organization rejection; export the section 1 names from `index.ts`; record branch coverage of `dues-ledger.ts` and `settlement.ts` (≥ 90%) in the PR. **Exit:** `npm run check`.

**PR 2, Phase 2: Characterize.** Prerequisite: PR 1 merged.

4. Add tests that pin today's register: every row „Nierozliczony” with no „Rozlicz” link, and `unsettledTotal` equal to `total`, in `list-transfers.int.test.ts` and `transfer-register.test.tsx`. Commit alone. **Exit:** `npm run check`, `npm run test:integration`.

**Phase 3: Data (#23).** Prerequisite: Docker.

5. Add the `Allocation` model (with `rate_minor`), the `DuesRate` model, the start-date column, the `add_allocations_and_dues` migration with its `CHECK`s and backfills; update the demo seed, `buildOrganization` (a default Rate row), `buildMemberProfile`, add `builders/dues-rates.ts` and `builders/allocations.ts`; extend `migrations.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.

**Phase 4: Register and save (#23, #17).**

6. Derive `settled` and `unsettledTotal` from Allocations and add `settledId` to `listTransfers`; add the „Rozlicz” link and the settled notice; update the Phase 2 tests to the MODIFIED scenarios. **Exit:** `npm run check`, `npm run test:integration`.
7. Move #15's check and insert into `save-transfer.ts` without behaviour change (its existing tests stay green). Add `features/settlement/schemas.ts`, `queries.ts` (`getSettleForm`), `actions.ts` (`settleTransferAction`), `createTransferAndSettleAction`, the routes and the error messages. Register all three operations; add `settle-transfer.int.test.ts` and `settle-form.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration` (matrix and enforcement test included).

**Phase 5: Screen (#17).**

8. Add the settle page, `SettleTransferForm` and the settled view with render tests, and „Zapisz i rozlicz” on the add form. **Exit:** `npm run check`, `npm run build`.

**Phase 6: Docs, archive and QA.**

9. Apply the approved standards amendments and the brief's glossary term. **Archive the Delta** into `.ai/specs/capabilities/settlement.md` (new) and `.ai/specs/capabilities/transfers.md` (replace the register requirement, add the source). Run `npm run check`, `npm run build`, `npm run test:integration`, then M1–M6 with screenshots and the tested SHA in the PR. **Exit:** all green, M1–M6 passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **#19:** deleting a settled Transfer deletes its Allocations and the Transfer in one transaction, after the same `version` claim; each Member's ledger then recomputes. Correcting a settled Transfer is refused.
- **#24:** add the ledger's oldest unpaid year and offer it with the remainder, capped with `spreadExcess`, when a Member is added; the form's empty row (Q4) is the extension point.
- **#18, #21, #22:** read a Member's dues through `duesLedger` with the Organization's `RateSchedule` (from `dues_rates`) and the Member's start date; never store a paid-through date or compute dues years themselves.
- **Rate change (a new story, not filed):** the R07 rule in `duesLedger`, reading each Allocation's `rate` and deciding which stored Rate counts for a year; a Rate screen (D01's later work); refusing to edit or delete a `dues_rates` row whose years have Allocations.
- **#25:** the demo seed's start dates and Rate come from this story; the demo Transfers stay with #25.
