# Settlement: settling one Transfer after another (#87, Phase 2)

Source doc: .ai/specs/2026-11-30-settlement-suggest-and-next.md

## Goal

An Operator settles the waiting Transfers in order. After „Zapisz i przejdź do następnego” saves one, the next unsettled Transfer opens at once. „Pomiń” leaves one unsettled and moves on. At the end of the list, a completion state shows what remains.

## Scope

Phase 2 of the approved spec (plan steps 5–11) only. Phase 1 shipped in #99. Phase 3 (suggestions) follows in its own PR. This PR uses no closing words for #87 (spec, Phasing).

- `apps/web/src/features/settlement`:
  - the queue cursor (parse and format);
  - the queue queries: next unsettled after a cursor, the completion count, and the queue summary inside `getSettleForm`'s snapshot;
  - `then` on `settleTransferAction`;
  - the buttons, „Pomiń”, the notice, the progress line, the queue pane, „Przejdź do następnego” and the completion state.
- `apps/web/src/app/(operator)/backoffice/transfers/settle/page.tsx`: the resolver page.
- `apps/web/src/features/transfers`: „Rozliczaj po kolei” on the overview and above the register, and the route helpers.
- Tests: unit, integration (cursor, order ties, isolation, `then`, retries), the authorization registry, and an E2E three-Transfer run with a skip and the completion state at 390 and 1440 px.
- Docs: BACKWARD_COMPATIBILITY.md page URLs, `docs/demo.md`, and the archive into `.ai/specs/capabilities/settlement.md`.

## Non-goals

- Suggestions, candidates and the filled-in form (Phase 3).
- No change to the save itself, its error codes, its transaction or the schema. No migration.
- No server-side run state: the URL cursor is the run (Q5).

## Implementation plan

### Phase 1: Characterize

1. Freeze today's behaviour of the parts that change:
   - the landing after a save (`?settled=` mark);
   - „Rozlicz później” from the register and from the add form;
   - the already-settled refusal;
   - the settled read-only view.

   Use `settle-transfer.int.test.ts`, `settle-page-parts.test.tsx`, `settle-transfer-form.test.tsx` and `e2e/settle-transfer.spec.ts`. Green on unchanged code; committed alone.

### Phase 2: Queue

2. Add the cursor parser and formatter and the queue queries, all filtered by `organizationId`:
   - `nextUnsettledAfter` and the completion count (`resolveSettleQueue`);
   - the queue summary in `getSettleForm`'s snapshot.

   Unit tests cover cursor parsing (malformed input, out-of-range dates, a bad UUID). Integration tests cover order ties (same date, same `createdAt`), a deleted Transfer's cursor, another Organization's cursor and the counts. Register the new query in the operator registry.

3. Add the resolver page with the guard, the cursor handling, the redirect and the completion state. Guard checks: `enforcement.test.ts` and `backoffice-routes.test.ts`. Integration tests cover a Member, a signed-out caller, another Organization's cursor, a malformed `after`, and the empty and remaining completion states.
4. Add `then` to `SETTLE_FIELDS` and the action, and update the registry entry. Integration tests:
   - `then=next` redirects with the saved Transfer's cursor;
   - a missing or unknown `then` lands as today;
   - a refused save does not redirect;
   - a duplicate submit and a retry after success are refused as already settled, with one set of Allocations;
   - `save_failed` leaves the Transfer unsettled.

### Phase 3: Settle screen

5. Settle screen:
   - the buttons and „Pomiń”;
   - the `?settled=1` notice and the progress line;
   - the queue pane at `lg`;
   - „Przejdź do następnego” on refusals and in the settled view;
   - „Rozliczaj po kolei” on the overview and the register.

   Update the step 1 tests to the new scenarios. Unit tests cover each state. Add an E2E three-Transfer run with a skip and the completion state at 390 and 1440 px.

### Phase 4: Docs and archive

6. Add `/backoffice/transfers/settle` (`?after=`, `?settled=`) and the settle page's `?settled=` to BACKWARD_COMPATIBILITY.md. Update `docs/demo.md` for „Rozliczaj po kolei”.
7. Archive the Phase 2 Delta requirements into `.ai/specs/capabilities/settlement.md`.

## Risks

- **Money (`risk-high`).** The save path is unchanged. `then` only chooses the redirect after a successful save, and the cursor comes from the claimed row. R03, R08 and R09 are still enforced server-side.
- **Redirect from a streamed page.** The resolver redirects inside the Suspense boundary, as the guards already do. For a browser this is a client-side navigation; without JavaScript, a meta refresh.
- **Decision during the run: the client router replays the resolver's earlier redirect.** Cache Components keep visited pages mounted, hidden (React Activity). After „Pomiń” had visited the resolver, a Server Action redirect to it (`then=next`) refreshed the Transfer left earlier instead of opening the next one; the E2E run caught it. Three changes keep the spec's behaviour:
  - the action asks `resolveSettleQueue` itself and redirects straight to the next Transfer's settle screen with `?settled=1`;
  - with nothing left, both the action and the resolver go to the completion state at `/backoffice/transfers/settle/done`, a page that never redirects;
  - every link to the resolver is a plain `<a>`, so a full load asks the server each time.

  `resolveSettleQueue` stays the only rule for "next". The resolver URL keeps its contract (`?after=`, `?settled=1`). The completion URL is an additive page URL, listed in BACKWARD_COMPATIBILITY.md.

- **Duplicate ids in hidden pages.** For the same reason, a settle page the Operator left stays in the DOM. The settle form's ids are prefixed per Transfer, so a label, `aria-describedby` or focus target never resolves to the hidden form.
- **Decision after review: the queue pane lists the whole queue.** The owner asked on 2026-12-01 why the Transfer left behind disappeared from the pane after choosing another one. The spec's pane listed only the current Transfer and the next 10. The owner chose to list every unsettled Transfer in order, the current one highlighted. Up to 100 on each side keep one page's read bounded, with a count past them. The spec's UI/UX records the amendment.
- **Forged cursor.** It is never looked up; it only positions the run inside the caller's own Organization's queue (spec, Edge cases).
- **E2E shares one seeded database.** The run test uses its own dated Transfers and asserts counts relative to them.

## Progress

PR: #100

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Characterize

- [x] 1.1 Characterize the landing, „Rozlicz później”, the already-settled refusal and the settled view — 3b7da2ac

### Phase 2: Queue

- [x] 2.1 Add the queue cursor and queue queries — 38468977
- [x] 2.2 Add the resolver page and completion state — 6662c543
- [x] 2.3 Add then to the settle action — 747a1bc8

### Phase 3: Settle screen

- [x] 3.1 Add the buttons, Pomiń, notice, progress, queue pane and entry points — 83829a95
- [x] Post-review fix: land on the register when the next lookup fails after a save — 4f3377ff
- [x] Owner change: the queue pane lists every unsettled Transfer, the current one highlighted — 955ca76a

### Phase 4: Docs and archive

- [x] 4.1 Update BACKWARD_COMPATIBILITY.md and docs/demo.md — 9e509580
- [x] 4.2 Archive the Phase 2 requirements into the settlement capability — 150deeae
