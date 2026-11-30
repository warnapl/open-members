# Settlement: searchable Member picker (#87, Phase 1)

Source doc: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Goal

An Operator adds a Member to a Settlement by typing part of a name and choosing them once, with no dropdown of all Members and no „Dodaj członka” press. Enter in a field of the settle form never submits it.

## Scope

Phase 1 of the approved spec (plan steps 1–4) only. The spec's Phasing ships each phase as its own PR. Phases 2 (settling in order) and 3 (suggestions) follow in later runs. This PR uses no closing words for #87.

- `packages/core`: `normalizeNameText`.
- `apps/web/src/components/ui/combobox.tsx`: a trimmed shadcn `combobox` (base-luma) on `@base-ui/react` 1.9.0. No `lucide-react` and no new package.
- `apps/web/src/features/settlement`:
  - the picker and „Zmień członka” become comboboxes;
  - `addMember` takes a `memberId`;
  - the picker moves after the Member blocks;
  - Enter's implicit submit is blocked, and Enter in an amount field commits the amount (R09).
- Tests: unit, `settle-transfer.spec.ts` and `member-sees-history.spec.ts` for the combobox, plus a keyboard-only E2E.
- Docs: `docs/demo.md` step 4, the archive into `.ai/specs/capabilities/settlement.md`.

## Non-goals

- The queue, „Zapisz i przejdź do następnego”, „Pomiń” and the resolver page (Phase 2).
- Suggestions and candidates (Phase 3).
- The year selector stays a native `<select>`.
- No change to the save path, the action, its schema, or `getSettleForm`.

## Implementation plan

### Phase 1: Characterize

1. Freeze today's behaviour of the parts that change:
   - the picker's options and the disabled „– już dodany” entry;
   - the „Zmień członka” selector and its announcement;
   - Enter in an amount field submitting the form.

   Use `settle-transfer-form.test.tsx` and `e2e/settle-transfer.spec.ts`. Green on unchanged code; committed alone.

### Phase 2: Searchable picker

2. Add the trimmed `combobox` UI wrapper. `form-controls.test.tsx` covers its label, its server markup, the empty state and that it imports no new package.
3. Add `normalizeNameText` to `packages/core` with table-driven tests: diacritics, „ł”, case, punctuation and whitespace.
4. Replace the picker and the „Zmień członka” selector with the combobox:
   - `addMember(memberId)`; „Zmień członka” is a button that opens a block combobox, which Escape closes;
   - focus returns to the picker after adding;
   - Enter's implicit submission is blocked, and an amount field commits on Enter.

   Update the step 1 tests to the new scenarios (Search, Diacritics, No match, Changing the Member, Enter). Update `member-sees-history.spec.ts`. Add a keyboard-only E2E that adds two Members.

### Phase 3: Docs and archive

5. Update `docs/demo.md` for the searchable picker.
6. Archive the Phase 1 Delta requirements into `.ai/specs/capabilities/settlement.md`.

## Risks

- **Money (`risk-high`).** The save path is unchanged; only how the form is filled changes. The server still enforces R03, R08 and R09.
- **Enter no longer submits from an amount field.** This is deliberate (spec, Risks) and covered by an E2E.
- **Base UI Combobox in server rendering and with no JavaScript.** Adding Members already needs JavaScript (spec, Edge cases). The server markup is checked in unit tests.
- **Unit tests have no DOM** (Vitest `environment: node`). Keyboard behaviour is tested through pure helpers and Playwright; adding jsdom would be a new dependency.

## Progress

PR: #99

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Characterize

- [x] 1.1 Characterize the picker, „Zmień członka” and Enter in an amount field — 2e72024e

### Phase 2: Searchable picker

- [x] 2.1 Add the trimmed combobox UI wrapper — 5d371625
- [x] 2.2 Add normalizeNameText to the core — 7944fe30
- [x] 2.3 Replace the picker and „Zmień członka” with the combobox and block Enter — afc3e53f
- [x] Post-review fix: keep the R09 announcement when leaving an amount committed with Enter — 9ba46359

### Phase 3: Docs and archive

- [x] 3.1 Update docs/demo.md for the searchable picker — fead2b99
- [x] 3.2 Archive the Phase 1 requirements into the settlement capability — 3b3a114e
