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
- [ ] 2.2 Implement workspace shells and accessible navigation
- [x] 2.3 Update Member card, history and details — 8403275

### Phase 3 — Operator overview and operations

- [ ] 3.1 Implement scoped outstanding count and overview states
- [ ] 3.2 Update register and operational forms

### Phase 4 — Member dues views

- [x] 4.1 Characterize compact list and URL handling — 0d6a351
- [ ] 4.2 Implement bounded matrix projection and links
- [ ] 4.3 Deliver accessible dues views and verify navigation

### Phase 5 — Verification and archive

- [ ] 5.1 Validate, independently review and capture UI evidence
- [ ] 5.2 Archive capability changes and update demo documentation
