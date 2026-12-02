# Pre-implementation review of manual Transfer entry

**Readiness: no-go.** Revision 1 awaits owner approval and the merge of #13. The draft also needs an agreed split of the story's acceptance criteria, a form contract that saves exactly what it validated, and executable authorization checks against the built app.

- Reviewed on 2026-11-24. [Spec, revision 1](../specs/implemented/2026-11-24-operator-panel-add-transfer.md) was an untracked working-tree file with Git blob hash `03ddda1e75bc0f26815cd71b36a4ed7941cd08c0`. The code baseline was branch `docs/spec-issue-15` at `c05fe441601c0e584540d13f053aa72db56ec88e`, also the local `origin/main` ref.
- Compared with the [product brief](../specs/product-brief.md), [engineering standards](../specs/engineering-standards.md), [#15](https://github.com/warnapl/open-members/issues/15), and the related [#13](https://github.com/warnapl/open-members/issues/13), [#17](https://github.com/warnapl/open-members/issues/17), [#18](https://github.com/warnapl/open-members/issues/18), [#19](https://github.com/warnapl/open-members/issues/19) and [#23](https://github.com/warnapl/open-members/issues/23) stories. [PR #36](https://github.com/warnapl/open-members/pull/36) was open and draft at `0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2`. Its code was inspected at that ref.

## Decisions and dependencies blocking implementation

- **Owner approval of the revised spec.** The status records answers to Q1–Q8 and explicitly leaves revision approval pending. Approve the corrected revision by commit or blob, including whether the split of AC3 and AC4 is accepted for closing #15. The recommended split delivers the manual entry and register together. #17 owns the real settled-register proof once #23 can save Allocations, and #18 owns the Member history proof.
- **#13 must merge.** Record the merge SHA and check the final wrapper, guard, registry, snapshot and enforcement contracts against findings 2 and 6 before starting #15. The PR's current head is dependency evidence only.

The brief already decides edit eligibility and the Rate for a reopened dues year. The remaining edit/delete design belongs to #17/#19/#23. Finding 10 records what those specs must specify and test.

## Findings

### 1. The criteria for closing story #15 are ambiguous

**Critical · Status, Q1, Delta, Verification plan and Follow-ups.** #15 still requires that each Transfer show its settlement state and that an unsettled Transfer leave Member history unchanged. This slice always returns `settled: false`, uses a fabricated settled DTO to test the other label, and proves an isolated database insert while Member history is still unimplemented. The Delta states the full behavior and the downstream handoff is only proposed. The brief says a Transfer is “unsettled until then,” where “then” means saving the complete Settlement, and “A Member's history updates when the Settlement is saved.”

**Correction.** Make the #15 close criteria explicit in the approved revision and synchronize the tracker when authorized. #15 proves real unsettled storage/display and no non-auth domain writes beyond the insert. #17/#23 must exercise real save, rollback and register transitions, and #18 must exercise invisible-before and visible-after Settlement for the right Members only. Keep those downstream gates pending until exercised. Update #15's legacy `(board)/board` and scaffold notes to reflect the current `(operator)/operator` contract. [Q1](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-resolved-decisions-owner-2026-11-24), [Verification plan](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-verification-plan), [brief](../specs/product-brief.md#mvp-scope), [#15](https://github.com/warnapl/open-members/issues/15)

### 2. The planned registry assertion cannot see the action result

**Critical · Verification plan, Registry entries, and Implementation Plan, steps 0 and 5.** The draft gives `expectEffect` responsibility for asserting the returned id. PR #36's hook receives only `(world, before, after)`. Its caller checks `{ ok: true }` separately. The snapshot also excludes sessions, verifications and migration metadata, whereas the Delta says every other table is unchanged. `expectedForA` must match the entire query result, including pagination metadata, if the registry runs `listTransfers` directly.

**Correction.** Keep the upstream hook and assert the exact inserted row and unchanged remaining snapshot there. In `create-transfer.int.test.ts` match the returned id to the inserted row. Compare the exact `TransferPage` for A, including `total` and `pageCount`. State the snapshot exclusions and preserve the checks for B's injected `organizationId` with both input encodings. [Spec](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-verification-plan), [registry interface at PR #36 head](https://github.com/warnapl/open-members/blob/0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2/apps/web/tests/integration/authorization/operator-registry.ts#L18), [snapshot and probes at PR #36 head](https://github.com/warnapl/open-members/blob/0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2/apps/web/tests/integration/authorization/probes.ts#L15)

### 3. The schema checks a normalized Transfer and persists a different value

**Critical · Proposed Solution §§1–3, Delta “Several errors at once.”** `superRefine` reports issues but does not substitute `newTransfer()`'s success value. The proposed action persists the schema output, so a title validated after trimming can reach Prisma untrimmed. An accepted title with 140 code points plus surrounding spaces could then fail the database constraint. The spec also says all core checks wait for every field to parse, while promising each relevant field error. A malformed amount can mask a future date and blank title.

**Correction.** Specify one source of normalization. For example, make the schema return the core's successful `NewTransfer` and forward its failures to field paths. State whether independently invalid fields are always reported, or keep staged validation and narrow the Delta to the errors the stage can report. Cover a padded 140-code-point title through persistence and pin mixed format/business errors. Give absent keys, empty strings, invalid root input and invalid known `FormData` fields concrete Polish results. [Core and schema](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-proposed-solution), [Delta](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-delta)

### 4. The page and form contracts leave runtime behavior unspecified

**Critical · Proposed Solution §§4–5 and Verification plan.** The register specifies a request-time `<Suspense>` boundary, but the new page only says to call `requireOperator()`. The existing Operator page puts the async guard inside a boundary, and Cache Components is enabled. The draft also promises a success reset, focus restoration, retention on refusal with JavaScript, and errors without JavaScript. A `useActionState` call and render-only tests do not specify or exercise those transitions. The current `FormError` API accepts one string and no children, while the draft describes multiple messages and a sign-in link.

**Correction.** Put both pages' request-time work behind explicit boundaries. Reference the current sign-in form and its shared controls. Specify how the form keeps its three local field values until success, how root messages are rendered with `FormError`, and where the separate sign-in link sits. Exercise success, refusal, retry, focus and pre-hydration submission in the production build. Define which feedback a browser with scripts disabled must show and verify that mode if it remains a requirement. [Pages and components](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#5-pages-and-components), [Operator home](<../../apps/web/src/app/(operator)/operator/page.tsx>), [sign-in form](../../apps/web/src/features/auth/components/sign-in-form.tsx), [FormError](../../apps/web/src/components/ui/form-error.tsx), [Next config](../../apps/web/next.config.ts)

### 5. Database failure handling does not ensure safe logs

**Critical · Proposed Solution §3, Data Model and Failure Scenarios E12–E13.** The draft throws database errors unchanged and promises the log contains only the error name. The #36 wrapper propagates exceptions from the handler. The design names no boundary that excludes raw Prisma messages or failing-row details, which may contain a Transfer title. The engineering standards and review rules forbid personal data in logs.

**Correction.** Specify a persistence error boundary that records only a safe error identifier and operation and produces a generic failure response or error page. Exercise a synthetic persistence failure with a distinctive title and verify no title, plaintext input or raw exception details reaches the log or response. Pin whether a failure after a successful insert leaves the row saved and how the operator checks the register before re-entering it. [Failure scenarios](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-edge-cases--failure-scenarios), [Code review rules](../../CODE_REVIEW.md#privacy-and-supply-chain), [wrapper at PR #36 head](https://github.com/warnapl/open-members/blob/0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2/apps/web/src/server/action-wrappers.ts#L86)

### 6. The blocking authorization checks leave route and request evidence gaps

**Critical · Role and ownership matrix, Verification plan M2–M5, Implementation Plan step 7.** M4 checks the two actual pages only as a Member. The upstream matrix calls `requireOperator()` for denied query callers, so it cannot prove that either real route redirects anonymous users or withholds register data. M3 covers valid Member and anonymous comparisons with an Operator control, but its checksum omits Organization, date, version and other business tables. M2 can be stopped by native `required` or `max` before the app receives invalid input. E16 also asserts what happens with an absent `Origin` without a named test or pinned evidence.

**Correction.** Keep M3 blocking and run it against the built revision with synthetic data, matching the spec's valid request control. Compare relevant business rows and fields for each refusal, and record the tested head. Check both real routes for anonymous and Member redirects and confirm that denied responses contain no Transfer data. Exercise a denied submit after role removal, and retain the wrong-Organization and foreign-role cases in integration. Make M2 actually reach server validation and distinguish browser validation from server validation. Tie the Origin-mismatch expectation to the pinned build and treat the missing-header behavior as a separate case unless verified. [Verification plan](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-verification-plan), [engineering standards](../specs/engineering-standards.md#test-placement), [matrix at PR #36 head](https://github.com/warnapl/open-members/blob/0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2/apps/web/tests/integration/authorization/authorization-matrix.int.test.ts#L150)

### 7. The form error map promises exhaustiveness over an open set

**Important · Proposed Solution §4, Verification plan and Backward compatibility.** `ActionErrorCode` includes `${string}.${string}` on PR #36. A `Record<ActionErrorCode, string>` with three entries cannot enforce the promise that adding a new code requires a translation. A future consumer can send an unrecognized code and render no refusal message. The shared form preprocessor also leaves framework metadata implicit even though native and hydrated submissions are both required.

**Correction.** Map the closed set of three wrapper codes exhaustively and supply a generic Polish fallback for other codes. Keep form conversion inside the schema, as #13 requires. Extract or allow-list the expected form inputs and define how framework metadata is ignored. Test native submissions, repeated known fields and files, and keep the #13 schema's stripping of client-supplied Organization fields. [Shared form plumbing](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#4-shared-form-plumbing-srcfeaturesforms), [ActionErrorCode at PR #36 head](https://github.com/warnapl/open-members/blob/0eb1b46c62401c9cdfe77d91b92ff4c60a83ece2/apps/web/src/server/action-wrappers.ts#L22)

### 8. Persistence and browser input boundaries need matching acceptance cases

**Important · Proposed Solution §§1–2 and §5, Data Model, E1–E7 and Verification plan.** The date parser does not specify a lower year bound for its purported Gregorian calendar date. Blind space removal silently turns `1 2,50` into `12,50`. The browser's `maxLength={140}` counts UTF-16 units and can prevent a title the approved code-point rule accepts. Existing tests specify the money ceiling for formatting and overflow refusal but omit an exact-limit insert and the `version` constraint failure.

**Correction.** Define the year range and test `0000-01-01`, a valid leap day and round-trips at supported boundaries. Define whether the amount parser accepts only conventional thousands grouping, and test irregular spaces explicitly. Recommend conventional grouping to avoid silently changing an amount. Use the same title metric in the form, parser and database. Add accepted `0,01` and `21474836,47`, the next grosz rejected, valid and invalid emoji length boundaries, and a migration test rejecting `version=0`. [Input schema](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#2-input-schema-srcfeaturestransfersschemasts), [Data Model](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-data-model), [Failure scenarios](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-edge-cases--failure-scenarios)

### 9. The first release can use a smaller core and register contract

**Important · Q5, Q8, Proposed Solution §§1 and 3, and Backward compatibility.** `Transfer` with an id is exported solely for later stories and `isAfter` has no specified external consumer. Both would enlarge a protected interface before Settlement and the dues ledger define their needs. The AC1 test also expects every new Transfer to be first on page 1, although a backdated Transfer belongs behind later dates. E15 accepts movement between requests, but the separate count and read can produce inconsistent metadata within one response once deletes exist.

**Correction.** Keep the pure `newTransfer()` boundary and export only what #15 or its approved consumers use. Keep comparison internal if it only supports validation. Preserve fixed date-descending paging and the new-form success flow. Test a backdated insertion that lands on page 2 and the `id` tie-break for identical dates and creation times. State what the register returns when rows disappear between count and read, or defer that case explicitly to #19 as a register acceptance criterion. [Core and query contracts](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-proposed-solution), [Backward compatibility §4](../../BACKWARD_COMPATIBILITY.md#4-open-memberscore-public-exports)

### 10. The settled deletion handoff omits its consequences and concurrency rules

**Important · Scope and exclusions, Dependencies, Data Model and Follow-ups.** The draft delegates edits and deletes and provides `version` and `(organizationId, id)` for later use. It only says #19 will derive status and use `version` to block settled edits. The brief says “a settled Transfer cannot be corrected, only deleted; the Operator then enters it again and settles it anew.” It also specifies “The Rate of the dues year in which it was due.” #19 explicitly requires removal of Allocations and the paid-through date to retreat when the deleted Transfer had completed a dues year. #18's story currently covers appearance after Settlement but has no explicit removal case.

**Correction.** Keep the feature in #19 and state its handoff. Unsettled edits and deletes affect only the register. Settled edits are refused on the server and leave all data unchanged. Settled deletion removes the Transfer and all its Allocations atomically. The next Member read reflects the removal for every affected Member and recomputes paid-through from remaining Allocations at the reopened year's Rate. Test rollback, a shared Transfer reopening one Member's year while another Member's year stays paid, and a later fully paid year with an earlier reopened gap. For #17/#23 and #19, make status and `version` checks part of the same organization-scoped write, and exercise stale edit/delete versus Settlement and foreign versus missing ids. A replacement is a new unsettled Transfer and affects dues after its own Settlement. Agree the database delete mechanism and the stale-write result in those downstream specs. [Brief, decision 3](../specs/product-brief.md#open-decisions), [#19](https://github.com/warnapl/open-members/issues/19), [#18](https://github.com/warnapl/open-members/issues/18), [#23](https://github.com/warnapl/open-members/issues/23)

### 11. The migration rollout and phase gates need explicit verification

**Important · Data Model, Risks & Impact Review and Implementation Plan.** The rollback text describes dropping `transfers` after a self-hoster has migrated, without accounting for any recorded Transfer data. Step 1 requires 90% branch coverage but its stated command does not collect coverage. The repository's target applies to Settlement and ledger code. Some phase exit checks also have no explicit prerequisite or command, including migration constraint tests and the Phase 3 helpers.

**Correction.** Document a code rollback that preserves the additive table where feasible. Treat a later table drop as a separate destructive migration with a data-preservation path and a rollback note. Name each phase's prerequisites and exit command. Use table-driven tests for the new core rules, and supply a coverage command if the draft deliberately retains an additional coverage requirement. Use a verified production QA launch path and include the register's desktop and narrow-screen behavior. [Plan](../specs/implemented/2026-11-24-operator-panel-add-transfer.md#-implementation-plan), [engineering standards](../specs/engineering-standards.md#test-placement), [Backward compatibility §1](../../BACKWARD_COMPATIBILITY.md#1-database-schema-and-migrations), [standalone CI smoke run](../../.github/workflows/ci.yml#L116)

## Readiness gate

| Gate                            | Result | Basis                                                                                                                                                                            |
| ------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 · Declared status            | Fail   | Revision 1 explicitly awaits approval.                                                                                                                                           |
| R2 · No blocking open questions | Fail   | Confirm the AC3/AC4 split and the story close criteria in the approved revision.                                                                                                 |
| R3 · Traceability               | Fail   | Findings 1, 2 and 6 identify acceptance oracles that are deferred, weaker than the requirement or incompatible with the current upstream interface.                              |
| R4 · Defined contracts          | Fail   | Findings 3–7 identify incomplete input, UI and failure contracts. Add a short architecture description tying guarded pages, wrapper, domain validation and persistence together. |
| R5 · Deliverable phases         | Fail   | #13 is still a draft prerequisite. Specify the phase dependencies and executable exit gates in finding 11.                                                                       |
| R6 · Grounded in current code   | Fail   | Current guards, schema and core exports are present. The planned registry result assertion disagrees with the available upstream code.                                           |

## Backward compatibility

| Protected surface                          | Proposed steps  | Assessment                                                                                                                                     |
| ------------------------------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Database schema and migrations             | Step 2          | Additive table, inverse relation and constraints. No existing data backfill. Describe rollback with Transfer rows preserved, as in finding 11. |
| Environment variables                      | All             | The draft reuses existing configuration and adds no variables.                                                                                 |
| HTTP endpoints                             | Steps 5–6       | New pages, `?page=` and a guarded Server Action. Existing routes and health contract stay compatible.                                          |
| Core public exports                        | Steps 1 and 4   | Additive exports and unchanged Money/ID behavior. Narrow the new public surface in finding 9.                                                  |
| Error codes                                | Steps 1 and 3–5 | Additive domain codes and translations. Keep inherited wrapper meanings and cover unknown codes as in finding 7.                               |
| Local development and self-hosting tooling | Steps 2 and 7   | Existing npm scripts and standalone entry point are reused. Verify the production QA command and its static assets.                            |

## Remediation order

1. Revise the story close criteria and input, form, failure and authorization contracts together. Confirm the corrected revision with the owner.
2. Once #13 merges, reconcile the test plan with the merged interfaces. Carry the validation boundaries, register cases and safe rollback into the phase exit checks.
3. Record the register, Member history and edit/delete acceptance cases in the downstream specs when they are written.

## Audit limits

This is a static design review. The implementation changes, proposed migrations and M1–M5 were outside the reviewed code baseline. The review used the built-in completeness checklist and repository UI standards. There was no `.uxproof` design contract or configured spec template.

- `npm run check` stopped at formatting because `prettier` could not be invoked.
- `npm run build` stopped because `next` could not be invoked.
- `npm run test:integration` stopped because `vitest` could not be invoked. A separate Docker availability check was denied access to the Docker Desktop engine.
