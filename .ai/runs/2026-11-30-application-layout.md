# Application layout implementation

Source doc: .ai/specs/2026-11-29-application-layout.md

Deliver distinct Member and Operator workspaces, a scoped outstanding-transfer count and both approved dues views. Preserve role checks, existing workflows and the ledger. Issue #87 remains separate.

## Implementation plan

Follow revision 3 and its approved prototype. Capture the existing UI and characterize the navigation and compact list before replacing either contract. Verify the database reads against the existing authorization registry. Use the repository checks, independent review and browser journeys to verify the implementation.

## Progress

PR: #97

### Phase 1 — Shared visual foundation

- [x] 1.1 Capture authenticated baseline and compare the prototype — 8403275
- [x] 1.2 Implement and test semantic surfaces and controls — 8403275
- [x] 1.3 Style sign-in and no-membership — 8403275

### Phase 2 — Workspaces and Member presentation

- [x] 2.1 Characterize current navigation and role journeys — 0f30c1e
- [x] 2.2 Implement workspace shells and accessible navigation — 3c7ec75
- [x] 2.3 Update Member card, history and details — 8403275

### Phase 3 — Operator overview and operations

- [x] 3.1 Implement scoped outstanding count and overview states — 8256c79
- [x] 3.2 Update register and operational forms — 8256c79

### Phase 4 — Member dues views

- [x] 4.1 Characterize compact list and URL handling — 0d6a351
- [x] 4.2 Implement bounded matrix projection and links — 84df3fa
- [x] 4.3 Deliver accessible dues views and verify navigation — 84df3fa

### Phase 5 — Verification and archive

- [x] 5.1 Validate, independently review and capture UI evidence — 7eb0607
- [x] 5.2 Archive capability changes and update demo documentation — 1dbddf8

## Verification (2026-11-30)

- `npm run check`: pass (1086 unit tests). `npm run build`: pass.
- `npm run test:integration`: pass (729 passed, 16 skipped).
- `npm run test:e2e`: pass (25 journeys).
- Independent review: approved, no blockers. Fixed: count failure now logged with a safe label (`role="alert"`); drawer no longer remounts on navigation, so focus returns to the trigger (E2E asserts it).
- UI evidence: `.ai/qa/application-layout/after/` (member, operator, members, matrix, transfers at 390 and 1440 px, light and dark). It surfaced outline links with no visible border (`buttonVariants` skipped tailwind-merge), fixed in 1934f69 with a regression test.
- No-JS: under Cache Components, Suspense-streamed content (every page body and the nav) stays hidden without JavaScript. This is app-wide and predates the change. The disclosure fallback is verified by server rendering in `panel-nav.int.test.ts` instead of a JS-disabled browser.
- Not done: manual screen-reader, 200% zoom and reduced-motion passes.
