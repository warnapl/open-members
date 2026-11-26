# Final gate — settle-transfer

**Time:** 2026-11-26T22:31:23Z
**Tested SHAs:** `5a2b05f` (full gate, integration suite, M1–M5, M6 settle screen); `82adcdb` (`4.1-ds-fix`: check, build, M6 register re-check)

## Validation commands

| Command                    | Result | Notes                                                                                                            |
| -------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------- |
| `npm run format:check`     | pass   |                                                                                                                  |
| `npm run lint`             | pass   |                                                                                                                  |
| `npm run typecheck`        | pass   |                                                                                                                  |
| `npm test`                 | pass   | 559 tests at `5a2b05f`; 560 at `82adcdb`                                                                         |
| `npm run build`            | pass   | both SHAs                                                                                                        |
| `npm run test:scripts`     | pass   | 33                                                                                                               |
| `npm run test:integration` | pass   | 17 files, 333 passed, 4 expected skips, at `5a2b05f`. `4.1-ds-fix` changes one CSS class and a render test only. |

## Manual QA (built standalone server, demo seed, separate QA database, agent-browser)

| Check                                                                                                                                                                                                                 | Result       | Evidence                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1 demo scene from „Zapisz i rozlicz”: arrival notice, picker, 120 zł + 120 zł for 2026, register shows the notice, „Właśnie rozliczony”, „Rozliczony”, count 2 → 1; Ewa then shows „Składka opłacona do: 31.12.2026” | pass         | m1-1..m1-4, m6-1                                                                                                                                                       |
| M1 „Rozlicz później” from the register leaves the Transfer unsettled and counted                                                                                                                                      | pass         | text check                                                                                                                                                             |
| M2 240 zł for one year: capped, excess moved, announced; over-allocation and remainder refused, rows kept, an edit clears the stale message                                                                           | pass         | m2-1..m2-3                                                                                                                                                             |
| M3 settled Transfer's settle URL lists its Allocations with no form; another Organization's Transfer id gives 404 with none of its text                                                                               | pass         | m3-1, m3-2                                                                                                                                                             |
| M4 500 Members: server render 0.07–0.10 s (150 KB), page load 81 ms, adding one Member 15 ms                                                                                                                          | pass         | m4-500-members                                                                                                                                                         |
| M4 keyboard type-ahead in the native picker                                                                                                                                                                           | not verified | Headless Chrome does not run a closed `<select>`'s type-ahead from synthetic keys; needs a human check                                                                 |
| M5 native multipart POST of a valid Settlement without the `Next-Action` header                                                                                                                                       | pass         | 303 to `/operator/transfers?settled=<id>`                                                                                                                              |
| M6 keyboard: Tab from the picker to „Dodaj członka”, Enter shows „Wybierz członka z listy.”, adding returns focus to the picker, Tab reaches the row's year                                                           | pass         | text checks                                                                                                                                                            |
| M6 360 px: settle screen has no horizontal page scroll                                                                                                                                                                | pass         | m6-1                                                                                                                                                                   |
| M6 360 px: register                                                                                                                                                                                                   | fail → fixed | The „Rozlicz” links' visually hidden text escaped the table's scroll box (page 589 px wide). Fixed in `4.1-ds-fix` (`relative` scroll box); re-checked at 360 px. m6-2 |

Screenshots are on the `qa-evidence-pr-54` branch (`pr-54/`), linked from the PR's final-gate comment. QA used a dedicated database (`openmembers_qa_settle_4dfd6560`), dropped afterwards; the shared dev database was not touched.

## Design-system pass

- Colours only from tokens (design-token test green); `NativeSelect` reuses `Input`'s classes.
- One fix: `4.1-ds-fix` above.

## Environment notes

- Docker Desktop stopped mid-gate (not stopped by this run); the user restarted it and QA resumed on the same database.
