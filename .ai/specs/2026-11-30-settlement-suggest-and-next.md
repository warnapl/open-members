# Settlement: suggested Members and settling one Transfer after another

Status: **Approved, 2026-11-30.** The owner confirmed Q1–Q8 and, on 2026-11-30, accepted design revision 1 in chat („approve rev 1”), which met Q7 and approved the spec.

Issues: #87

Issue: [#87](https://github.com/warnapl/open-members/issues/87). Depends on: [#86](https://github.com/warnapl/open-members/issues/86), shipped in `6c67b423`.

Extends: .ai/specs/implemented/2026-11-29-application-layout.md

Supersedes: .ai/specs/implemented/2026-11-26-settlement-settle-transfer.md — sections: Resolved decisions › Q5 (where the Operator lands after saving); Proposed Solution › 5. Pages and components, the Member picker without search, „Zapisz rozliczenie” and „Rozlicz później” outside the add-form arrival

Supersedes: .ai/specs/implemented/2026-11-27-settlement-oldest-year-first.md — sections: Resolved decisions › Q3, in part (the block's Member selector lists every Member with no search)

Supersedes: .ai/specs/implemented/2026-11-28-demo-self-host.md — sections: Delta › „The demo scene works end to end” and „Further Transfers fit the seeded dues”, in part (the Operator adds the Members by hand)

## 📝 TLDR

After a CSV import, an Operator (for example the treasurer) settles waiting Transfers one at a time. Today each one means opening it from the register, picking every Member from a dropdown of all Members with no search, and landing back on the register after saving. This spec proposes three changes.

- The settle screen will read the Transfer's title and Sender. When they name the Members unambiguously and the offered years cover the whole amount, it opens with those Allocations already filled in.
- A searchable picker will add a Member in one click when no suggestion is filled in.
- The default action, „Zapisz i przejdź do następnego”, will save and open the next unsettled Transfer, oldest first.

The Settlement save, R02–R09, D24, the guards and the protected settle URL stay as they are. Nothing is saved without the Operator pressing a save button.

## 📝 Resolved decisions (owner, 2026-11-30)

| Q   | Decision                                                                                                                                                                                                                                                                                                                                          | Consequence                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Q1  | **One spec, three phases that each ship on their own:** the searchable picker, then the queue, then the suggestions.                                                                                                                                                                                                                              | One settlement Delta. Each phase leaves a working settle screen.                                   |
| Q2  | **Two kinds of evidence:** an earlier settled Transfer from the same Sender, and a Member's name in the title or Sender. Names match ignoring case and diacritics. An initial followed by a dot counts as a first name, and -ski/-ska/-scy count as one surname. **No membership-number search.** The amount only decides whether the offer fits. | A Member is never suggested by the amount alone (issue #87). A `#0003` in a title is not evidence. |
| Q3  | **The form is filled in only when the match is unambiguous and the offered rows cover the whole amount.** Otherwise candidates appear with a one-click „Dodaj” and the form stays empty.                                                                                                                                                          | One click confirms a complete suggestion. A doubtful case never looks finished.                    |
| Q4  | **The next Transfer is the oldest unsettled one,** by date, then entry time, then id.                                                                                                                                                                                                                                                             | Two Transfers from one payer pay their years in date order.                                        |
| Q5  | **A run goes through each Transfer once.** Skipped Transfers stay unsettled. At the end, a completion state says how many remain and offers to start again from the oldest.                                                                                                                                                                       | The app stores no run state; the URL cursor is enough.                                             |
| Q6  | **At `lg` and wider, two panes:** the waiting Transfers on the left, the settle form on the right. **Narrower,** one column with „Przelew 3 z 7” progress.                                                                                                                                                                                        | Reuses the #86 workspace and its `lg` breakpoint (D52).                                            |
| Q7  | **An `om-ux-design` revision must be accepted before this spec is approved.**                                                                                                                                                                                                                                                                     | Met: revision 1 accepted on 2026-11-30; see UI/UX.                                                 |
| Q8  | **New brief rows:** D53 supersedes D15 (the app suggests Members); D54 supersedes D17 and the picker clause of N02 (the picker gets search). **D20 stands:** the queue works only on Transfers already waiting, which settles Q20 for #87. **D24 is kept.**                                                                                       | Recorded in the product brief and in `research/decisions/` with this spec.                         |

**Q3 refined (owner, 2026-12-02, on PR #106's review).** The implementation's review found three cases where the fill rule above completed a Settlement that may be wrong. The owner chose two narrower rules, which keep Q3's principle that a doubtful case never looks finished:

- **The title decides.** The Members the title names are the ones filled in. The Sender's names count only when the title names nobody, and the Sender history only when neither names anyone. A Sender who is a Member and pays for someone else is listed, not filled in.
- **No one-Member spread against another candidate.** One Member's amount is not spread over several years while another Member is a candidate (named by the surname alone, in the Sender, or in the Sender history). The form stays empty with „Sprawdź sugerowanych członków i dodaj właściwych.”.

D53 stands as written: these rules only narrow when the form is filled in.

## 📝 Problem Statement

The product owner reports that matching Transfers to Members and assigning dues takes too many dropdown interactions (#87). What that report rests on is not recorded (brief header). The code confirms the interaction count. In `settle-transfer-form.tsx`, a Member is added by choosing them in a `NativeSelect` that lists every Member and then pressing „Dodaj członka”. The demo scene therefore takes five interactions: choose Ewa, add, choose Kuba, add, save. With 64 demo Members (D42) and up to 500 in the target market, the list has no search (D17).

After a save the Operator lands on the register (`?settled=`), so each further Transfer means finding the next „Rozlicz” again. The demo export alone adds six dues Transfers in one import.

**Evidence limits.** A03 (title and Sender usually identify the Member) is untested. The demo's titles were written by the team, so the demo cannot show it (brief, Riskiest assumptions). The demo export does contain the hard cases, and the design is tested against them:

| Sender            | Title                                    | Why it is hard                                                                                               |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| ANNA NOWAK        | Składka 2026 Ewa Nowak i Kuba Wiśniewski | The Sender is not a Member and shares Ewa's surname. Two Wiśniewskis exist: Kuba (#0002) and Tomasz (#0008). |
| JAN KOWALSKI      | Składka 2026 Jan i Maria Kowalscy        | The title has the plural surname form and the Sender names only one of the two.                              |
| ZOFIA KAMIŃSKA    | Składka 2026 Z. Kamińska, wpłata 2 z 2   | The first name is an initial; only 60 zł is still due.                                                       |
| PIOTR ZIELIŃSKI   | Składki zaległe P. Zieliński             | No year is named; the amount covers two non-adjacent owing years.                                            |
| TOMASZ WIŚNIEWSKI | Składka 2027 T. Wiśniewski               | The initial must exclude Kuba Wiśniewski.                                                                    |

## 📝 Prior spec drift

None found. The settle page, `getSettleForm`, `settleTransferAction`, the form reducer and `offerAllocation` match `.ai/specs/capabilities/settlement.md` at `6c67b423`.

## 📝 Proposed Solution

1. **Searchable picker (Phase 1).** Replace the picker `NativeSelect` and the „Dodaj członka” button with a Base UI `Combobox`. `@base-ui/react` 1.9.0 already ships it. Its shadcn wrapper is trimmed like `native-select.tsx`: no `lucide-react`, with icons as inline SVG or dropped, so no new dependency is added. Choosing a Member adds them at once with the existing offer. The block's „Zmień członka” selector uses the same combobox. The year selector stays native: it lists a handful of years.
2. **Settling in order (Phase 2).** The settle page gets two save buttons, „Zapisz i przejdź do następnego” and „Zapisz i zamknij”, and a „Pomiń” link. Enter in a field never submits; only the buttons save. They are backed by:
   - a resolver page, `/backoffice/transfers/settle?after=<cursor>`, that opens the next unsettled Transfer after a cursor or shows the completion state;
   - a queue pane with progress on the settle page.
3. **Suggestions (Phase 3).** A pure core function, `suggestSettlement`, reads the title and Sender against the Organization's Members and the Senders of their earlier settled Transfers. It returns either rows to fill in, or candidates with their reasons. The rows come from the existing `offerAllocation` (R04, R05, R09), so a suggestion follows the same dues rules as a Member added by hand.

### Alternatives considered

- **Pre-fill the best candidate always (Q3 b).** Rejected. A doubtful case would look finished, and R02 says the title is only a hint.
- **Use the title's year ("Składka 2027").** Rejected. R04 decides the year, and Tomasz's 2027 already follows from his ledger. Using the title's year would let a typo in a title override the dues rules.
- **Fuzzy or learned scoring** (GnuCash's Bayesian matcher, Xero's "memory"). Deferred. The Sender history is the deterministic part of the same idea. Fuzzy name similarity adds false positives that A03's test has not justified.
- **Server-side run state** (a "session" of skipped Transfers). Rejected. A cursor in the URL gives Q5's behaviour with no table and no cleanup.
- **A new route tree for a "workbench".** Rejected. The protected `/backoffice/transfers/[transferId]/settle` stays the workspace, and only additive URLs are added (BACKWARD_COMPATIBILITY.md).

### Research (direction check, not user validation)

- **Xero bank reconciliation**: a statement line sits next to a suggested match with one „OK”, and „Find & Match” is the manual fallback. Suggestions come from bank rules and from earlier reconciliations ([Xero staff reply](https://productideas.xero.com/forums/967121-users-setup/suggestions/49510907-bank-reconciliation-add-setting-to-disable-sugg)). Users asked for a setting to switch off "suggest previous entries" because the „OK” buttons encouraged errors. Adopted: one confirm for a shown match, and a search fallback. Avoided: a confirm on doubtful matches (Q3), and bulk „OK”, which Xero has not shipped ([idea thread](https://productideas.xero.com/forums/939198-for-small-businesses/suggestions/44988634-reconciliation-bulk-ok-for-reconciling-bank-tr)) and #87 excludes.
- **GnuCash import matcher**: tokenizes the description and scores accounts by how often each token was assigned before, with display and auto-accept thresholds ([gnucash-user](https://lists.gnucash.org/pipermail/gnucash-user/2013-July/049757.html)). Its users report degraded matches after renames and wrong high scores that tuning cannot fix ([gnucash-user](https://lists.gnucash.org/pipermail/gnucash-user/2022-February/099752.html)). Adopted: learn from earlier assignments, here the Sender → Member history keyed by the Member's id, never their name. Avoided: auto-accept thresholds and opaque scores. Every reason is shown in words.
- **Odoo bank reconciliation widget**, kept in Community by OCA's `account_reconciliation_widget` ([PyPI](https://pypi.org/project/odoo-addon-account-reconciliation-widget)): statement lines are worked through in sequence, with a matching panel per line. Adopted: sequential processing from a list of waiting items. Skipped: write-off models, partial reconciliation and counterpart rules, which R03 makes unnecessary.

## 📝 Architecture

**Primary module:** `apps/web/src/features/settlement`. **Rules:** `packages/core`. **Touched:** `apps/web/src/features/transfers` (the register entry point and the Operator overview's outstanding-work section).

```mermaid
flowchart LR
    overview["Zaplecze / register: „Rozliczaj po kolei” (new link)"] --> resolver["/backoffice/transfers/settle?after= (new page)"]
    resolver -->|next unsettled| settle["/backoffice/transfers/[id]/settle (existing, new parts)"]
    resolver -->|none left| done["completion state (new)"]
    settle -->|„Pomiń”| resolver
    settle -->|„Zapisz i przejdź do następnego”| action["settleTransferAction (existing, new `then` field)"]
    action -->|then=next| resolver
    action -->|then=close| register["/backoffice/transfers?settled= (existing)"]
    query["getSettleForm (existing, adds queue + suggestion)"] --> settle
    core["@open-members/core suggestSettlement (new) + offerAllocation (existing)"] --> query
```

Takeaway: one new page and one new action field. The resolver is the only place that decides "next", so the skip link and the save share one rule.

### Core (`packages/core/src/member-suggestion.ts`, new)

- `normalizeNameText(text)`: NFD, combining marks removed, `ł`/`Ł` → `l`, lower case, every run of non-letters as one space. Kept separate from the D28 duplicate key, which deliberately keeps Polish letters.
- **Name tokens:** words are runs of `\p{L}`. An initial is a one-letter word directly followed by `.` in the original text, so the conjunction „i” never counts as an initial.
- **Surname family:** a surname ending in `ski`/`ska`/`scy`, `cki`/`cka`/`ccy` or `dzki`/`dzka`/`dzcy` matches the others of its triple. Other declensions („Nowakowie”, „Nowaków”) and diminutives (Kuba ↔ Jakub) do not match; this limit is documented.
- **Mention:** a span of adjacent tokens within one field (title or Sender) that names a person:
  - a first name or an initial next to a surname, in either order („Ewa Nowak”, „Z. Kamińska”, „NOWAK EWA”);
  - or the shared-surname pattern „A i B S”, which yields the spans „A S” and „B S” („Jan i Maria Kowalscy”).

  A Member matches a span when the span's surname is in the Member's surname family and the span's first name equals the Member's, or its initial is the first letter of it. A span matching **more than one** Member is **ambiguous**; a span matching none names nobody. Words outside one span never combine: „Jan Nowak i Anna Kowalska” does not suggest Jan Kowalski.

- **Surname-only word:** a word in a Member's surname family that is not part of a span matching that Member. It is a candidate reason only, never filled in.
- **Sender history:** for each earlier settled Transfer whose normalized Sender equals this one's, the set of Members it was settled to. The history is **consistent** when every such Transfer has the same set.
- `suggestSettlement({ title, sender, amount, currency }, members, history, ledgers, lastYear)` returns:
  - `candidates`: at most 5 Members with any evidence (an unambiguous mention, an ambiguous mention, Sender history, or a surname-only word), ranked by unambiguous mention, then history count, then label. Each carries its reason codes: `name_in_title`, `name_in_sender`, `sender_history(n)`, `surname_only`, `ambiguous`.
  - `fill`: the rows to fill in, or `null`, with a `reason`: `filled`, `ambiguous`, `not_whole`, `currency_mismatch`, `candidates_only` (candidates exist, but none qualifies for filling, or one Member's spread competes with another candidate) or `none` (no candidates).
- **Fill rule (Q3):**
  1. Take the Members named by unambiguous spans of the title, in order of first appearance. If there are none, take those of the Sender. If there are none and the Sender history is consistent, take its Member set, by label (Q3 refined).
  2. Refuse with `ambiguous` if any span is ambiguous; with `currency_mismatch` if the Transfer's currency differs from the Rate schedule's; with `candidates_only` or `none` if the set is empty.
  3. One Member: spread the whole amount over their owing years oldest first, calling `offerAllocation` repeatedly with `after` set to the last offered year.
  4. Several Members: one `offerAllocation` row each, capped at the running remainder.
  5. Fill only when every Member got a positive row and the rows add up exactly to the amount; otherwise refuse with `not_whole`.
  6. Refuse with `candidates_only` when one Member got more than one row and another Member is a candidate (Q3 refined).
- The amount never adds a Member to a set; it only decides whether a set fits.

Expected results on the demo export, frozen by a core test and by `demo-export.int.test.ts`:

| Transfer                    | Fill                                                   |
| --------------------------- | ------------------------------------------------------ |
| 240 zł Ewa Nowak i Kuba W.  | Nowak Ewa 2026 – 120 zł, Wiśniewski Kuba 2026 – 120 zł |
| 120 zł M. Lewandowski       | Lewandowski 2026 – 120 zł                              |
| 60 zł Z. Kamińska           | Kamińska 2026 – 60 zł                                  |
| 240 zł P. Zieliński         | Zieliński 2024 – 120 zł, 2026 – 120 zł                 |
| 240 zł Jan i Maria Kowalscy | Kowalski 2026 – 120 zł, Kowalska 2026 – 120 zł         |
| 120 zł T. Wiśniewski        | Wiśniewski Tomasz 2027 – 120 zł                        |
| 50 zł Fundacja Kaczy Staw   | none; no candidates                                    |

### Web

- **`getSettleForm`** (`queries.ts`) keeps its one `RepeatableRead` snapshot and adds:
  - first and last names for the core call (the client still gets only labels);
  - the Sender history: settled Transfers of the Organization with their Sender and their Member set;
  - the suggestion;
  - the queue: the unsettled count, the position of this Transfer, the number of unsettled Transfers earlier in order, and up to 10 upcoming ones (id, date, amount, Sender, title).

  The Sender history and the names never reach the client, and nothing is logged.

- **Queue order** is `(transferDate, createdAt, id)` ascending over Transfers with no Allocations, filtered by `organizationId`. The existing index on `(organizationId, transferDate desc, createdAt desc)` serves both directions.
- **Cursor.** `after=<YYYY-MM-DD>~<createdAt in epoch ms>~<uuid>` is the order tuple of the Transfer the Operator leaves. "Next" is the first unsettled Transfer whose tuple is greater. The cursor is never looked up, so a Transfer deleted meanwhile still moves the run forward instead of restarting it. A forged cursor only changes where the Operator starts in their own Organization's queue.
- **Resolver page** `src/app/(operator)/backoffice/transfers/settle/page.tsx`:
  - `requireOperator()` inside Suspense.
  - A malformed `after` is ignored and the run starts from the oldest.
  - When a next Transfer exists, it redirects to `settleHref(next)` with `settled=1` passed through. Otherwise it renders the completion state.
- **`settleTransferAction`** gains an optional `then` field (`SETTLE_FIELDS` + `then`):
  - `then=next` redirects to `/backoffice/transfers/settle?after=<cursor of the saved Transfer>&settled=1`. The action reads the tuple from the row it claimed, not from the form.
  - A missing or any other value redirects to `transferSettledHref(id)`, as today. Existing direct callers and tests therefore keep their contract.
  - The save itself, its codes and its transaction are unchanged.
- **Form state:** the reducer's initial state is built from `suggestion.fill` when present. `addMember` takes an explicit `memberId` (from the combobox or a candidate's „Dodaj”). Because the hidden `allocations` field is rendered on the server from that state, a filled-in suggestion saves without JavaScript. The combobox, like today's picker, needs JavaScript. The picker filters with `normalizeNameText`, so „lukasz” finds „Łukasz”.
- **Enter never submits.** The form's `keydown` handler blocks Enter's implicit submission from every text field, combobox and amount field. In an amount field, Enter commits the amount (R09 spreading) instead. Only a save button saves. Today Enter in an amount field submits; that changes deliberately, because the default submit now also moves on.
- **Operator authorization registry** (`tests/integration/authorization/operator-registry.ts`): update the `settleTransferAction` entry for `then`, and add the resolver page to the guarded-page checks and `backoffice-routes.test.ts`.

## 📝 Data Model

No schema change and no migration. The suggestion reads Transfers, Allocations, Member profiles and Rates that already exist. Sender history is derived on each read and never stored.

**Performance budget.** With a 500-Member, 10-year fixture, the settle page's median server time over 20 loads stays within 1.5 times the same measurement taken before Phase 3. If it does not, the history read is limited to Transfers dated within the last five dues years, which keeps the rule and bounds the read. A stored normalized Sender column would need its own spec.

## 📝 API Contracts

| Surface                                     | Change                                                      | Compatibility                                                            |
| ------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| `/backoffice/transfers/settle`              | **New page.** `?after=<cursor>`, `?settled=1`.              | Additive; added to BACKWARD_COMPATIBILITY.md's page URL list in Phase 2. |
| `/backoffice/transfers/[transferId]/settle` | Adds `?settled=1` (notice only). `?from=new` unchanged.     | Additive.                                                                |
| `settleTransferAction`                      | Optional `then` ∈ {`next`}; anything else behaves as today. | Backward compatible; error codes unchanged.                              |

The `?settled=1` notice shows fixed text and reads no id, so a forged flag reveals nothing.

## 📝 UI/UX

Prototype: .ai/prototypes/settlement-workbench/index.html

The approved artifact is [settle workbench, revision 1](../prototypes/settlement-workbench/README.md), SHA-256 `b331155c0963f0e7b7d03a38d77d3b2524daade651ec230e3dce4b4a2134696d`, accepted by the product owner on 2026-11-30 („approve rev 1”). It builds on [the accepted #86 design, revision 2](../prototypes/application-layout/README.md) and shows every state below at 390, 1024 and 1440 CSS px in light and dark.

**Settle workspace, `lg` and wider.** Left pane „Kolejne do rozliczenia”:

- the current Transfer, highlighted;
- up to 10 upcoming ones as links (date, amount, Sender, title truncated with the full text available).

**Amended by the owner, 2026-12-01, on PR #100.** The pane, headed „Do rozliczenia”, lists every unsettled Transfer in queue order as links, earlier ones included, with the current one highlighted. A Transfer the Operator skipped or left by choosing another one stays in the list. The list scrolls inside the pane, which stays in view, and opens scrolled to the current Transfer. Up to 100 are listed on each side of the current one; past that, „Wcześniej jeszcze: N” and „Dalej jeszcze: N” count the rest. The queue in `getSettleForm` (Architecture › Web) carries those earlier ones too.

Between 1024 and 1279 px, the pane narrows to 224 px. The right pane holds the Transfer's details and one „Przypisania” card:

- the suggestion's status at its top;
- each Member's block, with that Member's reasons;
- the picker;
- the totals;
- an action bar pinned to the bottom of the viewport, so a filled-in Transfer is confirmed without scrolling. Below 520 px of form width, the primary action takes the full width and the other two share a row.

**Narrower than `lg`.** One column; the upcoming list is not shown.

**At every width**, above the Transfer:

- „Przelew 3 z 7 nierozliczonych”;
- when unsettled Transfers come earlier in order, „Wcześniej na liście: N” with „Zacznij od najstarszego”. Once the run has started from the oldest, these are the Transfers it skipped.

**Suggestion states**, announced through the existing `role="status"` region, which moves to the top of the form. It reads the state until the Operator's next action is announced („Dodano: …”), and again once an action clears that:

| State               | Shown                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `filled`            | The rows, filled in, and „Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz.” with each Member's reason. |
| `ambiguous`         | „Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego.” Candidates with „Dodaj”.                      |
| `not_whole`         | „Sugerowani członkowie nie pokrywają całej kwoty.” Candidates with „Dodaj”.                                        |
| `currency_mismatch` | „Waluta przelewu różni się od waluty składek, więc nic nie uzupełniono.” Candidates with „Dodaj”, if any.          |
| `candidates_only`   | „Sprawdź sugerowanych członków i dodaj właściwych.” Candidates with „Dodaj”.                                       |
| `none`              | „Brak sugestii. Wyszukaj członka.” Shown only when there is no candidate. The combobox is the next control.        |

Reasons are shown as words, never as colour alone: „imię i nazwisko w tytule”, „imię i nazwisko w nadawcy”, „nadawca jak we wcześniejszych rozliczeniach: 3”, „nazwisko w tytule”, „pasuje kilku członków”.

**Picker.** The combobox is labelled „Wyszukaj członka”, with placeholder „Nazwisko lub imię” and „Nie znaleziono członka.” when nothing matches. It filters the label „Nazwisko Imię (#0000)” with `normalizeNameText`, so case and diacritics are ignored, „ł” included. Members already added are listed disabled with „– już dodany”. Choosing one adds them, announces the existing „Dodano: …” text, and returns focus to the combobox. The picker comes after the blocks and is labelled „Dodaj członka” when the form already has Members.

**Inline correction.** As today: the year selector, the amount field (R09 spreading on blur), „Dodaj rok”, removing a row and removing a Member. „Zmień członka” becomes a button that opens a combobox for that block; Escape closes it. The total line stays „Przypisano: X z Y.” together with the remainder.

**Actions, in DOM order:**

1. „Zapisz i przejdź do następnego” (primary, submit `then=next`)
2. „Zapisz i zamknij” (submit)
3. „Pomiń” (link to the resolver with `after`)

On arrival from the add form (`?from=new`), the third action stays „Rozlicz później”, back to the register with the saved mark, as today. While saving, both submits are disabled and the primary one reads „Zapisywanie…”.

**Focus and Enter.** On load the Transfer heading receives focus (`tabindex="-1"`), so a screen reader hears the Transfer and then the suggestion. Nothing auto-focuses a save button, and Enter in a field never submits (Architecture › Web), so a stray Enter cannot save an unread suggestion.

**After „Zapisz i przejdź do następnego”**, the next Transfer opens with „Poprzedni przelew został rozliczony.”.

**Completion state** (`/backoffice/transfers/settle` with nothing after the cursor):

- When nothing is unsettled: „Wszystkie przelewy są rozliczone.” and „Wróć do Zaplecza”.
- Otherwise: „Do końca listy nie ma już przelewów do rozliczenia. Nierozliczone wcześniej: N.” with „Zacznij od najstarszego” and „Wróć do rejestru”.
- Polish plural forms follow the register's count helper.

**Entry points.**

- „Rozliczaj po kolei” in the overview's „Nierozliczone przelewy” section and above the register table, both shown only when the count is above zero.
- A row's „Rozlicz” still opens that Transfer, and the run continues after it.

## 📝 Edge Cases & Failure Scenarios

| Case                                                               | What the Operator sees                                                                                                                                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save refused (validation, `exceeds_due`, `stale`, `save_failed`)   | The page stays, the rows and the reason are kept, nothing moves on (existing behaviour, now also for `then=next`).                                                                                      |
| Another Operator settled this Transfer first                       | „Ten przelew jest już rozliczony.” with „Przejdź do następnego” (resolver after this Transfer's cursor) and „Wróć do rejestru”. Nothing is written.                                                     |
| The response to a successful save is lost and the Operator retries | The retry is refused as `settlement.already_settled` by the `version` claim; no second set of Allocations. Same links as above.                                                                         |
| Double click on save                                               | Both submits are disabled while pending; a second request that gets through is refused as above.                                                                                                        |
| The Transfer was deleted meanwhile                                 | `transfer.not_found` message, with „Przejdź do następnego”. The cursor carries the deleted Transfer's tuple, so the run moves forward.                                                                  |
| A settled Transfer's settle URL is opened                          | The read-only view, as today, plus „Przejdź do następnego”.                                                                                                                                             |
| Two Operators run the queue at once                                | Both may open the same next Transfer; the second save is refused as already settled and offers the next one.                                                                                            |
| A new import adds older Transfers during a run                     | They sort before the cursor and appear under „Wcześniej na liście”.                                                                                                                                     |
| A malformed `after`, or one copied from another Organization       | A malformed cursor is ignored, and the run starts from the oldest. A well-formed one only positions the run within the caller's own Organization. Nothing is looked up, so nothing leaks.               |
| A suggested Member owes nothing up to the last allocatable year    | Their offer is empty, so the fill is refused (`not_whole`) and they appear as a candidate.                                                                                                              |
| Transfer currency differs from the Rate schedule                   | No fill (`currency_mismatch`), candidates still shown; the save is refused as today (`settlement.currency_mismatch`).                                                                                   |
| Broken Rate configuration                                          | The settle page shows the error boundary as today; the resolver only redirects and is unaffected.                                                                                                       |
| No JavaScript                                                      | A filled-in suggestion saves through either submit; „Pomiń” is a plain link; adding Members needs JavaScript, as today.                                                                                 |
| Operator-only account (D37)                                        | Never a candidate or picker item: suggestions read Member profiles only.                                                                                                                                |
| Enter pressed in the picker, „Zmień członka” or an amount field    | Nothing is submitted; in an amount field the amount is committed (R09).                                                                                                                                 |
| A non-dues Transfer (a donation)                                   | It stays in the queue and opens with `none` until the Operator deletes it (D26). „Pomiń” passes it; it counts in „Wcześniej na liście” and in the completion count until it is deleted.                 |
| The Sender is a Member who pays for someone the title names        | The title decides: only the title's Members are filled in, and the Sender is a candidate. When the one named Member's amount would spread over several years, nothing is filled in (`candidates_only`). |
| Wrong suggestion                                                   | The Operator removes or changes the Member before saving. Nothing is saved without a save button (#87 out of scope: automatic saving).                                                                  |

## 📝 Risks & Impact Review

- **Money, `risk-high`.** Under SDLC, every implementation PR needs tests for the failure, retry and idempotency paths, a second person's review, `needs-qa` and no self-QA. The save path is unchanged, which keeps the blast radius on what the form proposes, not on what the server accepts. R03, R08 and R09 are still enforced server-side.
- **Wrong suggestions are the main product risk (A03).** Mitigations:
  - fill only when unambiguous and whole (Q3), with the title deciding and no one-Member spread against another candidate (Q3 refined);
  - visible reasons;
  - a mandatory save click;
  - no amount-only matching.

  The demo cannot measure A03. A01's test, extended for A03, is still the evidence.

- **Privacy.** The Sender is personal data (D14, D22). The Sender history is read server-side, sent nowhere and logged nowhere. The queue pane shows Senders only to Operators, who already see them in the register.
- **Performance.** Every settle page load reads the Sender history, which grows with the number of settled Transfers. The budget and its bounded fallback are under Data Model.
- **Contracts.** The new URLs are additive, and `then` is optional. Rollback is a code revert with no data to migrate.
- **Enter no longer submits from the amount field.** Operators used to pressing Enter there now press the button. This keeps a stray Enter from saving and moving on.
- **Tests that add Members by hand.** E2E and integration fixtures whose titles name Members will now open filled in. Phase 3 freezes them first and updates them as an intended change.
- **Product direction, not defects.** D53 and D54 change MVP decisions with the owner's approval (Q8). Searching by membership number is deliberately left out of the suggestion (Q2).

## 📝 Decisions in play

- **Superseded, approved by Damian Tarnacki on 2026-11-30:**
  - D15 (manual selection only) by D53;
  - D17 and N02's picker-search clause by D54.
- **Relied on:**
  - R02 (the title is a hint; the register decides), R03, R04, R05, R08, R09;
  - D14 and D22 (Sender name only, never logged), D20 (entry stays one Transfer at a time; the queue only works on Transfers already waiting, which settles Q20 for #87), D24 (one Transfer per Settlement), D25 (an unmatched Transfer stays unsettled: „Pomiń”), D26, D36, D37, D52.
- **Assumption:** A03, untested; the owner chose to proceed (D49).

## 📝 Delta

Each requirement names the phase that ships it. That phase's PR archives it into the capability file, so the capability files never run ahead of or behind the code.

### Capability: settlement

#### MODIFIED Requirement: The settle screen shows the Transfer and every Member

Ships in: Phase 1.

The system SHALL show the Transfer's date, amount, Sender and title, and a searchable Member picker over every Member of the Organization; choosing a Member SHALL add them at once with their offer. Each added Member shows their dues start date, paid-through date and the amount still due per year, and a searchable „Zmień członka” selector that swaps the block's Member. A row's year list SHALL disable a year that another row of the same Member holds.

##### Scenario: Picker

- WHEN the Organization has 3 Members and the Operator opens the settle screen and the picker
- THEN it lists those 3 as „Nazwisko Imię (#0000)”, sorted by last name, and no other Organization's Member

##### Scenario: Search

- WHEN, in the demo club, the Operator types „wisniewski” in „Wyszukaj członka”
- THEN only Wiśniewski Kuba (#0002) and Wiśniewski Tomasz (#0008) are listed, and choosing Kuba adds his block with his offer and announces „Dodano: …”

##### Scenario: Diacritics

- WHEN, in the demo club, the Operator types „lukasz”
- THEN Michalski Łukasz (#0018) is listed

##### Scenario: No match

- WHEN the typed text matches no Member
- THEN „Nie znaleziono członka.” is shown and nothing is added

##### Scenario: Partly paid year

- WHEN a Member has 60 zł allocated to 2026 at a Rate of 120 zł and is added
- THEN the year list shows „2026 (należne 60,00 zł)”, and a fully paid year is shown disabled as „(opłacony)”

##### Scenario: A year another row holds

- WHEN a Member's first row holds 2026 and the Operator presses „Dodaj rok”
- THEN the second row's year list shows 2026 disabled as „2026 (należne 120,00 zł) – już wybrany”, while the first row can still choose 2026

##### Scenario: Changing the Member

- WHEN Ewa's block holds 2026 – 120 zł of a 240 zł Transfer and the Operator searches and chooses Kuba in its „Zmień członka” selector
- THEN the block shows Kuba with his offer, 2026 – 120,00 zł if he owes 2026 in full, „Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.” is announced, Ewa is available in the picker again, and Kuba is listed in it as „– już dodany”

Frozen by: `apps/web/src/features/settlement/components/settle-transfer-form.test.tsx`, `apps/web/tests/integration/settle-form.int.test.ts`, `apps/web/e2e/settle-transfer.spec.ts`

#### ADDED Requirement: Enter in a field never submits the settle form

Ships in: Phase 1.

The system SHALL save a Settlement only when a save button is pressed. Enter in the picker, a „Zmień członka” selector or an amount field SHALL NOT submit the form; in an amount field it SHALL commit the amount as leaving the field does.

##### Scenario: Enter after no match

- WHEN the picker shows „Nie znaleziono członka.” and the Operator presses Enter
- THEN nothing is submitted or saved, and the form is unchanged

##### Scenario: Enter in an amount field

- WHEN the Operator types 240 in a row that owes 120 zł for 2026, with 2027 owing 120 zł, and presses Enter
- THEN nothing is submitted, the row shows 120,00 zł, and a 2027 row with 120,00 zł appears (R09)

#### MODIFIED Requirement: An Operator settles a Transfer across Members and dues years

Ships in: Phase 2.

The system SHALL let an Operator split one unsettled Transfer's whole amount into Allocations, each for one Member of the Organization and one dues year, and save them as the Transfer's Settlement with „Zapisz i przejdź do następnego” or „Zapisz i zamknij”.

##### Scenario: The demo scene

- WHEN the Rate is 120 zł, Ewa and Kuba start in 2026 with nothing allocated, the Operator allocates a 240 zł Transfer as 120 zł to Ewa for 2026 and 120 zł to Kuba for 2026, and presses „Zapisz i zamknij”
- THEN the register shows „Przelew został rozliczony.”, the row reads „Rozliczony” and is marked „Właśnie rozliczony”, „Nierozliczone” is one lower, and both Members are paid through 31.12.2026

##### Scenario: From the add form

- WHEN the Operator fills in the add form and presses „Zapisz i rozlicz”
- THEN the Transfer is saved unsettled and its settle screen opens with „Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.”

##### Scenario: Settling later from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and leaves through „Rozlicz później” or the browser
- THEN nothing is saved, the Transfer stays „Nierozliczony” and is still counted in „Nierozliczone”

##### Scenario: A caller that sends no `then`

- WHEN `settleTransferAction` is called with a valid Settlement and no `then` field, or an unknown value
- THEN the Settlement is saved and the caller is redirected to `/backoffice/transfers?settled=<id>`, as before this change

Frozen by: `apps/web/e2e/settle-transfer.spec.ts`, `apps/web/tests/integration/settle-transfer.int.test.ts`, `apps/web/src/features/settlement/components/settle-transfer-form.test.tsx`

#### MODIFIED Requirement: A Settlement is saved whole or not at all

Ships in: Phase 2.

The system SHALL save all Allocations of a Settlement in one transaction, or none, and refuse a Settlement of a Transfer that is already settled or changed since the form loaded. A refusal SHALL keep the form and SHALL NOT move on; when the Transfer is already settled or gone, it SHALL offer „Przejdź do następnego”.

##### Scenario: One Allocation fails

- WHEN the last of three Allocations fails to insert
- THEN no Allocation exists, the Transfer's `version` is unchanged, and the register shows it „Nierozliczony”

##### Scenario: Refused Settlement from the add form

- WHEN the Operator arrived through „Zapisz i rozlicz” and the Settlement is refused
- THEN the Transfer is still saved and unsettled, and the screen keeps the rows with the reason

##### Scenario: Already settled

- WHEN a second Operator saves a Settlement of a Transfer settled after their form loaded
- THEN „Ten przelew jest już rozliczony.” is shown with „Przejdź do następnego” and „Wróć do rejestru”, and nothing is written

##### Scenario: Retry after a lost response

- WHEN a `then=next` save succeeded, its response was lost, and the Operator submits the same form again
- THEN the retry is refused as already settled, the Transfer keeps exactly one set of Allocations, and „Przejdź do następnego” opens the Transfer after it

##### Scenario: Stale form

- WHEN the Transfer's `version` changed after the form loaded
- THEN „Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.” is shown and nothing is written

Frozen by: `apps/web/tests/integration/settle-transfer.int.test.ts`

#### MODIFIED Requirement: A settled Transfer shows its Allocations, read only

Ships in: Phase 2.

The system SHALL show, at a settled Transfer's settle URL, „Ten przelew jest już rozliczony.” and its Allocations (Member, dues year, amount), SHALL offer no way to settle it again, and SHALL offer „Przejdź do następnego”.

##### Scenario: Opening a settled Transfer

- WHEN the Operator opens the settle URL of the demo Transfer after its Settlement
- THEN the page lists „Nowak Ewa (#0001), 2026, 120,00 zł” and „Wiśniewski Kuba (#0002), 2026, 120,00 zł”, has no form, and offers „Przejdź do następnego”

Frozen by: `apps/web/src/features/settlement/components/settle-page-parts.test.tsx`

#### ADDED Requirement: Saving can move on to the next unsettled Transfer

Ships in: Phase 2.

The system SHALL, after „Zapisz i przejdź do następnego” saves, open the oldest unsettled Transfer of the Organization that comes after the saved one by date, entry time and id, with „Poprzedni przelew został rozliczony.”. A refused save SHALL keep the rows and the reason and SHALL NOT move on.

##### Scenario: Next

- WHEN three Transfers dated 1, 2 and 3 November are unsettled and the Operator saves the first with „Zapisz i przejdź do następnego”
- THEN the settle screen of the 2 November Transfer opens with „Poprzedni przelew został rozliczony.” and „Przelew 1 z 2 nierozliczonych”

##### Scenario: Same date

- WHEN two unsettled Transfers share a date and the Operator saves the one entered first
- THEN the one entered later opens next

##### Scenario: Refused

- WHEN the save is refused with „Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00 zł.”
- THEN the same Transfer stays open with its rows and that message

#### ADDED Requirement: Skipping leaves a Transfer unsettled

Ships in: Phase 2.

The system SHALL, on „Pomiń”, save nothing and open the next unsettled Transfer after the current one; the skipped Transfer SHALL stay unsettled and counted.

##### Scenario: Skip

- WHEN the Operator presses „Pomiń” on the 1 November Transfer of three unsettled ones
- THEN the 2 November Transfer opens with „Przelew 2 z 3 nierozliczonych” and „Wcześniej na liście: 1”, and the 1 November one is still „Nierozliczony”

##### Scenario: The left Transfer is deleted

- WHEN the 1 November Transfer is deleted by another Operator while the first Operator has it open, and they press „Przejdź do następnego” on the `transfer.not_found` message
- THEN the 2 November Transfer opens, not the oldest one

#### ADDED Requirement: The end of the list shows a completion state

Ships in: Phase 2.

The system SHALL, when no unsettled Transfer comes after the cursor, show the completion state: „Wszystkie przelewy są rozliczone.” when none is unsettled, otherwise the number still unsettled with „Zacznij od najstarszego”.

##### Scenario: All done

- WHEN the Operator saves the last unsettled Transfer with „Zapisz i przejdź do następnego”
- THEN „Wszystkie przelewy są rozliczone.” is shown with „Wróć do Zaplecza”

##### Scenario: Skipped ones remain

- WHEN the Operator skipped one Transfer and saved the rest
- THEN the completion state says one is still unsettled, and „Zacznij od najstarszego” opens the skipped one

#### ADDED Requirement: An Operator starts settling in order

Ships in: Phase 2.

The system SHALL offer „Rozliczaj po kolei” on the Operator overview and above the register when unsettled Transfers exist, opening the oldest one. The run SHALL be guarded and scoped like the settle screen.

##### Scenario: From the overview

- WHEN an Operator with three unsettled Transfers presses „Rozliczaj po kolei” on `/backoffice`
- THEN the oldest one's settle screen opens with „Przelew 1 z 3 nierozliczonych”

##### Scenario: Member, signed-out or another Organization's cursor

- WHEN a Member or a signed-out visitor opens `/backoffice/transfers/settle`, or an Operator of A opens it with the cursor of a Transfer of B
- THEN the Member and the visitor are refused like on every Operator page, and the Operator of A only ever opens A's Transfers

#### ADDED Requirement: The settle screen suggests Members from the title and Sender

Ships in: Phase 3.

The system SHALL list as candidates, with their reasons in words, at most 5 Members of the Organization named in the Transfer's title or Sender or settled earlier from the same Sender. It SHALL never suggest a Member from the amount or a membership number alone. Choosing a candidate's „Dodaj” SHALL add them with their offer.

##### Scenario: Initial and surname

- WHEN, in the demo club, a Transfer from „TOMASZ WIŚNIEWSKI” is titled „Składka 2027 T. Wiśniewski”
- THEN Wiśniewski Tomasz (#0008) is suggested with „imię i nazwisko w tytule” and „imię i nazwisko w nadawcy”, and Wiśniewski Kuba (#0002) is not filled in

##### Scenario: Names from different people do not combine

- WHEN the Members include Jan Kowalski and Anna Kowalska but no Jan Nowak, and a 240 zł Transfer is titled „Składka Jan Nowak i Anna Kowalska”
- THEN Jan Kowalski is not filled in; Anna Kowalska is suggested with „imię i nazwisko w tytule”, and Jan Kowalski only with „nazwisko w tytule”

##### Scenario: Surname only

- WHEN a Transfer from „BOGNA PSZCZÓŁKA” is titled „Składka Lewandowski”
- THEN Lewandowski Marek is a candidate with „nazwisko w tytule”, nothing is filled in, and „Sprawdź sugerowanych członków i dodaj właściwych.” is shown

##### Scenario: Amount only

- WHEN a 120 zł Transfer from „FUNDACJA KACZY STAW” is titled „Darowizna”, and several Members owe exactly 120 zł
- THEN no Member is suggested and „Brak sugestii. Wyszukaj członka.” is shown

#### ADDED Requirement: A complete, unambiguous suggestion is filled in for confirmation

Ships in: Phase 3.

The system SHALL fill in the form with the suggested Members' offered rows only when no name span matches more than one Member, the Sender history used (if any) is consistent, and the rows give every suggested Member a positive amount and add up to the whole amount. The Members named in the title SHALL be the ones filled in; the Sender's names count only when the title names nobody, and the Sender history only when neither does. One Member's amount SHALL NOT be spread over several years while another Member is a candidate. It SHALL save nothing until the Operator presses a save button.

##### Scenario: The demo scene in one click

- WHEN Ola opens „Rozlicz” on the imported 240 zł Transfer „Składka 2026 Ewa Nowak i Kuba Wiśniewski” from „ANNA NOWAK”
- THEN the form shows Nowak Ewa 2026 – 120,00 zł and Wiśniewski Kuba 2026 – 120,00 zł, „Przypisano: 240,00 zł z 240,00 zł.”, and one press of „Zapisz i przejdź do następnego” settles it

##### Scenario: Plural surname

- WHEN the 240 zł Transfer from „JAN KOWALSKI” is titled „Składka 2026 Jan i Maria Kowalscy”
- THEN the form shows Kowalski Jan 2026 – 120,00 zł and Kowalska Maria 2026 – 120,00 zł

##### Scenario: One Member, two owing years

- WHEN Piotr Zieliński owes 2024 and 2026 and his 240 zł Transfer „Składki zaległe P. Zieliński” is opened
- THEN the form shows 2024 – 120,00 zł and 2026 – 120,00 zł for him

##### Scenario: Consistent Sender history

- WHEN „ANNA NOWAK” sent one earlier Transfer, settled to Ewa and Kuba, both owe 2027 in full, and a new 240 zł Transfer from „Anna Nowak” is titled „Składka 2027”
- THEN the form shows Nowak Ewa 2027 – 120,00 zł and Wiśniewski Kuba 2027 – 120,00 zł, each with „nadawca jak we wcześniejszych rozliczeniach: 1”

##### Scenario: Inconsistent Sender history

- WHEN one earlier Transfer from a Sender was settled to Member A and another to Member B, and a new 240 zł Transfer from that Sender names nobody
- THEN nothing is filled in, and A and B are candidates with „nadawca jak we wcześniejszych rozliczeniach: 1”

##### Scenario: Ambiguous

- WHEN a Transfer is titled „Składka K. Wiśniewski” and two Members are Kuba Wiśniewski and Kamil Wiśniewski
- THEN nothing is filled in, „Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego.” is shown, and both are candidates

##### Scenario: Not the whole amount

- WHEN, in the demo club, a 300 zł Transfer from „HALINA JASIŃSKA” is titled „Składka Halina Jasińska i Tadeusz Zawadzki”, and each owes 2028 in full
- THEN nothing is filled in, „Sugerowani członkowie nie pokrywają całej kwoty.” is shown, and both are candidates

##### Scenario: A Sender who pays for someone else

- WHEN the Members include Zosia Kowalska and Jan Kowalski, and a Transfer from „JAN KOWALSKI” is titled „Składka Zosia Kowalska”
- THEN at 120 zł the form shows only Kowalska Zosia 2026 – 120,00 zł, and Kowalski Jan is under „Inne dopasowania” with „imię i nazwisko w nadawcy”; at 240 zł nothing is filled in, „Sprawdź sugerowanych członków i dodaj właściwych.” is shown, and both are candidates

##### Scenario: One Member over several years while another is a candidate

- WHEN, in the demo club, a 240 zł Transfer is titled „Składka Jan oraz Maria Kowalscy”, which names Maria in full and Jan by the surname alone; or a 240 zł Transfer from „ANNA NOWAK”, whose earlier Transfer was settled to Ewa and Kuba, is titled „Składka Kuba Wiśniewski”
- THEN nothing is filled in, „Sprawdź sugerowanych członków i dodaj właściwych.” is shown, and both Members are candidates

### Capability: demo

#### MODIFIED Requirement: The demo scene works end to end

Ships in: Phase 3.

The system SHALL let the demo Operator import the demo export and settle its 240 zł Transfer as 120 zł for Ewa's 2026 and 120 zł for Kuba's 2026 from the filled-in suggestion with one save. Afterwards Ewa and Kuba SHALL each see only their own 120 zł, and nothing of the whole Transfer.

##### Scenario: The scene

- WHEN Ola imports the 240 zł row, opens „Rozlicz” and presses „Zapisz i zamknij” on the filled-in rows
- THEN the register reads „Rozliczony” for it, the „Składka opłacona do” value on Kuba's card reads 31.12.2026, and each of Ewa's and Kuba's „Historia wpłat” has one row of 120,00 zł with „2026 – 120,00 zł”, and neither page shows 240,00 zł, the Sender or the title

Frozen by: `apps/web/e2e/member-sees-history.spec.ts`

#### MODIFIED Requirement: The demo bank export holds the scene and more Transfers to settle

Ships in: Phase 3.

The repository SHALL ship a fictional bank export of Klub Gumowej Kaczki for November 2026 that the import reads with no error. Its preview SHALL offer the scene's 240 zł Transfer and five more dues Transfers, and leave out the expense, fee and foreign-currency rows. Each dues Transfer SHALL open with its Settlement filled in.

##### Scenario: Preview of the demo export

- WHEN Ola loads the demo export on „Importuj z pliku CSV” of a freshly seeded demo
- THEN the preview reads „Operacji w pliku: 10. Do wyboru: 7.” and „Pominięto 3 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2).”, and offers the 240 zł row from ANNA NOWAK, the five dues rows and the 50 zł donation, with none ticked

##### Scenario: Further Transfers fit the seeded dues

- WHEN Ola imports the five further dues rows and opens each one's settle screen
- THEN each is filled in, and saving the filled-in rows settles it: Lewandowski 2026 – 120,00 zł; Kamińska 2026 – 60,00 zł; Zieliński 2024 – 120,00 zł and 2026 – 120,00 zł; Kowalski 2026 and Kowalska 2026 – 120,00 zł each; Wiśniewski Tomasz 2027 – 120,00 zł

Frozen by: `apps/web/tests/integration/demo-export.int.test.ts`

## 📋 Phasing

1. **Searchable picker.** Ships on its own: fewer interactions per Member, Enter-safe, no queue, no suggestion.
2. **Settling in order.** Save and move on, skip, completion and entry points; works with manual picking.
3. **Suggestions.** Core matching, the fill rule and candidates. It needs Phase 1's `addMember(memberId)`, and its scenarios use Phase 2's buttons, so it ships third, the order chosen in Q1.

Each phase is its own PR targeting `develop` (ADR-0005), labelled `risk-high` and `needs-qa`, and reviewed by a second person (SDLC, money). Each PR carries its own verification, QA evidence and archive, and leaves `develop` releasable. Only the Phase 3 PR uses closing words for #87.

## 📋 Implementation Plan

Every phase ends with the same exit: `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e` pass; the states touched are checked in both OS modes at 390 and 1440 px, at 200 % zoom and keyboard-only, and compared with the accepted design revision; independent QA signs off; a second person reviews.

### Phase 1 — searchable picker

1. **Characterize** the picker, „Zmień członka” and Enter in an amount field. Assert today's `NativeSelect` options, the disabled „– już dodany” entry, the swap announcement, and that Enter in an amount field submits, in `settle-transfer-form.test.tsx` and `e2e/settle-transfer.spec.ts`. Run green on unchanged code; commit alone.
2. Add the shadcn `combobox` for Base UI (`npx shadcn@4.23.0 add combobox`), trimmed as `native-select.tsx` is: no `lucide-react`, with icons as inline SVG or dropped, and the changes listed in its header comment. Exit: `form-controls.test.tsx` covers its label, keyboard, empty state and that it imports no new package.
3. Add `normalizeNameText` to `packages/core` with unit tests (diacritics, „ł”, case, whitespace). Replace the picker and „Dodaj członka” with the combobox, filtering with it; `addMember` takes a `memberId`; replace the „Zmień członka” select; block Enter's implicit submission. Update the step 1 tests to the new scenarios (Search, Diacritics, No match, Changing the Member, Enter). Exit: unit tests; `settle-form.int.test.ts`; `e2e/settle-transfer.spec.ts` and `member-sees-history.spec.ts` updated for the combobox; a keyboard-only E2E adds two Members.
4. **Archive** the Phase 1 requirements into `.ai/specs/capabilities/settlement.md` in this PR.

### Phase 2 — settling in order

5. **Characterize** the landing after a save (`?settled=` mark), „Rozlicz później” from the register and from the add form, the already-settled refusal and the settled read-only view. Use `settle-transfer.int.test.ts`, `settle-page-parts.test.tsx` and `e2e/settle-transfer.spec.ts`; commit alone.
6. Add the cursor parser and formatter and the queue queries (`nextUnsettledAfter`, the queue summary inside `getSettleForm`'s snapshot), all filtered by `organizationId`. Exit: unit tests for cursor parsing (malformed, out-of-range dates, a bad UUID); integration tests for order ties (same date, same `createdAt`), a cursor of a deleted Transfer, a cursor from another Organization, and the counts.
7. Add the resolver page with the guard, the cursor handling, the redirect and the completion state. Register it in `backoffice-routes.test.ts` and the guarded-page checks. Exit: integration tests for a Member, a signed-out caller, another Organization's cursor, a malformed `after`, and the empty and remaining completion states.
8. Add `then` to `SETTLE_FIELDS` and the action; update the registry entry. Exit: integration tests for `then=next` (redirect with the saved Transfer's cursor), a missing or unknown `then` (lands as today), a refused save that does not redirect, a duplicate submit and a retry after success (`settlement.already_settled`, exactly one set of Allocations), and `save_failed` leaving the Transfer unsettled.
9. Add the buttons, „Pomiń”, the `?settled=1` notice, the progress line, the queue pane at `lg`, „Przejdź do następnego” on refusals and in the settled view, and „Rozliczaj po kolei” on the overview and register. Update the step 5 tests to the new scenarios. Exit: unit tests for each state; an E2E three-Transfer run with a skip and the completion state, at 390 and 1440 px.
10. Add `/backoffice/transfers/settle` (`?after=`, `?settled=`) and the settle page's `?settled=` to BACKWARD_COMPATIBILITY.md's page URL list. Update `docs/demo.md` for „Rozliczaj po kolei”.
11. **Archive** the Phase 2 requirements into `.ai/specs/capabilities/settlement.md` in this PR.

### Phase 3 — suggestions

12. **Characterize** the demo journeys and the fixtures whose titles name Members (`member-sees-history.spec.ts`, `demo-export.int.test.ts`); commit alone. Measure the settle page's median server time over 20 loads with a 500-Member, 10-year fixture, and record the baseline in the PR.
13. Core: spans, surname families, Sender-history consistency, `suggestSettlement` and the fill rule, exported from `packages/core`. Exit: unit tests for each row of the demo table in Architecture, and for:
    - initials versus „i”;
    - each surname triple;
    - a diacritic-free bank Sender („ZOFIA KAMINSKA”);
    - Sender-order spans („NOWAK EWA”);
    - no cross-pairing across spans;
    - ambiguity;
    - consistent and inconsistent histories;
    - a one-Member spread;
    - `not_whole`, `currency_mismatch`, `candidates_only` and `none`;
    - no amount-only match;
    - the 5-candidate cap.
14. Load the Sender history and names in `getSettleForm`, call the core, and pass only labels, reasons and rows to the client. Exit: integration tests for Organization isolation of the history (B's Senders never suggest A's Members), the demo export fills, and no Sender or title in logs (spy on `safe-error`). Measure again: within 1.5 times the step 12 baseline, or apply the five-year bound (Data Model) and measure once more.
15. Build the initial form state from `fill`, and add the suggestion section and each candidate's „Dodaj”. Update the step 12 tests to the new scenarios. Exit: unit tests for the six states; E2E for the demo scene in one click, an ambiguous case resolved through a candidate, and a no-JS save of a filled-in suggestion. Update `docs/demo.md` for the one-click scene.
16. **Archive** the Phase 3 requirements into `.ai/specs/capabilities/settlement.md` and `.ai/specs/capabilities/demo.md` in this PR.
