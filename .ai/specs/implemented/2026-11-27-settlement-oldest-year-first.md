# Settlement: the settle form offers the oldest unpaid year first

> ⚠️ Superseded by `.ai/specs/2026-11-30-settlement-suggest-and-next.md` (2026-11-30) — sections: Resolved decisions › Q3, in part (the block's Member selector lists every Member with no search; D54). Current state: see the new spec.

Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: Resolved decisions › Q4; Proposed Solution › 5. Pages and components, the Member block's empty rows; Dependencies › Downstream and Implementation Plan › Follow-ups, the #24 lines, in part (the offer is its own core function, not a ledger field, and is capped at what the year owes, not through `spreadExcess`); Edge Cases › E8, in part (Q5: a row's year list disables a year the Member's other rows hold; the save still refuses a repeat)

Status: **Approved, 2026-11-27.** The owner answered Q1–Q4 (Q4 was raised by the scope review) and approved the spec on 2026-11-27. Q5 was added by the owner on 2026-11-27, during implementation (PR #78).
Implemented: [#78](https://github.com/warnapl/open-members/pull/78). Moved to `implemented/` on 2026-12-01.
Story: [#24](https://github.com/warnapl/open-members/issues/24) `settlement/oldest-year-first` · Epic [#8](https://github.com/warnapl/open-members/issues/8) · Depends on [#17](https://github.com/warnapl/open-members/issues/17) (merged as `34ee9736`)
Design authority: [product brief](../product-brief.md) (Key flows F1 step 4 and F2 step 3; R02, R04, R05, R09; D15, D17, D18, D29, D36; N02, N03) · [engineering standards](../engineering-standards.md) (Where dues logic belongs: _"The allocation suggestion (oldest unpaid year first)"_) · [#17 spec](2026-11-26-settlement-settle-transfer.md) (Q4, Q7, section 5)
Reference, not an accepted design (D36): [F1 discovery prototype, revision 001](../../prototypes/discovery/f1-add-transfer-and-settle/revision-001/README.md), assumption P04, adopted with the changes in Q2 and Q3.

## 📝 TLDR

When an Operator (for example the treasurer) adds a Member on the settle screen, the form will fill in one row with that Member's oldest unpaid dues year (R04) and what it still owes, capped at the part of the Transfer not yet assigned. „Dodaj rok” will fill in the next year that still owes something, for an advance payment (R05), and each Member block will get a selector to swap its Member, which recomputes the offer. Today the form adds empty rows and the Operator reads the paid-through date, chooses the year and types the amount by hand (#17 Q4). The change is in the settle form and one new pure function in `packages/core`; the save, the server's checks, the schema and the routes stay as #17 shipped them.

## 📝 Resolved decisions (owner, 2026-11-27)

| #   | Decision                                                                                                                                                                                                                                                                                                                                           | Source it settles                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **Adding a Member fills in one row:** the oldest year from the Member's start year that still owes something, with what it owes capped at the Transfer's unassigned remainder. The demo scene needs no typing (Ewa 2026 – 120 zł, Kuba 2026 – 120 zł). The second criterion of #24 is met through „Dodaj rok” (Q2) or by raising the amount (R09). | #24 criteria 1, 2; brief, Demo scenario; prototype P04. Owner: _"a"_.                                                                                                                             |
| Q2  | **„Dodaj rok” fills in the oldest year after the Member's latest row that still owes something,** counting the rows already in the form, with what it owes capped at the remainder. When no year up to the last allocatable year owes anything, the row is empty, as today.                                                                        | #24 criterion 2; brief F2 step 3 (R05); prototype P04 (_"„Dodaj kolejny rok” proposes the year after the latest one shown"_). Owner: _"a"_.                                                       |
| Q3  | **Each Member block has its own Member selector.** Choosing another Member swaps the block's Member and replaces its rows with a fresh offer for the new Member.                                                                                                                                                                                   | #24 criterion 3; brief F2 step 3: _"The Operator can change the Member or the year."_ Owner: _"b"_.                                                                                               |
| Q4  | **One spec and one PR, the selector included.** The selector can ship without the offer, but #24's criterion 3 is part of the story and Q3 is how it is met, so #24 does not close without it; together they are a small change to one form.                                                                                                       | Scope review (one deployable capability per spec). Owner: _"a"_.                                                                                                                                  |
| Q5  | **A row's year list disables the years the Member's other rows already hold,** labelled „– już wybrany”, so one Member cannot get the same year twice. The row's own year stays selectable; removing the other row makes the year available again. The save still refuses a repeat (`settlement.duplicate_year`, P07).                             | Owner, 2026-11-27, during implementation: _"disable already selected option so we can't do 2x the same year"_. Supersedes the default "the year list stays as #17 shipped it" and #17 E8 in part. |

The skeleton's proposed defaults drew no objection: the offer is computed once, when a row is added or a Member swapped, and never rewrites rows afterwards; the year list stays as #17 shipped it (until Q5, which disables the years other rows hold); the offer is a core function; one PR.

## 📝 Problem and user outcome

**Problem.** _"A Member has no self-service view of their dues … with 200–300 people the questions take real board time, especially during renewals."_ [INT] The treasurer's rule is fixed: money first covers the oldest unpaid year (R04), and advance payments cover the following years (R05). Today the Operator applies that rule by hand for every Member of every Transfer: read „Składka opłacona do”, find the first year not marked „(opłacony)”, choose it and type the amount. The brief plans the offer for F1 step 4 and F2 step 3, and D18 builds it right after #17.

**What happens today** (code at `34ee9736`; it matches the #17 spec in the area this story touches, so there is no prior-spec drift):

- „Dodaj członka” adds a block with one row whose year is „Wybierz rok” and whose amount is empty (`settle-form-state.ts`, `addMember`, commented _"Q4: one empty row; offering a year and an amount is #24"_). „Dodaj rok” adds another empty row (`addRow`). Both are pinned by `settle-transfer-form.test.tsx` („adds the picked Member with one empty row…”, „adds and removes rows and Members”).
- A Member block is a `<fieldset>` whose legend is the Member's label; the only way to change a block's Member is „Usuń członka” and adding another. Blocks are keyed and addressed by Member id.
- The year `<select>` runs from the Member's start year to `lastAllocatableYear`, with what each year owes; paid years are disabled as „(opłacony)” (`yearOptions`).
- When an amount loses focus or its year changes, the core's `spreadExcess` moves an excess to the following years that owe something and announces it (R09).
- The core's `DuesLedger` gives `startYear`, `paidThrough` and `yearDues(year)`; nothing returns an oldest unpaid year.

**Outcome (future behaviour).**

- For a 240 zł Transfer, „Dodaj członka” for Ewa adds her block with „2026 (należne 120,00 zł)” chosen and 120,00 zł, and announces „Dodano: Nowak Ewa (#0001). Proponowany rok 2026: 120,00 zł.” Adding Kuba then offers his 2026 with the remaining 120,00 zł, and „Zapisz rozliczenie” saves without any typing.
- A Member paid through 2025 with nothing for 2026 is offered 2026 for a Transfer from January 2027 (R04).
- A Member paid through 2026 is offered 2027 for a 240 zł Transfer; „Dodaj rok” then offers 2028 with the remaining 120,00 zł (R05).
- A fully paid year is never offered. When nothing is left to assign, the year is offered with an empty amount.
- The selector at the top of a block swaps its Member: the rows are replaced with the new Member's offer, and the old Member becomes available in the picker again.
- Every offered year and amount stays editable; raising an amount above what the year owes moves the excess on, as #17 does (R09).

## 📋 Closing #24

| Criterion                                                                                          | Proven by                                                                                      |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Paid through 2025, nothing for 2026; 120 zł from January 2027 → 2026 offered                       | `allocation-offer.test.ts`; `settle-transfer-form.test.tsx` (scenario „Arrears first”)         |
| Paid through 2026; 240 zł → 2027 and 2028 offered                                                  | `allocation-offer.test.ts`; `settle-transfer-form.test.tsx` (scenario „Paying ahead”)          |
| The Operator can change the Member or the year before saving                                       | `settle-transfer-form.test.tsx` (scenario „Changing the Member”; year changes as in #17)       |
| A fully paid year is never offered                                                                 | `allocation-offer.test.ts` (paid, partly paid, paid in advance, nothing owed up to `lastYear`) |
| An amount raised above what the offered year owes moves to the following years, oldest first (R09) | `settle-transfer-form.test.tsx` (scenario „Raising an offered amount”), on top of #17's tests  |

## 📋 Scope and exclusions

**In scope:** `packages/core/src/allocation-offer.ts` (`offerAllocation`) with table-driven tests, exported from `index.ts`; the settle form's reducer (`addMember`, `addRow`, a new `changeMember` event, a stable key per block), the block's Member selector, a year list per row that disables the years the block's other rows hold (Q5), the offer announcements; unit, render and E2E tests; archiving the Delta.

**Out of scope** (with the source):

- A suggested Member from the title or Sender (D15, after the MVP); search in either selector (D17, N02).
- Re-offering after the fact: removing a Member, editing a row or changing a year never rewrites other rows (Q1 default).
- Any change to the save, `settleTransfer`, `getSettleForm`, error codes, routes or schema. The server keeps deciding (#17 section 4).
- Resignations and "still a Member" (R04's wording): there are no former Members in the MVP (N03), so every listed Member is offered by R04.
- Pro-rated first years (N03); Rate changes and R07.

## 📝 Applicable domain rules

1. **Money first covers the oldest unpaid dues year** (R04): the offer for a block starts at the oldest year from the start year that still owes anything, whatever the Transfer's date.
2. **Advance payments cover the following years after the paid-through date** (R05): „Dodaj rok” offers the next year after the block's latest row that still owes anything.
3. **An Allocation never exceeds what is still due for its year** (R09, D29): an offer is at most what its year still owes after the block's rows; raising it moves the excess with `spreadExcess`.
4. **One Transfer may be split across Members and years; the title is only a hint** (R02): the offer is a starting point the Operator may change.
5. **Members are picked by hand from all Members, without search** (D15, D17), in the block's selector as in the picker.

## 📝 Research

Checked from product knowledge, not re-verified on 2026-11-27:

- **QuickBooks** ("Receive payment") and **GnuCash** ("Process payment") apply a payment to the customer's oldest open invoices first and let the user change the split before saving; an amount above the open total becomes a prepayment. That is R04 and R05, with R09 in place of a credit balance.
- **Odoo** reconciliation proposes the oldest open item for a bank line and lets the user swap the partner on the line, which recomputes the proposal. That supports Q3: changing who the money is for gives a fresh proposal rather than keeping amounts computed for someone else.
- **CiviCRM** renews a membership from its current end date, not from the payment date, the same as R05 measured from the paid-through date.
- **Complexity we skip:** matching rules and a suggested payer (D15), automatic re-balancing of other lines when one changes, and credit balances (R09).

## 📝 Architecture

- **Primary module:** `apps/web/src/features/settlement/components/` (`settle-form-state.ts`, `settle-transfer-form.tsx`). Client-side only, as #17's R09 move is.
- **New core function:** `offerAllocation` in `packages/core/src/allocation-offer.ts`, built on the `DuesLedger` the form already builds per Member. The client calls it the way it calls `spreadExcess`; the standards already place "the allocation suggestion (oldest unpaid year first)" in the core.
- **Unchanged:** `getSettleForm` already sends each Member's start date and sums per year, the Rate rows and `lastYear`, which is everything the offer needs, so no query, action, schema or route changes. On save the server re-checks every row with `settleTransfer` inside its locked transaction (#17 section 4); an offer that is stale or wrong is refused there like a typed one.
- **No data model change**, so no data-model graph.
- **Consumers:** the settle screen, reached from the register's „Rozlicz” and from „Zapisz i rozlicz” on the add form (F1 step 4, F2 step 3). The F3 import (#16) and the corrections of #19 do not use the settle form's offer.

## 📝 Proposed Solution

### 1. Core (`packages/core/src/allocation-offer.ts`)

```ts
/**
 * R04, R05, R09: the row the settle form offers for one Member. Searches from the year after
 * `after`, or from `ledger.startYear` when `after` is null, and returns the oldest year up to
 * `lastYear` that still owes something, with what it owes capped at `remainder` (0 when
 * nothing is left to assign). `null` when no such year exists.
 */
export function offerAllocation(
  ledger: DuesLedger,
  after: DuesYear | null, // the latest year among this Member's rows in the form; null for none
  remainder: Money, // the Transfer's amount not yet assigned in the form, never negative
  lastYear: DuesYear,
): SpreadRow | null;
```

- "Still owes something" is `yearDues(year).due > 0`. The form's rows matter only through their latest year (Q2): every year searched lies after it, so no row of the form holds it, and a row's own year is never offered twice (P07).
- With no rows this is the oldest unpaid year: the year after `paidThrough`, or `startYear` when `paidThrough` is `null`, unless that year is past `lastYear`.
- A partly paid year is offered with what it still owes (60 zł of 120 zł). A year paid in advance by an earlier Transfer is skipped.
- No `today`: R04 and R05 are by year order (as `duesLedger`). The pure function assumes that `remainder` and `ledger.yearDues(year).due` use the same currency. The form checks this before calling it.
- **Tests** (`allocation-offer.test.ts`, table-driven, named by behaviour, ≥ 90% branch coverage with the ledger code): the brief's R04 example (paid through 2025, nothing for 2026, a January 2027 Transfer → 2026); paid through 2026 with 240 zł → 2027, then with a 2027 row → 2028; a partly paid year; a year paid in advance skipped; a remainder smaller than the due; a remainder of 0 → the year with 0; nothing owed up to `lastYear` → `null`; a start year after `lastYear` → `null`; with `after` set, the next owing year after it, even when `after` itself still owes something; a Rate step in a later year giving that year's due.

### 2. The form's state (`settle-form-state.ts`)

- **`MemberBlock` gains `key: number`,** taken from `nextKey` like row keys, so a block keeps its identity (and its focus) when its Member changes. React keys and the block markup use `block.key`; events keep addressing blocks by Member id, which stays unique within the form.
- **`unassigned(context, state): Money`:** the Transfer's amount minus the sum of every row's parsed amount, at least 0; a row whose amount does not parse counts as 0. `totalsText` and the offer share the sum, so the running total and the offer never disagree.
- **`offeredRow(context, state, memberId, rows)`:** returns an empty row if the Member's ledger is unavailable or `context.currency` differs from `context.schedule.currency` (ADR-0004). Otherwise it takes the latest year among the block's rows that have one (or null), calls `offerAllocation` with it, `unassigned` and `lastYear`, and returns a `FormRow`: the offered year and `amountText(amount)`, an empty amount when the offer is 0, or an empty row when the offer is `null`. Saving still uses the existing currency validation.
- **`addMember`:** as today, but the new block's row is `offeredRow` with no rows. Announces „Dodano: Nowak Ewa (#0001). Proponowany rok 2026: 120,00 zł.”, „Dodano: Nowak Ewa (#0001). Proponowany rok 2026.” for an empty amount, or „Dodano: Nowak Ewa (#0001).” when nothing is offered.
- **`addRow`:** appends `offeredRow` with the block's rows; announces „Proponowany rok 2028: 120,00 zł.”, „Proponowany rok 2028.” for an empty amount, or „Żaden kolejny rok nie jest należny.” when the offer finds no owing year. If a missing ledger or currency mismatch prevents an offer, it adds an empty row and clears the previous announcement. The rows are not re-sorted; a later year or amount edit sorts them as today.
- **`changeMember { memberId, to }` (new, Q3):** ignored when `to` equals `memberId`, is not a listed Member, or already has a block. Otherwise the block takes `to`, its rows are dropped and replaced by one `offeredRow` for `to`, computed with `unassigned` after the dropped rows are released. Announces „Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.” (or the shorter forms). The dropped and the offered rows count as edited (`editedRowKeys` names removed and added keys), so the dropped rows' stale server errors disappear.
- **The offer runs once per event.** No other event re-offers (Q1 default). The reducer stays pure: the offer reads only `context` and the state it is given (React StrictMode runs it twice).

### 3. The block's markup (`settle-transfer-form.tsx`)

- Under the legend, before the start and paid-through lines: a `NativeSelect` labelled „Zmień członka”, with `id` from the block key. It lists every Member in the picker's order and label; the block's own Member is selected; Members of other blocks are disabled with „– już dodany”. There is no empty option, so a block always has a Member. `onChange` sends `changeMember`; focus stays on the selector, since the block key does not change.
- The legend, the row group names („Nowak Ewa (#0001), wiersz 1”) and the sr-only suffixes of „Dodaj rok”, „Usuń członka” and „Usuń” follow the new Member.
- The picker's options mark a swapped-out Member as available again and the new one as „– już dodany”; nothing else in the picker changes.
- **Q5:** each row's year list disables a year held by another row of the same block, labelled „2026 (należne 120,00 zł) – już wybrany”. A paid year stays „(opłacony)”. The row's own year is never disabled for itself. The reducer still accepts any year; the server refuses a repeat as #17 does.
- Announcements go to the existing `role="status"` region, replacing the previous one, so a screen reader hears the offer without moving focus. After „Dodaj członka”, focus returns to the picker as today; after „Dodaj rok”, it stays on the button.

## 📝 Delta

### Capability: settlement

#### MODIFIED Requirement: The settle screen shows the Transfer and every Member

The system SHALL show the Transfer's date, amount, Sender and title, and a Member picker listing every Member of the Organization, with no search; each added Member shows their dues start date, paid-through date, the amount still due per year, and a selector listing every Member that swaps the block's Member. A row's year list SHALL disable a year that another row of the same Member holds.

##### Scenario: Picker

- WHEN the Organization has 3 Members and the Operator opens the settle screen
- THEN the picker lists those 3 as „Nazwisko Imię (#0000)”, sorted by last name, and no other Organization's Member

##### Scenario: Partly paid year

- WHEN a Member has 60 zł allocated to 2026 at a Rate of 120 zł and is added
- THEN the year list shows „2026 (należne 60,00 zł)”, and a fully paid year is shown disabled as „(opłacony)”

##### Scenario: A year another row holds

- WHEN a Member's first row holds 2026 and the Operator presses „Dodaj rok”
- THEN the second row's year list shows 2026 disabled as „2026 (należne 120,00 zł) – już wybrany”, while the first row can still choose 2026

##### Scenario: Changing the Member

- WHEN Ewa's block holds 2026 – 120 zł of a 240 zł Transfer and the Operator chooses Kuba in its „Zmień członka” selector
- THEN the block shows Kuba with his offer, 2026 – 120,00 zł if he owes 2026 in full, „Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.” is announced, Ewa is available in the picker again, and Kuba is disabled in it as „– już dodany”

Frozen by: `apps/web/src/features/settlement/components/settle-transfer-form.test.tsx`

#### ADDED Requirement: Adding a Member offers their oldest unpaid year

The system SHALL fill the first row of an added Member with the oldest dues year from their start year that still owes something (R04), up to the last allocatable year, and with what that year still owes capped at the Transfer's unassigned remainder; the amount SHALL be empty when nothing remains, and the row SHALL be empty when no year owes anything. A fully paid year SHALL never be offered.

An offer on adding a Member, adding a year or changing a Member requires an available ledger and a Transfer in the Rate schedule's currency. Otherwise the system SHALL add or replace the row with empty fields. The existing save validation still applies.

##### Scenario: Arrears first

- WHEN a Member is paid through 31.12.2025 with nothing allocated to 2026 and the Operator adds them to a 120 zł Transfer dated January 2027
- THEN their row shows 2026 and 120,00 zł, and „Dodano: … Proponowany rok 2026: 120,00 zł.” is announced

##### Scenario: The demo scene

- WHEN the Operator adds Ewa and then Kuba, who both owe 2026 in full, to a 240 zł Transfer
- THEN each row shows 2026 and 120,00 zł, the total reads „Przypisano: 240,00 zł z 240,00 zł.”, and saving settles the Transfer with no year chosen or amount typed

##### Scenario: Partly paid oldest year

- WHEN a Member's oldest unpaid year, 2026, holds 60 zł of a 120 zł Rate and 240 zł is unassigned
- THEN the row offers 2026 with 60,00 zł

##### Scenario: Nothing left to assign

- WHEN the whole Transfer is already assigned and the Operator adds another Member who owes 2026
- THEN the row offers 2026 with an empty amount, and the total is unchanged

##### Scenario: Raising an offered amount

- WHEN the row offers 2026 with 120,00 zł, 2027 owes 120 zł, and the Operator changes the amount to 240 zł and leaves the field
- THEN 2026 keeps 120,00 zł, a 2027 row with 120,00 zł appears, and „Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.” is announced (R09)

#### ADDED Requirement: „Dodaj rok” offers the next year that still owes

The system SHALL fill a row added with „Dodaj rok” with the oldest year after the Member's latest row in the form that still owes something (R05), up to the last allocatable year, and with what it owes capped at the unassigned remainder; the row SHALL be empty when no such year exists.

##### Scenario: Paying ahead

- WHEN a Member is paid through 31.12.2026, the Operator adds them to a 240 zł Transfer and then presses „Dodaj rok”
- THEN the first row offers 2027 with 120,00 zł and the second 2028 with 120,00 zł

##### Scenario: A year paid in advance

- WHEN the Member's latest row is 2026 and 2027 is already fully paid
- THEN „Dodaj rok” offers 2028

##### Scenario: Nothing owed ahead

- WHEN no year after the Member's latest row, up to the Transfer's year + 10, owes anything
- THEN „Dodaj rok” adds an empty row and „Żaden kolejny rok nie jest należny.” is announced

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                  | What the Operator sees                                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Every year from the start year to the Transfer's year + 10 is paid                                    | An empty row and „Dodano: … .” with no year; the year list shows only disabled years, and saving with that row says „Wybierz rok z listy.” (#17 E5).                                              |
| E2  | The Member's start date is after the Transfer's date (Kuba from 2026-02-01, a Transfer of 15.01.2026) | His start year, 2026, is offered: R04 is by year order, not by the Transfer's date (#17, `duesLedger`).                                                                                           |
| E3  | Another row's amount does not parse                                                                   | It counts as 0 in the remainder and displayed total. Saving is refused with the row's parse error (#17). Correcting the amount can put the total over the Transfer; other rows keep their offers. |
| E4  | The Operator removes a Member or lowers an amount after an offer                                      | The other rows stay as they are; the total shows the new remainder. No row is re-offered (Q1 default).                                                                                            |
| E5  | The Operator swaps a Member whose rows had server errors                                              | The rows are replaced, so their errors disappear; a form-level error also clears, as after any edit (prototype fix 2).                                                                            |
| E6  | The Member's latest row is a year with a gap before it (2026 and 2028 rows, 2027 owes)                | „Dodaj rok” offers the year after 2028 (Q2: after the latest row). The Operator can choose 2027 in the row's year list.                                                                           |
| E7  | Another Operator settles a Transfer for the same Member while the form is open                        | The offer is computed from the page's data and may be stale; the server refuses the row with `settlement.exceeds_due` and the fresh due (#17 E3).                                                 |
| E8  | The Transfer currency matches the Rate schedule and uses 0 or 3 minor-unit digits                     | `amountText` formats the offered amount with the shared currency's digits, as #17's spread does.                                                                                                  |
| E9  | JavaScript is off                                                                                     | The settle screen does not work, as in #17; the server contract is unchanged.                                                                                                                     |
| E10 | The Transfer currency differs from the Rate schedule's currency                                       | Adding a Member, adding a year or changing a Member yields an empty row. No amount from the Rate schedule is shown as an offer in the Transfer's currency. The save checks remain those of #17.   |

## 📝 Verification plan

**Automated:**

- `packages/core/src/allocation-offer.test.ts`: the cases in section 1, with branch coverage reported in the PR.
- `settle-transfer-form.test.tsx` (reducer and markup): each Delta scenario; the offer announcements; `changeMember` ignoring the same Member, an unknown id and a Member already in a block; a block keeping its key across a swap; `editedRowKeys` naming the dropped and the offered rows; the reducer giving the same result twice for the same input (StrictMode); the block selector's label, options and disabled Members; the picker marking a swapped-out Member available again.
- Q5: a year held by another row is disabled in a row's list with „– już wybrany”, the row's own year is not, and removing the other row enables it again.
- Exercise E10 on all three offer events with a mismatched schedule and Transfer. The rows stay empty and no offer is announced. The matching-currency Delta scenarios verify that the guard still allows offers.
- `apps/web/e2e/settle-transfer.spec.ts` (a fresh Testcontainers database with the demo seed): the existing journey, updated to the offered rows; a new journey on a new 240 zł Transfer dated in 2026: add Ewa and Kuba, check 2026 – 120,00 zł for each and „Przypisano: 240,00 zł z 240,00 zł.”, then swap Kuba for Ola (from 2025-01-15, nothing paid) in his block and check her offer of 2025 – 120,00 zł, the arrears case. It does not save, so the other journeys see the seed unchanged.
- No integration test changes: no query, action, guard or schema changes. The authorization registry is unchanged.

**Manual QA** on the standalone server with the demo seed, screenshots in the PR:

- **M1.** The demo scene from „Zapisz i rozlicz”, saved without typing; the register shows „Przelew został rozliczony.”
- **M2.** Arrears and paying ahead with Ola through the app, no SQL: on a 240 zł Transfer, adding her offers 2025; „Dodaj rok” offers 2026; save. On a second Transfer, adding her offers 2027, and 2025 and 2026 show as „(opłacony)”.
- **M3.** Swap a Member with the keyboard only: focus stays on the selector; 360 px width. Screen-reader announcements (NVDA or VoiceOver) are recorded as evidence where a reader is available, not as a gate; the `role="status"` text is asserted by the unit tests.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema, §2 Environment variables, §3 HTTP, §5 Error codes, §6 Tooling:** no change.
- **§4 Core exports:** one new export, `offerAllocation`. Nothing renamed or changed.

## 📝 Risks & Impact Review

- **Automation bias (product).** An Operator may accept an offer without reading it, for example for a payer who asked for a later year. The offer is visible (chosen year, amount, the P06 note and the announcement) and editable, and a wrong Settlement is fixed by deleting it (D03, #19). Whether treasurers trust the offer too much is not known; M2 and the walk-through the prototype README asks for (P04) are the checks.
- **Swapping discards the block's rows (Q3).** A Member swapped by mistake loses typed amounts. They can be swapped back, which gives the offer again, not the typed rows. Accepted: rows for one Member's years and dues mean nothing for another's, and keeping them would offer paid years or exceed what is due.
- **The offer runs in the browser.** If the page is stale, the server refuses with `exceeds_due` (#17); no wrong row is saved.
- **Reversibility.** Code only, in one PR; reverting it restores #17's empty rows. No data is written differently: an offered Settlement is saved through the same action and checks as a typed one.

## 📝 Decisions in play

- **Relies on:** brief Key flows F1 step 4 and F2 step 3; R02, R04, R05, R09; D03, D15, D17, D18, D29, D36; N02, N03; Demo scenario. Engineering standards: Where dues logic belongs (the allocation suggestion; callers do no year arithmetic); UI (labels, keyboard). #17 spec: Q4 (superseded), Q7, sections 3–5.
- **Proposes to supersede:** in the #17 spec, Q4 and the empty rows of section 5, by this spec's Q1–Q3 (owner: Damian Tarnacki, answered 2026-11-27). Nothing in the brief.

## 📋 Phasing

One PR, `feat(web): offer the oldest unpaid year when settling` (#24). Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: Core.** Prerequisite: none.

1. Add `packages/core/src/allocation-offer.ts` with `offerAllocation` and `allocation-offer.test.ts` (section 1 cases); export it from `index.ts`. **Exit:** `npm run check`, branch coverage of the file ≥ 90%.

**Phase 2: Characterize.**

2. Confirm `settle-transfer-form.test.tsx` pins today's behaviour this story changes: one empty row on „Dodaj członka”, an empty row on „Dodaj rok”, and a block's markup with no Member selector. Add the last assertion, which is missing; commit alone. **Exit:** `npm run check`.

**Phase 3: Offer.**

3. Give `MemberBlock` a `key`, add `unassigned` and `offeredRow`, and offer on `addMember` and `addRow` with their announcements; update the Phase 2 tests to the ADDED scenarios. **Exit:** `npm run check`.
4. Add `changeMember` and the block's „Zmień członka” selector; update the markup test to the MODIFIED scenario. **Exit:** `npm run check`, `npm run build`.

**Phase 4: Journeys, archive and QA.** Prerequisite: Docker.

5. Update and extend `apps/web/e2e/settle-transfer.spec.ts` (Verification plan). **Exit:** `npm run build`, `npm run test:e2e`.
6. **Archive the Delta** into `.ai/specs/capabilities/settlement.md`: replace „The settle screen shows the Transfer and every Member”, add the two new requirements, each with `Source: .ai/specs/implemented/2026-11-27-settlement-oldest-year-first.md`. Remove the `Q4 … #24` comment in `settle-form-state.ts`. Run `npm run check`, `npm run build`, `npm run test:e2e`, then M1–M3 with screenshots and the tested SHA in the PR. **Exit:** all green; M1, M2 and M3's keyboard and width checks passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **After the MVP (D15):** a suggested Member from the title or Sender can preselect the picker; `offerAllocation` then fills that Member's row unchanged.
