# Operator panel: an Operator corrects or deletes a Transfer

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the `/operator…` URLs, wherever they appear. Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-24-operator-panel-add-transfer.md
Extends: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md

Status: **Approved (revision 1), 2026-11-26.** The owner approved revision 1 on 2026-11-26, with the route-table and BACKWARD_COMPATIBILITY.md amendments it proposes. The owner answered Q1–Q4 the same day; the skeleton's proposed defaults P1–P7 drew no objection (P6 is narrowed below). Implementation starts after #17's PR 2 has merged (Q1).
Implemented: [#59](https://github.com/warnapl/open-members/pull/59). Moved to `implemented/` on 2026-12-01.
Story: [#19](https://github.com/warnapl/open-members/issues/19) `operator-panel/edit-transfer` · Epic [#7](https://github.com/warnapl/open-members/issues/7) · Depends on [#17](https://github.com/warnapl/open-members/issues/17) (spec approved, code not merged)
Design authority: [product brief](../product-brief.md) (Key flow F4; R06, R08; D01, D03, D26, D28) · [engineering standards](../engineering-standards.md) · [#15 spec](2026-11-24-operator-panel-add-transfer.md) (Q14, Follow-ups: #19 handoff) · [#17 spec](2026-11-26-settlement-settle-transfer.md) (section 4, E9, Follow-ups) · [#16 spec, draft](2026-11-25-operator-panel-import-csv.md) (Q4, Q8)

## 📝 TLDR

An Operator (for example the treasurer) will be able to correct an unsettled Transfer's date, amount, Sender or title, and delete any Transfer after a confirmation page that shows what goes. Deleting a settled Transfer also removes its Allocations; the page shows, for each affected Member, the paid-through date now and after, and what each reopened dues year will owe at its own year's Rate. The Operator then enters the Transfer again and settles it anew (D03). Today a saved Transfer cannot be changed or removed in the app, so a typo, a duplicate import (D28), a Transfer that is not dues (D26) or a wrong Settlement has no fix. The story adds no table, column or core rule: deletion is a hard delete with no trace in the app (D26), and every write is checked against the Transfer's `version` inside one Organization-scoped transaction.

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                                                                                                                      | Source it settles                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Q1  | **One spec, one PR, built after #17's PR 2 merges.** The `allocations` table and the derived settled state exist from the start, so there is no interim behaviour. Correction and deletion share the edit page, the `version` claim and the register links; split, neither half removes the other's dependency on #17's code. | Issue #19: _"Depends on: #17"_. Split check (skill rule). Owner: _"a"_.                    |
| Q2  | **Before deleting a settled Transfer the Operator sees every Allocation that goes (Member, year, amount) and, per affected Member, the paid-through date now and after the deletion, with each reopened year's amount due.** Computed with #17's `duesLedger`; nothing is stored.                                             | Brief, F4: _"what the Operator is told before deleting a settled Transfer"_. Owner: _"a"_. |
| Q3  | **Deleting an unsettled Transfer uses the same confirmation page, shorter:** the Transfer's details and „Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.”                                                                                                                                            | D26: _"The app keeps no trace of it"_. Owner: _"a"_.                                       |
| Q4  | **The confirmation is its own page, `/operator/transfers/[transferId]/delete`.** The standards' route table and BACKWARD_COMPATIBILITY.md's page list gain it.                                                                                                                                                                | The route table lists only `[transferId]/edit`. Owner: _"a"_.                              |

The skeleton's defaults, unchanged unless noted: **P1** hard delete, no success log; **P2** correction covers all four fields, through #15's `checkTransfer`, in the Transfer's stored currency, with no duplicate check; **P3** one `version` claim per write; **P4** no schema change, the `allocations` foreign key stays `RESTRICT`; **P5** landing in the register with a notice; **P6** „Edytuj” and „Usuń” on register rows, _narrowed: #17's read-only settled view gets no new link, because its row in the register already has „Usuń” and the confirmation page lists the same Allocations_; **P7** Members are not notified.

## 📝 Problem and user outcome

**Problem.** A typed Transfer can carry a typo; an import can bring in a duplicate (D28) or a transfer that is not dues (D26); a Settlement can be wrong. The brief's answer to each is F4: correct the unsettled Transfer, or delete it, and for a wrong Settlement delete the settled Transfer and enter it again (D03). Until F4 exists every such mistake stays in the register and in „Nierozliczone”, and #16 cannot merge: its Q8 gates the merge on #19, because every recovery from a mistaken import is a correction or a deletion.

**What happens today** (code at `c67c99b9`):

- `createTransferAction` is the only write on `transfers` (`apps/web/src/features/transfers/actions.ts`). There is no edit or delete action, page or link; the route table lists `[transferId]/edit` as a future story.
- `transfers.version` exists with `CHECK (version >= 1)`, unused.
- No Allocations exist yet: the #17 spec is approved and its code is not merged. #17 adds `allocations` with a `RESTRICT` foreign key to `transfers`, derives `settled` and `unsettledTotal` from Allocations, adds „Rozlicz” to unsettled rows and `?settled=` to the register, claims a Transfer by bumping its `version`, and answers a deleted Transfer with `transfer.not_found` (its E9).
- The #15 code matches its spec, so there is no prior-spec drift. This spec designs against the approved #17 spec; any difference found when #17's PR 2 lands is a revision of this spec.

**Outcome (future behaviour).**

- Each register row has „Usuń”; an unsettled row also has „Edytuj”.
- „Edytuj” opens #15's form filled with the Transfer's values. „Zapisz” saves under #15's rules and lands on the register page that holds the Transfer, with „Przelew został zmieniony.” and the row marked „Edytowany”.
- A settled Transfer's edit URL says „Rozliczonego przelewu nie można edytować. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.” with a link to its deletion page.
- „Usuń” opens „Usuń przelew”: the Transfer's details; for a settled one, its Allocations and, per Member, „Nowak Ewa (#0001): składka opłacona do 31.12.2026 → brak” and „Rok 2026 będzie znowu należny: 120,00 zł.” After „Usuń przelew” the register shows „Przelew został usunięty.” on the page the Transfer was on, and „Nierozliczone” drops by one if it was unsettled.

## 📋 Closing #19

| Criterion                                                                                                                                | Proven by                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An unsettled Transfer is corrected or deleted → saved                                                                                    | `correct-transfer.int.test.ts`, `delete-transfer.int.test.ts`, M1, M2                                                                                                        |
| A settled Transfer: only deletion is offered, not correction                                                                             | `transfer-register.test.tsx` (no „Edytuj” on settled rows), the edit page's render test, `correct-transfer.int.test.ts` (`transfer.settled`, nothing written)                |
| Ewa's 2026 fully paid by a settled Transfer; deleted → its Allocations gone, paid-through no longer covers 2026, 2026 due at 2026's Rate | `delete-transfer.int.test.ts` (ledger read after the delete, with a second Rate row for a later year), `transfer-deletion.int.test.ts` (the confirmation's before/after), M3 |
| Any correction or deletion is saved in full or not at all                                                                                | `delete-transfer.int.test.ts` (forced failure after the Allocations are deleted), `correct-transfer.int.test.ts` (stale and settled leave the row unchanged)                 |
| An unsettled non-dues Transfer, or a duplicate import, deleted → leaves the register and „Nierozliczone” (D26, D28)                      | `delete-transfer.int.test.ts`, `list-transfers.int.test.ts`, M2                                                                                                              |
| A Member trying to correct or delete is refused                                                                                          | the authorization matrix (both actions, both queries, both pages)                                                                                                            |
| #15 handoff: correcting or deleting an unsettled Transfer affects only the register                                                      | `delete-transfer.int.test.ts` and `correct-transfer.int.test.ts` snapshot every application table                                                                            |
| #15 handoff: state and `version` checks in the same Organization-scoped write; the stale result                                          | `transfer.stale` scenarios in both action tests, including a Settlement saved after the confirmation loaded                                                                  |
| #15 handoff: a correction keeps the stored currency                                                                                      | `correct-transfer.int.test.ts` (an Organization whose currency differs from the Transfer's)                                                                                  |

## 📋 Scope and exclusions

**In scope:** the edit page and the deletion page; `correctTransferAction` and `deleteTransferAction`; the queries `getTransferForEdit` and `getTransferDeletion`; „Edytuj” and „Usuń” in the register, the `?corrected=` and `?deleted=` notices; the shared form fields; Polish messages for the new codes; registry entries for all four operations; the route-table and BACKWARD_COMPATIBILITY.md amendments.

**Out of scope** (with the source):

- Correcting a settled Transfer, or editing its Allocations (D03). Delete, re-enter, settle anew.
- A „wprowadź ponownie” shortcut that copies a deleted Transfer into the add form. The Operator types it again; it can be proposed after the MVP if re-entry proves tedious.
- A soft delete, an undo, a deletion log or a "not dues" status (D26). The bank keeps the record.
- Deleting several Transfers at once, or a whole import (#16 scope: _"Imported Transfers are deleted one by one in F4"_).
- Telling Members about a change (P7). Their history (#18) and card (#21) read the new state.
- Duplicate detection on correction (D28 marks import rows only).
- The R07 rule for Rate increases (#17, Rate-change follow-up). With one Rate row per Organization (D01) a reopened year's Rate is its own year's Rate, as D03 requires.

## 📋 Dependencies

- **Readiness gate: #17's PR 2 merged on `main`.** This story imports `duesLedger`, `rateSchedule` and the dues types from the core (#17 PR 1), and reads `allocations`, `dues_rates` and `member_profiles.dues_start_date` (#17 PR 2). It changes #17's register code at the extension points named below and nothing else of #17's behaviour.
- **From #15 (merged):** `TRANSFER_FIELDS`, the field parsers in `schemas.ts`, `checkTransfer`, `todayInWarsaw`, `calendarDateToDb`, `formatMoney`, `formatCalendarDate`, `AddTransferFormView`, `actionErrorMessage`, `listTransfers` with its page lookup for `?saved=`, the page-params parser, `safeErrorLabel`.
- **From #13 (merged):** `operatorAction`, the authorization matrix with `crossOrgTargetInput`, `missingTargetInput`, `formData` and `successRedirect`.
- **#16 (spec in draft):** its PR merges after this one (#16 Q8). Both touch `transfer-register.tsx`, `listTransfers` and the page-params parser; whichever merges second rebases. A Transfer deleted here comes back unmarked on re-import (#16 Q4).
- **Downstream:** #18 (history), #21 (card) and #22 (members list) read Allocations through the ledger, so a deletion shows up on their next read with no work here.

## 📝 Applicable domain rules

1. **An unsettled Transfer can be corrected or deleted; a settled Transfer can only be deleted, then entered again and settled anew** (D03).
2. **A correction obeys the rules of a new Transfer:** a positive amount, no date after today in Warsaw, a Sender and a title of 1–140 characters ([#15](2026-11-24-operator-panel-add-transfer.md), core `newTransfer()`), in the Transfer's stored currency (#15 handoff; ADR-0004).
3. **Deleting a settled Transfer removes all its Allocations with it** (#15 handoff). The paid-through date is recomputed from the remaining Allocations (R06): it moves only to the end of a fully paid year with no unpaid year before it.
4. **A reopened dues year is due at the Rate of that year** (D03), from `dues_rates` (#17 Q2).
5. **A correction or deletion is saved whole or not at all** (#19; R08 applies to the Allocations that go with a deletion).
6. **The register holds dues Transfers only; a non-dues Transfer or a duplicate import is deleted** (D26, D28). The app keeps no trace of it (D26).
7. **The replacement the Operator enters is a new, unsettled Transfer and counts only after its own Settlement** (#15 handoff).
8. **Every read and write runs in the Organization context; another Organization's Transfer is answered like a missing one** (standards, ownership).

## 📋 Role and ownership matrix

| Caller                                             | `/operator/transfers/[transferId]/edit`, `/delete`  | `correctTransferAction`, `deleteTransferAction` | `getTransferForEdit`, `getTransferDeletion` |
| -------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| Anonymous, or no member profile                    | Redirect to `/sign-in` or `/no-membership`; no data | `auth.unauthenticated`, nothing written         | Not reachable (page guard first)            |
| Member of A, or Operator of B who is a Member of A | Redirect to `/me`; no data                          | `auth.forbidden`, nothing written               | Not reachable                               |
| Operator of A, Transfer of A                       | Loads                                               | Corrects or deletes it, then redirects          | A's Transfer, A's Members only              |
| Operator of A, Transfer of B or unknown id         | `notFound()`                                        | `transfer.not_found`, nothing written           | `null`                                      |

The actions take `transferId` and `version` but never an Organization; the Organization comes from `ctx`.

## 📝 Research

Checked from product knowledge, not re-verified on 2026-11-26:

- **Odoo** does not let a posted, reconciled payment be edited: it must be unreconciled or reset to draft first. Our settled Transfer is the same lock, with deletion as the only exit (D03); we skip a draft state.
- **GnuCash** warns before changing or deleting a reconciled split; **Firefly III** asks for confirmation and names the splits that go when a transaction is deleted. Q2 goes one step further and shows the effect on each Member's paid-through date, which those tools leave to the user.
- **CiviCRM** stores a membership's end date, so deleting a contribution leaves the membership's dates as they were until someone fixes them by hand. We never store a paid-through date (#17), so a deletion cannot leave one stale.
- **Complexity we skip:** audit trails and soft delete (D26), undo, bulk delete, and editing a Settlement in place (D03).

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef changed fill:#f59e0b,color:#111,stroke:#b45309

    register["register (#15, #17)"]:::changed
    edit["edit page"]:::new
    del["delete page"]:::new
    qEdit["getTransferForEdit()"]:::new
    qDel["getTransferDeletion()"]:::new
    correct["correctTransferAction"]:::new
    remove["deleteTransferAction"]:::new
    core["core: newTransfer (#15), duesLedger (#17)"]:::existing
    db[("transfers, allocations, dues_rates, member_profiles")]:::existing

    register -->|"Edytuj"| edit
    register -->|"Usuń"| del
    edit --> qEdit --> db
    edit -->|"settled: link"| del
    edit -->|"Zapisz"| correct -->|"checkTransfer"| core
    correct -->|"claim + update"| db
    correct -->|"redirect ?corrected=id"| register
    del --> qDel --> db
    qDel -->|"before / after"| core
    del -->|"Usuń przelew"| remove -->|"claim, delete Allocations, delete Transfer"| db
    remove -->|"redirect ?deleted=1&page=n"| register
```

The core gets no new rule: a correction reuses #15's Transfer rules and the deletion page reuses #17's ledger, run twice per Member. The deletion itself needs no dues rule, because removing Allocations can never break R03 or R09 for anyone: it only lowers what is allocated. The register changes only by two links per row and two notices.

## 📝 Proposed Solution

### 1. Core

No change. `getTransferDeletion` builds each affected Member's `MemberDues` twice, with and without this Transfer's Allocations, and reads `paidThrough` and `yearDues(year).due` from `duesLedger`. Pages and queries do no year arithmetic of their own (#17's standards amendment).

### 2. Input schemas (`src/features/transfers/schemas.ts`)

```ts
const transferIdField = z.uuid(); // lower-cased, as `?saved=`
const versionField = z.string().regex(/^[1-9]\d{0,8}$/).transform(Number); // 1..999 999 999

export const correctTransferInputSchema = formInput(
  [...TRANSFER_FIELDS, "transferId", "version"],
  z.object({ ...transferFieldsShape, transferId: transferIdField, version: versionField }, …),
);
export const deleteTransferInputSchema = formInput(
  ["transferId", "version"],
  z.object({ transferId: transferIdField, version: versionField }, …),
);
```

- `transferFieldsShape` is #15's four field parsers, extracted unchanged so `createTransferInputSchema` and the correction share them; #15's schema tests stay green.
- The shared action wrapper puts Zod issues for `transferId` and `version` in `fieldErrors`. Both forms present these hidden-field issues once in `FormError` as „Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.”. The correction form still shows validation errors for the four editable fields next to those fields.

### 3. Queries (`src/features/transfers/queries.ts`)

```ts
export async function getTransferForEdit(
  ctx: OrgContext,
  transferId: string,
): Promise<TransferForEdit | null>;
type TransferForEdit = {
  id: string;
  version: number;
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode; // the stored currency; the amount label uses it
  sender: string;
  title: string;
  settled: boolean;
};

export async function getTransferDeletion(
  ctx: OrgContext,
  transferId: string,
): Promise<TransferDeletion | null>;
type TransferDeletion = {
  transfer: TransferForEdit;
  allocations: { memberLabel: string; duesYear: DuesYear; amountMinor: Money }[]; // empty when unsettled
  members: {
    label: string; // „Nowak Ewa (#0001)”, as #17's picker
    paidThroughNow: CalendarDate | null;
    paidThroughAfter: CalendarDate | null;
    years: { year: DuesYear; dueBeforeMinor: Money; dueAfterMinor: Money }[]; // this Transfer's years for the Member
  }[];
};
```

- Both filter by `ctx.organizationId` and look the Transfer up by `(organizationId, id)`; another Organization's or an unknown id returns `null`.
- For an unsettled Transfer `getTransferDeletion` reads the Transfer only: no Members, Rates or ledger. For a settled one it runs in one `RepeatableRead` transaction, so the Transfer, its Allocations and the ledger inputs come from one snapshot. It reads the affected Members' start dates and **all** their Allocations, and the Organization's `dues_rates` rows, then calls `rateSchedule` and `duesLedger` (#17). Members are sorted as in #17's picker; Allocations by Member, then year.
- The DTOs carry what the pages show: no email, account or other Members' data. Operators may see paid dues years (brief, Glossary).
- An Organization without a valid Rate row throws, as in #17 section 3; the page shows the error boundary and logs the `rates.*` code only.

### 4. Actions (`src/features/transfers/actions.ts`)

```ts
export const correctTransferAction = operatorAction(
  "correctTransferAction",
  correctTransferInputSchema,
  async (ctx, input) => …, // redirect(transferCorrectedHref(id)) on success
);

export const deleteTransferAction = operatorAction(
  "deleteTransferAction",
  deleteTransferInputSchema,
  async (ctx, input) => …, // redirect(transferDeletedHref(page)) on success
);
```

**Correction.**

1. Read the Transfer's `currency` and whether it has Allocations, by `(ctx.organizationId, transferId)`. None → `transfer.not_found`; settled → `transfer.settled`, before any field check, so a settled Transfer never shows field errors. The stored currency never changes, so this read needs no lock; step 3 re-checks the settled state.
2. Stage 2: `checkTransfer(fields, currency, todayInWarsaw())`. Failure → `{ ok: false, formErrors: [], fieldErrors }`, exactly as #15, nothing written.
3. One statement: `tx.transfer.updateMany({ where: { organizationId, id, version, allocations: { none: {} } }, data: { transferDate, amountMinor, sender, title, version: { increment: 1 } } })`, inside `db.$transaction` with the classification read.
4. If it updated nothing, one read in the same transaction tells the cases apart: gone → `transfer.not_found`; has Allocations → `transfer.settled`; otherwise → `transfer.stale`.
5. After commit, redirect to `/operator/transfers?corrected=<id>`.

A correction that changes nothing still bumps `version` and shows the notice. `currency` is never written.

**Deletion**, in one `db.$transaction(async (tx) => …)` at the default `ReadCommitted` level:

1. **Claim:** `tx.transfer.updateMany({ where: { organizationId, id, version }, data: { version: { increment: 1 } } })`. This locks the row, so a concurrent Settlement or correction of the same Transfer waits and then fails its own `version` check. A miss: gone → `transfer.not_found`; otherwise → `transfer.stale`.
2. **Position:** count the Organization's Transfers before it in the register order (#15's `savedId` lookup, extracted into a shared `registerPosition(tx, organizationId, transfer)` that `listTransfers` keeps calling), and compute its page.
3. **Delete** `tx.allocation.deleteMany({ where: { organizationId, transferId } })`, then `tx.transfer.deleteMany({ where: { organizationId, id } })`.
4. After commit, redirect to `/operator/transfers?deleted=1&page=<n>`; the register clamps `n` if the page no longer exists.

The `version` the confirmation page posted is the one it showed. A Settlement bumps `version` (#17 section 4, step 1), so a page that listed no Allocations, or other ones, can never delete Allocations it did not show: the Operator gets `transfer.stale` and reloads. The deletion does not lock Members: removing Allocations only lowers what is allocated, so a concurrent Settlement of another Transfer for the same Member can at worst be refused with `settlement.exceeds_due` against the not-yet-committed deletion, never over-allocate.

**Safe failure.** Each action catches errors from its write transaction only, logs `{ event: "transfer.correct_failed" | "transfer.delete_failed", action, error: safeErrorLabel(error) }` and returns that code. No Sender, title, amount or Member in a log or a result. The transaction rolls back, so nothing is half-done. The redirects sit outside the try, as in #15.

**Error codes and messages** (Polish; the transfers feature's message `Record` gains them, so a code without a message fails type-checking):

| Code                      | Where | Message                                                                                                                                           |
| ------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transfer.not_found`      | form  | „Nie ma takiego przelewu w rejestrze.” (#17's text, one shared message) with a link to the register                                               |
| `transfer.settled`        | form  | „Ten przelew został w międzyczasie rozliczony. Rozliczonego przelewu nie można edytować, można go tylko usunąć.” with a link to its deletion page |
| `transfer.stale`          | form  | „Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie.”                                                                          |
| `transfer.correct_failed` | form  | „Nie udało się zapisać zmian. Sprawdź w rejestrze, czy przelew się zmienił, zanim spróbujesz ponownie.”                                           |
| `transfer.delete_failed`  | form  | „Nie udało się usunąć przelewu. Sprawdź w rejestrze, czy nadal tam jest, zanim spróbujesz ponownie.”                                              |
| field errors (correction) | field | #15's messages, unchanged                                                                                                                         |

`transfer.not_found` is the code #17 already returns for a missing Transfer. Its message moves into one map shared by the transfers and settlement features, with #17's text unchanged, so one code never shows two texts (BACKWARD_COMPATIBILITY.md §5).

### 5. Pages and components

Both pages follow #15's pattern: `<Suspense>` around an async component that calls `requireOperator()` first, parses `transferId` as a UUID (else `notFound()`), then calls its query (`null` → `notFound()`).

- **`(operator)/operator/transfers/[transferId]/edit/page.tsx`**, „Edytuj przelew”.
  - **Unsettled:** `CorrectTransferForm` (client, `useActionState(correctTransferAction, null)`), rendering #15's `AddTransferFormView` with the stored values filled in (the amount as `formatMoney`'s number without the symbol, for example `240,00`), hidden `transferId` and `version`, the submit label „Zapisz” („Zapisywanie…” while pending), the amount label in the Transfer's currency, and „Usuń przelew” (added with the deletion page, step 6) and „Wróć do rejestru” links. `AddTransferFormView` gains props for initial values, hidden fields, the submit label and extra links; the add form passes today's values, so its render tests stay green.
  - **Settled:** the Transfer's details, „Rozliczonego przelewu nie można edytować. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.”, „Usuń przelew” and „Wróć do rejestru”. No form.
- **`(operator)/operator/transfers/[transferId]/delete/page.tsx`**, „Usuń przelew”.
  - The Transfer's date, amount, Sender and title as a definition list.
  - **Unsettled (Q3):** „Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.”
  - **Settled (Q2):** „Ten przelew jest rozliczony. Razem z nim zostaną usunięte jego przypisania:” and a table Członek, Rok, Kwota. Then „Przewidywana zmiana składek:” and „Te kwoty i daty wyliczono przy otwarciu strony. Rozliczenie lub usunięcie innego przelewu może je zmienić.” Show one item per Member: „Nowak Ewa (#0001): składka opłacona do 31.12.2026 → brak” („brak” for `null`; „(bez zmian)” after the date when both dates are equal). Under it, show one line per year of this Transfer whose due increases for that Member: „Rok 2026 będzie znowu należny: 120,00 zł.” when the year owed nothing before, or „Rok 2026: należne wzrośnie z 30,00 zł do 60,00 zł.” when it already owed something. An Allocation with no change to the amount due remains visible in the removal table. Then „Aplikacja nie zachowa śladu po usuniętym przelewie. Aby poprawić rozliczenie, wprowadź przelew ponownie i rozlicz go.”
  - `DeleteTransferForm` (client, `useActionState(deleteTransferAction, null)`) with hidden `transferId` and `version`, a destructive button „Usuń przelew” (settled: „Usuń przelew i jego przypisania”; „Usuwanie…” while pending), and „Anuluj” back to the register. Errors appear in `FormError`.
- **Register (`transfer-register.tsx`):** a new last column „Działania” with „Edytuj” (unsettled rows only) and „Usuń” links, each with a visually hidden suffix of the row's date and amount („Usuń przelew z 20.11.2026, 240,00 zł”). #17's „Rozlicz” stays where #17 puts it. The `?corrected=<id>` notice „Przelew został zmieniony.” with the row marked „Edytowany”, built like `?saved=`; the `?deleted=1` notice „Przelew został usunięty.” with no marked row.
- **`listTransfers` and the page-params parser:** `correctedId` is handled exactly as `savedId` (the page that holds it, `null` for another Organization's or an unknown id). Only one mark is honoured: `saved`, then `settled`, then `corrected`. `deleted` is accepted only as the literal `1` and only adds the notice; `page` applies as before. With `deleted=1`, any id mark is ignored, so one notice shows (a deletion redirect never carries a mark). The notice cannot reveal anything: it carries no id. This is the third id-mark of the same shape; a fourth should fold them into one `mark` parameter.
- **Routes** (`features/transfers/routes.ts`): `transferEditHref(id)`, `transferDeleteHref(id)`, `transferCorrectedHref(id)`, `transferDeletedHref(page)`.
- **Without JavaScript:** as #15 and #17, the streamed pages need JavaScript. A native POST to either action with valid fields still corrects or deletes and gets a 303 (M5).

## 📝 Data Model

No change. No table, column, constraint or migration. Deletion removes rows from `allocations` and `transfers`; correction updates `transfer_date`, `amount_minor`, `sender`, `title`, `version` and `updated_at`. The `allocations → transfers` foreign key stays `ON DELETE RESTRICT` (#17), so a deletion that forgot the Allocations would fail rather than orphan or silently cascade.

**Invariant for later stories.** The claim's row lock does not block another transaction's foreign-key check, so the design is safe only because every write that inserts or deletes a Transfer's Allocations first claims that Transfer's `version` (#17's Settlement, this story's deletion). Any future writer of `allocations` must do the same.

**Sensitive data.** The pages show Senders, titles and Members' names and paid dues years to Operators only (brief, Glossary). Nothing personal reaches a log, a result or a URL: the URLs carry ids, `page` and `deleted=1` only. A deleted Transfer leaves nothing in the database (D26), so its personal data is gone with it.

## 📝 Delta

### Capability: transfers

#### ADDED Requirement: An Operator corrects an unsettled Transfer

The system SHALL let an Operator change an unsettled Transfer's date, amount, Sender and title under the rules for adding a Transfer, keep its currency, and take the Operator to the register page that holds it, with a confirmation and the row marked.

##### Scenario: Correct a typo

- WHEN the Operator opens „Edytuj” on an unsettled Transfer of 240,00 zł titled „Skladka 2026” and saves the title „Składka 2026”
- THEN the register shows „Przelew został zmieniony.”, the row reads „Składka 2026”, 240,00 zł, „Nierozliczony”, marked „Edytowany”, and nothing else changed

##### Scenario: Invalid correction

- WHEN the Operator saves the amount `0` or a date after today
- THEN #15's message appears under that field, the typed values are kept, and the Transfer is unchanged

##### Scenario: Stored currency kept

- WHEN a Transfer was saved in `PLN` and the Organization's currency has since changed
- THEN the correction parses the amount in `PLN` and the Transfer stays in `PLN`

#### ADDED Requirement: A settled Transfer cannot be corrected

The system SHALL offer no correction of a settled Transfer, refuse one on the server, and change nothing.

##### Scenario: Edit URL of a settled Transfer

- WHEN the Operator opens the edit URL of a settled Transfer
- THEN the page says „Rozliczonego przelewu nie można edytować. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.”, links to its deletion, and has no form

##### Scenario: Settled while the form was open

- WHEN the Transfer is settled after the correction form loaded and the Operator saves
- THEN „Ten przelew został w międzyczasie rozliczony. …” is shown and nothing is written

#### ADDED Requirement: An Operator deletes a Transfer after a confirmation

The system SHALL let an Operator delete any Transfer of the Organization from a confirmation page that shows the Transfer, remove it with no trace in the app, and take the Operator to the register page it was on, with a confirmation.

##### Scenario: A Transfer that is not dues

- WHEN the register has 3 unsettled Transfers and the Operator deletes one that is a donation
- THEN the register shows „Przelew został usunięty.”, no longer lists it, and shows „Nierozliczone: 2”

##### Scenario: A duplicate import

- WHEN two Transfers have the same date, amount, Sender and title and the Operator deletes one
- THEN the other stays, unchanged

##### Scenario: Unsettled confirmation

- WHEN the Operator opens „Usuń” on an unsettled Transfer
- THEN the page shows its date, amount, Sender and title and „Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.”, and nothing is deleted until „Usuń przelew” is pressed

##### Scenario: Cancel

- WHEN the Operator presses „Anuluj”
- THEN the register opens and the Transfer is unchanged

#### ADDED Requirement: A correction or deletion is saved whole, against the state the Operator saw

The system SHALL apply each correction or deletion in one transaction, only if the Transfer still has the version the Operator's page showed, and otherwise write nothing.

##### Scenario: Failure after the Allocations are deleted

- WHEN deleting a settled Transfer fails after its Allocations were removed and before the Transfer was
- THEN the Allocations and the Transfer are all still there, and „Nie udało się usunąć przelewu. …” is shown

##### Scenario: Settled after the confirmation loaded

- WHEN the confirmation page showed an unsettled Transfer, another Operator then settled it, and the Operator presses „Usuń przelew”
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie.” is shown and nothing is deleted

##### Scenario: Already deleted

- WHEN a second Operator deletes or corrects a Transfer deleted after their page loaded
- THEN „Nie ma takiego przelewu w rejestrze.” is shown and nothing is written

#### ADDED Requirement: Only Operators correct or delete Transfers, within their Organization

The system SHALL refuse a correction or deletion from anyone who is not an Operator of the Organization, and answer another Organization's Transfer as a missing one.

##### Scenario: Member calls the action

- WHEN a Member calls `deleteTransferAction` or `correctTransferAction` directly with their session
- THEN the result is `auth.forbidden` and no application table changes

##### Scenario: Another Organization's Transfer

- WHEN the Operator of A opens the edit or delete page of a Transfer of B, or posts its id
- THEN the page is not found and the action returns `transfer.not_found`, as for an unknown id

#### MODIFIED Requirement: The register lists Transfers by page with their settlement state

The system SHALL list the Organization's Transfers by date, newest first, 50 per page, each with its Sender and marked in text as settled („Rozliczony”) when it has a saved Settlement or unsettled („Nierozliczony”) otherwise, with a „Rozlicz” link on unsettled rows only, a „Edytuj” link on unsettled rows only and a „Usuń” link on every row, and SHALL show the number of unsettled Transfers above the list.

##### Scenario: Second page

- WHEN the Organization has 51 Transfers and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the oldest Transfer only

##### Scenario: Page out of range

- WHEN the Operator opens `/operator/transfers?page=99` or `?page=abc`
- THEN the last page or the first page is shown

##### Scenario: Unsettled count

- WHEN the Organization has 3 Transfers and one has a saved Settlement
- THEN „Nierozliczone: 2” appears above the table

##### Scenario: A saved, settled or corrected id from elsewhere

- WHEN the Operator of A opens `/operator/transfers?saved=`, `?settled=` or `?corrected=` with the id of a Transfer of Organization B, an unknown id or a malformed value
- THEN page 1 is shown with no notice and no marked row, and the response holds no data of B

##### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the register shows „Nie ma jeszcze żadnych przelewów.” and a „Dodaj przelew” link, and no unsettled count

##### Scenario: New Transfers are unsettled

- WHEN a Transfer has just been added
- THEN the register labels it „Nierozliczony” and offers „Rozlicz”, „Edytuj” and „Usuń”

##### Scenario: Settled Transfers offer deletion only

- WHEN a Transfer has a saved Settlement
- THEN its row reads „Rozliczony” and offers „Usuń”, with no „Rozlicz” or „Edytuj”

##### Scenario: Rolled-back Settlement

- WHEN a Settlement of a Transfer fails and is rolled back
- THEN the register still labels it „Nierozliczony”

##### Scenario: Deleted notice

- WHEN the Operator opens `/operator/transfers?deleted=1&page=2`
- THEN page 2 is shown with „Przelew został usunięty.” and no marked row; any other value of `deleted` shows no notice

Frozen by: `apps/web/tests/integration/list-transfers.int.test.ts` and `apps/web/src/features/transfers/components/transfer-register.test.tsx`

### Capability: settlement

#### ADDED Requirement: Deleting a settled Transfer removes its Allocations and reopens the years they paid

The system SHALL delete a settled Transfer together with all its Allocations, so each affected Member's paid-through date is computed from their remaining Allocations, and a reopened dues year is due at that year's Rate.

##### Scenario: Ewa's 2026

- WHEN Ewa started in 2026, a settled Transfer paid her 2026 in full at a Rate of 120 zł, and the Operator deletes it
- THEN the Transfer and its Allocations are gone, Ewa has no paid-through date, and 2026 is due again at 120,00 zł

##### Scenario: A later year stays paid but no longer counts

- WHEN Ewa started in 2026, her 2026 was paid by Transfer A and her 2027 by Transfer B, and the Operator deletes A
- THEN Ewa's 2027 Allocation remains, and she has no paid-through date („brak”), because 2026 is unpaid (R06)

##### Scenario: A year's own Rate

- WHEN the Organization has a Rate of 120 zł from 2026 and of 150 zł from 2028, and a deleted Transfer had paid a Member's 2026
- THEN 2026 is due again at 120,00 zł

#### ADDED Requirement: The Operator sees what deleting a settled Transfer changes before confirming

The system SHALL show, before a settled Transfer is deleted, every Allocation that goes (Member, dues year, amount) and, for each affected Member, a preview of the paid-through date before and after deletion and what each reopened year will owe. The page SHALL say that the dues figures were calculated when it opened and can change when another Transfer is settled or deleted.

##### Scenario: The demo Transfer

- WHEN Ewa and Kuba were paid through 31.12.2026 by the 240 zł demo Transfer, with nothing before 2026, and the Operator opens „Usuń” on it
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, then for each „składka opłacona do 31.12.2026 → brak” and „Rok 2026 będzie znowu należny: 120,00 zł.”

##### Scenario: The second half of a year

- WHEN Ola started in 2025, 2025 is fully paid, and 2026 was paid 60 zł by one Transfer and 60 zł by the settled Transfer being deleted
- THEN her line reads „składka opłacona do 31.12.2026 → 31.12.2025” and „Rok 2026 będzie znowu należny: 60,00 zł.”

##### Scenario: A year that stays partly paid

- WHEN Ola started in 2025, 2025 is fully paid, and 2026 holds 60 zł from one Transfer and 30 zł from the settled Transfer being deleted
- THEN her line reads „składka opłacona do 31.12.2025 (bez zmian)” and „Rok 2026: należne wzrośnie z 30,00 zł do 60,00 zł.”

##### Scenario: A second Transfer is settled after the preview loads

- WHEN an Operator opens the deletion page for a Transfer that paid 60 zł toward a 120 zł year, the preview shows 120 zł due after deletion and says that the amounts and dates can change
- AND another Operator settles a different Transfer for the remaining 60 zł before the first Operator confirms deletion
- THEN the first Operator can confirm with the displayed Transfer version, only the first Transfer and its Allocation are removed, and the Member's ledger shows 60 zł due for that year

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                      | What the Operator sees                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | The commit succeeds but the reply is lost                                                 | The `*_failed` message, which then asks them to check the register. A retried deletion gets `transfer.not_found`, and the register shows the Transfer gone. Accepted, as in #15.                                                     |
| E2  | Two Operators delete, or one deletes while another corrects or settles, the same Transfer | The row lock in each claim serialises them; the second gets `transfer.not_found` or `transfer.stale`. Nothing is half-applied.                                                                                                       |
| E3  | A Settlement of another Transfer for the same Member runs during a deletion               | Neither waits for the other. The Settlement reads committed Allocations; at worst it is refused with `settlement.exceeds_due` and succeeds on retry. Never an over-allocation.                                                       |
| E4  | Another Transfer changes the same Member's Allocations after the confirmation page loads  | The Transfer's own Allocations are guarded by `version`. The page identifies the paid-through dates and amounts due as a preview from when it opened. The ledger uses the latest Allocations, including any change to the same year. |
| E5  | Double click on „Usuń przelew”, or a re-sent POST                                         | The button is disabled while pending. A re-sent POST after success gets `transfer.not_found` (the `version` cannot match a deleted row).                                                                                             |
| E6  | `version` tampered with by an Operator                                                    | Only the current version succeeds, which is what a fresh page would post; the caller is an authorised Operator of the Organization. Nothing is gained.                                                                               |
| E7  | The deleted Transfer was the only one on the last page                                    | The redirect's page no longer exists; the register clamps to the new last page and shows the notice.                                                                                                                                 |
| E8  | A correction moves a Transfer's date to another page                                      | The register opens on the page that now holds it, marked „Edytowany”, as #15 Q14 does for a backdated Transfer.                                                                                                                      |
| E9  | A correction that changes nothing                                                         | Saved: `version` and `updated_at` move and the notice shows. Harmless.                                                                                                                                                               |
| E10 | A deleted duplicate's bank row is imported again (#16)                                    | It comes back unmarked (#16 Q4). Accepted there.                                                                                                                                                                                     |
| E11 | A settled Transfer's Members include someone whose start date was later moved by SQL      | The ledger reports an Allocation before the start year but never counts it (#17 section 1); the before/after reflects that. No MVP path changes a start date.                                                                        |
| E12 | A database error mid-transaction                                                          | Rollback; the `*_failed` message; the log holds the event, action and error label only.                                                                                                                                              |
| E13 | The Organization has no valid Rate row                                                    | Cannot happen after #17's migration and seed. The deletion page of a settled Transfer throws and shows the error boundary; an unsettled Transfer's page reads no Rate and still works, as does the action.                           |

## 📝 Verification plan

**Automated** (integration tests need Docker):

- `correct-transfer.int.test.ts`: each field corrected; #15's invalid inputs refused with the snapshot unchanged; stored currency kept when the Organization's differs; settled, stale (version bumped by another write), unknown and foreign Transfer refused with nothing written; a correction affects only `transfers`; logs carry no Sender, title or amount on a forced failure.
- `delete-transfer.int.test.ts`: unsettled deleted and „Nierozliczone” drops; settled deleted with every Allocation, other Transfers' Allocations untouched; Ewa's 2026 reopened at its own Rate with a second Rate row for 2028 present (read through `duesLedger`); a forced failure after `allocation.deleteMany` leaves everything (the test creates a `BEFORE DELETE ON transfers` trigger that raises, and drops it afterwards; no seam in production code); stale after a Settlement of the same Transfer; another Transfer settled for the same Member and year after the preview leaves the first Transfer deletable and changes the final amount due (E4); unknown and foreign; the redirect page, including E7; two concurrent deletions, exactly one wins.
- `transfer-deletion.int.test.ts`: `getTransferDeletion` returns A's data only, the Allocations, before/after dates, each year's due before and after, both partial-year scenarios, an unsettled Transfer read without Rates, and `null` for B's or an unknown Transfer. `getTransferForEdit` likewise.
- `list-transfers.int.test.ts`: `correctedId` handled like `savedId`; mark precedence. The page-params parser test: `deleted=1` with a mark shows the deleted notice only.
- Authorization registry: `correctTransferAction` and `deleteTransferAction` (each with `crossOrgTargetInput`, `missingTargetInput`, `formData`, `successRedirect` and an `expectEffect` that pins the exact change), `getTransferForEdit` and `getTransferDeletion`.
- Unit tests: the schemas (`transferId`, `version`, the shared fields); `transfer-register.test.tsx` (links per row state, both notices); render tests for the edit page's two states, `CorrectTransferForm`, the deletion page's two states and `DeleteTransferForm`; a single form-level message for missing or malformed hidden fields in each form; the preview explanation and the removal table for an Allocation with zero change in due (E11); the page-params parser (`corrected`, `deleted`); the error messages; `AddTransferFormView` with initial values.

**Manual QA** on the standalone server, demo seed, screenshots in the PR:

- **M1.** Correct a title and an amount on an unsettled Transfer; then try a future date.
- **M2.** Delete an unsettled Transfer (a donation) and a duplicate; the count drops.
- **M3.** Settle the demo Transfer, open „Usuń”: Allocations and the before/after for Ewa and Kuba; delete; re-enter and settle it to the right Members.
- **M4.** Open the edit URL of a settled Transfer; open another Organization's id: not found.
- **M5.** A native `multipart/form-data` POST of a valid deletion without the `Next-Action` header gets a 303 to `?deleted=1&page=<n>`.
- **M6.** Keyboard only and 360 px width on both pages and the register's new column.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **§1 Schema:** none.
- **§2 Environment variables:** none.
- **§3 HTTP:** new page URLs `/operator/transfers/[transferId]/edit` (already in the standards' route table) and `/operator/transfers/[transferId]/delete` (Q4), and `?corrected=` and `?deleted=` on the register. The page list gains them on release.
- **§4 Core exports:** none.
- **§5 Error codes:** new: `transfer.settled`, `transfer.stale`, `transfer.correct_failed`, `transfer.delete_failed`. `transfer.not_found` keeps #17's meaning.
- **§6 Tooling:** none.

## 📝 Risks & Impact Review

- **Irreversible deletion of money records (risk-high).** A deleted Transfer and its Allocations cannot be restored in the app. Members' paid-through dates can move back at once (D03, D26). The confirmation lists the Allocations to be removed and shows a preview of the dues impact (Q2, E4). The `version` check protects the displayed list of Allocations. The bank export still holds the Transfer, so an Operator can enter it again and settle it anew.
- **A deletion can move a paid-through date back further than the deleted year.** Deleting the Transfer that paid an early year makes later paid years stop counting (R06), so a Member can drop from 31.12.2027 to 31.12.2025. Correct by R06; the confirmation page shows it, which is why Q2 chose before/after dates.
- **Members' cards move without notice (P7).** A Member who checked their card before a deletion sees an earlier date afterwards, with no explanation in the app. Accepted for the MVP: Members ask the board today, and the board made the change.
- **Hard delete versus audit needs.** No record shows who deleted what. D26's review trigger ("if Organizations need non-dues income in the app") does not cover an audit need; if one arises it is a new decision for the owner, not a change to this story.
- **Coupling to #17's unbuilt code.** This spec assumes #17's `allocations` relation, `version` bump, `?settled=` handling and register layout. If #17's PR 2 lands differently, this spec is revised before implementation (Dependencies).
- **Three id marks in `listTransfers`.** `saved`, `settled`, `corrected` now share one shape; a fourth should fold them into one parameter (noted in section 5) rather than add a branch.
- **Reversibility of the code.** Code only, no migration: reverting the PR removes the pages and actions; data deleted meanwhile stays deleted.

## 📝 Decisions in play

- **Relies on:** brief Key flow F4; R06, R08; D01, D03, D26, D28; Glossary (Transfer, Allocation, Settlement, paid-through date). #15 spec Q14 and the #19 handoff; #17 spec Q2, sections 1 and 4, E9 and Follow-ups; #16 spec Q4 and Q8. Engineering standards: principles 2–7; Routes; Server-side role and ownership checks; Input validation; Data and migrations (`version`, `$transaction`); Security and privacy (logs). [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md).
- **Answers the brief's open point for F4** (_"what the Operator is told before deleting a settled Transfer"_) with Q2. The brief need not change; its F4 outline can point to this spec when the owner next refreshes it.
- **Applied in implementation step 7:** the standards' route table gains `(operator)/operator/transfers/[transferId]/delete/page.tsx` (Q4); BACKWARD_COMPATIBILITY.md §3 gains the two page URLs and the two register parameters.
- **Supersedes:** nothing.

## 📋 Phasing

One PR (Q1), `feat(web): correct and delete transfers in the register`, after #17's PR 2 merges. Correction is its own phase, so it works and is tested before deletion lands. #16's PR merges after this one (#16 Q8).

## 📋 Implementation Plan

Each step leaves `npm run check` green; steps that touch queries, actions or guards also run `npm run test:integration`.

**Phase 1: Characterize.** Prerequisite: #17's PR 2 merged; this spec revised if #17 landed differently.

1. Pin today's register links: a settled row has no link, an unsettled row has „Rozlicz” only, and no `?corrected=` or `?deleted=` notice exists, in `transfer-register.test.tsx` and `list-transfers.int.test.ts`. Commit alone. **Exit:** `npm run check`, `npm run test:integration`.

**Phase 2: Correction.**

2. Extract `transferFieldsShape`; add `correctTransferInputSchema` and `deleteTransferInputSchema` with tests; add the new error codes and messages. **Exit:** `npm run check`.
3. Add `getTransferForEdit` and `correctTransferAction`, the routes, and `correctedId` in `listTransfers` and the page-params parser. Register both operations; add `correct-transfer.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration` (matrix and enforcement included).
4. Give `AddTransferFormView` initial values, hidden fields, a submit label and extra links; add `CorrectTransferForm` and the edit page (both states, without links to the deletion page yet) with render tests; add „Edytuj” and the corrected notice to the register, updating the Phase 1 tests to the MODIFIED scenarios for „Edytuj”. **Exit:** `npm run check`, `npm run build`.

**Phase 3: Deletion.**

5. Extract `registerPosition` from `listTransfers` without behaviour change; add `getTransferDeletion` and `deleteTransferAction`. Register both; add `delete-transfer.int.test.ts` and `transfer-deletion.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.
6. Add the deletion page (both states) and `DeleteTransferForm` with render tests; add the links to it from the edit page and the `transfer.settled` message; add „Usuń”, the „Działania” column and the deleted notice to the register; finish updating the Phase 1 tests to the MODIFIED scenarios. **Exit:** `npm run check`, `npm run build`.

**Phase 4: Docs, archive and QA.**

7. Apply the route-table and BACKWARD_COMPATIBILITY.md amendments. **Archive the Delta** into `.ai/specs/capabilities/transfers.md` (the ADDED requirements, the replaced register requirement, the source) and `.ai/specs/capabilities/settlement.md` (the two ADDED requirements). Run `npm run check`, `npm run build`, `npm run test:integration`, then M1–M6 with screenshots of synthetic data and the tested SHA in the PR. **Exit:** all green, M1–M6 passed.

**Follow-ups (handoffs, no tracker edits made by this spec):**

- **#16:** its merge gate (Q8) lifts when this PR merges; rebase on this story's register and page-params changes.
- **#18, #21:** nothing to build; the ledger reflects a deletion on the next read. #18's history should show no trace of a deleted Transfer.
- **Brief:** F4's open point is answered by Q2; the owner may link this spec from F4 at the next refresh.
