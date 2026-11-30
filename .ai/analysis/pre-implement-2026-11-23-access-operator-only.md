# Pre-implementation review of operator-only access

**Readiness: no-go.** The draft needs an unambiguous Organization input contract and a decision on when story #13's direct-call acceptance criterion is complete. Implementation also depends on #11 landing.

- Reviewed 2026-11-23 on `draft-issue-13-spec` at `69dc6970fd5bbdf23dff9fa631eb6689d08d68fd`, with a clean working tree at review start.
- Reviewed spec [2026-11-23-access-operator-only.md](../specs/implemented/2026-11-23-access-operator-only.md), Git blob `06eaac26dd17182e4eb37277ef5c774c8845a56e`. The draft has no revision number.
- Compared with the [product brief](../specs/product-brief.md), live [story #13](https://github.com/warnapl/open-members/issues/13), approved [#11 spec revision 2](../specs/implemented/2026-11-23-access-sign-in.md), [engineering standards](../specs/engineering-standards.md), [code review rules](../../CODE_REVIEW.md), and [backward compatibility policy](../../BACKWARD_COMPATIBILITY.md).

## Findings

### 1. Critical — The upstream design is approved, and its code is still pending

**Spec sections:** Status, TLDR, Dependencies, Phasing and Implementation Plan (steps 1–2).

The draft correctly calls #11 an upstream dependency. Some passages read as if its guards and scoped profile lookup are already implemented. The checkout has the auth scaffold and its [Better Auth catch-all](../../apps/web/src/app/api/auth/[...all]/route.ts), the four auth models in [schema.prisma](../../apps/web/prisma/schema.prisma), and no guards, panel pages or web integration project in the tracked tree. [Issue #11](https://github.com/warnapl/open-members/issues/11) was open when checked.

**Proposed correction:** Label #11's interfaces and removal of the auth catch-all as prerequisites. Before starting #13, record the merged #11 implementation SHA and confirm the guard redirects, auth exceptions, session helper, role/profile schema, and web unit and integration test commands. Approve a revised #13 spec before implementing it, as required by engineering standard 7.

### 2. Critical — The contract conflates an out-of-scope target with an unexpected Organization field

**Spec sections:** Proposed Solution §§2 and 4, Role and ownership matrix, Delta, E4 and Verification (AC4).

E4 says an input `organizationId` is ignored. The matrix and Delta say supplying one yields `<area>.not_found`. The combined fixture changes both the target ID and the Organization field, so it cannot prove either rule independently. Accepted create input for [#15](https://github.com/warnapl/open-members/issues/15) has no existing target.

**Proposed correction:** Use the context exclusively for scope. For a valid A target or a create, strip unexpected Organization fields from validated input and require the same A-only outcome as without the field. For a B target or B related record, compare the response with a syntactically valid missing ID and require the same `<area>.not_found` with no writes to either Organization. Give each variant its own case. Include the plain-object and FormData cases where the action supports both.

### 3. Critical — The direct-call acceptance criterion has no agreed HTTP completion point

**Spec sections:** Q2, Scope and exclusions, Verification (AC2 note), Implementation Plan follow-ups.

The brief requires that “Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI.” Story #13 explicitly requires refusal and no change. A function-level test proves the wrapper's behavior, and the draft assigns HTTP verification to #15. The live #15 issue requires direct Member refusal, while its current acceptance text leaves the production-build HTTP oracle and unchanged-state assertion implicit.

**Proposed correction:** Record owner agreement on staged acceptance. Recommended: #13 verifies the function boundary with test-only fixtures. In the approved #15 spec, require the real action to work for an Operator and to be refused with no database changes for a Member through the built app's request boundary. Gate #15 on that check and retain the explicit evidence limit on #13. If the owner requires complete HTTP evidence in #13, authorize a test-only built-app fixture and keep it out of production.

### 4. Important — The static and registry rules can miss an incorrectly protected operation

**Spec sections:** Proposed Solution §§3–4, Delta (unguarded entry points), E10–E12 and Risks.

The scanner accepts either wrapper and derives the registry obligation from calls already using `operatorAction`. A production Operator operation mistakenly assigned `memberAction` can pass both checks. Bare export names also do not prove the registered callable is the intended export. The directive rule specifies where `"use server"` may appear and leaves its mandatory presence implicit. The page rule checks calls syntactically, and the draft explicitly acknowledges that dead-code calls pass.

**Proposed correction:** Keep one source scan for file placement, required module directives and actual imported guard/wrapper bindings. In each Operator story, name the expected privileged entry points and their roles before coding. Match matrix actions by module plus export and import the actual callable in its test. Add failing cases for a missing directive, the wrong wrapper on a declared Operator action, and duplicate export names in distinct modules. Require guards before protected data access in pages and any layout that loads protected data. Keep that ordering in code review. Spell out and verify the CI command that discovers both suites after #11.

### 5. Important — The matrix can pass without demonstrating data isolation or mutation effects

**Spec sections:** Proposed Solution §4, Verification (AC2–AC4), Implementation Plan steps 5–6.

“No B IDs” accepts an empty list or a DTO that exposes B's counts or fields without IDs. A snapshot of target rows misses unexpected inserts and changes to related rows. A success result alone cannot distinguish a correct mutation from a no-op. The Operator registry shape also omits the Member echo fixture and assumes that every action has a cross-Organization target.

**Proposed correction:** Retain the owner-approved registry, and give each operation a small set of assertions for its own behavior. Require exact A-only read results with known rows and distinct B values. Require the expected successful mutation and inspect all affected tables for no change on refusal, including absent rows for creates and dependent rows for deletes. Use cross-Organization target cases only for actions with such inputs. Keep the Member echo and shared wrapper cases in the wrapper suite. Isolate fixture state per case and use ordinary test assertions unless a second consumer of the violation lists appears.

### 6. Important — Wrapper failure logging and form validation leave parts of the contract undefined

**Spec sections:** Q6–Q7, Proposed Solution §§1–2, E1–E2 and Verification.

The `no_profile` result discards the authenticated identity that Q6 calls for in the refusal log. The rest-argument rule silently accepts more than the two documented call shapes. The validation result defines field errors and leaves form-level errors unassigned. The verification table names expired sessions and role demotion, while end-of-session and profile unlinking need explicit wrapper-level regression cases.

**Proposed correction:** Share one non-redirecting session lookup with #11's guards. Carry `userId` in the internal `no_profile` result, omit it for `no_session`, and assert the exact log and public result for each. Define two typed call shapes, reject unsupported arity after authorization, and define how a root validation issue reaches the form. Add cases that end a session and unlink the profile between two calls and verify the next call returns `auth.unauthenticated` before parsing or writing.

### 7. Important — Transfer mutation effects need explicit downstream acceptance

**Spec sections:** Scope and exclusions, Proposed Solution §4, Implementation Plan follow-ups.

#13 has a synthetic rename fixture. Actual Transfer correction and deletion belong to [#19](https://github.com/warnapl/open-members/issues/19). Brief decision 3 says “a settled Transfer cannot be corrected, only deleted” and “An unsettled Transfer can be corrected or deleted.” #19 covers reopening Ewa's paid year and atomicity. Its settled-correction case describes the interface only, and the shared Transfer example in the brief involves multiple Members.

**Proposed correction:** In the #19 handoff, require the server to reject direct correction of a settled Transfer and stale corrections racing with Settlement or deletion. Check that successful edits and deletes of unsettled Transfers leave Member history and paid-through dates unchanged. Check that deleting a settled Transfer removes its Allocations atomically, recomputes each affected Member's history and paid-through date at the applicable year's Rate, and preserves unrelated Transfers and Allocations. Include a shared Transfer and a failed write. Repeat the refusal and unchanged-state checks for a Member and for a foreign target. The brief already settles the product rule for this MVP.

### 8. Important — The implementation plan leaves two sources of authorization rules out of sync

**Spec sections:** Decisions in play, Verification (M1–M2), and Implementation Plan steps 1, 6 and 7.

The current standards require runtime tags and importing action modules, and the current review checklist prescribes the old wrapper signature, public route exceptions and a redirect for anonymous actions. Step 1 updates the standards and adds a registry item to the checklist. Step 6 claims all four acceptance criteria, though M1–M2 run in step 7. The manual QA command uses root `npm run start`, while only the web workspace declares `start` in this checkout.

**Proposed correction:** Update both documents in step 1 for the upstream role and route conventions, the two auth exceptions, the static check, the wrapper signature, page redirects, typed action refusals and per-Organization lookup semantics. Distinguish static unit checks from database-backed tests. In step 6, use the matrix as the exit gate. In step 7, use `npm run start -w @open-members/web` after the build, then run M1–M2 to finish the page acceptance checks.

## Decisions and gates before implementation

1. **Direct-call evidence.** Approve staged AC2 across #13 and #15, or authorize the built-app fixture in #13. Staged acceptance keeps the domain fixture in the test suite and moves HTTP evidence to the first real consumer.
2. **Input contract.** Confirm that a client-supplied Organization selector is discarded, or explicitly choose a validation error for an unexpected selector. In both cases, a foreign resource ID and a missing resource ID have the same scoped lookup result.
3. **Implementation gate.** Record approval of the revised #13 spec and the merged #11 implementation revision. Q1–Q8 are recorded as owner decisions. The two items above arise from the draft's contradictory or deferred acceptance wording.

## Backward compatibility and verification

Across steps 1–7, schema and migrations, environment variables, existing page and HTTP routes, core exports, and local tooling contracts remain compatible. The #11 removal of the Better Auth HTTP route belongs to that upstream change. The wrapper adds error responses for its new consumers. Add a short compatibility section that records those additions, retains `auth.forbidden` for a Member in the configured Organization, and describes the unchanged #11 guard redirects and auth action exceptions.

The readiness gate fails on draft status (finding 1), unsettled acceptance and input contracts (2–3), incomplete acceptance oracles (4–6), and the phase exit-gate mismatch (8). The approved #11 spec provided the upstream design baseline, and the reviewed checkout provided the code baseline.

The report's relative links and the spec's Git blob were verified. `npm run check` and `npm run build` stopped before validation because the checkout lacks the Prettier and Next.js executables, respectively.
