# Pre-implementation review of Member panel Details

**Readiness: no-go.** The spec is still a draft and issue #11's sign-in implementation is absent from the reviewed checkout. Revise the verification plan and resolve the contradictory approval record before implementation.

- Reviewed spec: [Member panel Details](../specs/implemented/2026-11-23-member-panel-details.md), revision 1, on 2026-11-24.
- Spec commit and checkout HEAD: `fa32ecf4dbbd953d4a29cabf3a4f2183ebca13c2` on `draft-issue-14-spec`. Spec blob: `e9fdfd69bb673f302041cfa6dc4a0ff67ee60769`. The spec matched the committed file.
- Compared with the [product brief](../specs/product-brief.md), [story #14](https://github.com/warnapl/open-members/issues/14), the approved [sign-in spec revision 2](../specs/implemented/2026-11-23-access-sign-in.md), the related [Operator access spec](../specs/implemented/2026-11-23-access-operator-only.md), and the code at HEAD.

## What blocks implementation

1. **Owner decision.** Approve the revised Details spec and record the approved revision and date consistently. Q1–Q4 are recorded as answered. The header still says “Draft for owner approval,” while “Decisions in play” says “Owner approval” was given for revision 1. Issue #14 provides no independent approval record. The optional correction hint can stay deferred. There is no other identified product decision needed for the read-only slice. [Spec status](../specs/implemented/2026-11-23-member-panel-details.md#member-panel-a-member-sees-their-own-details-read-only)
2. **Upstream prerequisite.** Merge #11's implementation and record its merge SHA. Verify the page guard, Organization and member profile, shared navigation, test harness, and removal of the auth catch-all. If the shared test setup is incomplete, assign the missing pieces explicitly to #11 or to a named step before Details tests run. The merged sign-in spec is design evidence. [Issue #11](https://github.com/warnapl/open-members/issues/11), [Dependencies](../specs/implemented/2026-11-23-member-panel-details.md#-dependencies)

## Findings and proposed corrections

### 1. The approval record contradicts itself · Critical

**Sections** — Status and Decisions in play. The opener marks revision 1 as draft, while the decisions section presents it as owner-approved. Answers on a skeleton do not approve the finished revision. Engineering standard 7 and brief decision 10 require an approved story spec.

**Correction** — Label approval as pending throughout the draft. After the corrections below, record the owner's approval against the exact revised document. [Spec status](../specs/implemented/2026-11-23-member-panel-details.md), [Decisions in play](../specs/implemented/2026-11-23-member-panel-details.md#-decisions-in-play), [Engineering standards](../specs/engineering-standards.md#principles)

### 2. The closed auth route is missing from the named prerequisite checklist · Critical

**Sections** — Dependencies, Proposed Solution, Edge Cases E13, and Implementation Plan step 1. The dependency narrative mentions the existing catch-all, but the explicit list of interfaces to verify omits its removal and the form-only auth boundary. Current code exports Better Auth GET and POST and disables public sign-up. Details depends on #11 closing that HTTP surface for its direct-call and read-only guarantees. Proposed Solution also uses past tense for the pending removal.

**Correction** — Add closure of `/api/auth/*` to step 1's explicit gates. Require the #11 closure test and built-app evidence that the existing account update, email change and account deletion paths are unavailable with a valid session. Reuse #11's coverage where it exercises the same boundary. Keep sign-out as the shared session action. [Spec Dependencies](../specs/implemented/2026-11-23-member-panel-details.md#-dependencies), [Current auth handler](../../apps/web/src/app/api/auth/%5B...all%5D/route.ts#L4), [Current auth configuration](../../apps/web/src/server/auth.ts#L14), [Sign-in Delta](../specs/implemented/2026-11-23-access-sign-in.md#-delta)

### 3. The privacy test never inspects a response carrying private data · Critical

**Sections** — Data Model, E10–E11, Verification M5, and Risks & Impact Review. M5 records cache headers for an anonymous response. That cannot prove the headers or isolation of the personalized response. The “only in this page's HTML” claim omits the React Server Component payload used on client navigation. “Any reload or navigation” also overpromises a fresh guard evaluation when the browser restores a previously rendered page.

**Correction** — Require built-app evidence for personalized HTML and client-navigation payloads. Load the same route as Ewa, Kuba, and an anonymous caller in separate authenticated or anonymous sessions. Assert that each payload exposes only the expected fields for its caller and that responses carrying member data cannot be reused by a shared cache. Record actual cache headers. Check sign-out, server reload, and same-browser sign-in as a different synthetic Member. Document any previously rendered history view separately from new server requests. The guard must run on every server render that reads details. [Spec Verification plan](../specs/implemented/2026-11-23-member-panel-details.md#-verification-plan), [Cache configuration](../../apps/web/next.config.ts#L10), [Next.js CDN caching](https://nextjs.org/docs/app/guides/cdn-caching), [Next.js prefetching](https://nextjs.org/docs/app/guides/prefetching)

### 4. The rendered authorization matrix has missing acceptance cases · Important

**Sections** — Role and ownership matrix, Delta, E5, and Verification. The integration fixture tests a different account in Organization B and fabricated mismatched contexts. E5 requires a single account with different names on its profiles in two Organizations. A generic guard test and a page-level check with an unlinked account also leave the other-Organization-only case unverified at the rendered Details boundary.

**Correction** — Add a dual-profile fixture with one login email and different names in each Organization. Assert that real session-to-DTO resolution yields the configured Organization's names. For a caller whose profile exists only elsewhere, assert that the built page goes to `/no-membership` and sends no profile fields in the response. Keep the existing mismatched-context assertions as focused tests of the query filters. [Ownership matrix](../specs/implemented/2026-11-23-member-panel-details.md#-role-and-ownership-matrix), [Edge cases](../specs/implemented/2026-11-23-member-panel-details.md#-edge-cases--failure-scenarios), [Engineering ownership rules](../specs/engineering-standards.md#server-side-role-and-ownership-checks)

### 5. Record changes and removals have an incomplete read contract · Important

**Sections** — Data Model, E3, E11, and Verification. The spec defines unlinking during a request and tests the query's null return. It leaves profile deletion and reassignment implicit, and the test stops before the route renders its failure state. It also leaves the distinction between a fresh source read and already rendered data implicit.

**Correction** — State that Details reads the current `MemberProfile.firstName` and `lastName` and the linked login account's `User.email` on a fresh authorized server request. It writes no contact, membership, or dues data. Under #11, removal and contact editing are outside the MVP, and a linked profile blocks account deletion at the database. If a fixture or administrator unlinks, deletes, or relinks the profile between the guard and query, the in-flight lookup yields generic not-found with no fields. A subsequent fresh request evaluates the account's current membership, sending an account without a replacement profile in the configured Organization to `/no-membership`. Add route-level evidence for the no-data outcome and cover reassignment in the scoped query test. [Spec E3](../specs/implemented/2026-11-23-member-panel-details.md#-edge-cases--failure-scenarios), [Sign-in data model](../specs/implemented/2026-11-23-access-sign-in.md#-data-model), [Brief non-goals](../specs/product-brief.md#out-of-scope-for-the-mvp)

### 6. The static checks are broader than the story and weaker than the promised behavior · Important

**Sections** — Verification plan, Risks & Impact Review, and Implementation Plan step 4. The proposed scan bans all dynamic segments, route handlers and Server Actions under `app/(member)/`, while the risk section says the check only guards Details. Local syntax also cannot prove that a guard precedes the read, that an imported component never renders an edit control, or that the navigation sign-out form is the only form.

**Correction** — Keep a narrow Details check if it adds value, reuse #13 for repository-wide guard and action enforcement if available, and state any proposed shared policy as a separate standards change. Verify the real Details page's read-only main content and sole shared sign-out form, the route with an unrelated ID supplied, and the unmatched child path against the built app. Record AC3's direct-call evidence as the absence of a Details endpoint or action and the inherited closure of auth mutations. [Spec Verification plan](../specs/implemented/2026-11-23-member-panel-details.md#-verification-plan), [Operator access enforcement design](../specs/implemented/2026-11-23-access-operator-only.md#-proposed-solution)

### 7. The production QA script is not runnable as written · Important

**Sections** — Verification M1–M6 and Implementation Plan steps 7–8. The root package has no `start` script. M2 checks the Operator's navigation, while the Member's separate visibility and return journey are only partly exercised. The optional Playwright row says it replaces M1–M3, but its one Member journey cannot replace M2. M5 also treats the 200 streaming form as the entire denial contract.

**Correction** — Use the web workspace start command `npm run start -w @open-members/web` after the root build, or use the CI standalone launch path with the required static assets. Exercise Member and Operator navigation separately, including the Operator link's absence for the Member and the return-home link. Replace a manual step only if Playwright covers that step's full outcome. Assert the redirect destination and absence of profile fields independently of the framework's wire format. Record the status, accepting a streamed 200 with the documented redirect or a redirect sent before streaming begins. Retain the agreed 404 for the unmatched child path. [Spec Verification plan](../specs/implemented/2026-11-23-member-panel-details.md#-verification-plan), [Root scripts](../../package.json#L13), [Web start script](../../apps/web/package.json#L11), [CI standalone launch](../../.github/workflows/ci.yml#L117), [Next.js redirect](https://nextjs.org/docs/app/api-reference/functions/redirect)

### 8. The UI error and loading states need one reference · Important

**Sections** — UI/UX and Edge Cases E12. Proposed Solution puts the heading in the shell, while UI/UX also puts it in the fallback. E12 promises a generic error and a specific logging behavior without a reference or a check. The design does not require a separate error system.

**Correction** — Reference the #11 Member-panel shell and navigation as the planned UI baseline, confirmed at dependency sign-off. Keep one heading outside the streamed section and put only the loading message in the fallback. Define the generic error state and the no-personal-data requirement for this route's response and logs. Verify those outcomes on a controlled database failure. Keep the description list for successful data and the generic not-found UI for a missing authorized row. [Details UI/UX](../specs/implemented/2026-11-23-member-panel-details.md#-uiux), [Sign-in UI/UX](../specs/implemented/2026-11-23-access-sign-in.md#-uiux), [SDLC design stage](../../SDLC.md#ticket-lifecycle)

### 9. The exclusions assign another Member's details to the wrong story · Nice-to-have

**Section** — Scope and exclusions. #22 asks for the Organization's members list with fully paid dues years. Its acceptance criteria give no entitlement to view another Member's email or open a contact Details view. The brief says the Operator can do everything a Member can do “for themselves,” plus use the Operator panel.

**Correction** — State that viewing another person's contact details is outside #14. Refer to #22 only for the Operator's member list and paid years. [Spec exclusions](../specs/implemented/2026-11-23-member-panel-details.md#-scope-and-exclusions), [Story #22](https://github.com/warnapl/open-members/issues/22), [Brief MVP users](../specs/product-brief.md#problem-and-audiences)

### 10. The additive route needs a compatibility note · Warning

**Sections** — Dependencies, Risks & Impact Review, and Phasing. “No public contract changes” obscures the new bookmarkable route and the distinction between adding Details and #11 removing an existing HTTP route.

**Correction** — Document `GET /me/details` as an additive page contract with the ownership and missing-profile behaviors alongside it. The #14 rollback removes this new page and its navigation entries by revert, with no data migration. Track the auth endpoint removal under #11's own compatibility review. [Spec Risks & Impact Review](../specs/implemented/2026-11-23-member-panel-details.md#-risks--impact-review), [Protected HTTP routes](../../BACKWARD_COMPATIBILITY.md#3-http-endpoints)

## Readiness gate

- **R1 — Fails.** Draft approval status conflicts with the decisions section. See finding 1.
- **R2 — Passes for product questions.** The recorded Q1–Q4 cover route, refusal semantics, navigation and test layers. Overall owner approval remains pending.
- **R3 — Fails.** The authenticated cache assertion has no working oracle and the manual/Playwright substitution drops coverage. See findings 3, 4, 6 and 7.
- **R4 — Fails.** The persisted-data failure and streaming UI contracts need the corrections in findings 3, 5, 7 and 8. The read response can be consolidated from Proposed Solution, the ownership matrix and Delta.
- **R5 — Fails.** The phase names its prerequisite, but must verify the upstream auth closure and give a runnable QA command. See findings 2 and 7.
- **R6 — Passes as a baseline inventory.** Checkout has the auth catch-all, Better Auth models, and Cache Components enabled. `MemberProfile`, `requireMember()`, `/me`, and shared panel navigation remain upstream.

## Backward compatibility

- **Database schema and migrations** — Phase 1 step 2 adds a scoped read of upstream models. No schema, migration, backfill or data rewrite.
- **Environment variables** — Phase 1 adds no environment or configuration change.
- **HTTP endpoints** — Phase 1 step 4 adds `/me/details`. Step 5 links to it and to the existing upstream `/me`. Neither moves an existing URL. `/healthz` stays outside the change. #11 owns the prerequisite auth route removal. See finding 10.
- **Core public exports** — Phase 1 leaves core untouched.
- **Error codes** — Phase 1 reuses guarded redirects and framework failure views. It adds no public error code.
- **Local development and self-hosting tooling** — The phase uses existing scripts and the existing standalone output. QA invocation needs correction as in finding 7.

## Risk and remediation

- **High — Privacy across the response boundary.** Correct the authenticated HTML, client-navigation and session-switch acceptance checks before approval. Keep the current `organizationId` + `memberId` + `userId` query design.
- **High — Auth dependency.** Verify #11's implementation and its closed HTTP surface before touching Details code. Retain the spec's re-approval gate when a required interface or behavior changes.
- **Medium — Verification maintenance.** Keep feature checks focused on observable Details behavior and reuse upstream coverage. Confirm precise test harness commands once #11 lands.
- **Low — Compatibility.** Add the short additive-route and rollback note before re-approval.

## Audit limits

This was a document and code inspection of the named checkout and the linked GitHub stories. The worktree has no installed Next.js docs or local dependencies. Framework expectations were checked against first-party documentation. `npm run check` stopped at the missing Prettier executable, and `npm run build` stopped at the missing Next.js executable. Production behavior and test cases for Details remain unexecuted because Details and its #11 dependency are absent. The repository's compatibility and review documents were available. No spec template or design contract was present in this checkout, so the pre-implementation skill's built-in section checklist was used. No application code, spec text, or tracker state was edited.
