# Operator panel: an Operator imports a bank CSV export

Extends: .ai/specs/2026-11-24-operator-panel-add-transfer.md

Status: **Draft (revision 1), 2026-11-26. Waiting for the owner's approval.** The owner answered Q1–Q8 on 2026-11-26 and set the CSV separator the same day (Q9). Implementation must not start until this spec is approved ([standard 7](engineering-standards.md#principles)).
Story: [#16](https://github.com/warnapl/open-members/issues/16) `operator-panel/import-csv` · Epic [#7](https://github.com/warnapl/open-members/issues/7) · Depends on [#15](https://github.com/warnapl/open-members/issues/15) (merged as `da011a66`)
Design authority: [product brief](product-brief.md) (Key flows F3; D19, D22, D26–D28, D30–D32, N04) · [engineering standards](engineering-standards.md) · [#15 spec](2026-11-24-operator-panel-add-transfer.md)
Reference, not an accepted design (D36): [F3 discovery prototype, revision 001](../prototypes/discovery/f3-csv-import/revision-001/README.md). Its wording and states are reused where this spec says so.

## 📝 TLDR

An Operator (for example the treasurer) will be able to upload a bank's CSV export at `/operator/transfers/import`, see the rows that can become Transfers, with the ones that look already imported marked, and import only the rows they tick. Each ticked row becomes one unsettled Transfer under the same rules as a Transfer typed by hand. Today a Transfer can only be typed in one at a time (#15), and nothing shows which bank transfers are already in the register, a difficulty the product owner named in the treasurer's spreadsheet [INT-2]. The story adds no table or column. It adds one runtime dependency, `papaparse` (Q7), and one pure rule to the core: the match key behind D28's hint.

## 📝 Resolved decisions (owner, 2026-11-26)

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                       | Source it settles                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **The Sender is the part of `Dane kontrahenta` before the first `\|`.** The bank separates the name from the address with `\|`; everything from the first `\|` on is dropped while the file is read. A field with no `\|` is kept whole: per the owner, that is the usual shape when no address was given, for example on an outgoing transfer. A row whose name comes out empty is left out as „bez nadawcy”. | D22: _"How the name is separated from the address is for the #16 spec."_ Owner in chat: _"split by \|, keep the first part which will be sender name"_; and _"there might not be any \| if the transfer is outgoing and no address was given"_.                  |
| Q2  | **The match mark compares the date, the amount and its currency exactly, and the title and the Sender after trimming, collapsing whitespace and ignoring letter case.** `ANNA WIŚNIEWSKA` matches `Anna Wiśniewska`; `skladka` does not match `składka`.                                                                                                                                                       | D28: _"How the mark looks and how values are compared … are for the #16 spec."_ Prototype S03. Owner: _"a"_.                                                                                                                                                     |
| Q3  | **Two identical rows within one export are not marked against each other.** A bank lists each operation once, so they are two real transfers. D28 compares with the register only.                                                                                                                                                                                                                             | Brief, F3: _"whether two identical rows within one export are marked"_. Prototype S04. Owner: _"a"_.                                                                                                                                                             |
| Q4  | **A Transfer deleted in F4 comes back unmarked when the same export is imported again. Accepted.** The app keeps no trace of a deleted Transfer.                                                                                                                                                                                                                                                               | Brief, F3, and D26: _"The app keeps no trace of it; the bank does."_ Owner: _"a"_.                                                                                                                                                                               |
| Q5  | **After an import the Operator lands on the register, page 1, with „Zaimportowano N przelewów.” and the unsettled count.** Imported rows are not marked one by one, so no schema change is needed.                                                                                                                                                                                                             | Prototype S07 marked every row „Nowy”, which would need an `import_id` column because imported rows can span pages. Owner: _"a"_.                                                                                                                                |
| Q6  | **The browser sends the ticked rows' values, and the server checks each one like a Transfer typed by hand** (`newTransfer()`, the Organization's currency, `todayInWarsaw()`). Nothing is kept on the server between the preview and the import.                                                                                                                                                               | Owner: _"b"_. The alternatives were re-sending the file with a digest, or a staging table.                                                                                                                                                                       |
| Q7  | **The CSV is read with `papaparse`** (MIT), pinned exactly at `5.7.1` (released 2026-11-11, no runtime dependencies), with `@types/papaparse` `5.5.2` as a dev dependency. ADR-0001 records it in the implementation PR's first step.                                                                                                                                                                          | Owner: _"b to avoid reinventing the wheel"_. [AGENTS.md](../../AGENTS.md): a new dependency needs approval; [standards, Dependencies](engineering-standards.md#dependencies-and-supply-chain).                                                                   |
| Q8  | **#19 merged is a release prerequisite of #16.** This spec can be implemented and reviewed first, but its PR is not merged until #19's is, because every recovery from a mistaken import (a duplicate, a non-dues row, a Sender with an address, E1) is a deletion or correction in F4.                                                                                                                        | Scope review of this spec (dependency gap). Owner: _"a"_.                                                                                                                                                                                                        |
| Q9  | **The CSV separator is `,`, held in a bank-format definition in code rather than fixed in the reader.** `DEFAULT_BANK_EXPORT_FORMAT` holds the separator `,` and D19's five column names. Supporting another bank later means adding a format and its tests; choosing between formats (a setting or a choice on the page) waits until a second format exists.                                                  | Owner in chat: _"separator go for , but still configurable in case we deal with more bank formats"_. Where it is configured (code, not an environment variable or the page) is the author's reading: the smallest surface that keeps the reader format-agnostic. |

The skeleton's proposed defaults (the entry link, the file limits, the reasons a row is left out, an all-or-nothing save, no editing during the import) drew no objection. They are restated below and become binding only when the owner approves this spec.

## 📝 Problem and user outcome

**Problem.** _"In the treasurer's spreadsheet there is no clear list of transfers still to be settled, and cell comments make it hard to see what was already imported."_ [INT-2] A bank export _"holds all kinds of transfers"_ [INT-2], so typing the dues ones in by hand (#15) means reading the export line by line and checking each one against the register.

**Outcome (future behaviour).**

- In the register, „Importuj z pliku CSV” opens the import. The Operator chooses the bank's CSV export and presses „Wczytaj plik”. Nothing is saved yet.
- The preview lists every row that can become a Transfer, with date, amount, Sender and title, and states how many rows were left out, per reason („przelewy wychodzące lub zerowe: 2; w walucie innej niż PLN: 1; bez tytułu: 1”).
- A row that matches a Transfer already in the register says „Możliwy duplikat: taki przelew jest już w rejestrze.” It can still be ticked.
- Nothing is ticked at first. „Zaznacz wszystkie (8)” ticks every offered row. A running line shows „Zaznaczono: 4 z 8 (600,00 zł).”
- „Importuj zaznaczone (4)” saves the four Transfers, unsettled, in one go, and lands on the register with „Zaimportowano 4 przelewy.” and a higher „Nierozliczone” count. Unticked rows are not saved.
- A file without the five columns is refused with the missing names, and nothing is saved. A Member who opens the import or calls its actions is refused, and nothing is saved.

## 📋 Scope and exclusions

**In scope:**

- `packages/core/src/transfer-match.ts`: `transferMatchKey()`, the D28 comparison (Q2), with table-driven tests.
- Reading the export: decoding, finding the header, the five columns (D19), the Sender cut (Q1), mapping each row through the #15 parser and `newTransfer()`, and the reasons a row is left out (D30, D31).
- `previewTransferImportAction` (reads the file, saves nothing), `importTransfersAction` (saves the ticked rows) and the query `listTransferMatchKeys`. All three are registered in the Operator registry.
- The page `/operator/transfers/import`, guarded by `requireOperator()`, and its client component.
- In the register: the „Importuj z pliku CSV” link, and the `?imported=N` notice (Q5).
- `formInput` learns to pass one `File` through for a field named as a file field.
- The `papaparse` dependency and its ADR-0001 entry (Q7).

**Out of scope** (with the source):

- Skipping or merging duplicates automatically: the mark is a hint only (D28).
- Automatic bank statement processing, scheduled imports or bank APIs (N04).
- Showing _which_ rows were left out, or downloading them: counts only (D30; its review trigger is "if Operators need to see which rows were left out").
- Editing a row's values during the import. A wrong Sender or title is corrected afterwards in F4 (#19); an unsettled Transfer can be corrected (D03).
- Marking imported rows „Nowy” in the register, and an import batch id (Q5).
- Settling during the import. Imported Transfers are settled in F2 (#17).
- Column mapping, saved bank presets, other columns (`Data operacji`, `Numer rachunku kontrahenta` and the rest) and other banks' layouts (D19; its review trigger is "when an export from another bank is used").
- Deciding whether a row is dues: the import offers donations like any other row (D26).
- An undo of a whole import. Imported Transfers are deleted one by one in F4.
- Changing the Organization's currency, or importing other currencies (D31).

## 📋 Dependencies

- **#15 merged** (`da011a66`). This spec was checked against it: `checkTransfer`, `createTransferInputSchema` and `TRANSFER_FIELDS` in `apps/web/src/features/transfers/schemas.ts`; `parseAmountText`, `toMinorUnits` and `MAX_MINOR_UNITS` in `src/features/money/amount.ts`; `organizationCurrency`, `listTransfers` and `TransferPage` in `queries.ts`; `todayInWarsaw`, `calendarDateToDb` and `calendarDateFromDb` in `dates.ts`; `parseTransfersPageParams` in `page-params.ts`; `TRANSFERS_PATH` and `transferSavedHref` in `routes.ts`; `formInput` in `src/features/forms/form-input.ts`; `safeErrorLabel`; and `ActionOperation` with `successRedirect` in `tests/integration/authorization/operator-registry.ts`. Before Step 1 the implementer confirms these again; if any differ, this spec is revised and re-approved first.
- **#19 merged before this story's PR merges (Q8).** #19 is open and has no spec yet. Implementation and review of #16 may run ahead; the merge waits.
- **Downstream:** #19 deletes duplicates that get through (D28) and non-dues rows (D26). #17 settles imported Transfers. When #17 derives the settled state, `unsettledTotal` follows without change here.

## 📝 Applicable domain rules

1. **An imported row becomes a Transfer only under the hand-entry rules**: a positive amount, no date after today in Europe/Warsaw, and a title and a Sender of 1–140 code points ([#15 spec, Q2, Q3, Q8, Q15](2026-11-24-operator-panel-add-transfer.md#-resolved-decisions-owner-2026-11-24)). Both paths call the core's `newTransfer()`.
2. **The import reads five columns** (D19) **and keeps only the Sender's name** (D22, Q1).
3. **The Operator selects the rows; unticked rows are not saved** (D27). **Nothing is pre-selected; „Zaznacz wszystkie” ticks every offered row** (D32).
4. **A matching row is a hint, never skipped** (D28, Q2–Q4).
5. **Rows that cannot become Transfers are not offered and are counted per reason** (D30), **including rows in another currency** (D31).
6. **An imported Transfer is unsettled** until its Settlement (brief, MVP scope), so the import changes no Member's dues.
7. **Every query runs in the Organization context; permissions are checked on the server, including direct calls** ([standards](engineering-standards.md#server-side-role-and-ownership-checks)).
8. **Senders and titles are personal data**, shown to Operators only and never logged ([#15 spec, rule 8](2026-11-24-operator-panel-add-transfer.md#-applicable-domain-rules)).

## 📋 Role and ownership matrix

| Caller                                           | `/operator/transfers/import` | `previewTransferImportAction`, `importTransfersAction` | `listTransferMatchKeys`            |
| ------------------------------------------------ | ---------------------------- | ------------------------------------------------------ | ---------------------------------- |
| Anonymous, or expired or ended session           | Redirect to `/sign-in`       | `auth.unauthenticated`, nothing read or saved          | Not reachable                      |
| Signed in, no member profile in the Organization | Redirect to `/no-membership` | `auth.unauthenticated`, nothing read or saved          | Not reachable                      |
| Member of A                                      | Redirect to `/me`            | `auth.forbidden`, nothing read or saved                | Not reachable                      |
| Operator of B who is a Member of A               | Redirect to `/me`            | `auth.forbidden`, nothing read or saved                | Not reachable                      |
| Operator of A                                    | Page loads                   | Marks only against A's Transfers; saves only in A      | Exactly A's Transfers in the range |

The wrapper refuses before it parses the input, so a refused caller's file is never read (#13's order). Neither action takes an id: the Organization comes only from `ctx`, and an `organizationId` in the input is ignored.

## 📝 Research

From the products' public documentation as known to the author; not re-checked for this spec.

- **Firefly III's data importer**, **GnuCash's CSV import** and **Actual Budget** all show a preview before anything is saved, and all detect likely duplicates. Firefly III and Actual skip or untick them by default; GnuCash lets the user choose per row. D28 keeps every row selectable and leaves nothing ticked (D32), which fits the case where two real dues transfers match.
- **Actual Budget and Firefly III** can store an import identifier per transaction, so a re-import is recognized exactly. We rely on content (Q2), and a deleted Transfer comes back unmarked (Q4). Accepted: the bank export used here carries no stable operation id among the five columns D19 reads.
- **Column mapping and presets** (all three, and CiviCRM's contribution import) are what makes them work with any bank. We fix the five Polish column names (D19) and find them by name, so column order and extra columns do not matter. Mapping is the main complexity we skip.
- **Encoding and separator** are a user choice in GnuCash and Firefly III. Polish bank exports are often Windows-1250, and some use `;`. We try UTF-8 first, then Windows-1250, with no setting. The separator comes from a bank-format definition, `,` by default (Q9), so another bank's separator is a new format, not a change to the reader.
- **A title of 140 characters** matches the four lines of 35 characters a Polish domestic transfer title carries, so the #15 limit rarely leaves a real dues row out.
- **Complexity we skip:** import rules and auto-categorization, fuzzy matching (date windows, near amounts), split detection, and undo of a batch. The brief needs none of them, and N04 rules out automation.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0

    page["/operator/transfers/import (client step 1 + preview)"]:::new
    preview["previewTransferImportAction"]:::new
    importA["importTransfersAction"]:::new
    wrapper["operatorAction (#13)"]:::existing
    read["readBankExport + mapExportRow (papaparse)"]:::new
    rules["core: newTransfer() (#15)"]:::existing
    key["core: transferMatchKey()"]:::new
    keys["listTransferMatchKeys()"]:::new
    db[("transfers")]:::existing
    register["/operator/transfers ?imported=N"]:::existing

    page -->|"FormData: file"| preview --> wrapper
    preview --> read --> rules
    preview --> keys --> db
    preview --> key
    preview -->|"offered rows, marks, counts"| page
    page -->|"FormData: rows (JSON)"| importA --> wrapper
    importA -->|"each row"| rules
    importA -->|"one transaction"| db
    importA -->|"redirect"| register
```

- **The preview is a read.** It parses the file in memory, maps each row, loads the match keys of the Organization's Transfers in the export's date range, and returns a DTO. The file is never stored, and nothing is written.
- **The import is a write that trusts nothing from the preview (Q6).** It receives the ticked rows' values and runs each one through the same stage-2 checks as a typed Transfer, with the Organization's currency and today's date read again. If every row passes, all of them are inserted in one transaction; otherwise nothing is.
- **Nothing is held between the two steps** on the server: no session state, no staging table. The client component keeps the preview in memory; leaving the page drops it.
- **Not touched:** the add form, `createTransferAction`, the Member panel and the wrappers.

## 📝 Proposed Solution

### 1. Core: the match key (`packages/core/src/transfer-match.ts`, Q2)

```ts
export interface TransferMatchFields {
  readonly transferDate: CalendarDate;
  readonly amount: Money;
  readonly currency: CurrencyCode;
  readonly sender: string;
  readonly title: string;
}
export type TransferMatchKey = string & { readonly [transferMatchKeyBrand]: true };
export function transferMatchKey(transfer: TransferMatchFields): TransferMatchKey;
```

- The Sender and the title are normalized to NFC, trimmed, every run of whitespace becomes one space, and the text is lower-cased with `toLowerCase()` (locale-independent; it maps `Ł` to `ł`). Polish letters are not folded (Q2).
- The key is `JSON.stringify([transferDate, amount, currency, sender, title])` of the normalized values, so no Sender or title can collide with another field's text.
- It belongs in the core by the standards' three questions: the SaaS needs the same comparison, it needs no I/O, and it is about Transfers. The standards already place "the duplicate-transfer rule" there.
- Exported from `index.ts`: `transferMatchKey`, `TransferMatchKey`, `TransferMatchFields`.

### 2. Reading the export (`apps/web/src/features/transfers/import/read-bank-export.ts`)

`readBankExport(bytes: Uint8Array): ReadResult` is a pure function, unit tested without a database.

1. **Decode.** `new TextDecoder("utf-8", { fatal: true })`; if that throws, `new TextDecoder("windows-1250")`. A UTF-8 BOM is dropped by the decoder.
2. **Parse.** `Papa.parse(text, { delimiter: format.delimiter, skipEmptyLines: "greedy" })` in array mode. The separator is always set from the format, never guessed: Papa's guess includes `|`, which the bank uses inside `Dane kontrahenta` (Q1). A `Quotes` error refuses the file.
3. **Find the header** within the first 20 records: the first record that holds all five of the format's column names (by default `Data księgowania`, `Kwota`, `Waluta`, `Dane kontrahenta` and `Tytuł operacji`, D19). Names compare after NFC, trimming and lower-casing, so order, case and extra columns do not matter.

**The bank format (Q9)** lives in `import/bank-export-format.ts`:

```ts
export interface BankExportFormat {
  readonly delimiter: string; // one character, never `|`
  readonly columns: {
    readonly transferDate: string;
    readonly amount: string;
    readonly currency: string;
    readonly sender: string;
    readonly title: string;
  };
}
export const DEFAULT_BANK_EXPORT_FORMAT: BankExportFormat; // `,` and D19's names
```

`readBankExport(bytes, format = DEFAULT_BANK_EXPORT_FORMAT)` takes it as a parameter, and the messages name the format's columns. The action passes the default; there is one format and no way to choose one yet. A unit test asserts the default's separator is not `|`, because the Sender cut relies on it. 4. **Data records** are every record after the header. Their count is the „operacji w pliku” figure.

| File outcome                                                                                                                      | Result code                           | Message (under the file field)                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No file chosen (no entry, or the browser's empty `File` with no name)                                                             | missing                               | „Wybierz plik CSV z wyciągiem.”                                                                                                                                 |
| Over 1 000 000 bytes                                                                                                              | `transfer_import.file_too_large`      | „Plik jest za duży (najwyżej 1 MB). Wyeksportuj z banku krótszy okres.”                                                                                         |
| A record in the first 20 holds some but not all five names                                                                        | `transfer_import.missing_columns`     | „W pliku brakuje kolumn: Dane kontrahenta, Tytuł operacji. Sprawdź, czy to eksport operacji z banku.” (the names missing from the record with the most matches) |
| One of the five names appears twice in the header                                                                                 | `transfer_import.duplicate_column`    | „Kolumna Kwota występuje w pliku więcej niż raz.”                                                                                                               |
| None of the five names in the first 20 records (including a `;`-separated file read with `,`), a `Quotes` error, or an empty file | `transfer_import.not_an_export`       | „To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.”                                                         |
| A header but no data records                                                                                                      | `transfer_import.no_operations`       | „Plik nie zawiera żadnych operacji.”                                                                                                                            |
| More than 1000 data records                                                                                                       | `transfer_import.too_many_operations` | „Plik ma więcej niż 1000 operacji. Wyeksportuj z banku krótszy okres.”                                                                                          |

- **Limits.** 1 000 000 bytes keeps the request under Next.js's default Server Action body limit of 1 MB (1 048 576 bytes) with room for the multipart envelope, so `next.config.ts` does not change. 1000 operations keeps the preview on one page and the import request well under the same limit. The client checks `file.size` before sending, so the Operator sees the message rather than Next.js's refusal; the server checks again.
- `papaparse` is imported only by this file. No client component imports it.

### 3. Mapping a row (`import/map-export-row.ts`)

`mapExportRow(record, columns, currency, today): { ok: true; value: NewTransfer } | { ok: false; reason: LeftOutReason }`, pure. Each step reuses #15's code:

| Field              | Read as                                                                                                                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Field count        | Fewer fields than the header's highest used column → unreadable. Extra trailing fields are ignored.                                                                                                  |
| `Data księgowania` | Trimmed. `YYYY-MM-DD` or `DD.MM.YYYY`, then `calendarDateFromIso`. Anything else → unreadable.                                                                                                       |
| `Kwota`            | Trimmed, one leading `+` dropped, then `parseAmountText` and `toMinorUnits(…, minorUnitDigits(currency))`. `money.negative` → outgoing. A format error, too many decimals or too large → unreadable. |
| `Waluta`           | Trimmed and upper-cased. Empty → unreadable. Any code other than the Organization's → other currency (D31).                                                                                          |
| `Dane kontrahenta` | **The text before the first `\|`** (Q1). Then tabs, CR and LF become spaces and runs of spaces become one. Any other control character (U+0000–U+001F, U+007F) → unreadable.                         |
| `Tytuł operacji`   | Tabs, CR and LF become spaces and runs of spaces become one; any other control character → unreadable.                                                                                               |
| All                | `newTransfer({ transferDate, amount, currency, sender, title }, today)` with `todayInWarsaw()`. Its errors map to reasons below.                                                                     |

**Reasons a row is left out** (D30). A row is counted once, under the first reason in this order:

| Reason            | When                                                             | Shown as                                            |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------------------- |
| `unreadable`      | A field cannot be read (table above)                             | „nieczytelne”                                       |
| `other_currency`  | `Waluta` differs from the Organization's currency (D31)          | „w walucie innej niż PLN” (the Organization's code) |
| `outgoing`        | A negative amount, or `transfer.amount_not_positive`             | „przelewy wychodzące lub zerowe”                    |
| `future_date`     | `transfer.date_in_future`                                        | „z datą późniejszą niż dzisiaj”                     |
| `no_sender`       | `transfer.sender_empty`, including a field that starts with `\|` | „bez nadawcy”                                       |
| `sender_too_long` | `transfer.sender_too_long`                                       | „z nadawcą dłuższym niż 140 znaków”                 |
| `no_title`        | `transfer.title_empty`                                           | „bez tytułu”                                        |
| `title_too_long`  | `transfer.title_too_long`                                        | „z tytułem dłuższym niż 140 znaków”                 |

`LeftOutReason` and its labels are a `Record`, so a reason without a label fails type-checking. The summary line lists only reasons with a count, in this order: „Pominięto 4 operacje, których nie można zaimportować (przelewy wychodzące lub zerowe: 2; w walucie innej niż PLN: 1; bez tytułu: 1).” Polish plurals use `Intl.PluralRules("pl-PL")` (`operacja`, `operacje`, `operacji`).

### 4. Actions and query (`apps/web/src/features/transfers/`)

```ts
// actions.ts ("use server"), beside createTransferAction
export const previewTransferImportAction = operatorAction(
  "previewTransferImportAction",
  previewTransferImportInputSchema, // formInput(["file"], …, { fileFields: ["file"] })
  async (ctx, { file }): Promise<ActionResult<ImportPreview>> => { … },
);
export const importTransfersAction = operatorAction(
  "importTransfersAction",
  importTransfersInputSchema, // formInput(["rows"], …): a JSON array of 1–1000 rows
  async (ctx, { rows }): Promise<ActionResult<never>> => { … }, // ends in redirect()
);

// queries.ts ("server-only")
export async function listTransferMatchKeys(
  ctx: OrgContext,
  range: { from: CalendarDate; to: CalendarDate },
): Promise<TransferMatchKey[]>; // sorted, for a stable result

// import/preview.ts (pure)
export interface ImportPreview {
  operationCount: number; // data records in the file
  currency: CurrencyCode;
  rows: ImportPreviewRow[]; // offered rows, in file order
  leftOut: Partial<Record<LeftOutReason, number>>;
}
export interface ImportPreviewRow {
  line: number; // 1-based record number in the file, for the row's label
  transferDate: CalendarDate;
  amountMinor: Money;
  sender: string; // the name only (Q1)
  title: string;
  possibleDuplicate: boolean; // D28
}
export function buildImportPreview(mapped, operationCount, currency, existing: ReadonlySet<TransferMatchKey>): ImportPreview;
```

**`previewTransferImportAction`:**

- Stage 1 (schema): the `file` field must be one `File`; missing, too large and not-a-`File` give the messages in section 2 under `file`.
- The handler reads `organizationCurrency(ctx)` and `todayInWarsaw()`, reads the bytes with `file.arrayBuffer()`, runs `readBankExport`, maps every record, and calls `listTransferMatchKeys(ctx, { from, to })` with the earliest and latest date among the offered rows. A file-level failure returns `fieldErrors.file`. With no offered row, no query runs.
- `possibleDuplicate` is true when the row's key is in the set. Rows of the file are not compared with each other (Q3), and a Transfer matches every identical row.
- Success is `{ ok: true, data: ImportPreview }`. Nothing is written and nothing is logged; the result holds only the five read values per offered row, never the address part, the account number or other columns.

**`importTransfersAction`:**

- **Stage 1 (schema).** `rows` is one string field holding JSON: an array of `{ transferDate: string, amountMinor: string, sender: string, title: string }`, where `amountMinor` is decimal digits. Unparseable JSON, a wrong shape or more than 1000 rows give the `formErrors` message „Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.” An empty array gives „Zaznacz co najmniej jeden przelew do importu.”
- **Stage 2 (handler), per row:** `calendarDateFromIso`; `amountMinor` at most `MAX_MINOR_UNITS`, then `moneyFromMinorUnits`; the control-character rule of #15's form for the Sender and the title; then `newTransfer()` with `organizationCurrency(ctx)` and `todayInWarsaw()`. The amount is taken in minor units of the Organization's currency, which is the only currency the preview offers (D31).
- **If any row fails,** the result is `{ ok: false, error: "transfer_import.rows_invalid" }` and nothing is saved. Only a tampered request can reach it: the preview offers only rows that pass these checks, and „today” only moves forward between the two steps.
- **Saving** runs `db.$transaction(async (tx) => tx.transfer.createMany({ data }))` with the normalized `NewTransfer`s, `organizationId` from `ctx`, so all rows are saved or none, even if Prisma splits the insert.
- **Safe failure boundary**, as in #15: a caught error logs `{ event: "transfer_import.save_failed", action: "importTransfersAction", error: safeErrorLabel(error), rowCount }` and returns `{ ok: false, error: "transfer_import.save_failed" }`, shown as „Nie udało się zaimportować przelewów. Sprawdź w rejestrze, czy się nie zapisały, zanim spróbujesz ponownie.” The selection stays.
- **On success** it redirects, outside the `try`, to `transfersImportedHref(count)` = `/operator/transfers?imported=<count>` (Q5).
- **Trust (Q6).** The action accepts any row an Operator could also type by hand, so a forged request gains nothing. What it cannot prove is that a value came from the bank file; D22's cut happens in the preview.

**`listTransferMatchKeys`** selects `transfer_date`, `amount_minor`, `currency`, `sender` and `title` where `organization_id = ctx.organizationId` and `transfer_date` is in the range (the register's index on `(organization_id, transfer_date)` serves it), and returns their keys. It returns keys, not rows, so no Transfer of the register leaves the server through the preview.

**New action error codes:** `transfer_import.file_too_large`, `transfer_import.missing_columns`, `transfer_import.duplicate_column`, `transfer_import.not_an_export`, `transfer_import.no_operations`, `transfer_import.too_many_operations` (all mapped to the `file` field's messages, never returned as `error`), `transfer_import.rows_invalid` and `transfer_import.save_failed` (returned as `error`, shown in `FormError`).

### 5. Shared form plumbing

`formInput(fields, schema, options?: { fileFields?: readonly string[] })`: for a name in `fileFields`, one `File` entry passes through unchanged; a repeated entry or a string becomes `INVALID_FORM_VALUE`, as today. Every other field behaves exactly as now, and existing callers pass no options.

### 6. Pages and components

- **`(operator)/operator/transfers/import/page.tsx`**, „Importuj przelewy z pliku CSV”. Like the other Operator pages, the default export renders `<Suspense fallback={null}>` around an async component that calls `requireOperator()` first, then reads `organizationCurrency(ctx)` for the labels and renders `TransferImport`.
- **`features/transfers/components/transfer-import.tsx`** (client) holds two steps in one component; the preview has no URL of its own, so its personal data lives only in that page's memory.
  - **Step 1.** The text: „Import odczytuje kolumny: Data księgowania, Kwota, Waluta, Dane kontrahenta i Tytuł operacji. Z kolumny Dane kontrahenta zapisujemy tylko nazwę nadawcy, nigdy adres.” and „Zaimportowane przelewy będą nierozliczone. Rozliczysz je w rejestrze.” A file input „Plik CSV z banku” (`accept=".csv,text/csv"`), „Wczytaj plik” (disabled while pending, reading „Wczytywanie pliku…”) and an „Anuluj” link to the register. The form posts to `previewTransferImportAction` with `useActionState`; errors appear under the field with `aria-invalid` and `aria-describedby`.
  - **Preview.** The file name; „Operacji w pliku: 12. Do wyboru: 8.”; the left-out summary from section 3 when any were left out; a table in a horizontally scrollable container with the columns: a checkbox, Data, Kwota (right-aligned, `formatMoney`), Nadawca, Tytuł, and the hint. Each checkbox has a visually hidden label „Importuj operację z wiersza N” and, on a marked row, `aria-describedby` pointing at the visible hint text „Możliwy duplikat: taki przelew jest już w rejestrze.”, so the mark never relies on colour. Above the table, „Zaznacz wszystkie (8)”: checked when all are ticked, `indeterminate` when some are. Below it, `role="status"` „Zaznaczono: 4 z 8 (600,00 zł).” Buttons: „Importuj zaznaczone (4)” (reading „Importowanie…” while pending), „Wybierz inny plik” (back to step 1, the preview dropped) and „Anuluj” (to the register).
  - **Nothing ticked:** pressing import shows „Zaznacz co najmniej jeden przelew do importu.” without a request; the server refuses an empty list the same way.
  - **No row offered:** the summary, then „Żadnej operacji z tego pliku nie można zaimportować.” with „Wybierz inny plik”.
  - **The import request** is built by the component: `FormData` with `rows`, the JSON of the ticked rows in file order. A refused import shows its message in `FormError` above the buttons, keeps the preview and the ticks, and moves focus to the message.
  - **Without JavaScript** the page's streamed content stays hidden, as for every Operator page (#15 spec, Risks). The import also needs the client to build the request. No native-POST path is promised.
- **Register (`(operator)/operator/transfers/page.tsx`).** A link „Importuj z pliku CSV” to `/operator/transfers/import` beside „Dodaj przelew”, also in the empty state. `parseTransfersPageParams` gains `imported`: an integer from 1 to 1000; anything else, or a repeated parameter, is ignored. With it, a `role="status"` notice „Zaimportowano 4 przelewy.” (`przelew`, `przelewy`, `przelewów` by `Intl.PluralRules("pl-PL")`) shows above the table. Page links drop `imported`, as they drop `saved`. The number is not checked against the database: it only repeats what the redirect said, and a hand-edited URL shows a wrong count to the Operator who typed it and to no one else.
- **Routes** (`routes.ts`): `TRANSFER_IMPORT_PATH` and `transfersImportedHref(count)`.

## 📝 Data Model

No schema change and no migration. Imported Transfers are ordinary `transfers` rows; the import is not recorded on them (Q5).

- **Sensitive data.** The file holds names, sometimes addresses (D22) and account numbers. It is read in memory by the preview action and dropped when the request ends; it is never written to disk, the database or a log. Only the five read values of offered rows reach the browser, and only the Sender's name of those (Q1). Imported Senders and titles are stored like typed ones: in the EU database, shown to Operators only, never logged.
- **Rollback.** Revert the code. Imported Transfers stay in the register as ordinary Transfers; nothing in the schema refers to the import.

## 📝 Delta

### Capability: transfers

#### ADDED Requirement: An Operator previews a bank CSV export without saving

The system SHALL read an uploaded bank CSV export with the columns `Data księgowania`, `Kwota`, `Waluta`, `Dane kontrahenta` and `Tytuł operacji`, show each row that can become a Transfer with its date, amount, Sender and title, with no row ticked, and save nothing.

##### Scenario: Export loaded

- WHEN the Operator loads a `,`-separated Windows-1250 export with three lines of account details before the header, 12 operations and the five columns in any order among others
- THEN the preview shows „Operacji w pliku: 12. Do wyboru: 8.”, the 8 offered rows in file order with none ticked, and the `transfers` table is unchanged

##### Scenario: UTF-8 with a BOM and quoted commas

- WHEN the same export is UTF-8 with a BOM, with quoted titles that contain commas
- THEN the rows read the same as the Windows-1250 file

##### Scenario: Another separator

- WHEN the Operator loads a `;`-separated export
- THEN the file is refused with „To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.” and nothing is saved, because the only bank format uses `,`

##### Scenario: Select all

- WHEN the Operator presses „Zaznacz wszystkie (8)”, unticks one row, then presses it again
- THEN all 8 are ticked, then 7 with the control partly checked and „Zaznaczono: 7 z 8 (…)”, then all 8 again, including marked rows and a donation row

#### ADDED Requirement: Only the Sender's name is kept from `Dane kontrahenta`

The system SHALL keep as the Sender only the text of `Dane kontrahenta` before its first `|`, and SHALL NOT show or save anything after it.

##### Scenario: Name and address

- WHEN `Dane kontrahenta` is `ANNA WIŚNIEWSKA|UL. KACZA 1|00-001 WARSZAWA`
- THEN the preview and the saved Transfer show the Sender `ANNA WIŚNIEWSKA`, and the preview's response contains neither `UL. KACZA` nor `00-001`

##### Scenario: Name only

- WHEN `Dane kontrahenta` is `FUNDACJA KACZY STAW`
- THEN the Sender is `FUNDACJA KACZY STAW`

##### Scenario: No name before the separator

- WHEN `Dane kontrahenta` is `|UL. KACZA 1`
- THEN the row is not offered and counts as „bez nadawcy”

#### ADDED Requirement: Rows that cannot become Transfers are left out and counted

The system SHALL NOT offer a row that is outgoing or zero, in another currency than the Organization's, dated after today in Europe/Warsaw, without a Sender or title, with a Sender or title over 140 characters, or unreadable, and SHALL state how many rows it left out, per reason.

##### Scenario: Mixed export

- WHEN an export holds two outgoing payments, one row in EUR and one row with an empty title among 12 operations
- THEN 8 rows are offered and the preview says „Pominięto 4 operacje, których nie można zaimportować (przelewy wychodzące lub zerowe: 2; w walucie innej niż PLN: 1; bez tytułu: 1).”

##### Scenario: A row breaking two rules

- WHEN a row is in EUR and has an empty title
- THEN it counts once, as „w walucie innej niż PLN”

##### Scenario: Nothing offered

- WHEN every row of an export is outgoing
- THEN the preview shows the count and „Żadnej operacji z tego pliku nie można zaimportować.”, and nothing can be imported

#### ADDED Requirement: Rows that match an existing Transfer are marked

The system SHALL mark a row whose date, amount, currency, title and Sender match a Transfer of the Organization, comparing the title and the Sender without regard to letter case, surrounding spaces or repeated spaces, and SHALL keep a marked row selectable.

##### Scenario: Already imported

- WHEN the register holds 20.11.2026, 120,00 zł, „Anna Wiśniewska”, „Składka 2027 A. Wiśniewska” and the export holds `2026-11-20`, `120,00`, `PLN`, `ANNA WIŚNIEWSKA`, `Składka  2027 A. Wiśniewska`
- THEN the row says „Możliwy duplikat: taki przelew jest już w rejestrze.” and can be ticked and imported

##### Scenario: Polish letters are compared as written

- WHEN the register holds the title „Składka 2026” and the export row's title is `skladka 2026`, all else equal
- THEN the row is not marked

##### Scenario: Identical rows in one export

- WHEN an export holds two identical rows and the register holds no matching Transfer
- THEN neither row is marked

##### Scenario: Another Organization's Transfer

- WHEN only Organization B holds a Transfer identical to a row, and the Operator of A loads the export
- THEN the row is not marked

#### ADDED Requirement: The Operator imports only the ticked rows

The system SHALL save each ticked row as one unsettled Transfer under the same rules as a Transfer typed by hand, save all ticked rows or none, save no unticked row, and take the Operator to the register with the number imported.

##### Scenario: Partial import

- WHEN the Operator ticks 4 of 8 offered rows and presses „Importuj zaznaczone (4)”
- THEN exactly 4 new `transfers` rows exist in the Organization's currency, the register opens on page 1 with „Zaimportowano 4 przelewy.”, „Nierozliczone” has risen by 4, and no other application table changed

##### Scenario: Nothing ticked

- WHEN the Operator presses import with no row ticked
- THEN „Zaznacz co najmniej jeden przelew do importu.” appears and nothing is saved

##### Scenario: A tampered row

- WHEN a request to the import action holds one valid row and one with a date after today
- THEN the response is `transfer_import.rows_invalid` and no row is saved

##### Scenario: The save fails

- WHEN the insert fails
- THEN the preview stays with its ticks, „Nie udało się zaimportować przelewów. Sprawdź w rejestrze, czy się nie zapisały, zanim spróbujesz ponownie.” appears, no row is saved, and the log line holds only the event, the action name, the error's name and code, and the row count

#### ADDED Requirement: A file that is not a usable export is refused

The system SHALL refuse a file without the five columns, with none of them, with no operations, with more than 1000 operations or over 1 MB, say why under the file field, and save nothing.

##### Scenario: Missing columns

- WHEN the header has `Data księgowania`, `Kwota` and `Waluta` only
- THEN „W pliku brakuje kolumn: Dane kontrahenta, Tytuł operacji. Sprawdź, czy to eksport operacji z banku.” appears

##### Scenario: Not an export

- WHEN the Operator loads a PDF renamed to `.csv`
- THEN „To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.” appears

##### Scenario: No operations

- WHEN the file has the header and no data line
- THEN „Plik nie zawiera żadnych operacji.” appears

#### ADDED Requirement: Only Operators import Transfers

The system SHALL refuse the import page and both import actions to anyone who is not an Operator of the Organization, including direct calls, without reading the file or saving anything.

##### Scenario: Member calls the import directly

- WHEN a Member calls `importTransfersAction` or `previewTransferImportAction` with their own session
- THEN the result is `auth.forbidden` and the database is unchanged

##### Scenario: Member opens the page

- WHEN a Member or an anonymous user opens `/operator/transfers/import`
- THEN they are sent to `/me` or `/sign-in`

#### ADDED Requirement: The register leads to the import and confirms it

The system SHALL offer „Importuj z pliku CSV” in the register, and SHALL show „Zaimportowano N …” when the register is opened with `?imported=N` for N from 1 to 1000.

##### Scenario: Plural forms

- WHEN the register opens with `?imported=1`, `?imported=4`, `?imported=5` or `?imported=22`
- THEN it shows „Zaimportowano 1 przelew.”, „Zaimportowano 4 przelewy.”, „Zaimportowano 5 przelewów.” or „Zaimportowano 22 przelewy.”

##### Scenario: A bad value

- WHEN the register opens with `?imported=0`, `?imported=abc`, `?imported=1001` or the parameter repeated
- THEN no notice is shown

##### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the empty register shows „Importuj z pliku CSV” beside „Dodaj przelew”

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                  | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | `Dane kontrahenta` without `\|`                                                                       | Kept whole as the Sender. Usually it is just the name, because no address was given (for example an outgoing transfer, which is left out anyway). If the text still holds an address (another bank, or a format change), the address is shown in the preview and saved if ticked, and D22 is not met for that row. The preview shows the Sender before anything is saved, so the Operator can leave the row out or correct it in F4. Recorded as a risk. |
| E2  | `Dane kontrahenta` with several `\|`, or spaces around it (`ANNA WIŚNIEWSKA \| UL. …`)                | Only the text before the first `\|`, trimmed: `ANNA WIŚNIEWSKA`.                                                                                                                                                                                                                                                                                                                                                                                         |
| E3  | A title or Sender with a quoted line break or tab                                                     | Becomes one space. NUL or another control character makes the row „nieczytelne”.                                                                                                                                                                                                                                                                                                                                                                         |
| E4  | Amounts `-89,99`, `+120,00`, `1 234,56`, `120.00`, `0,00`, `120,505`, `12O,00`                        | Outgoing; 12 000; 123 456; 12 000; outgoing; unreadable (too many decimals in PLN); unreadable.                                                                                                                                                                                                                                                                                                                                                          |
| E5  | Dates `2026-11-20`, `20.11.2026`, `20-11-2026`, `2026-02-29`, a date tomorrow in Warsaw               | Read; read; unreadable; unreadable; „z datą późniejszą niż dzisiaj”.                                                                                                                                                                                                                                                                                                                                                                                     |
| E6  | `Waluta` is `pln` or `PLN`                                                                            | Read as `PLN`. Empty → unreadable; `EUR` → other currency.                                                                                                                                                                                                                                                                                                                                                                                               |
| E7  | A footer line after the operations (for example a closing balance with fewer fields)                  | Counted as „nieczytelne”. Accepted: it is visible in the count, and nothing is offered from it.                                                                                                                                                                                                                                                                                                                                                          |
| E8  | A file over 1 MB sent without the client check (a direct call)                                        | Next.js refuses the request body before the wrapper; nothing is read or saved. Between 1 000 000 bytes and the body limit, the action refuses it with the size message.                                                                                                                                                                                                                                                                                  |
| E9  | Two Operators import the same export at the same time, or one double-clicks                           | The button is disabled while pending. Two concurrent imports both save: the mark is a hint, computed at preview time (D28). The duplicates are deleted in F4.                                                                                                                                                                                                                                                                                            |
| E10 | The register gains a matching Transfer between the preview and the import                             | The row is imported; the mark reflects the preview's moment. Same handling as E9.                                                                                                                                                                                                                                                                                                                                                                        |
| E11 | A re-import after a duplicate was deleted in F4                                                       | The row comes back unmarked (Q4).                                                                                                                                                                                                                                                                                                                                                                                                                        |
| E12 | The preview spans midnight in Warsaw                                                                  | The import reads today again. A row offered before midnight is never later than the new today, so it still passes.                                                                                                                                                                                                                                                                                                                                       |
| E13 | Session ends or the role is removed between the preview and the import                                | `auth.unauthenticated` (with the sign-in link) or `auth.forbidden` in `FormError`; the preview stays; nothing is saved.                                                                                                                                                                                                                                                                                                                                  |
| E14 | Input with `organizationId`, extra row fields, or a row with `currency: "EUR"` (direct call)          | Ignored or stripped by the schema; Transfers take `ctx.organizationId` and the Organization's currency.                                                                                                                                                                                                                                                                                                                                                  |
| E15 | A row whose amount is above the safe-integer limit, or a `rows` value over 1000 entries (direct call) | Unreadable in the preview; refused by the import schema.                                                                                                                                                                                                                                                                                                                                                                                                 |
| E16 | An export spanning several years, with a large register                                               | The match query reads only keys in the export's date range, at most every Transfer of the Organization. Accepted at the MVP's size (20–500 Members).                                                                                                                                                                                                                                                                                                     |
| E17 | The database is down during the preview's key query                                                   | Next.js's error handling, as for the register; nothing is saved. Connection errors carry no file content.                                                                                                                                                                                                                                                                                                                                                |
| E18 | Header names in NFD form, other case or with spaces (`KWOTA `)                                        | Found: names compare after NFC, trimming and lower-casing.                                                                                                                                                                                                                                                                                                                                                                                               |
| E19 | The browser's back button from the preview                                                            | Leaves the import page; the preview is dropped. Nothing was saved.                                                                                                                                                                                                                                                                                                                                                                                       |

## 📝 Verification plan

Test layers follow [standards, Test placement](engineering-standards.md#test-placement). No Playwright ([#11 spec, Q8](2026-11-23-access-sign-in.md)). Every CSV fixture is synthetic and lives under `apps/web/tests/fixtures/bank-exports/`, including a Windows-1250 copy written as bytes by the test helper, not checked in as an encoded file.

**Registry entries** (`operator-registry.ts`):

- `ActionInput` becomes `Record<string, string | File>`, so an entry can send a file; the matrix's `FormData` encoding appends it as is.
- `ActionOperation` gains an optional `expectResult(world, result)`, run on the Operator of A's successful call.
- **`previewTransferImportAction`:** `validInput` is a two-row synthetic export: one row identical to one of A's Transfers, one new. `expectEffect` asserts the snapshot is unchanged. `expectResult` asserts two offered rows, the first marked and the second not. `formData: true`.
- **`importTransfersAction`:** `validInput` is two synthetic rows. `expectEffect` asserts exactly two new `transfers` rows in A with those values, `PLN`, version 1, and nothing else changed. `successRedirect` returns `/operator/transfers?imported=2`. `formData: true`.
- **`listTransferMatchKeys`:** `expectedForA` is the sorted keys of A's Transfers in a range covering the world; the world's B Transfers have `B-` titles, so a B key would trip the B-marker check.

| Acceptance criterion (#16)                                                            | Automated test                                                                                                                                                                                                                                                                                                                                                                     | Manual QA                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1: the rows show date, amount, Sender and title, nothing saved (D19)                | `read-bank-export.test.ts`: both encodings, a BOM, quoted fields with `,`, `                                                                                                                                                                                                                                                                                                       | `and line breaks, a`;`-separated file refused by the default format and read by a `;`test format, a preamble of up to 19 lines and a header at line 21 (not found), column order and extra columns, NFD and case in header names.`preview-transfer-import.int.test.ts`: a fixture file returns the expected `ImportPreview`, and the snapshot is unchanged. | M1  |
| AC2: ticked rows become unsettled Transfers, unticked ones are not saved (D27)        | `import-transfers.int.test.ts`: 4 of 8 rows give exactly 4 rows with the normalized values, `settled: false` in `listTransfers`, the redirect to `?imported=4`; a tampered row refuses the whole request with the snapshot unchanged; a rejected `createMany` gives `transfer_import.save_failed`, no row, and a log line holding neither a Sender, a title nor the error message. | M2                                                                                                                                                                                                                                                                                                                                                          |
| AC3: a matching row is marked and stays selectable (D28, Q2–Q4)                       | `transfer-match.test.ts` (core): case, spaces, NFC vs NFD, Polish letters kept, each field differing. `build-import-preview.test.ts`: identical rows in one file unmarked, a key matching two rows. `preview-transfer-import.int.test.ts`: a B Transfer identical to a row does not mark it for A; a marked row imports.                                                           | M3                                                                                                                                                                                                                                                                                                                                                          |
| AC4: only the name of `Dane kontrahenta` is stored (D22, Q1)                          | `map-export-row.test.ts`: E2, a leading `\|`, no `\|`. `preview-transfer-import.int.test.ts`: the serialized result of a file with addresses contains none of the address fragments.                                                                                                                                                                                               | M1                                                                                                                                                                                                                                                                                                                                                          |
| AC5: rows that cannot become Transfers are not offered, counted per reason (D30, D31) | `map-export-row.test.ts`: every reason, the reason order for a row breaking two rules, E3–E6. `left-out-summary.test.ts`: the sentence and Polish plurals. `transfer-import.test.tsx`: the summary and the no-row state.                                                                                                                                                           | M1                                                                                                                                                                                                                                                                                                                                                          |
| AC6: nothing pre-selected; „Zaznacz wszystkie” selects every offered row (D32)        | `transfer-import.test.tsx`: nothing ticked on load; select-all on, partial (`indeterminate`), off; the running total with `formatMoney`; the empty-selection message without a request; the request's `rows` holds exactly the ticked rows in file order.                                                                                                                          | M2                                                                                                                                                                                                                                                                                                                                                          |
| AC7: a file without the columns is refused                                            | `read-bank-export.test.ts`: every row of the file-outcome table. `preview-transfer-import.int.test.ts`: missing columns and a binary file return `fieldErrors.file`; snapshot unchanged.                                                                                                                                                                                           | M1                                                                                                                                                                                                                                                                                                                                                          |
| AC8: a Member is refused, nothing saved                                               | `authorization-matrix.int.test.ts` over the three registry entries, as object and `FormData`. `enforcement.test.ts`: the new page calls `requireOperator()` and both actions are `operatorAction`s with matching names.                                                                                                                                                            | M4                                                                                                                                                                                                                                                                                                                                                          |
| Register link and notice                                                              | `transfers-page-params.test.ts` (`imported` cases); `transfer-register.test.tsx` (link in both states, notice, plurals, page links without `imported`).                                                                                                                                                                                                                            | M2                                                                                                                                                                                                                                                                                                                                                          |
| `formInput` file fields                                                               | `form-input.test.ts`: a `File` passes for a file field, a repeated file or a string is refused, other fields unchanged.                                                                                                                                                                                                                                                            | —                                                                                                                                                                                                                                                                                                                                                           |

**Manual QA** on the PR, on the standalone production build as in the #15 spec's Verification plan, with the seeded demo and the synthetic fixture export. Record the tested commit.

1. **M1. Preview.** As the demo Operator: register → „Importuj z pliku CSV”. Load nothing, then the missing-columns fixture, then a PDF: each message appears. Load the 12-operation fixture: 12 in the file, 8 offered, the left-out sentence, nothing ticked, Senders without addresses. At 360 px the page does not scroll sideways.
2. **M2. Import.** Tick 4 rows, import: the register shows „Zaimportowano 4 przelewy.” and „Nierozliczone” up by 4. Reload: nothing is imported again. Import with nothing ticked: the message, no request.
3. **M3. Re-import.** Load the same file: the 4 imported rows are marked; tick one and import it; it is saved.
4. **M4. Refusals.** As the demo Member, open `/operator/transfers/import`: sent to `/me`. Replay the Operator's import request (copied as cURL from M2) with the Member's cookie: `auth.forbidden`, and the `transfers` count and hash are unchanged.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../BACKWARD_COMPATIBILITY.md):

- **Schema and migrations:** none.
- **Environment variables and `next.config.ts`:** none.
- **Page URLs:** new `/operator/transfers/import`; `/operator/transfers` gains `?imported=`. Both join the protected list once released.
- **Core exports:** new `transferMatchKey`, `TransferMatchKey`, `TransferMatchFields`. Nothing renamed or removed.
- **Error codes:** the new `transfer_import.*` codes in section 4. No existing code changes meaning.
- **Dependencies:** `papaparse` 5.7.1 (runtime, MIT) and `@types/papaparse` 5.5.2 (dev, MIT), exact versions, recorded in ADR-0001 (Q7).
- **Tooling:** the registry's `ActionInput` widens and `ActionOperation` gains an optional `expectResult`; existing entries are unchanged.

## 📝 Risks & Impact Review

- **The Sender cut rests on the `|` separator (Q1).** It is the owner's description of the bank's export; no real export has been examined ([brief, header](product-brief.md)). A field without `|` is normally a name with no address (owner, Q1), but if a bank writes the address without `|`, the address is saved as part of the Sender (E1), which D22 forbids. Mitigations: the preview shows the exact Sender before anything is saved; D19's review trigger already covers another bank, and a new bank's format (Q9) is the place to revisit the cut; #19 ships first (Q8), so such a Sender can be corrected. Not mitigated: an Operator who ticks without reading. A heuristic cut was offered and not chosen.
- **The import trusts the browser for which values came from the file (Q6).** A forged request can save any Transfer an Operator could type by hand, so no privilege is gained, and every rule is checked again. What is lost is a server-side guarantee that the Sender went through the `|` cut; a typed Sender has no such guarantee either.
- **A new runtime dependency (Q7).** `papaparse` runs on the server on Operator-supplied files. Limits: the file size, the operation count and array mode. It has no runtime dependencies and an MIT licence. Its types lag (`@types/papaparse` 5.5.2 for 5.7.1); the API used (`parse` on a string with `delimiter` and `skipEmptyLines`) is unchanged across those versions. Dependabot covers updates.
- **Content matching (Q2–Q4).** False marks: two real transfers alike in every field are both marked after the first is imported; the Operator still decides. Missed marks: a deleted Transfer, a title edited in F4, or a typed Sender spelt differently from the bank's. D28's review trigger ("if marks are often wrong in real exports") applies.
- **Counts only for left-out rows (D30).** A refund or a misread row is invisible except in a count. D30's review trigger applies.
- **Bank Senders are in capitals** while typed ones are not, so the register mixes both (prototype observation). Accepted; the match ignores case.
- **The import needs JavaScript**, as do the panels' streamed pages today.
- **Reversibility.** Code only; no schema. Imported Transfers stay as ordinary Transfers after a revert, and F4 deletes any by hand.

## 📝 Decisions in play

- **Relies on:** brief Key flow F3; D03, D19, D22, D26, D27, D28, D30, D31, D32, D36; N04; R03 is untouched (no Settlement here). #15 spec Q2, Q3, Q8, Q10, Q14–Q16. Engineering standards: principles 2–5 and 7, Routes (the reserved import route), Where dues logic belongs, Server-side role and ownership checks, Input validation (CSV rows parsed at the boundary), Dependencies and supply chain, Security and privacy.
- **Adds to D22, for the owner to record in the brief:** Q1, the `|` separator, answers D22's open "how the name is separated from the address". Recording it as a brief decision (for example D37) is the owner's call; this spec does not edit the brief.
- **Amends the engineering standards (in the implementation PR; approving this spec covers it):** in Where dues logic belongs, "The duplicate-transfer rule" becomes "The import's match rule (D28): a hint, never a skip". This closes the dispute the #15 spec surfaced, now that D28 supersedes D02.
- **Amends ADR-0001:** adds `papaparse` with its reason (Q7).
- **Supersedes:** nothing in the brief or in prior specs.

## 📋 Phasing

One PR, `feat(web): import transfers from a bank csv export`. The match mark is its own phase, so the import works and is testable before the mark lands. Each step leaves `npm run check` green. The PR may be marked ready once green, but it is merged only after #19's PR (Q8); its body says so.

## 📋 Implementation Plan

**Phase 1: Dependency and core.** Prerequisite: this spec approved.

0. **Readiness gate.** Confirm the interfaces listed in Dependencies against `main`. Stop and revise this spec if any differ.
1. Add `papaparse` 5.7.1 and `@types/papaparse` 5.5.2 with exact versions to `apps/web`, and the ADR-0001 entry. **Exit:** `npm run check`.
2. Add `packages/core/src/transfer-match.ts` with `transfer-match.test.ts` (table-driven) and its exports. **Exit:** `npm run check`.

**Phase 2: Reading the export.** Prerequisite: Phase 1.

3. Extend `formInput` with `fileFields`, with tests.
4. Add `features/transfers/import/bank-export-format.ts` (Q9), `read-bank-export.ts`, `map-export-row.ts` (with the `|` cut and the reasons), `left-out-summary.ts` and `preview.ts` (`buildImportPreview`, marks taken from a given set), with table-driven unit tests and the synthetic fixtures. **Exit:** `npm run check`.

**Phase 3: Actions and query.** Prerequisite: Phase 2; Docker running.

5. Add `previewTransferImportAction` with an empty key set (no marks yet), `importTransfersAction`, `transfersImportedHref`, and the new schemas. Widen `ActionInput`, add `expectResult`, register both actions. Add `preview-transfer-import.int.test.ts` and `import-transfers.int.test.ts` (including the safe-failure and tampered-row tests). **Exit:** `npm run check` and `npm run test:integration`.
6. Add `listTransferMatchKeys`, register it, and use it in the preview for D28's marks. Extend the integration tests with the mark cases, including Organization B's identical Transfer. **Exit:** `npm run check` and `npm run test:integration`.

**Phase 4: UI.** Prerequisite: Phase 3.

7. Add `transfer-import.tsx` with its render tests and the import page; add the register link, the `imported` parameter, the notice and their tests. **Exit:** `npm run check` and `npm run build`.

**Phase 5: Docs, archive and QA.** Prerequisite: Phase 4.

8. Apply the engineering-standards amendment. Add `/operator/transfers/import` and `?imported=` to BACKWARD_COMPATIBILITY.md's page list. Archive the Delta into `.ai/specs/capabilities/transfers.md`. Run `npm run check`, `npm run build` and `npm run test:integration`, then M1–M4 on the standalone build, with screenshots of synthetic data and the tested commit in the PR. **Exit:** all green and M1–M4 passed. **Merge gate:** #19 merged on `main` (Q8); rebase and rerun the checks after it lands.

**Follow-ups:**

- **Brief (owner):** record Q1 under D22 or as a new decision; note that Q2–Q5 settle F3's open points for the #16 spec.
- **#19:** deleting a duplicate import is the only way one leaves the register (D28); a deleted Transfer comes back unmarked on re-import (Q4). No change to #19's scope.
- **#17:** imported Transfers carry no marker, so the settle flow treats them like typed ones.
