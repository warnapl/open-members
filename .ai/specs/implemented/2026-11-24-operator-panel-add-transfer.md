# Operator panel: an Operator adds a Transfer by hand

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-27-operator-panel-backoffice.md` (2026-11-27) — sections: the label „Panel zarządu” and the `/operator…` URLs, wherever they appear. Current state: see the new spec.

> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-member-panel-card.md` (2026-11-26) — sections: Scope and exclusions, the "Demo seed Transfers" line, in part (Ola's one demo Transfer). Current state: see the new spec.

Extends: .ai/specs/implemented/2026-11-23-access-operator-only.md

Status: **Approved (revision 4), 2026-11-24.** The owner approved revision 4 on 2026-11-24. Revision 4 applies the [product brief](../product-brief.md) refresh of 2026-11-24 (Key flows F1, decisions 11–20) and the owner's answers Q13–Q16 of the same day: a required Sender, the register after saving, an unsettled count, and room for #17's settle step. It supersedes Q6. Revision 3 was approved on 2026-11-24; the owner then reopened its add-only flow (brief decision 13). The owner answered Q1–Q9 and approved revision 2 on 2026-11-24, then approved revision 3 the same day. Revision 3 applies the owner's money decisions Q10–Q12 of the same day: amounts are integer minor units with an ISO 4217 currency on every row, in `BIGINT` columns, and the money standards and ADRs change in this spec PR. Revision 2 applied the [pre-implementation review](../../analysis/pre-implement-2026-11-24-operator-panel-add-transfer.md) (see Review response). Implementation can start: #13 merged as `060bfe28` (see the readiness gate in Dependencies).
Implemented: [#44](https://github.com/warnapl/open-members/pull/44). Moved to `implemented/` on 2026-12-01.
Story: [#15](https://github.com/warnapl/open-members/issues/15) `operator-panel/add-transfer` · Epic [#7](https://github.com/warnapl/open-members/issues/7) · Depends on [#13](https://github.com/warnapl/open-members/issues/13)
Design authority: [product brief](../product-brief.md) (Key flows F1; decisions 11–20) · [engineering standards](../engineering-standards.md) · [#13 spec](2026-11-23-access-operator-only.md)

## 📝 TLDR

An Operator (a board member, for example the treasurer) will be able to type in one incoming bank transfer (date, amount, Sender and title) at `/operator/transfers/new`. After saving, they land in the paginated Transfer register at `/operator/transfers` on the page that holds the new Transfer, marked and shown as unsettled, with the number of unsettled Transfers above the table. Today there is no Transfer table, no register and no Operator form: the Operator panel is an empty page. This story ships steps 1–3 of the brief's Key flow F1; settling from the add form arrives with #17 and #24 ([brief, decision 18](../product-brief.md#open-decisions)). This story adds:

- the `transfers` table, with amounts in integer minor units and a currency on every row, a required Sender (Q15), and a default currency on `organizations` (Q10);
- the Transfer rules in `@open-members/core`, so the CSV import (#16) can reuse them;
- the first real `operatorAction`;
- the register and the add form.

It also closes three items the #13 spec handed on: the request-boundary replay of a real action (AC2 stage 2), the Polish messages for the refusal codes, and how a form shows refusals and `formErrors`.

## 📝 Resolved decisions (owner, 2026-11-24)

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Disputed or silent source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **The settled state is derived from Allocations, not stored.** No `settled_at` column. Allocations arrive with #23, so in this story every Transfer is unsettled. Consequence: AC3 is accepted in two stages (see Closing #15 and Q9).                                                                                                                                                                                                                                                                                                                                                                                                                                        | Brief, Terms: _"Settlement: Saving the complete set of Allocations for one Transfer. A Transfer is **unsettled** until then."_ Standards: _"'Paid until' is computed … never stored"_; silent on the settled state. Issue AC3: _"each Transfer shows whether it is settled or unsettled."_                                                                                                                                                                                                                                          |
| Q2  | **The title is required:** trimmed, 1–140 characters.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Brief, Terms: a Transfer _"Has a date, an amount and a title."_ Issue AC2 refuses only _"a missing date, or an amount that is not a positive number"_.                                                                                                                                                                                                                                                                                                                                                                              |
| Q3  | **A date after today (Europe/Warsaw) is refused.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Silent in the brief and the issue.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q4  | **Only the technical limit applies.** No business cap. Since Q11 the limit is 9 007 199 254 740 991 minor units (90 071 992 547 409,91 zł), the largest integer JavaScript holds exactly; the original limit was 2 147 483 647 grosze.                                                                                                                                                                                                                                                                                                                                                                                                                                        | Issue AC2 defines only the lower bound. [Standards, Input validation](../engineering-standards.md#input-validation): `CHECK (amount_grosze > 0)`.                                                                                                                                                                                                                                                                                                                                                                                   |
| Q5  | **One story. The register lists the Organization's Transfers newest date first, 50 per page.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Issue AC1 and AC3 need the register; the backlog has no separate register story. [Brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp): _"search, filters and register export"_, silent on pagination.                                                                                                                                                                                                                                                                                                                |
| Q6  | **Superseded by Q14 (revision 4).** Was: after saving, the Operator stays on an empty form with the notice „Przelew został zapisany.” and a link to the register; the action returns a result and does not redirect.                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Silent in the brief. Issue AC1: _"then the Transfer appears in the register as unsettled"_.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Q7  | **AC2 stage 2 is a manual QA step on the built app.** The requests, responses, tested commit and before/after row hashes are recorded in the PR (M3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | [#13 spec, Verification plan note](2026-11-23-access-operator-only.md#-verification-plan): _"The approved #15 spec must take this as a **blocking acceptance criterion**, checked at the request boundary of the built app."_ [#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23): no E2E tests in the MVP.                                                                                                                                                                                           |
| Q8  | **The core gains the Transfer rules now:** `transfer.ts` (the `NewTransfer` type and `newTransfer()`, which checks a positive amount, a date not after today and a 1–140 character title; revision 4 adds a 1–140 character Sender, Q15) and `calendar-date.ts` (`CalendarDate`). The app's schema parses text into these types and returns `newTransfer()`'s result; #16 calls the same function for CSV rows. Revision 2 exports only what #15 uses ([review, finding 9](../../analysis/pre-implement-2026-11-24-operator-panel-add-transfer.md#9-the-first-release-can-use-a-smaller-core-and-register-contract)).                                                         | [Standards, Where dues logic belongs](../engineering-standards.md#where-dues-logic-belongs): _"Transfers and their allocations"_ belong in the core. Issue, Implementation notes: _"amounts use `Money` from `packages/core/src/money.ts`"_. Core exports are a protected surface ([BACKWARD_COMPATIBILITY.md §4](../../../BACKWARD_COMPATIBILITY.md)).                                                                                                                                                                             |
| Q9  | **Yes: #15 closes with AC3 and AC4 accepted in two stages.** #15 proves real unsettled storage and display, both labels, and that a save writes nothing except the Transfer. #17/#23 take AC3 stage 2 (the settled transition with real Allocations) and #18 takes AC4 stage 2 (a Member's history before and after Settlement, for the right Members only) as blocking criteria (see Closing #15). The owner also authorized updating #15's issue text to match (done on 2026-11-24, see Follow-ups).                                                                                                                                                                        | [Review, finding 1](../../analysis/pre-implement-2026-11-24-operator-panel-add-transfer.md#1-the-criteria-for-closing-story-15-are-ambiguous). Issue AC3: _"each Transfer shows whether it is settled or unsettled"_. Issue AC4: _"no Member's history changes until it is settled"_. Brief: _"A Member's history updates when the Settlement is saved."_ The owner accepted the AC3 consequence with Q1.                                                                                                                           |
| Q10 | **Amounts are integer minor units with a currency on every row.** Money columns are named `_minor` (`amount_minor`), never after one currency, and every row that holds money has a `currency CHAR(3)` with an ISO 4217 code. `organizations.currency` (default `PLN`) is the currency a new Transfer takes, so an Organization that later changes currency keeps its old rows as they were. The number of minor-unit digits comes from a table in the core (only `PLN`: 2 for now), never from the runtime. Decimal columns (`NUMERIC`) were considered and rejected: JavaScript has no decimal type, and decimals do not remove the need to round to the currency's digits. | Owner in chat, 2026-11-24: _"I don't like db fields to be dependant on Polish currency … some currencies might require decimal points"_. Replaces [standards principle 4](../engineering-standards.md#principles) _"Money is integer grosze"_ and the naming row _"suffix `Grosze` in code, `_grosze` in SQL"_, and the grosze lines of [ADR-0001](../../../docs/adr/0001-tech-stack.md) and [ADR-0002](../../../docs/adr/0002-core-boundary.md). Recorded in [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md). |
| Q11 | **Amount columns are `BIGINT`.** `INT` stops at about 21 million zł, which is small for currencies with large nominal values. `Money` stays a JavaScript number, so a `CHECK` holds each amount column within `Number.MAX_SAFE_INTEGER`, and reading a row never loses precision.                                                                                                                                                                                                                                                                                                                                                                                             | Owner in chat, 2026-11-24: _"big int ok"_. Changes the Q4 limit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q12 | **The money standards change in this spec PR:** principle 4, the naming row, the core rules and the `CHECK` example in the engineering standards, the new ADR-0004, and pointers in ADR-0001 and ADR-0002. The core renames (`moneyFromMinorUnits`) land in the implementation PR, Step 1.                                                                                                                                                                                                                                                                                                                                                                                    | Owner in chat, 2026-11-24: _"in this spec PR"_.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q13 | **Revision 4 edits this spec in place on PR #37**, as revisions 2 and 3 did. The spec is neither merged nor implemented; the PR history keeps revision 3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Spec-writing default: a new spec file for a change to existing work. Owner in chat, 2026-11-24: _"13a"_.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Q14 | **After saving, the Operator lands in the register.** The action redirects to `/operator/transfers?saved=<id>`; the register opens on the page that holds the new Transfer, shows „Przelew został zapisany.” and marks the row. #17 later adds a „Zapisz i rozlicz” button that goes to `/operator/transfers/[transferId]/settle`, and a „Rozlicz” link on each unsettled row.                                                                                                                                                                                                                                                                                                | [Brief, decision 13](../product-brief.md#open-decisions): the owner reopened the add-only flow (_"the flow is not great afterwards"_). [Brief, Key flows](../product-brief.md#key-flows): today there is _"no clear list of transfers still to be settled"_. Supersedes Q6. Owner in chat, 2026-11-24: _"14a"_.                                                                                                                                                                                                                     |
| Q15 | **A Transfer has a required Sender:** trimmed, 1–140 code points (the title's limit), control characters refused, checked by the core's `newTransfer()` so #16 shares the rule, shown to Operators only in a „Nadawca” register column, never logged.                                                                                                                                                                                                                                                                                                                                                                                                                         | [Brief, Terms and decision 14](../product-brief.md#terms): _"a date, an amount, a title and a Sender"_; no account number (decision 14); only the name from an import (decision 19, d22). Owner in chat, 2026-11-24: _"15 accept suggested"_.                                                                                                                                                                                                                                                                                       |
| Q16 | **The register shows „Nierozliczone: N” above the table**, counted in the same snapshot as the page. Until #17 derives the settled state, N equals the total.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [Brief, Key flows](../product-brief.md#key-flows): no clear list of transfers to settle today; [brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp): no filters. Owner in chat, 2026-11-24: _"16 yes ok"_.                                                                                                                                                                                                                                                                                                           |

## 📝 Problem and user outcome

**Problem.** _"A member has no self-service view of their dues. They search their bank history for transfers or ask a board member. The board member then searches a large Excel sheet … with 200–300 people the questions take real board time, especially during renewals."_ ([brief, Problem and audiences](../product-brief.md#problem-and-audiences)). Before any Member can see their dues, an Operator has to get the bank's incoming transfers into the app. Entering one by hand is the simplest way in, and the first step of the demo's main scene: _"one Transfer of 240 zł is split into two Allocations of 120 zł"_ ([brief, Demo scenario](../product-brief.md#demo-scenario)). Today the treasurer types amounts into Member × year cells with the date in a cell comment, so there is _"no clear list of transfers still to be settled"_, and the treasurer usually tells whom a transfer is for from its title and its sender ([brief, Key flows](../product-brief.md#key-flows); one account, [A01](../product-brief.md#riskiest-assumptions)).

**Outcome (future behaviour).**

- An Operator opens „Przelewy” from the Operator panel and sees the Transfer register, 50 Transfers per page, newest first.
- The register shows how many Transfers are unsettled („Nierozliczone: 3”) above the table.
- An Operator adds a Transfer with a date, an amount, a Sender and a title. After saving they land in the register on the page that holds the new Transfer, with „Przelew został zapisany.” and the row marked „Nowy”, shown as unsettled („Nierozliczony”).
- A missing date, a date after today, an amount that is not a positive number, or an empty Sender or title is refused with a message next to the field, and nothing is saved.
- A Member who opens the register or the form is sent to `/me`. A Member who posts to the add action directly gets `auth.forbidden`, and nothing is saved.
- No Member's data changes when a Transfer is added: it stays unsettled until Settlement (#17).

## 📋 Closing #15

#15 closes when every row below marked **#15** is proven. With Q9 accepted, the rows marked for other stories become blocking criteria of those stories, and stay open in the tracker until they are proven there.

| Issue criterion                                            | Proven by #15                                                                                                       | Proven later (blocking there)                                                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1: a saved Transfer appears in the register as unsettled | **#15**, in full.                                                                                                   | —                                                                                                                                           |
| AC2: a missing date or a non-positive amount is refused    | **#15**, in full, plus the #13 request-boundary replay (M3).                                                        | —                                                                                                                                           |
| AC3: each Transfer shows settled or unsettled              | **#15, stage 1:** real rows are stored and shown as „Nierozliczony”; the register renders both labels from the DTO. | **#17/#23, stage 2:** saving a Settlement turns the row „Rozliczony”; a failed, rolled-back Settlement leaves it „Nierozliczony”.           |
| AC4: an unsettled Transfer changes no Member's history     | **#15, stage 1:** a save writes exactly one `transfers` row and nothing else in any application table.              | **#18, stage 2:** a Member's history does not show a Transfer before its Settlement, and after it shows only that Member's own Allocations. |
| AC5: a Member cannot add a Transfer directly               | **#15**, in full: the authorization matrix (function boundary) and M3–M4 (request boundary of the built app).       | —                                                                                                                                           |

## 📋 Scope and exclusions

**In scope:**

- `packages/core`: `calendar-date.ts` and `transfer.ts` (Q8), with table-driven unit tests.
- The `transfers` table and its migration, scoped to the Organization with the composite key the standards require, including the required `sender` (Q15).
- After a save, the redirect to the register page that holds the new Transfer, the notice and the marked row (Q14), and the unsettled count (Q16).
- An optional redirect expectation in #13's Operator registry, so the authorization matrix can run an action that ends with `redirect()` (section 3, Verification plan).
- `createTransferAction`, built with `operatorAction`, and the paginated query `listTransfers`. Both are registered in #13's Operator registry.
- The register page `/operator/transfers` and the add page `/operator/transfers/new`, both guarded by `requireOperator()`. A link from the Operator panel home.
- Money at the storage level in any currency (Q10): `CurrencyCode` and the money renames in the core, and a `currency` column on `organizations` (default `PLN`) and on `transfers`.
- Parsing a Polish amount (`120,50`, `120.50`, `1 234,50`) to integer minor units of the Organization's currency, and formatting it back (`src/features/money/`, shared with #16 and #18), and the shared `FormData` helper promised in [#13 spec, Q7](2026-11-23-access-operator-only.md#-resolved-decisions-owner-2026-11-23).
- Polish messages for `auth.forbidden`, `auth.unauthenticated` and `action.invalid_call`, a fallback for any other code, and how a form shows refusals and `formErrors` (handed on by #13).
- A safe failure path for the insert: no title or raw database message reaches a log or a response.
- AC2 stage 2: the manual request-boundary replay of `createTransferAction` (Q7).

**Out of scope** (with the source):

- Deriving "settled" from Allocations: #17 and #23 (Q1). In this story the register shows every Transfer as unsettled.
- Correcting or deleting a Transfer: #19. ([Brief, decision 3](../product-brief.md#open-decisions): _"a settled Transfer cannot be corrected, only deleted"_.) The handoff is under Follow-ups.
- CSV import: #16.
- Settlement and Allocations: #17, #23. The Member's Transfer history: #18.
- Duplicate detection or warnings. [Brief, decision 2](../product-brief.md#open-decisions): _"no automatic duplicate detection in the MVP … the Operator finds duplicates and deletes them by hand."_ The standards still list _"The duplicate-transfer rule"_ under the core; the brief decides scope, so no such rule ships here.
- Search, filters, sorting options and export of the register ([brief, Out of scope](../product-brief.md#out-of-scope-for-the-mvp)).
- The sender's bank account number or address, or any field beyond date, amount, Sender and title. [Brief, decision 14](../product-brief.md#open-decisions) excludes the account number, and decision 19 (record d22) keeps only the name from an imported `Dane kontrahenta`. For manual entry this spec applies the same data minimisation: the field asks for the name (section 5), and the standards keep personal data to a minimum.
- Settling from the add form („Zapisz i rozlicz”) and the „Rozlicz” link on register rows: #17, with the oldest unpaid year offered by #24 ([brief, Key flows F1, decision 18](../product-brief.md#key-flows)).
- Suggesting a match from the title and the Sender, and search in a Member picker: after the MVP ([brief, decisions 15 and 17](../product-brief.md#open-decisions)).
- Who entered the Transfer (an audit column). Not in the brief; adding a nullable column later is non-breaking.
- Demo seed Transfers. The demo data belongs to #25.
- Choosing or changing an Organization's currency (there is no screen; the column default is `PLN`), more currencies in the core's table, and exchange between currencies. Adding a currency later is one table entry in the core and its test, with no migration (Q10).
- Any change to the Member panel.

## 📋 Dependencies

- **Readiness gate: #13 merged.** #13 merged on `main` as `060bfe28` ([PR #36](https://github.com/warnapl/open-members/pull/36)). Revision 2 was checked against its head `c1a69d8`: `operatorAction(name, schema, handler)`, `ActionResult` and the open `ActionErrorCode` type in `src/server/action-wrappers.ts`; `ActionOperation` and `QueryOperation` in `tests/integration/authorization/operator-registry.ts`; `snapshotDatabase`, `expectScopedRead` and `expectScopedWrite` in `probes.ts`; and the `World` with `B_MARKER = "B-"`. Before Step 1 the implementer records #13's merge SHA in the PR body and confirms these interfaces again, including that the wrapper lets `redirect()` propagate (its step 5 comment, E8). If any differ, this spec is revised and re-approved first ([standard 7](../engineering-standards.md#principles)).
- **From #11 (merged, c05fe441):** `requireOperator()`, `OrgContext`, the `Organization` table, the `(operator)` layout with `PanelShell`, the sign-in form's pattern (`useActionState`, `noValidate`, `FormError`, `FieldError`), the Testcontainers setup and its builders.
- **From core:** `Money` and `Result`. Step 1 renames `moneyFromGrosze` to `moneyFromMinorUnits` (Q10); only the core's own tests call it today.
- **Obligations inherited from #13** ([#13 spec, Follow-ups](2026-11-23-access-operator-only.md#-implementation-plan)): AC2 stage 2 as a blocking criterion; the refusal messages and form display; registry entries for every new Operator operation.
- **Downstream:**
  - #16 (import) reuses `newTransfer()` (including the Sender rule), the amount parser, the Organization's currency, the table and the register.
  - #17 and #23 add Allocations, make the register derive "settled" and the unsettled count from them (Q1, Q16), add „Zapisz i rozlicz” and the per-row „Rozlicz” link (Q14), and take AC3 stage 2.
  - #18 takes AC4 stage 2.
  - #19 corrects and deletes rows of this table (handoff under Follow-ups).
  - #20 (dues ledger) reuses `CalendarDate` rather than adding a second date type, and works in `Money` minor units with a `CurrencyCode`.
  - #17, #20 and #23 store Allocations and Rates as `amount_minor BIGINT` with a `currency`, and a Settlement refuses a Transfer and a Rate in different currencies (Q10).

## 📝 Applicable domain rules

1. **A Transfer is one incoming bank transfer with a date, an amount, a title and a Sender** ([brief, Terms](../product-brief.md#terms); decision 14). The Sender is the name only: decision 14 excludes the account number, decision 19 (d22) the address for imports, and this spec applies the same minimisation to manual entry (Q15).
2. **A Transfer is unsettled until its Settlement is saved** ([brief, Terms](../product-brief.md#terms)). Adding a Transfer therefore changes no Member's history (issue AC4; [brief, Operator panel](../product-brief.md#mvp-scope): _"A Member's history updates when the Settlement is saved."_). The state is derived from the Allocations (Q1).
3. **The title is only a hint; the member register decides** ([brief, rule 2](../product-brief.md#confirmed-dues-rules)). This story stores the title as typed, trimmed, and does not interpret it.
4. **Money is an integer count of minor units stored with its ISO 4217 currency, and a Transfer amount is positive** ([standards principle 4](../engineering-standards.md#principles); [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md); [Input validation](../engineering-standards.md#input-validation): `CHECK (amount_minor > 0)`). A new Transfer takes its Organization's currency (Q10).
5. **Dues and Transfer rules live in the pure core; `today` is a parameter** ([standards, Where dues logic belongs](../engineering-standards.md#where-dues-logic-belongs); [ADR-0002](../../../docs/adr/0002-core-boundary.md)).
6. **Every query runs in the Organization context**, and child tables use composite foreign keys with `organization_id` ([standards principle 3](../engineering-standards.md#principles), [Data and migrations](../engineering-standards.md#data-and-migrations)).
7. **Two roles; permissions are checked on the server for every operation, including direct calls** ([brief, Roles and access](../product-brief.md#mvp-scope); issue, Decisions in play).
8. **Raw Transfer titles and Senders are visible to Operators only, and never logged** ([standards, ownership](../engineering-standards.md#server-side-role-and-ownership-checks); [Security and privacy](../engineering-standards.md#security-and-privacy-eu-gdpr): _"Logs contain no personal or financial data: IDs, counts and error names only."_). Fixtures and screenshots use synthetic data only.
9. **No duplicate detection in the MVP** ([brief, decision 2](../product-brief.md#open-decisions)).
10. **A Transfer can be saved unsettled and settled later** ([brief, decision 12](../product-brief.md#open-decisions)). In this story every save is unsettled; settling from the add form comes with #17 (decision 18), and a refused Settlement started there still leaves the Transfer saved (decision 16).

No dues-year, Rate or Allocation rule (brief rules 1, 3–8) applies yet: this story records a Transfer and allocates nothing.

## 📋 Role and ownership matrix

| Caller                                                      | `/operator/transfers`, `/operator/transfers/new`          | `createTransferAction` (direct call or form)                  | `listTransfers`                  |
| ----------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------- |
| Anonymous, or expired or ended session                      | Redirect to `/sign-in`; the response holds no Transfer    | `auth.unauthenticated`, nothing saved                         | Not reachable (page guard first) |
| Signed in, no member profile in the configured Organization | Redirect to `/no-membership`; no Transfer in the response | `auth.unauthenticated`, nothing saved                         | Not reachable                    |
| Member of A                                                 | Redirect to `/me`; the response holds no Transfer         | `auth.forbidden`, nothing saved                               | Not reachable                    |
| Operator of B who is a Member of A                          | Redirect to `/me`; the response holds no Transfer         | `auth.forbidden`, nothing saved                               | Not reachable                    |
| Operator of A                                               | Page loads                                                | Saves one Transfer in A; `organizationId` in input is ignored | Exactly A's Transfers, no B data |

Behaviour per row comes from [#13 spec, Q3 and Q8](2026-11-23-access-operator-only.md#-resolved-decisions-owner-2026-11-23) and #11's guards. The guard runs inside a `<Suspense>` boundary (section 5), so a redirect can arrive as an HTTP redirect or as Next.js's streamed redirect; either way the response holds no Transfer data (M4). The create action takes no target id, so it has no cross-Organization target case; the Organization comes only from `ctx`. Members have no ownership path into Transfers in this story: the Member panel does not change.

## 📝 Research

- **GnuCash** stores a reconcile flag on every split, and **Firefly III** and **Odoo** store a reconciled flag per transaction. We derive the state instead (Q1): with whole-amount Settlement ([brief, rule 3](../product-brief.md#confirmed-dues-rules)) and an atomic save (rule 8), "has Allocations" is exact, and nothing can drift out of step.
- **CiviCRM** contributions start as Pending when entered by hand, the same shape as an unsettled Transfer.
- All four let a user type a transaction with only date, amount and description required, and treat duplicates as the user's problem on manual entry; Firefly III warns on duplicates only for imports. That matches [brief, decision 2](../product-brief.md#open-decisions).
- Their registers page with a fixed page size and previous and next links. Offset paging is enough at the MVP's size (Q5).
- **GnuCash** and **Firefly III** store a currency (commodity) on every transaction; we do the same at the storage level (Q10) without multi-currency entry.
- **Sender (Q15).** The products above record who a transaction came from, as a payee or counterparty record. We keep only the name as text on the Transfer, because the treasurer matches by title and sender ([brief, Key flows](../product-brief.md#key-flows)) and the brief keeps personal data to the name.
- **Landing in the list after saving (Q14)** is the usual post-redirect-get pattern: the list shows the saved row, and reloading cannot resubmit the form.
- **Complexity we skip:** ledgers and accounts, payee records, categories, exchange rates, attachments and import rules. The brief needs none of them for a club's dues.

## 📝 Architecture

```mermaid
flowchart LR
    classDef existing fill:#e5e7eb,color:#111,stroke:#9ca3af
    classDef new fill:#2f6feb,color:#fff,stroke:#1b4fb0

    form["AddTransferForm (client)"]:::new
    action["createTransferAction"]:::new
    wrapper["operatorAction wrapper (#13)"]:::existing
    schema["createTransferInputSchema: formInput + field parsing"]:::new
    handler["createTransferAction handler"]:::new
    core["core: minor units + newTransfer()"]:::new
    db[("transfers")]:::new
    page["/operator/transfers page"]:::new
    guard["requireOperator() (#11)"]:::existing
    query["listTransfers()"]:::new

    form -->|"(prevState, FormData)"| action
    action --> wrapper
    wrapper -->|"1 caller, 2 role"| schema
    schema -->|"3 well-formed fields"| wrapper
    wrapper -->|"4 handler(ctx, fields)"| handler
    handler -->|"5 Organization's currency"| db
    handler -->|"6 convert and apply rules"| core
    core -->|"NewTransfer or field errors"| handler
    handler -->|"7 insert NewTransfer"| db
    handler -->|"8 redirect to ?saved=id"| page
    page --> guard --> query --> db
```

- **Write path.** The wrapper resolves the caller and checks the role before it reads any input ([#13 spec, section 2](2026-11-23-access-operator-only.md#2-action-wrappers-srcserveraction-wrappersts-import-server-only)). Validation then runs in two stages. The schema parses the text of each field (stage 1). The handler reads the Organization's currency, converts the amount to that currency's minor units, and calls the core's Transfer rules (stage 2). It saves only the normalized `NewTransfer` the core returns, so what is saved is exactly what was validated. After the insert it redirects to the register with the new id (Q14); the redirect sits outside the safe failure boundary, so it is never caught as a save failure.
- **Read path.** The page's guard runs first; `listTransfers` reads one consistent page for `ctx.organizationId`, with the unsettled count (Q16) and, when `saved` names a Transfer of this Organization, the page that holds it (Q14).
- **Room for #17.** The add form's button row and the redirect after a save are the extension points. #17 adds a second submit button, „Zapisz i rozlicz”, with `formAction` bound to its own `operatorAction` (registered in the Operator registry), which reuses `createTransferInputSchema` and the same insert and redirects a successful save to `/operator/transfers/[transferId]/settle`; and a „Rozlicz” link on unsettled register rows. `createTransferAction` and its schema do not change: `formInput` reads only the fields it lists, so an `intent` field on this action would be silently dropped and is not the mechanism.
- **Not touched:** the Member panel, the auth actions and the wrappers themselves.

## 📝 Proposed Solution

### 1. Core (`packages/core/src/`, Q8)

```ts
// currency.ts (Q10)
export type CurrencyCode = string & { readonly [currencyBrand]: true }; // ISO 4217, e.g. "PLN"
export type CurrencyError = "currency.unsupported";
export function currencyFromCode(value: string): Result<CurrencyCode, CurrencyError>;
export function minorUnitDigits(currency: CurrencyCode): number; // PLN → 2

// money.ts (renamed, Q10; Money itself does not change)
export type MoneyError = "money.not_integer_minor_units" | "money.negative" | "money.too_large";
export function moneyFromMinorUnits(minorUnits: number): Result<Money, MoneyError>;

// calendar-date.ts
export type CalendarDate = string & { readonly [calendarDateBrand]: true }; // "YYYY-MM-DD"
export type CalendarDateError = "calendar_date.invalid";
export function calendarDateFromIso(value: string): Result<CalendarDate, CalendarDateError>;

// transfer.ts
export const TRANSFER_TITLE_MAX_LENGTH = 140;
export const TRANSFER_SENDER_MAX_LENGTH = 140; // Q15
export interface NewTransfer {
  readonly transferDate: CalendarDate;
  readonly amount: Money; // minor units of `currency`
  readonly currency: CurrencyCode;
  readonly sender: string; // trimmed; the name only (Q15)
  readonly title: string; // trimmed
}
export type TransferError =
  | "transfer.amount_not_positive"
  | "transfer.date_in_future"
  | "transfer.sender_empty"
  | "transfer.sender_too_long"
  | "transfer.title_empty"
  | "transfer.title_too_long";
export function newTransfer(
  input: {
    transferDate: CalendarDate;
    amount: Money;
    currency: CurrencyCode;
    sender: string;
    title: string;
  },
  today: CalendarDate,
): Result<NewTransfer, readonly TransferError[]>;
```

- **Currencies (Q10).** `currencyFromCode` accepts only codes in the core's table, which lists `PLN` (2 digits) for now. The table, not the runtime's ICU data, is the only source of a currency's minor-unit digits, so a Node.js upgrade cannot change what a stored amount means. Adding a currency is one entry and a test. Changing a listed currency's digits would reinterpret stored rows, so it is a breaking change ([BACKWARD_COMPATIBILITY.md §4](../../../BACKWARD_COMPATIBILITY.md)).
- **`Money`** stays a branded safe integer; only its documentation, the constructor's name and one error code change. It counts minor units of a currency that travels beside it (on `NewTransfer`, and later on Allocations and Rates), not inside it. Rules that combine amounts of two records compare their currencies first (#17).
- **`calendarDateFromIso`** accepts exactly `YYYY-MM-DD` with a year from 1900 to 9999, a month from 1 to 12, and a day that exists in that month under the Gregorian leap-year rule. It uses arithmetic only and never reads the clock, so the core lint rules hold. Nothing in a club's bank history predates 1900, and the range keeps every date inside JavaScript's and PostgreSQL's ranges.
- **`newTransfer`** trims the Sender and the title and returns **every** failed rule. Its success value is the normalized Transfer the app saves. It counts the Sender and the title in code points (`[...title].length`), as PostgreSQL's `char_length` does. It compares dates with a module-private helper; ISO dates order as text.
- **Exports** from `index.ts`: only the names above, with `moneyFromGrosze` and `money.not_integer_grosze` replaced (Backward compatibility). A `Transfer` type with an id, and a public date comparison, wait for the story that needs them (#17, #20). Unit tests are table-driven, next to each file.

### 2. Input schema (`src/features/transfers/schemas.ts`)

`createTransferInputSchema = formInput(["transferDate", "amount", "sender", "title"], z.object({…}))`. Its output type is `TransferFields`: a `CalendarDate`, a `ParsedAmount`, and the Sender and the title as typed. Validation runs in two stages:

1. **Field parsing (app).** Each field is parsed on its own, and every failure is reported together.
2. **Currency and Transfer rules (handler and core).** The wrapper calls the handler only when all four fields parse. The handler reads the Organization's currency, converts the `ParsedAmount` with `toMinorUnits(amount, minorUnitDigits(currency))`, and calls `newTransfer({ …, currency }, todayInWarsaw())`. Every failure of this stage comes back together as one `{ ok: false, formErrors: [], fieldErrors }` result, the same shape as a schema failure. On success the handler saves the core's `NewTransfer`, so the trimmed title is what is saved.

A field that fails stage 1 therefore hides stage-2 errors on the other fields until it is fixed. The Delta pins this.

| Field          | Stage 1: parsing (app)                                                                                                                                                                                                                                                                                                                                                                                                                 | Stage 2: rule (core)                                                                                                                                       | Messages                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transferDate` | Absent or empty → missing. Otherwise `calendarDateFromIso`.                                                                                                                                                                                                                                                                                                                                                                            | Not after `todayInWarsaw()` (Q3).                                                                                                                          | Missing: „Podaj datę przelewu.” `calendar_date.invalid`: „Podaj prawidłową datę.” `transfer.date_in_future`: „Data przelewu nie może być późniejsza niż dzisiaj.”                                                                                                                                                                                          |
| `amount`       | Trimmed. Absent or empty → missing. Grammar: an optional `-`, then either plain digits or conventional groups (1–3 digits, then groups of exactly three digits, each preceded by one space, NBSP U+00A0 or narrow NBSP U+202F), then optionally `,` or `.` and one to four digits. Parsed into an exact `ParsedAmount` (the digits as a `bigint` and the number of decimals typed), never floating point. Negative → `money.negative`. | Handler: no more decimals than the currency has; at most 9 007 199 254 740 991 minor units (Q4, Q11); then `moneyFromMinorUnits`. Core: greater than zero. | Missing: „Podaj kwotę.” Grammar fails (`abc`, `120,50505`, `1.234,50`, `1 2,50`, `12 34,50`): „Podaj kwotę, np. 120 lub 120,50.” More decimals than the currency has (`120,505` in `PLN`): „Kwota ma za dużo miejsc po przecinku.” `money.negative` and `transfer.amount_not_positive`: „Kwota musi być większa od zera.” Too large: „Kwota jest za duża.” |
| `sender`       | Absent or empty → missing. Control characters (U+0000–U+001F, U+007F) are refused, as for the title.                                                                                                                                                                                                                                                                                                                                   | Trimmed, 1–140 code points (Q15).                                                                                                                          | Missing and `transfer.sender_empty`: „Podaj nadawcę przelewu.” `transfer.sender_too_long`: „Nadawca może mieć najwyżej 140 znaków.” Control characters: „Nadawca zawiera niedozwolone znaki.”                                                                                                                                                              |
| `title`        | Absent or empty → missing. Control characters (U+0000–U+001F, U+007F) are refused, because PostgreSQL rejects NUL and the register shows one line.                                                                                                                                                                                                                                                                                     | Trimmed, 1–140 code points (Q2).                                                                                                                           | Missing and `transfer.title_empty`: „Podaj tytuł przelewu.” `transfer.title_too_long`: „Tytuł może mieć najwyżej 140 znaków.” Control characters: „Tytuł zawiera niedozwolone znaki.”                                                                                                                                                                      |
| Any field      | A value that is not a string (a `File`, a repeated `FormData` key, a number in a direct call).                                                                                                                                                                                                                                                                                                                                         | —                                                                                                                                                          | „Nieprawidłowa wartość pola.”                                                                                                                                                                                                                                                                                                                              |
| Root           | Input that is neither `FormData` nor a plain object (`null`, a number, an array).                                                                                                                                                                                                                                                                                                                                                      | —                                                                                                                                                          | `formErrors`: „Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.”                                                                                                                                                                                                                                                                      |

- `todayInWarsaw()` in `src/features/transfers/dates.ts` formats the current instant with `Intl.DateTimeFormat` in the `Europe/Warsaw` time zone and returns a `CalendarDate`. The app may read the clock; the core may not. The handler reads it, so the wrapper's fixed `schema` argument stays free of request-time state ([#13 spec, Q7](2026-11-23-access-operator-only.md#-resolved-decisions-owner-2026-11-23)).
- `parseAmountText`, `ParsedAmount` and `toMinorUnits` live in `src/features/money/amount.ts`, so #16 parses CSV amounts the same way. `toMinorUnits` uses `bigint` arithmetic, so an over-long amount is refused before it is ever converted to a JavaScript number.
- The Q4/Q11 limit is a storage limit, not a dues rule, so it stays in the app and the database.
- The mapping from error codes to field and message is a `Record` over the core's `TransferError | CalendarDateError | MoneyError` and the money parser's codes, so a new code without a message fails type-checking.

### 3. Action and query (`src/features/transfers/`)

```ts
// actions.ts ("use server")
export const createTransferAction = operatorAction(
  "createTransferAction",
  createTransferInputSchema,
  async (ctx, fields: TransferFields) => {
    const currency = await organizationCurrency(ctx); // throws if not in the core's table (E18)
    const checked = checkTransfer(fields, currency, todayInWarsaw()); // stage 2: minor units + newTransfer()
    if (!checked.ok) return { ok: false, formErrors: [], fieldErrors: checked.fieldErrors };
    const input = checked.value; // NewTransfer
    let id: string;
    try {
      ({ id } = await db.transfer.create({
        data: {
          organizationId: ctx.organizationId,
          transferDate: calendarDateToDb(input.transferDate), // UTC midnight of that day
          amountMinor: BigInt(input.amount),
          currency: input.currency,
          sender: input.sender,
          title: input.title,
        },
        select: { id: true },
      }));
    } catch (error) {
      console.error({
        event: "transfer.save_failed",
        action: "createTransferAction",
        error: safeErrorLabel(error),
      });
      return { ok: false, error: "transfer.save_failed" };
    }
    redirect(transferSavedHref(id)); // Q14: outside the try, so it is never caught
  },
);

// queries.ts ("server-only")
export const TRANSFERS_PAGE_SIZE = 50;
export async function listTransfers(
  ctx: OrgContext,
  request: { page: number; savedId?: string }, // savedId: a well-formed UUID from `?saved=`
): Promise<TransferPage>;
type TransferPage = {
  rows: TransferRow[];
  page: number; // after clamping, or the page that holds `savedId`
  pageCount: number; // at least 1
  total: number;
  unsettledTotal: number; // Q16; equals `total` until #17 derives it from Allocations
  savedId: string | null; // `savedId` when it is a Transfer of this Organization, else null
};
type TransferRow = {
  id: string;
  transferDate: CalendarDate;
  amountMinor: Money; // from BIGINT; the CHECK keeps it a safe integer
  currency: CurrencyCode;
  sender: string; // Q15
  title: string;
  settled: boolean; // false until #23; #17 derives it from Allocations (Q1)
};
```

- **`organizationCurrency(ctx)`** in `queries.ts` reads `organizations.currency` for `ctx.organizationId` and parses it with `currencyFromCode`. It is a plain read, outside the safe-failure boundary, like the wrapper's own lookups. `checkTransfer` in `schemas.ts` is the pure stage-2 function, so unit tests cover it without a database.
- **`transferSavedHref(id)`** in `src/features/transfers/routes.ts` returns `/operator/transfers?saved=<id>`. `redirect()` comes from `next/navigation`; #13's wrapper lets it propagate (its step 5, E8). The action therefore returns a result only on a refusal or a failure; a successful save ends in a redirect (Q14).
- **The insert is one statement**, so no transaction is needed. The currency read before it cannot race a change, because nothing in the MVP changes an Organization's currency. Nothing else is written: no Allocation, no Member row, no log line with input values.
- **Safe failure boundary.** The handler catches errors from the insert only. A database error message can quote the failing row, and so the title, so neither the message nor the row reaches a log or the response.
  - `safeErrorLabel(error)` in `src/server/safe-error.ts` returns the error's `name` and, when present, its code if that matches `P\d{4}` (Prisma) or five upper-case alphanumerics (PostgreSQL SQLSTATE). It never returns `message`, `meta`, `detail` or `cause`.
  - The result is `transfer.save_failed`, shown as „Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.” The message admits uncertainty on purpose: if the commit succeeded and only the reply failed, the row exists.
  - Errors outside the insert (the wrapper's own lookups, rendering) are not personal data and keep Next.js's default handling, as in [#13 spec, E7](2026-11-23-access-operator-only.md#-edge-cases--failure-scenarios).
- **`listTransfers`:**
  - It runs one `db.$transaction(…, { isolationLevel: "RepeatableRead" })`: it counts the Organization's Transfers and the unsettled ones, picks the page, and reads that page with `skip` and `take`. Count and rows come from one snapshot, so `total`, `unsettledTotal`, `pageCount` and `rows` agree within one response even once #19 deletes rows.
  - **The page (Q14).** When `savedId` is given, the query looks it up with `organizationId` in the same filter. If found, it counts the Organization's Transfers that come before it in the register order below: a later `transfer_date`; or the same date and a later `created_at`; or the same date, the same `created_at` and a greater `id`. The page is `floor(before / 50) + 1`; `page` is ignored. If not found (another Organization's id, a deleted or an unknown one), `savedId` comes back `null` and `page` applies, clamped to `1..pageCount`. Either way the response reveals nothing about other Organizations.
  - **`unsettledTotal` (Q16)** is the count of rows whose `settled` would be `false`. In this story that is every row, so it equals `total`; #17 derives it with the same rule as `settled`, in the same query.
  - Every read filters by `ctx.organizationId`.
  - `amount_minor` comes back from Prisma as a `bigint`; the query converts it with `Number()` and `moneyFromMinorUnits`, which the column's `CHECK` guarantees to succeed, and parses `currency` with `currencyFromCode`.
  - Order: `transfer_date DESC, created_at DESC, id DESC`. Rows with the same date keep a stable order across pages, and a backdated Transfer sits behind later dates, even on a later page.
  - `settled` is the constant `false` in this story, with a comment that names #17. When Allocations exist, #17 replaces it with a derivation in the same query. The DTO field and the UI do not change then.
- **`calendarDateToDb`** and its reverse in `dates.ts` convert between `CalendarDate` and the `Date` Prisma uses for `@db.Date`, always at UTC midnight. The register never uses local-time `Date` methods, so a server time zone cannot shift a date by one day.
- **The DTO** carries only the fields the register shows ([standards, DTOs](../engineering-standards.md#server-side-role-and-ownership-checks)).
- **One new action error code**, `transfer.save_failed`. Validation failures are `fieldErrors` and `formErrors`; refusals are #13's `auth.*` and `action.invalid_call`.

### 4. Shared form plumbing (`src/features/forms/`)

Both files are plain modules with no `server-only` import, so unit tests and client components can use them.

- **`form-input.ts`:** `formInput(fields, schema)` returns `z.preprocess(toFieldObject(fields), schema)`.
  - For `FormData` it reads **only the listed field names**. Next.js's own entries (`$ACTION_…`), `organizationId` and anything else are ignored.
  - A listed name with no entry becomes `undefined` (missing). One string entry becomes that string. A `File` entry, or two or more entries, becomes a marker value the field's `z.string()` refuses with „Nieprawidłowa wartość pola.”
  - A plain object passes through; `z.object` strips unknown keys such as `organizationId`. Anything else reaches `z.object` unchanged and fails at the root.
  - This is the helper [#13 spec, Q7](2026-11-23-access-operator-only.md#-resolved-decisions-owner-2026-11-23) promised for #15. Form conversion stays inside the schema, as #13 requires.
- **`action-error-message.ts`:** `actionErrorMessage(code: ActionErrorCode): string`. #13's `ActionErrorCode` is an open template type, so exhaustiveness applies only to the closed set of wrapper codes:

  | Code                   | Message                                                               | Form shows                                                            |
  | ---------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
  | `auth.unauthenticated` | „Sesja wygasła. Zaloguj się ponownie.”                                | `FormError`, and below it a separate „Zaloguj się” link to `/sign-in` |
  | `auth.forbidden`       | „Nie masz uprawnień do tej operacji.”                                 | `FormError`                                                           |
  | `action.invalid_call`  | „Nie udało się wysłać formularza. Odśwież stronę i spróbuj ponownie.” | `FormError`                                                           |
  | any other code         | „Nie udało się wykonać operacji. Spróbuj ponownie.”                   | `FormError`                                                           |

  A feature passes its own codes first (here `transfer.save_failed`), then falls back to this function. The three wrapper codes are a `Record` over a closed union, so removing one of their messages is a type error.

### 5. Pages and components

Both pages follow `(operator)/operator/page.tsx`: the default export renders `<Suspense fallback={null}>` around an async component that calls `requireOperator()` first and does all request-time work (awaiting `searchParams`, reading the database, reading the clock) inside that boundary, because Cache Components is enabled.

- **`(operator)/operator/transfers/page.tsx`**, „Przelewy”. Inside the boundary it parses the search params with Zod: `page` (a positive integer; anything else, including a repeated parameter, means 1) and `saved` (a UUID; anything else, or a repeated parameter, is ignored). It shows:
  - when `savedId` comes back, a `role="status"` notice „Przelew został zapisany.” above the table (Q14);
  - „Nierozliczone: N” above the table when the register is not empty (Q16);
  - a „Dodaj przelew” link to `/operator/transfers/new`;
  - a table with the columns Data (`20.11.2026`), Kwota (`240,00 zł`, right-aligned), Nadawca (wraps), Tytuł (wraps) and Status (the text „Nierozliczony” or „Rozliczony”, so colour is never the only signal). The saved row has a highlighted background and the text „Nowy” before its date, so the mark does not rely on colour either. The table sits in a horizontally scrollable container, so on a 360 px screen the page itself never scrolls sideways;
  - below it, `<nav aria-label="Strony rejestru">` with „Strona 2 z 7”, the total („Przelewów: 312”), and „Poprzednia strona” and „Następna strona” links. A link is left out on the first or last page. The links are `?page=n` only and drop `saved`, so paging away from the saved page works and the notice does not follow. With one page, the navigation shows only the total;
  - when empty: „Nie ma jeszcze żadnych przelewów.” with the same „Dodaj przelew” link.
- **`(operator)/operator/transfers/new/page.tsx`**, „Dodaj przelew”. Inside the boundary it reads `todayInWarsaw()` for the date field's `max` and the Organization's currency for the amount label, and renders `AddTransferForm` and a „Wróć do rejestru” link.
- **`features/transfers/components/add-transfer-form.tsx`** (client), modelled on `SignInForm`:
  - `useActionState(createTransferAction, null)` and `<form action={formAction} noValidate>`. With `noValidate` every check, and every message, comes from the server in Polish. The `required` and `max` attributes stay for assistive technology and the date picker.
  - **Field values** are four controlled inputs held in component state. A refusal leaves them as typed. A successful save navigates away (Q14), so the form has no success state.
  - Fields, in this order: „Data przelewu” (`type="date"`), „Kwota (zł)” (`inputMode="decimal"`; the symbol is the Organization's currency symbol from `Intl.NumberFormat("pl-PL")`, „zł” for `PLN`), „Nadawca” with the hint „Imię i nazwisko lub nazwa nadawcy, najwyżej 140 znaków.”, and „Tytuł” with the hint „Najwyżej 140 znaków.” The Sender and title inputs have no `maxLength`: the browser counts UTF-16 units, the rule counts code points, so the server is the only judge.
  - **Messages:** `fieldErrors` go to each field's `FieldError`, with `aria-invalid` and `aria-describedby` on the input. `formErrors` are joined with a space into the one `message` that `FormError` takes; an error code goes through section 4's lookup. `FormError` keeps its current API.
  - **Success:** the action's redirect takes the Operator to the register (Q14).
  - The submit button „Zapisz przelew” is disabled while pending. It sits in a button row that #17 extends with „Zapisz i rozlicz”.
  - **Without JavaScript,** the same level as #11's sign-in form applies (_"Streamed errors and panel content require JavaScript"_ in `sign-in-form.tsx`): the pages stream inside `<Suspense>`, so without JavaScript their content stays hidden. What holds is the server contract: a native (non-`fetch`) form POST to the action saves a valid Transfer and gets a 303 to `/operator/transfers?saved=<id>`, as Next.js does for progressively enhanced forms (`redirect` docs). The notice, the marked row and the error messages need JavaScript (M6).
- **Formatting.** `formatMoney(amount, currency)` in `features/money/format.ts` builds the exact decimal string from the integer and the currency's digits, then formats that string with `Intl.NumberFormat("pl-PL", { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits })`, so `24000` in `PLN` shows as `240,00 zł`. The number is never divided as a float. `formatCalendarDate` in `features/transfers/format.ts` turns `YYYY-MM-DD` into `DD.MM.YYYY` with string operations.
- **Operator panel home** gains a „Przelewy” link. The panel navigation (`panelNavItems`) does not change.
- The register reads at request time behind `requireOperator()`, so the redirect after a save shows the new Transfer without cache revalidation.

## 📝 Data Model

New model and one new `Organization` column in `apps/web/prisma/schema.prisma`, migration `add_transfers_and_currency` (`npm run db:migrate -w @open-members/web -- --name add_transfers_and_currency`):

```prisma
model Transfer {
  id             String       @id @default(uuid(7)) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  transferDate   DateTime     @map("transfer_date") @db.Date
  amountMinor    BigInt       @map("amount_minor") // minor units of `currency` (Q10, Q11)
  currency       String       @db.Char(3) // ISO 4217, from the Organization at entry
  sender         String       // the Sender's name only (Q15)
  title          String
  // Optimistic concurrency for Settlement (#17) and corrections (#19), per the standards.
  version        Int          @default(1)
  createdAt      DateTime     @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime     @updatedAt @map("updated_at") @db.Timestamptz(3)

  // Target for the Allocations' composite foreign key (#23).
  @@unique([organizationId, id])
  // The register's order and paging.
  @@index([organizationId, transferDate(sort: Desc), createdAt(sort: Desc)])
  @@map("transfers")
}
```

`Organization` gains `transfers Transfer[]` and `currency String @default("PLN") @db.Char(3)`, the currency new Transfers take (Q10). Existing Organizations, including the demo's, get `PLN` from the default. There is no settled column (Q1).

Hand-written `CHECK` constraints in the migration SQL (Prisma does not model them; [standards](../engineering-standards.md#input-validation)):

- `transfers_amount_minor_range`: `amount_minor BETWEEN 1 AND 9007199254740991` (positive, and a safe JavaScript integer, Q11).
- `transfers_currency_format`: `currency ~ '^[A-Z]{3}$'`.
- `organizations_currency_format`: `currency ~ '^[A-Z]{3}$'`.
- `transfers_sender_length`: `char_length(sender) BETWEEN 1 AND 140` (Q15).
- `transfers_title_length`: `char_length(title) BETWEEN 1 AND 140`.
- `transfers_version_positive`: `version >= 1`.

The future-date rule (Q3) is not a `CHECK`: it depends on the time zone and the day. The core enforces it for every entry path.

- **Sensitive data.** `sender` is a person's name, possibly of someone who is not a Member (for example a partner paying for a Member), and `title` can contain names; both are personal data. They stay in the EU database, are shown to Operators only, and never reach logs or action results (section 3). The Sender is kept to the name: no account number ([brief, decision 14](../product-brief.md#open-decisions)) and no address (decision 19, d22, for imports; this spec's minimisation for manual entry). A free-text field cannot enforce this, so the field's hint asks for the name. No other personal field is added.
- **Amount type (Q11).** `BIGINT`, read by Prisma as `bigint` and converted to `Money` at the query boundary. The range `CHECK` keeps every stored amount convertible without loss. The currency's digits are not stored: they follow from the code through the core's table (section 1).
- **Currency per row (Q10).** The currency is copied onto each Transfer at entry, so the Organization's currency can change later without rewriting or reinterpreting old rows.
- **Migration safety.** The migration adds a table, and a `NOT NULL` column with a constant default to `organizations` (PostgreSQL adds it without rewriting the table). Both are non-breaking for self-hosters ([BACKWARD_COMPATIBILITY.md §1](../../../BACKWARD_COMPATIBILITY.md)).
- **Rollback.** Revert the application code but keep the `add_transfers_and_currency` migration, the model and the column, so a migrated database keeps its table and its Transfers, and `migrate deploy` stays consistent with the migration history. Dropping the table is a separate, destructive migration in its own PR: it needs an export of the existing rows first and a rollback note in the PR body.

```mermaid
flowchart LR
    classDef newEntity fill:#2f6feb,color:#fff,stroke:#1b4fb0
    classDef existingEntity fill:#e5e7eb,color:#111,stroke:#9ca3af

    entity_1["Transfer (transfers)"]:::newEntity
    entity_2["Organization (organizations)"]:::existingEntity
    entity_3["MemberProfile (member_profiles)"]:::existingEntity

    entity_2 -->|1-n| entity_1
    entity_2 -->|1-n| entity_3
```

A Transfer has no relation to a Member in this story. Allocations (#23) will link Transfers to Members through composite foreign keys on `(organization_id, id)`, and the settled state will be derived from them.

## 📝 Delta

### Capability: transfers

#### ADDED Requirement: An Operator adds a Transfer by hand

The system SHALL let an Operator save a Transfer with a date, an amount in the Organization's currency, a Sender and a title, store the amount as integer minor units with that currency, then take the Operator to the Transfer register on the page that holds the new Transfer, with a confirmation and the row marked, listed as unsettled.

##### Scenario: Valid Transfer

- WHEN the Operator saves the date 2026-11-20, the amount `240,00`, the Sender „Ewa Nowak” and the title „Składka 2027 Ewa i Kuba”
- THEN the register opens with „Przelew został zapisany.”, the row stores 24000 in `amount_minor` and `PLN` in `currency`, and the register lists 20.11.2026, 240,00 zł, „Ewa Nowak”, „Składka 2027 Ewa i Kuba” and „Nierozliczony”, marked „Nowy”

##### Scenario: Amount formats

- WHEN the Operator saves the amount `120.5`, `120,5`, `120`, `1 234,50` or `0,01`
- THEN the Transfer is saved with 12 050, 12 050, 12 000, 123 450 or 1 minor units in `PLN`

##### Scenario: Largest amount

- WHEN the Operator saves `90071992547409,91`
- THEN it is saved; `90071992547409,92` is refused with „Kwota jest za duża.”

##### Scenario: Padded title

- WHEN the Operator saves a title of 140 characters with spaces before and after it
- THEN the Transfer is saved with the 140 characters only

##### Scenario: Padded Sender

- WHEN the Operator saves a Sender of 140 characters with spaces before and after it
- THEN the Transfer is saved with the 140 characters only

##### Scenario: Backdated Transfer is shown where it sits

- WHEN 50 Transfers dated in November exist and the Operator adds one dated in January
- THEN the register opens on page 2 of 2 with the notice and the January Transfer marked „Nowy”

#### ADDED Requirement: Invalid Transfer input is refused

The system SHALL refuse a Transfer with a missing, invalid or future date, an amount that is not a positive number, or an empty or too long Sender or title, show each reason next to its field, keep what the Operator typed, and save nothing.

##### Scenario: Missing date

- WHEN the Operator saves without a date
- THEN „Podaj datę przelewu.” appears under the date field and no Transfer is saved

##### Scenario: Future date

- WHEN the Operator saves a date after today in Europe/Warsaw
- THEN „Data przelewu nie może być późniejsza niż dzisiaj.” appears and no Transfer is saved

##### Scenario: Amount not positive

- WHEN the Operator saves the amount `0`, `0,00` or `-5`
- THEN „Kwota musi być większa od zera.” appears under the amount field and no Transfer is saved

##### Scenario: Amount not a number

- WHEN the Operator saves the amount `abc`, `120,50505` or `1 2,50`
- THEN „Podaj kwotę, np. 120 lub 120,50.” appears and no Transfer is saved

##### Scenario: More decimals than the currency has

- WHEN the Organization's currency is `PLN` and the Operator saves the amount `120,505`
- THEN „Kwota ma za dużo miejsc po przecinku.” appears and no Transfer is saved

##### Scenario: Empty title

- WHEN the Operator saves a title of only spaces
- THEN „Podaj tytuł przelewu.” appears and no Transfer is saved

##### Scenario: Empty Sender

- WHEN the Operator saves without a Sender, or with a Sender of only spaces
- THEN „Podaj nadawcę przelewu.” appears under the Sender field and no Transfer is saved

##### Scenario: Several rule errors at once

- WHEN the Operator saves a future date, the amount `0`, a Sender of only spaces and a title of only spaces
- THEN all four messages appear, each under its field

##### Scenario: A malformed field comes first

- WHEN the Operator saves a future date, the amount `abc` and a title of only spaces
- THEN only the amount's format message appears; after correcting the amount, the date and title messages appear on the next save

#### ADDED Requirement: A failed save is reported without leaking data

The system SHALL report a failed save with a message that asks the Operator to check the register, and SHALL NOT put the Sender, the title, the input or the database's message in any log line or response.

##### Scenario: The database refuses the insert

- WHEN the insert fails
- THEN the form shows „Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.”, and the log line holds only `transfer.save_failed`, the action name and the error's name and code

#### ADDED Requirement: The register lists Transfers by page with their settlement state

The system SHALL list the Organization's Transfers by date, newest first, 50 per page, each with its Sender and marked in text as settled („Rozliczony”) or unsettled („Nierozliczony”), and SHALL show the number of unsettled Transfers above the list.

##### Scenario: Second page

- WHEN the Organization has 51 Transfers and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the oldest Transfer only

##### Scenario: Page out of range

- WHEN the Operator opens `/operator/transfers?page=99` or `?page=abc`
- THEN the last page or the first page is shown

##### Scenario: Unsettled count

- WHEN the Organization has 3 Transfers and none is settled
- THEN „Nierozliczone: 3” appears above the table

##### Scenario: A saved id from elsewhere

- WHEN the Operator of A opens `/operator/transfers?saved=` with the id of a Transfer of Organization B, an unknown id or a malformed value
- THEN page 1 is shown with no notice and no marked row, and the response holds no data of B

##### Scenario: Empty register

- WHEN the Organization has no Transfers
- THEN the register shows „Nie ma jeszcze żadnych przelewów.” and a „Dodaj przelew” link, and no unsettled count

##### Scenario: New Transfers are unsettled

- WHEN a Transfer has just been added
- THEN the register labels it „Nierozliczony”

#### ADDED Requirement: Only Operators add Transfers

The system SHALL refuse a Transfer from anyone who is not an Operator of the Organization, including a direct call to the action, and save nothing.

##### Scenario: Member calls the action directly

- WHEN a Member replays the add request with their own session cookie
- THEN the response is `auth.forbidden` and the Transfers are unchanged

##### Scenario: Member or anonymous user opens the pages

- WHEN a Member or an anonymous user opens `/operator/transfers` or `/operator/transfers/new`
- THEN they are sent to `/me` or `/sign-in`, and the response holds no Transfer

#### ADDED Requirement: Adding a Transfer changes no Member's dues

The system SHALL save a new Transfer without any Allocation, so no Member's history or paid-through date changes until the Transfer is settled.

##### Scenario: New Transfer

- WHEN the Operator saves a Transfer
- THEN exactly one new `transfers` row exists afterwards, and no other application table changes (sessions, verifications and the migration history are not compared)

### Capability: access

#### ADDED Requirement: A refused form submission says why

The system SHALL show a refused action's reason above the form in Polish, SHALL fall back to a generic message for a code it does not know, and SHALL offer a sign-in link when the session has ended.

##### Scenario: Session ended while the form was open

- WHEN an Operator's session ends and they then submit the add form
- THEN the form shows „Sesja wygasła. Zaloguj się ponownie.” with a „Zaloguj się” link to `/sign-in`, and nothing is saved

##### Scenario: Operator role removed while the form was open

- WHEN an Operator is changed to a Member and then submits the add form
- THEN the form shows „Nie masz uprawnień do tej operacji.” and nothing is saved

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                                                      | Behaviour                                                                                                                                                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Amount formats: `1 234,50` (space, NBSP or narrow NBSP), `120,5`, `120.`, `,50`, `1.234,50`, `120,505`, `120,50505`, `1 2,50`, `12 34,50` | `1 234,50` → 123 450 minor units; `120,5` → 12 050. `120,505` is refused in `PLN` with the too-many-decimals message. The others are refused with the format message. Irregular grouping is refused rather than joined, so a typo never silently changes the amount. The parser never uses floating point. |
| E2  | Amount `0,01`, `90071992547409,91`, `90071992547409,92`                                                                                   | The first two are saved, including an exact-limit insert. The third is refused with „Kwota jest za duża.” before the database (Q4, Q11).                                                                                                                                                                   |
| E3  | Dates `2026-02-29`, `2024-02-29`, `0000-01-01`, `1899-12-31`, `1900-01-01`, `24.11.2026`, empty                                           | `2026-02-29` (not a leap year), `0000-01-01`, `1899-12-31` and `24.11.2026` are invalid; empty is missing; `2024-02-29` and `1900-01-01` are valid. The browser's date input always sends ISO; a direct caller must too.                                                                                   |
| E4  | Save at 00:30 in Warsaw (23:30 UTC the day before), dated today in Warsaw                                                                 | Accepted: "today" is the Warsaw calendar day, not the UTC one. Unit tests pin both sides of midnight and both DST change days.                                                                                                                                                                             |
| E5  | Server runs in another time zone                                                                                                          | The stored and shown date equals the typed date. Conversion uses UTC midnight both ways and never local-time `Date` methods.                                                                                                                                                                               |
| E6  | Sender or title with HTML, emoji or Polish letters                                                                                        | Stored as typed after trimming; React escapes it on output. 140 emoji (280 UTF-16 units) are accepted and 141 are refused, because the form, the core and the database all count code points.                                                                                                              |
| E7  | Sender or title with a newline, tab or NUL (direct call)                                                                                  | Refused with „Nadawca zawiera niedozwolone znaki.” or „Tytuł zawiera niedozwolone znaki.”                                                                                                                                                                                                                  |
| E8  | Double click, or a re-sent form                                                                                                           | The button is disabled while pending. Without JavaScript, or on a re-sent POST, two Transfers can be saved. No duplicate detection ([brief, decision 2](../product-brief.md#open-decisions)); the Operator deletes the extra one (#19).                                                                    |
| E9  | Input contains `organizationId`, `version`, `id` or Next.js's `$ACTION_…` entries                                                         | Ignored (`FormData`) or stripped (plain object). The Transfer is saved in `ctx.organizationId`, version 1, with a new id.                                                                                                                                                                                  |
| E10 | A repeated `amount` entry, or a file in `title`                                                                                           | „Nieprawidłowa wartość pola.” under that field; nothing saved.                                                                                                                                                                                                                                             |
| E11 | Session ends, or the role is removed, while the form is open                                                                              | `auth.unauthenticated` or `auth.forbidden` before parsing ([#13 spec, E1–E2](2026-11-23-access-operator-only.md#-edge-cases--failure-scenarios)); the form shows the message from section 4, keeps the typed values, and nothing is saved.                                                                 |
| E12 | Member or anonymous user opens either page                                                                                                | `/me` or `/sign-in`, from `requireOperator()`, as an HTTP redirect or a streamed one; the response holds no Transfer (M4).                                                                                                                                                                                 |
| E13 | The insert fails (database down, a `CHECK` bug)                                                                                           | `transfer.save_failed` with the "check the register" message. The log line holds the event, the action name and `safeErrorLabel` only. If the commit succeeded before the failure, the row exists, and the register shows it.                                                                              |
| E14 | Database down while the register loads, or while the wrapper resolves the caller                                                          | Next.js's error page, as in [#13 spec, E7](2026-11-23-access-operator-only.md#-edge-cases--failure-scenarios). Connection errors carry no Transfer data.                                                                                                                                                   |
| E15 | `?page=0`, `?page=-1`, `?page=abc`, `?page=1.5`, a repeated `page`, or a page after the last one                                          | The first five show page 1. A page after the last one shows the last page.                                                                                                                                                                                                                                 |
| E16 | Another Operator adds a Transfer, or (after #19) deletes one, while one browses page 2                                                    | Each response is consistent within itself (one snapshot). Between requests, offset paging can shift a row onto the next page or skip it. Accepted at the MVP's size.                                                                                                                                       |
| E17 | Replay with an `Origin` that does not match the host                                                                                      | Next.js refuses it before the wrapper (recorded in M3 for the tested build). M3's main replays keep the original `Origin`, so their refusals prove the wrapper. A request with no `Origin` is not relied on and not tested.                                                                                |
| E18 | The Organization's `currency` is a well-formed code missing from the core's table (only possible by editing the database)                 | `organizationCurrency` throws: the add form gets Next.js's error response and nothing is saved, and the register shows Next.js's error page. A configuration error, not user input, so it has no Polish message.                                                                                           |
| E19 | `?saved=` with another Organization's id, an unknown or deleted id, a malformed value, or a repeated parameter                            | Ignored: no notice, no marked row, and `page` applies. The lookup filters by `ctx.organizationId`, so the response is the same for another Organization's id and an unknown one.                                                                                                                           |
| E20 | The Operator reloads the register after a save, or bookmarks it                                                                           | The notice and the mark show again while `saved` stays in the URL. Nothing is saved again: the save was a POST that ended in a redirect.                                                                                                                                                                   |
| E21 | The redirect after a save fails to reach the browser (connection lost after the commit)                                                   | The Transfer is saved. The Operator sees a network error and finds the Transfer in the register; no duplicate detection ([brief, decision 2](../product-brief.md#open-decisions)).                                                                                                                         |

## 📝 Verification plan

**Test layers** follow [standards, Test placement](../engineering-standards.md#test-placement): unit tests next to their subjects (core and app), integration tests under `apps/web/tests/integration/` on PostgreSQL 18 through Testcontainers. No Playwright ([#11 spec, Q8](2026-11-23-access-sign-in.md#-resolved-decisions-owner-2026-11-23)). Fixtures are synthetic.

**Registry entries** (#13's `operator-registry.ts`, as at PR #36 head `c1a69d8`):

- **Action** `src/features/transfers/actions.ts#createTransferAction`:
  - `validInput` is a synthetic Transfer dated before the test's fixed today. Organization A's titles never contain `B-`, because `expectScopedRead` refuses any serialized `B-`.
  - `expectEffect(world, before, after)` asserts that `after` equals `before` plus exactly one `transfers` row in A with the given date, `amount_minor`, currency `PLN`, trimmed Sender and trimmed title, `version` 1, and any id and timestamps.
  - **Redirect on success (Q14).** #13's `ActionOperation` gains an optional `successRedirect(world, before, after): string`. When an entry sets it, `expectScopedWrite` runs the valid call through `redirectTarget()` (`tests/integration/support/next-request.ts`), takes the `after` snapshot once that settles, and asserts the target equals `successRedirect(world, before, after)` instead of `{ ok: true }`. Entries without it keep #13's behaviour. Here it returns `/operator/transfers?saved=<id>`, where `id` is the one `transfers` row in `after` that is not in `before`.
  - **Negative fixtures** in `authorization-negative.int.test.ts`, as `probes.ts` promises for every probe branch: one fixture redirects to `?saved=<random UUID>` without writing, another writes a row but redirects to a different id. Both must fail `expectScopedWrite`.
  - No `crossOrgTargetInput` or `missingTargetInput`, because the action takes no target id. `formData: true`, so the matrix's `organizationId of B` case runs with both encodings.
  - The snapshot leaves out `sessions`, `verifications` and `_prisma_migrations`, as #13's `probes.ts` does.
- **Query** `src/features/transfers/queries.ts#listTransfers`, run twice: with `{ page: 1 }`, and with `{ page: 1, savedId: <a Transfer id of B> }`. `expectedForA` is the whole `TransferPage` for A (`rows` in register order, `page` 1, `pageCount` 1, `total`, `unsettledTotal`, and `savedId: null` in both runs). The `world` builder gains Transfers in A and B, with B Senders and titles starting `B-`, and `organizationBIds()` gains B's Transfer ids, so a query that echoes a B id is caught.

| Acceptance criterion or rule                                                                           | Automated test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Manual QA  |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **AC1:** an Operator saves a date, an amount, a Sender and a title → the Transfer appears as unsettled | `create-transfer.int.test.ts`: the Operator of A calls the action with a plain object and with `FormData`; the redirect target is `/operator/transfers?saved=<the new row's id>`; the row holds the typed date, the amount in minor units, currency `PLN`, the trimmed Sender and the trimmed title; `listTransfers` returns it with `settled: false`, first when it has the latest date. `list-transfers.int.test.ts`: `savedId` of a backdated Transfer returns page 2 and that id; a saved row that ties on date and `created_at` with its neighbours at the 50/51 boundary returns the page on which the row is actually listed; `savedId` of a Transfer in B, or an unknown id, returns `savedId: null` and `page` clamped; `unsettledTotal` equals `total`. `transfer-register.test.tsx`: a row renders `20.11.2026`, `240,00 zł`, the Sender and „Nierozliczony”; the saved row renders „Nowy”; the notice and „Nierozliczone: N” render when expected, and neither renders on an empty register; the page links carry `?page=n` and never `saved`.                                                                                                                                                                                                           | M1         |
| **AC2:** a missing date or a non-positive amount → refused, nothing saved                              | `calendar-date.test.ts`, `currency.test.ts`, `money.test.ts` and `transfer.test.ts` (core, table-driven): E3, the year bounds, `PLN` and an unsupported or malformed code, the renamed money constructor and error code, every Transfer rule and every combination of rule errors. `amount.test.ts`: E1, E2 and `toMinorUnits` at 0 and 2 digits. `schemas.test.ts`: every row of the input table, E3, E6–E7 and E9–E10, the root error, both Delta scenarios on several errors, and, through `checkTransfer`, a padded 140-code-point Sender and title coming out trimmed. `create-transfer.int.test.ts`: missing date, `0`, `-5`, `abc`, a future date, an empty Sender and an empty title each return `fieldErrors` for the right field with the snapshot unchanged; `120,505` returns the too-many-decimals field error; `0,01`, `90071992547409,91` and the padded 140-code-point title are saved exactly. `migrations.int.test.ts`: raw inserts with `amount_minor` 0, −1 and 9007199254740992, a currency of `pln` or `PL`, an empty or 141-character Sender, an empty or 141-character title, and `version` 0 fail on the named `CHECK`; an Organization inserted without a currency gets `PLN`, and one with `zł` fails on `organizations_currency_format`. | M2         |
| **AC3, stage 1 (Closing #15):** each Transfer shows settled or unsettled                               | `transfer-register.test.tsx`: a row with `settled: true` renders „Rozliczony” and one with `settled: false` renders „Nierozliczony”, both as text. `create-transfer.int.test.ts`: real saved rows come back `settled: false`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | M1         |
| **AC4, stage 1 (Closing #15):** saving changes no Member data                                          | The registry `expectEffect`: after a save, the snapshot differs only by one new `transfers` row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | (none)     |
| **AC5:** a Member adds a Transfer directly → refused                                                   | `authorization-matrix.int.test.ts` runs the registry entry for every caller (`auth.forbidden` or `auth.unauthenticated`, snapshot unchanged), each as object and as `FormData`, including the Operator of B who is a Member of A. `enforcement.test.ts`: both new pages call `requireOperator()`, and `createTransferAction` is an `operatorAction` with the matching name.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | M3, M4, M5 |
| **AC2 stage 2 from #13** (blocking): a real action at the built app's request boundary                 | Manual (Q7): M3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | M3         |
| Safe failure (E13)                                                                                     | `create-transfer.int.test.ts`: `db.transfer.create` is made to reject with an error whose message, `meta` and `cause` contain a distinctive Sender and title. The result is `{ ok: false, error: "transfer.save_failed" }` with no redirect, no row exists, and the captured `console.error` arguments, serialized, contain neither the Sender, the title nor the error message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | (none)     |
| Pagination and the saved page (Q5, Q14, E15, E16, E19)                                                 | `list-transfers.int.test.ts`: 51 Transfers give pages of 50 and 1; a backdated Transfer lands on page 2; equal dates order by creation time, and equal dates and creation times by id, across the page break; page 99 clamps to the last page; an empty register gives page 1 of 1. `transfer-register.test.tsx`: the navigation omits the missing link on the first and last page. `transfers-page-params.test.ts`: E15 and the `saved` cases of E19.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | M1         |
| Refusal messages and form display (from #13)                                                           | `action-error-message.test.ts`: the three wrapper codes and an unknown code give their messages. `add-transfer-form.test.tsx`: `fieldErrors` render under their fields with `aria-invalid` and `aria-describedby`; `formErrors` and codes render in `FormError`; `auth.unauthenticated` adds the separate `/sign-in` link; `transfer.save_failed` shows its own message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | M2, M5     |
| `formInput()` helper (E9, E10)                                                                         | `form-input.test.ts`: `FormData` and a plain object parse alike; `$ACTION_…` entries and `organizationId` are ignored; a `File` and a repeated key give „Nieprawidłowa wartość pola.”; a missing key is missing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | M6         |
| Dates and money formatting (E4, E5)                                                                    | `dates.test.ts`: `todayInWarsaw` around midnight and on both DST days (fake timers); `calendarDateToDb` round-trips `1900-01-01`, `2024-02-29` and `9999-12-31` under `TZ=Pacific/Auckland` and `TZ=America/Los_Angeles`. `money/format.test.ts`: 1, 12 050, 123 450 and 9 007 199 254 740 991 minor units in `PLN` give exact strings (`0,01 zł` to `90 071 992 547 409,91 zł`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | (none)     |

**Note on downstream stages:** with Q9 accepted, the approved #17 spec takes AC3 stage 2 and the approved #18 spec takes AC4 stage 2 as **blocking acceptance criteria**, as listed in Closing #15.

**Manual QA** on the PR, against the production build of the commit under review, with the seeded demo. Record that commit's SHA in the PR. Screenshots use synthetic demo data only, and cookies are redacted in every transcript.

The build is `output: "standalone"`, so `next start` is not the launch path. Use the one CI's smoke test runs, with the static files copied in so that hydration works:

```sh
npm run build
cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/static
cp -r apps/web/public apps/web/.next/standalone/apps/web/public   # if the folder exists
PORT=3000 node --env-file=.env apps/web/.next/standalone/apps/web/server.js
```

Before M2, confirm in the browser's network panel that the page's JavaScript and CSS load (no 404).

1. **M1. Add and list.** Sign in as the demo Operator. Open „Panel zarządu” → „Przelewy”: the empty state shows, with no unsettled count. Add 20.11.2026, `240,00`, Sender „Ewa Nowak”, „Składka 2027 Ewa i Kuba”. The browser lands on the register: „Przelew został zapisany.”, „Nierozliczone: 1”, and the Transfer marked „Nowy” as „Nierozliczony”, page 1 of 1. Reload: nothing is added (E20). Check the register at desktop width and at 360 px: the page does not scroll sideways, with the Nadawca column included.
2. **M2. Server validation through the form.** The form has `noValidate`, so every message comes from the server. Submit empty, then `0`, `-5`, `1 2,50`, tomorrow's date, a Sender of spaces and a title of spaces. Each shows the Polish field messages, the typed values stay, and the register is unchanged. Then correct the values and submit again: the Transfer is saved and the browser lands on the register with it marked.
3. **M3. AC2 stage 2 (blocking).** In the developer tools, copy the successful add request from M1 as cURL, keeping the `Next-Action` header, the body and `Origin`.
   - Before: record `select count(*), md5(string_agg(t::text, ',' order by t.id)) from transfers t`, and the same for `member_profiles` and `organizations`.
   - Replay with the demo Member's session cookie: the response payload contains `auth.forbidden`.
   - Replay with no cookie: the payload contains `auth.unauthenticated`.
   - After: all three counts and hashes are unchanged.
   - Replay with a different `Origin` and the Operator's cookie: Next.js refuses it, and the counts stay unchanged (E17).
   - Replay with the Operator's cookie and the original `Origin`: the `transfers` count goes up by one, which proves the replayed request was valid, so the refusals came from the wrapper.
4. **M4. Routes.** With `curl`, request `/operator/transfers` and `/operator/transfers/new` with no cookie and with the demo Member's cookie. Each response redirects to `/sign-in` or `/me` (an HTTP redirect, or Next.js's streamed redirect in a page with no data) and contains none of the saved Transfers' titles or amounts. Repeat once in the browser as the Member.
5. **M5. Refusals in the form.**
   - As the Operator, open the form, sign out in another tab, and submit: „Sesja wygasła. Zaloguj się ponownie.” with the sign-in link; the values stay; nothing is saved.
   - Sign in again, open the form, change the demo Operator's role to `member` in the local database, and submit: „Nie masz uprawnień do tej operacji.”; nothing is saved. Restore the role.
6. **M6. Native form POST.** With JavaScript on, take the add page's HTML and the form's hidden `$ACTION_ID_…` field. With `curl` and the Operator's cookie, send a valid Transfer as a plain `multipart/form-data` POST without the `Next-Action` header, as a browser without JavaScript would. Expect a 303 whose `Location` is `/operator/transfers?saved=<id>`, and the `transfers` count up by one. Opening that URL with JavaScript on shows the notice and the marked row.

## 📝 Backward compatibility

Checked against [BACKWARD_COMPATIBILITY.md](../../../BACKWARD_COMPATIBILITY.md):

- **Schema and migrations:** one new additive migration, `add_transfers_and_currency`: a new table, and a new `organizations.currency` column with a default. No existing column changes. Rollback keeps the migration (see Data Model).
- **Environment variables:** none.
- **HTTP endpoints and page URLs:** two new page URLs, `/operator/transfers` (with `?page=` and `?saved=`) and `/operator/transfers/new`, matching the [standards' route table](../engineering-standards.md#routes). Once released, they are protected.
- **Core exports (Q8, Q10):** new: `CalendarDate`, `CalendarDateError`, `calendarDateFromIso`, `CurrencyCode`, `CurrencyError`, `currencyFromCode`, `minorUnitDigits`, `NewTransfer`, `TransferError`, `newTransfer`, `TRANSFER_TITLE_MAX_LENGTH` and `TRANSFER_SENDER_MAX_LENGTH`. Renamed: `moneyFromGrosze` → `moneyFromMinorUnits`; §4 allows the rename because the package is unpublished and every caller (only `money.test.ts`) is updated in the same PR. They become a protected surface from this PR on. The `Money` type and the branded IDs do not change.
- **Error codes:** `money.not_integer_grosze` becomes `money.not_integer_minor_units` with the same meaning; §5 allows retiring the old code because nothing returns it to the app or maps it. New core codes `currency.unsupported`, `calendar_date.invalid`, `transfer.amount_not_positive`, `transfer.date_in_future`, `transfer.sender_empty`, `transfer.sender_too_long`, `transfer.title_empty` and `transfer.title_too_long` (mapped to field messages, never returned by an action), and the action code `transfer.save_failed`. #13's codes gain Polish messages; their meaning does not change.
- **Tooling:** none changed. Manual QA uses the standalone server that CI's smoke test already runs. #13's test registry gains the optional `successRedirect`; existing entries are unchanged.

## 📝 Risks & Impact Review

- **Core contract (Q8).** `CalendarDate` and `newTransfer` are added before the dues ledger (#20) and Settlement (#17) exist. If #20 needs a different date type, changing this one touches every caller. Mitigation: the export list is kept to what #15 uses, and #20's spec must reuse `CalendarDate` or propose a change while the package is still unpublished, when callers are updated in the same PR.
- **AC3 and AC4 are split (Q1, Q9).** Until #17 merges, the register always shows „Nierozliczony”, which is true because nothing can be settled yet. The derivation in #17 must keep the DTO field `settled` so the UI does not change.
- **Staged validation.** A malformed field hides rule errors on other fields until it is fixed (Delta, "A malformed field comes first"). Accepted: it keeps one normalized value from the core as the only thing saved.
- **Currency digits (Q10).** A stored amount means `amount_minor / 10^digits`, with the digits from the core's table. The table is code, not ICU data, so a runtime upgrade cannot change it; changing a listed currency's digits is a breaking change and needs a data migration.
- **Amount range (Q11).** `BIGINT` holds more than `Money` can; the range `CHECK` keeps every row within `Number.MAX_SAFE_INTEGER`, so a read never loses precision. Lifting that cap would mean making `Money` a `bigint`, a core change.
- **Without JavaScript** the pages' streamed content stays hidden, so the Operator gets no form, confirmation or error messages; the server contract (a native POST saves and gets a 303 to the register) still holds and M6 checks it. This matches #11's sign-in form and the Cache Components streaming the panels already use.
- **Manual stage-2 proof (Q7).** A later Next.js upgrade that changes the action transport is not caught automatically. The function-boundary matrix still runs in CI, and the upgrade's PR can repeat M3.
- **Offset paging (Q5).** Rows can shift between pages across requests (E16). Acceptable for the MVP's 20–500 Members ([brief, Audience](../product-brief.md#problem-and-audiences)).
- **Senders and titles are personal data.** A Sender may be someone who is not a Member. Both are stored in the EU database, never logged, never in an action result, and shown to Operators only; the Sender is the name only. QA screenshots use the demo's synthetic data.
- **The settle step is not here yet (Q14, brief decision 18).** Until #17 ships, F1 ends in the register; the Operator settles nothing. The extension points (the button row, the redirect target, the Status column) are named so #17 adds to them rather than reworking this flow. Whether Operators will usually settle while adding rests on one account ([brief, A01](../product-brief.md#riskiest-assumptions)); this story's value does not depend on it.
- **A redirecting action.** A successful save returns no result, so callers and tests see a redirect. The registry's `successRedirect` keeps the authorization matrix covering it.
- **Reversibility.** Code and an additive migration; rollback keeps the table and its rows (see Data Model). Core exports can be removed while the package is unpublished.

## 📝 Decisions in play

- **Relies on:**
  - Brief: Terms (Transfer, Sender, Settlement), MVP scope (Operator panel; Roles and access), Key flows (Today; F1 steps 1–3), Confirmed dues rules 2, 3 and 8, Out of scope (search, filters, export), decisions 2, 3, 12–20, Demo scenario, assumption A01.
  - [ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md) (Q10–Q12).
  - Engineering standards: principles 2–5 and 7; Routes; Where dues logic belongs; Server-side role and ownership checks; Input validation; Data and migrations (UUID v7, `@db.Date`, `version`, `(organization_id, id)`); Test placement; Security and privacy (logs).
  - #13 spec: Q2 (registry), Q3 and Q8 (refusal results), Q7 (call shapes and the `FormData` helper), the AC2 stage-2 note and the Follow-ups.
  - #11 spec: Q8 (no E2E tests); the sign-in form's level of progressive enhancement.
- **Amends the engineering standards, money (Q12, done in this spec PR):** principle 4, the `Money fields` naming row, the core rule on branded types and the `CHECK` example now say integer minor units with an ISO 4217 currency on every row ([ADR-0004](../../../docs/adr/0004-money-minor-units-and-currency.md)); ADR-0001 and ADR-0002 point to ADR-0004.
- **Amends the engineering standards, the rest** (in the implementation PR; owner approval of this spec covers it):
  - UI: _"A form validates on the server (`noValidate`). A refused action shows its reason in the form's `FormError`, with a generic message for an unknown code; `auth.unauthenticated` adds a link to `/sign-in`. Field errors appear under their field."_
  - Security and privacy: _"A handler that catches a database error logs only an event name, the action name, and the error's name and code (`safeErrorLabel`), never its message."_
  - Where dues logic belongs: add _"Calendar dates (`CalendarDate`), currencies (`CurrencyCode` and their minor-unit digits) and the Transfer rules (positive amount, no future date, Sender and title of 1–140 characters each)"_ to the core list.
- **Disputes surfaced, not resolved here:** the standards list _"The duplicate-transfer rule"_ under the core, while [brief, decision 2](../product-brief.md#open-decisions) says there is none in the MVP. This spec follows the brief; aligning the standards is the owner's call.
- **Supersedes:** nothing in the brief. In the standards and ADRs, "money is integer grosze" (Q10). In this spec, revision 3's Q6 (Q14).

## 📝 Review response

Response to the [pre-implementation review](../../analysis/pre-implement-2026-11-24-operator-panel-add-transfer.md) of revision 1.

| Finding                               | Response                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Close criteria ambiguous           | **Applied.** New section Closing #15; the AC4 split was put to the owner as Q9 and accepted. The owner authorized updating #15's issue text (including its old `(board)/board` notes), done on 2026-11-24 (Follow-ups).                                                                                                                                                                                            |
| 2. Registry cannot see the result     | **Applied.** Checked against PR #36 head `c1a69d8`: `expectEffect` asserts the row and the rest of the snapshot; the id match moved to `create-transfer.int.test.ts`; `expectedForA` is the whole `TransferPage`; snapshot exclusions are stated.                                                                                                                                                                  |
| 3. Validated and saved values differ  | **Applied.** Only the core's `NewTransfer` is saved. (Revision 3 moves stage 2 from the schema into the handler, because converting the amount needs the Organization's currency, Q10.) Validation is explicitly staged, and the Delta pins both the several-errors and the malformed-field-first cases. Absent, empty, non-string and root inputs have messages.                                                  |
| 4. Page and form contracts            | **Applied, with one limit.** Both pages put request-time work in a `<Suspense>` boundary; the form uses controlled fields, `noValidate` and `FormError`'s current API. **Pushed back in part:** errors without JavaScript are not promised. The app already streams its panels and its sign-in form states that _"Streamed errors and panel content require JavaScript"_; M6 proves the save instead.              |
| 5. Unsafe failure logs                | **Applied.** The insert has a safe failure boundary, `transfer.save_failed`, and a test that a distinctive title never reaches the log or the result.                                                                                                                                                                                                                                                              |
| 6. Authorization evidence gaps        | **Applied, with one correction.** M3 hashes whole rows of three tables, records the build, and adds an `Origin` mismatch; M4 checks both routes for anonymous and Member callers; M5 adds role removal; M2 reaches the server through `noValidate`. **Correction:** because the guard runs inside `<Suspense>`, M4 accepts a streamed redirect as well as an HTTP one, and checks that no data is in the response. |
| 7. Open error-code set                | **Applied.** Closed map for the three wrapper codes, a generic fallback, and `formInput` reads only listed fields.                                                                                                                                                                                                                                                                                                 |
| 8. Input boundaries                   | **Applied.** Years 1900–9999 (a design choice, not an owner decision; it is stated with its reason in section 1), conventional thousands grouping only, one code-point metric (no `maxLength`), and the boundary cases in tests.                                                                                                                                                                                   |
| 9. Smaller core and register contract | **Applied.** No `Transfer`-with-id or public date comparison export; `NewTransfer` is the Transfer type the owner asked for in Q8. Backdated and id tie-break cases added; count and rows come from one snapshot.                                                                                                                                                                                                  |
| 10. Settled deletion handoff          | **Applied as a handoff, not as #15 requirements.** The rules are listed under Follow-ups for #17/#19/#23/#18. Their tests and mechanisms are designed in those specs, so this spec does not fix them.                                                                                                                                                                                                              |
| 11. Rollout and phase gates           | **Applied.** Rollback keeps the migration and rows; the 90% coverage requirement is dropped because the standards set it for Settlement and ledger code; each phase names its prerequisite and exit command; QA uses the standalone server with static files.                                                                                                                                                      |

## 📋 Phasing

One PR, `feat(web): add transfers by hand and list them in the register`, after #13 merges. Each step leaves `npm run check` green.

## 📋 Implementation Plan

**Phase 1: Core.** Prerequisite: none beyond the readiness gate.

0. **Readiness gate.** Record #13's merge SHA in the PR body. Confirm the interfaces listed in Dependencies. Stop and revise this spec if any differ.
1. Add `packages/core/src/currency.ts`, `calendar-date.ts` and `transfer.ts`, rename `moneyFromGrosze` and `money.not_integer_grosze` in `money.ts` and its test, update `Money`'s documentation, and export the names listed in section 1 from `index.ts`, with table-driven unit tests next to them. **Exit:** `npm run check`.

**Phase 2: Data.** Prerequisite: Docker running.

2. Add the `Transfer` model (with `sender`), `Organization.currency` and the `add_transfers_and_currency` migration with the six `CHECK` constraints. Add `tests/integration/builders/transfers.ts` (with settable `createdAt` for the tie-break tests). Extend `migrations.int.test.ts` with the raw inserts listed under AC2. **Exit:** `npm run check` and `npm run test:integration`.

**Phase 3: Input and formatting.** Prerequisite: Phase 1.

3. Add `features/forms/form-input.ts` and `features/forms/action-error-message.ts`, with their unit tests.
4. Add `features/money/amount.ts` and `format.ts`, `features/transfers/dates.ts`, `schemas.ts` (with `checkTransfer`) and `format.ts`, and `src/server/safe-error.ts`, with table-driven unit tests for every row of the input table, E1–E7 and E9–E10. **Exit:** `npm run check`.

**Phase 4: Action and query.** Prerequisites: Phases 2 and 3, and #13 merged.

5. Add `features/transfers/routes.ts` (`transferSavedHref`), `actions.ts` (`createTransferAction`) and `queries.ts` (`listTransfers`, `organizationCurrency`). Add the optional `successRedirect` to `ActionOperation` and `expectScopedWrite`, with its two negative fixtures, and B's Transfer ids to `organizationBIds()`. Register both in the Operator registry and extend the `world` builder with Transfers in A and B. Add `create-transfer.int.test.ts` (including the safe-failure test) and `list-transfers.int.test.ts`. **Exit:** `npm run check` and `npm run test:integration` (the authorization matrix, the enforcement test and the new tests pass).

**Phase 5: UI.** Prerequisite: Phase 4.

6. Add the register table (with the Nadawca column, the saved-row mark, the notice and the unsettled count), the page navigation and the add form components with their render tests, the page-parameter parser with its test, the two pages, and the „Przelewy” link on the Operator panel home. **Exit:** `npm run check` and `npm run build`.

**Phase 6: Docs, archive and QA.** Prerequisite: Phase 5.

7. Apply the remaining engineering-standards amendments (the money ones landed with this spec). Archive the Delta into `.ai/specs/capabilities/transfers.md` (new) and `.ai/specs/capabilities/access.md` (after #13's entries). Run `npm run check`, `npm run build` and `npm run test:integration`, then manual QA M1–M6 on the standalone server, with screenshots, the tested commit SHA and the M3 transcript in the PR. **Exit:** all automated checks green and M1–M6 passed; M3 is the blocking AC2 stage-2 proof.

**Follow-ups** (the owner authorized the tracker edits on 2026-11-24; the issues below were updated that day):

- **#15 issue text (done 2026-11-24, owner-authorized):** aligned with Closing #15 (the staged AC3 and AC4), linked this spec, and replaced the old `(board)/board` route note with `(operator)/operator`.
- **#17/#23:** take AC3 stage 2 as a blocking criterion. Settlement checks the Transfer's state and `version` in the same Organization-scoped write; a stale Settlement and a foreign or missing id are refused without writing. Allocations store `amount_minor BIGINT` and `currency`; a Settlement refuses a Rate or Allocation whose currency differs from the Transfer's (Q10).
- **#18:** take AC4 stage 2 as a blocking criterion, and add the removal case below.
- **#19 handoff** (inputs for its spec, from [brief, decision 3](../product-brief.md#open-decisions) and [review, finding 10](../../analysis/pre-implement-2026-11-24-operator-panel-add-transfer.md#10-the-settled-deletion-handoff-omits-its-consequences-and-concurrency-rules)):
  - Correcting or deleting an unsettled Transfer affects only the register.
  - Correcting a settled Transfer is refused on the server and changes nothing.
  - Deleting a settled Transfer removes it and all its Allocations in one transaction. Each affected Member's next read reflects the removal, and the paid-through date is recomputed from the remaining Allocations at the Rate of the reopened dues year.
  - The replacement the Operator enters is a new, unsettled Transfer and counts only after its own Settlement.
  - State and `version` checks are part of the same Organization-scoped write. The delete mechanism and the stale-write result are decided in #19's spec.
- **#16:** build each CSV row with `newTransfer()`, the same amount parser and the Organization's currency, so an imported Transfer and a typed one obey the same rules, including no future dates and a required Sender and title. The columns read are in [brief, decision 19](../product-brief.md#open-decisions); the Sender is the name part of `Dane kontrahenta`, never the address. Rows that break a rule need #16's own decision (refuse the file or the row).
- **#17 (revision 4):** add „Zapisz i rozlicz” to the add form's button row, redirecting a successful save to `/operator/transfers/[transferId]/settle`, and a „Rozlicz” link on unsettled register rows (Q14); derive `unsettledTotal` with the same rule as `settled` (Q16). A refused Settlement started from the add form leaves the Transfer saved, unsettled ([brief, decision 16](../product-brief.md#open-decisions)); the Member picker has no search in the MVP (decision 17).
- **#15 issue text (revision 4, needs the owner's authorization):** add the Sender to AC1 and AC2, the post-save landing (Q14) and the unsettled count (Q16), and point to revision 4.
- **#20:** reuse `CalendarDate`; Rates carry a `CurrencyCode` beside their `Money`, and the ledger refuses to combine amounts in different currencies (Q10).
- **#22:** the old `(board)/board` route note becomes `(operator)/operator`, as in #16, #17 and #19.
