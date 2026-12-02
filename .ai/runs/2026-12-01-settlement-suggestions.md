# Settlement: suggested Members on the settle screen (#87, Phase 3)

Source doc: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Goal

The settle screen reads the Transfer's title and Sender. When they name Members unambiguously and the offered years cover the whole amount, the form opens filled in, and one press of a save button settles it. Otherwise the screen lists candidates with their reasons and a one-click „Dodaj”.

## Scope

Phase 3 of the approved spec (plan steps 12–16) only. Phase 1 shipped in #99 and Phase 2 in #100. This PR closes #87 (spec, Phasing: only the Phase 3 PR uses closing words).

- `packages/core/src/member-suggestion.ts`: name tokens, spans, surname families, Sender-history consistency, `suggestSettlement` and the fill rule, built on `offerAllocation`.
- `apps/web/src/features/settlement/queries.ts`: `getSettleForm` reads the Sender history in its snapshot, calls the core and passes only Member ids, reasons and rows to the client.
- `apps/web/src/features/settlement/components`: the form's initial state from the fill, the suggestion section at the top of the form, each Member's reasons on their block, and each candidate's „Dodaj”.
- Tests: core unit tests, integration tests (Organization isolation of the history, the demo export fills, nothing logged), unit tests of the six states, E2E (the demo scene in one click, an ambiguous case resolved through a candidate, a no-JS save of a filled-in suggestion), and the fixtures that now open filled in.
- Docs: `docs/demo.md` for the one-click scene, and the archive into `.ai/specs/capabilities/settlement.md` and `.ai/specs/capabilities/demo.md`.

## Non-goals

- No change to the save, its error codes, its transaction or the schema. No migration, no stored normalized Sender.
- No membership-number search and no amount-only match (Q2).
- No fuzzy matching, diminutives (Kuba ↔ Jakub) or other declensions („Nowakowie”).
- The picker, the queue and the buttons stay as Phases 1 and 2 left them.

## Implementation plan

### Phase 1: Characterize

1. Freeze today's behaviour of the demo journeys whose titles name Members: the scene's form opens empty in `e2e/member-sees-history.spec.ts`, and each demo export Transfer opens with no rows in `tests/integration/demo-export.int.test.ts`. Green on unchanged code; committed alone. Measure `getSettleForm`'s median time over 20 loads with a 500-Member, 10-year fixture (an uncommitted harness) and record the baseline here and in the PR.

### Phase 2: Core

2. `suggestSettlement` and its parts in `packages/core/src/member-suggestion.ts`, exported from the index. Unit tests for each row of the spec's demo table and for initials versus „i”, each surname triple, a diacritic-free Sender, Sender-order spans, no cross-pairing, ambiguity, consistent and inconsistent histories, a one-Member spread, `not_whole`, `currency_mismatch`, `candidates_only`, `none`, no amount-only match and the 5-candidate cap.

### Phase 3: Server

3. `getSettleForm` loads the Sender history and the names, calls the core, and returns `suggestion` with Member ids, reason codes and rows only. Update the operator registry's expected result. Integration tests: B's Senders never suggest A's Members, the demo export fills, no Sender or title in logs. Measure again: within 1.5 times the baseline, or apply the five-year bound.

### Phase 4: Settle screen

4. The form's initial state from the fill; the suggestion section with its six states; each Member's reasons; each candidate's „Dodaj”; „Inne dopasowania” under a filled suggestion. Update the step 1 tests to the new scenarios and the fixtures that now open filled in. Unit tests for the six states; E2E for the demo scene in one click, an ambiguous case resolved through a candidate, and a no-JS save of a filled-in suggestion. Update `docs/demo.md`.

### Phase 5: Archive

5. Archive the Phase 3 requirements into `.ai/specs/capabilities/settlement.md` and `.ai/specs/capabilities/demo.md`.

## Risks

- **Money (`risk-high`).** A wrong fill is the main product risk (A03). The fill is only a proposal: nothing is saved without a save button, and the server still enforces R03, R08 and R09.
- **Privacy.** The Sender is personal data (D14, D22). The history and the names stay on the server; the client gets Member ids, reason codes and rows. Nothing is logged.
- **Performance.** Every load reads the Senders of settled Transfers. Budget and fallback: spec, Data Model. Baseline before this phase: `getSettleForm` median 55.9 ms and 57.8 ms over 20 loads (two runs, after 5 warm-up loads), with 500 Members, 10 settled years each (5,000 settled Transfers), on the integration test database. After Phase 3: 70.9 ms and 64.2 ms (about 1.2 times, within the 1.5 budget), so the five-year bound is not applied. The history read groups the settled Transfers by Sender first, so one payer's many Transfers are normalized once; a first version that read every settled Transfer's Sender measured 82.9 ms and 75.5 ms.
- **Fixtures that open filled in.** Tests whose titles or Senders name Members, or whose Sender was settled before, now open filled. They are updated as an intended change.

- **Owner decision, 2026-12-02: the suggestion's status is the `role="status"` region, as the spec says.** The run first kept it as plain text, because a live region does not announce what it holds when the page loads. The owner did not accept that deviation. The form's one status region now sits at the top of the form. It reads the suggestion's state until an action announces something („Dodano: …”), and again once an action clears it.
- **Decision after review: punctuation and digits end a name span.** The spec says a span is adjacent words. The independent review found „Jan Kowalski, Ewa Nowak” paired „Kowalski Ewa” and named Ewa Kowalska. Only spaces, a hyphen, an apostrophe or an initial's own dot now keep two words in one span. This can only remove matches, never add a fill.
- **Owner decision, 2026-12-02: Q3 refined (spec amended).** The review found three cases that filled in a complete Settlement that may be wrong. The owner chose two narrower rules. First, the title decides: the Sender's names count only when the title names nobody, and the Sender history only when neither does. Second, one Member's amount is not spread over several years while another Member is a candidate (`candidates_only`). The demo table is unchanged.
- **Without JavaScript, Cache Components keep the streamed page hidden.** The no-JS E2E proves that the server renders the filled-in rows into the form and that a native submit saves them; it cannot show the form to a person, and this holds for every guarded page. The owner accepted this for #106 on 2026-12-02 and asked for an issue: #107.

## Progress

PR: #106

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Characterize

- [x] 1.1 Characterize the demo journeys and record the performance baseline — 28c2c918

### Phase 2: Core

- [x] 2.1 Add suggestSettlement to the core — 880b4452

### Phase 3: Server

- [x] 3.1 Load the Sender history and the suggestion in getSettleForm — de879fda

### Phase 4: Settle screen

- [x] 4.1 Fill the form from the suggestion and show candidates — 0a20ceba
- [x] Post-review fix: end a name span at punctuation or a digit — 8c885a70
- [x] Post-review tests: save a filled-in Transfer and move on; clarify the isolation assertions — 85f8d51e
- [x] Owner decisions: Q3 refined (title decides, no one-Member spread against another candidate), the status in the `role="status"` region, spec and capability amended — a0a23272, 46c979ac, c5913b6f

### Phase 5: Archive

- [x] 5.1 Archive the Phase 3 requirements into the capabilities — e18087a5
