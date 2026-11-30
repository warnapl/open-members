# Settle workbench proposal for issue #87

Design revision 1 accompanies the [#87 specification](../../specs/2026-11-30-settlement-suggest-and-next.md). The spec's Q7 makes the owner's acceptance of this design a condition for approving the spec. It builds on the accepted [#86 design, revision 2](../application-layout/README.md): the base styles and the Operator shell are copied from it unchanged. The inspected application baseline is `6c67b423`. The reviewed `index.html` has SHA-256 `b331155c0963f0e7b7d03a38d77d3b2524daade651ec230e3dce4b4a2134696d`.

Acceptance: accepted revision 1 by the product owner on 2026-11-30 („approve rev 1”).

## Open the connected design

Open [index.html](index.html) directly in a browser from this checkout. It needs no server or database. Expand **Prototyp #87 · rewizja 1 · dane przykładowe** to:

- switch the data set: the demo export (seven Transfers) or four edge cases;
- jump to a screen;
- simulate the server's answer to a save;
- start over.

System appearance drives both themes. Review at 1440, 1024 and 390 CSS px. The hash is the stable screen address; share comments with the screen link and the data set.

| Spec requirement                                            | Screens                                                                                                                                                                       | What to try                                                                                                                                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Starts settling in order                                    | [Zaplecze](index.html#/backoffice), [register](index.html#/backoffice/transfers)                                                                                              | Press „Rozliczaj po kolei”. The oldest unsettled Transfer opens (the 10.11 donation).                                                                                                                                                                    |
| Suggests Members; fills a complete, unambiguous suggestion  | [Scene](index.html#/backoffice/transfers/t-ann/settle), [Kowalscy](index.html#/backoffice/transfers/t-kow/settle), [Zieliński](index.html#/backoffice/transfers/t-zie/settle) | Each demo dues Transfer opens filled in, with its reasons on each Member's block. One press of „Zapisz i przejdź do następnego” saves it and opens the next.                                                                                             |
| Ambiguous, surname only, history, not whole (edge data set) | Choose **Przypadki brzegowe**, then the screen list                                                                                                                           | „Składka K. Wiśniewski” lists Kamil and Kuba as ambiguous. „Składka Lewandowski” only lists a candidate. „Anna Nowak / Składka 2027” fills Ewa and Kuba from Sender history. „Halina Jasińska i Tadeusz Zawadzki” (300 zł) is not whole.                 |
| Searchable picker; Enter never submits                      | Any settle screen                                                                                                                                                             | Type „lukasz”: Michalski Łukasz is listed. Type „zzzz” and press Enter: nothing is submitted. Type 240 in a 120 zł row and press Enter: the excess moves to the next year and nothing is submitted. „Zmień członka” opens the same search for one block. |
| Skip, save and move on, completion                          | [Run start](index.html#/backoffice/transfers/settle)                                                                                                                          | „Pomiń” the donation, then save each Transfer. The end shows „Koniec listy” with „Nierozliczone wcześniej: 1” and „Zacznij od najstarszego”, which reopens the donation.                                                                                 |
| Refused saves keep the form and do not move on              | Any settle screen with a simulated server answer                                                                                                                              | Choose „Już rozliczony przez innego operatora” and save: the rows stay, with „Przejdź do następnego” and „Wróć do rejestru”. The other answers show the stale and failed messages.                                                                       |
| Add-form arrival keeps „Rozlicz później”                    | Screen list: „Przybycie z »Zapisz i rozlicz«”                                                                                                                                 | The arrival notice shows, and the third action reads „Rozlicz później”.                                                                                                                                                                                  |

## Design decisions in this revision

- **One card for the work.** The suggestion's status sits at the top of „Przypisania”, and each Member's reasons sit on their own block. A first draft had a separate „Sugestia” card that repeated the filled Members and pushed the save button about 1,700 px down. It was removed.
- **Pinned actions.** The action bar sticks to the bottom of the viewport, so a filled-in Transfer is confirmed without scrolling at 1440 and 1024 px. Below 520 px of form width, the primary action takes the full width and the other two share a row (117 px in total at 390 px).
- **„Zmień członka” is a button** that opens the block's search, instead of a permanent second search field per Member.
- **Picker placement.** The picker comes after the blocks and reads „Dodaj członka” when something is filled in. It reads „Wyszukaj członka” when the form is empty.
- **The queue pane** lists the current Transfer and up to 10 upcoming ones from `lg` (1024 px). Between 1024 and 1279 px it narrows to 224 px and the content padding shrinks. The progress line and „Wcześniej na liście” show at every width.
- **Other candidates under a filled suggestion** (for example Tomasz Wiśniewski, a surname-only match for the scene) are behind „Inne dopasowania”, each with „Dodaj”.

## How the design maps to the application

| Design pattern                         | Application source and intended reuse                                                                                                                                                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell, tokens, buttons, fields, notice | As in the [#86 design](../application-layout/README.md): [PanelShell](../../../apps/web/src/features/auth/components/panel-shell.tsx), [globals.css](../../../apps/web/src/app/globals.css), [ui components](../../../apps/web/src/components/ui).                   |
| Search fields                          | Base UI `Combobox` from `@base-ui/react` 1.9.0 through a trimmed shadcn wrapper with no `lucide-react` (spec Phase 1, step 2). The prototype uses an ARIA 1.2 combobox with arrow keys, Enter to choose and Escape to close.                                         |
| Member block, rows, totals             | [SettleTransferForm](../../../apps/web/src/features/settlement/components/settle-transfer-form.tsx) and [settle-form-state.ts](../../../apps/web/src/features/settlement/components/settle-form-state.ts): same copy for offers, year options, row notes and totals. |
| Transfer facts, settled view           | [settle-page-parts.tsx](../../../apps/web/src/features/settlement/components/settle-page-parts.tsx) and `TransferDetails`.                                                                                                                                           |
| Matching and the fill rule             | Spec, Architecture › Core. The prototype runs the same rules in the browser on the demo roster. In the implementation they live in `packages/core`.                                                                                                                  |

## Simulations and limits

- Saves, the queue, the ledger and Sender history live in browser memory and reset on reload.
- The roster, Rates (120 zł) and settled history follow `apps/web/prisma/demo-data.ts`. The edge data set adds a fictional Wiśniewski Kamil (#0065), and treats the demo scene as already settled.
- Server refusals are chosen in the review controls, not caused by concurrent users.
- Validation covers empty amounts, a missing Member and the whole amount. The server's per-year checks are not reproduced.
- The no-JavaScript fallback, a screen reader pass and native browser zoom were not checked; they belong to the implementation's QA.

## Verification evidence

The configured `agent-browser` provider (v0.41.1, Chromium) opened the file. It walked:

- the run from the oldest Transfer: skip the donation, then six one-click saves, then the completion state and „Zacznij od najstarszego”;
- Enter with no match in the picker (no submit);
- Enter in an amount field (R09 spread, no submit);
- the „lukasz” search;
- „Zmień członka”;
- an already-settled refusal (rows kept, links shown);
- the entry points.

All 11 Transfers produced the suggestion the spec's table and scenarios expect. No page errors were reported. Horizontal overflow was 0 at 390 and 1024 px on the scene and on three edge screens.

| Screen                             | Light                                                                                                                                                                   | Dark                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Scene, filled in, 1440 px          | [scene](evidence/scene-filled-1440-light.png)                                                                                                                           | [scene](evidence/scene-filled-1440-dark.png)    |
| Scene at 1024 and 390 px           | [1024](evidence/scene-filled-1024-light.png), [390](evidence/scene-filled-390-light.png)                                                                                | [390](evidence/scene-filled-390-dark.png)       |
| Ambiguous, history, not whole      | [ambiguous](evidence/ambiguous-1440-light.png), [history](evidence/history-fill-1440-light.png), [not whole](evidence/not-whole-1440-light.png)                         | [ambiguous](evidence/ambiguous-1440-dark.png)   |
| No suggestion, refusal, completion | [donation](evidence/donation-none-1440-light.png), [already settled](evidence/refused-already-settled-1440-light.png), [completion](evidence/completion-1440-light.png) | [completion](evidence/completion-1440-dark.png) |
| Entry points                       | [overview](evidence/overview-1440-light.png), [register](evidence/register-1440-light.png)                                                                              |                                                 |

Design: .ai/prototypes/settlement-workbench/index.html

Source: .ai/specs/2026-11-30-settlement-suggest-and-next.md

Verification: passed

Acceptance: accepted revision 1 by the product owner on 2026-11-30 („approve rev 1”).

Next: Implement Phase 1 (the searchable Member picker) from the approved spec.
