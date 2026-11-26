# Checkpoint 3 — Steps 5.1..5.3

**Time:** 2026-11-26T20:16:36Z
**Steps:** 5.1, 5.2, 5.3 (`2e1f85d`..`bdb1407`)
**Touched areas:** `SettleTransferForm` and its state module, `NativeSelect`, the settle page and its read-only parts, „Zapisz i rozlicz” on the add form.

| Check                      | Result   | Notes                                                                                                                            |
| -------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`            | pass     | 559 unit tests, including the design-token test                                                                                  |
| `npm run build`            | pass     | `/operator/transfers/[transferId]/settle` built as a partially prerendered route                                                 |
| `npm run test:integration` | pass     | 17 files, 333 passed, 4 expected skips                                                                                           |
| Browser UI check           | deferred | Phase 6 changes docs only, so M1–M6 with screenshots run once at the final gate on this UI code, against a separate QA database. |
