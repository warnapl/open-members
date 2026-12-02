# Member panel: copy that does not assume a board

Supersedes: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md — sections: the wording of the note above the list and of the empty state (P4), wherever they are quoted
Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: the wording of the `/no-membership` notice

Status: **Approved, 2026-11-27.** The owner approved the spec as written on 2026-11-27, with the autonomous defaults Q1–Q6 below. Written unattended by `om-auto-write-spec`.
Implemented: [#76](https://github.com/warnapl/open-members/pull/76). Moved to `implemented/` on 2026-12-01.
Story: [#67](https://github.com/warnapl/open-members/issues/67) `member-panel/neutral-wording` · Epic [#6](https://github.com/warnapl/open-members/issues/6) · Depends on [#66](https://github.com/warnapl/open-members/issues/66) (spec on PR #72, not yet built)
Design authority: [product brief](../product-brief.md) (D39; D36, D37, D38; N01–N04) · [d39 record](../research/decisions/d39-copy-names-no-board.md)

## 📝 TLDR

Members will read copy that does not assume their Organization has a board (zarząd): the Transfer history and the `/no-membership` page will name no actor, for example „Przelew pojawi się tutaj po rozliczeniu” (D39). Today three Member-facing sentences say the board settles Transfers or tell people to contact the board, and English docs, comments, the web package description and test fixtures say "board" or use the surname „Zarząd”. Wording only: no data, route or permission changes. A new check keeps „zarząd” out of the app for good. „Panel zarządu” itself is #66's job; this story builds on it.

## Resolved assumptions (autonomous defaults)

| #   | Question                                                                                                  | Applied default                                                                                                                                                                                                                                                                         | Why                                                                                                                                                                                           | Confirm?   |
| --- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Q1  | One spec and PR, or split the Polish copy from the English docs and fixtures?                             | **One.** Polish copy, English docs, comments and fixtures ship together.                                                                                                                                                                                                                | Each part would work alone, but all carry one decision (D39) in about 15 small file edits. #66 settled the same question the same way (its Q1).                                               | reversible |
| Q2  | What replaces „przez zarząd” in the history's intro, which the issue gives no example for?                | „Tu widzisz rozliczone przelewy na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.”                                                                                                                                                            | Drops the actor and keeps the sentence's meaning and the second sentence unchanged, the same move as D39's example for the empty state.                                                       | reversible |
| Q3  | Does the ban on „zarząd” also cover words built on it, such as „zarządzać” (to manage) and „zarządzanie”? | **Yes.** The check rejects any text containing `zarząd` or `zarzad`, case-insensitive, in the app and its tests.                                                                                                                                                                        | The issue says „in any form”; the locative „zarządzie” and the verb „zarządzi” share a stem, so a precise rule is fragile. No such word is in the app today. Loosening it later is one regex. | reversible |
| Q4  | ADRs are decision records. Should their wording change?                                                   | **Yes, the word only.** ADR-0002 and ADR-0003 say "Operators" for "the board"; the decisions, dates and status stay. No new ADR.                                                                                                                                                        | The issue names both ADRs. The change is terminology (D39), not a new architecture decision.                                                                                                  | reversible |
| Q5  | Do dated specs, research notes, interviews and discovery prototypes under `.ai/` change too?              | **No.** They are records of what was decided or said then (the interview quotes a Member's words; the prototypes are dated references, D36). The two prior specs whose copy this story replaces get the one-line `Superseded by` note; the capability file changes in the archive step. | Rewriting history loses evidence. D39 targets what Members and contributors read today: the app, `docs/`, `SDLC.md`, comments and the package description.                                    | reversible |
| Q6  | What if #67 is built before #66 merges, while „Panel zarządu” is still in the app?                        | **Build after #66.** The issue's `Depends on: #66` holds; the new check would fail on „Panel zarządu” until #66's rename lands.                                                                                                                                                         | The check is the guarantee that no page says „zarząd”; exempting #66's label would weaken it. Waiting costs nothing, as #66's spec is already on PR #72.                                      | reversible |

## 📝 Problem Statement

Not every Organization has a board, and since D37 an Operator may be an external accountant outside the membership. Copy that says the board settles Transfers, or tells people to contact the board, is wrong for those Organizations (D39). The cost D39 accepts: Members are not told who settles their Transfers or whom to ask.

**What happens today** (code at `589b8f1e`; it matches the prior specs this story touches):

| Where                                                                  | Text today                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/features/member-payments/components/payment-history.tsx` | Intro: „Tu widzisz przelewy rozliczone **przez zarząd** na Twoje składki. …”                                                                                                                                                                |
| same                                                                   | Empty state: „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj, **gdy zarząd go rozliczy**.”                                                                                                                                     |
| same, doc comment                                                      | "the Transfers **the board** settled for the Member"                                                                                                                                                                                        |
| `apps/web/src/features/auth/components/no-membership-notice.tsx`       | „Twoje konto nie jest przypisane do tej organizacji. **Skontaktuj się z zarządem**.”                                                                                                                                                        |
| `apps/web/src/server/auth.ts:16`                                       | "Accounts are created by **the board** or the demo seed"                                                                                                                                                                                    |
| `apps/web/package.json`                                                | "member panel and **board panel**"                                                                                                                                                                                                          |
| `SDLC.md:153`                                                          | "the member and **board** panels"                                                                                                                                                                                                           |
| `docs/hosting-options.md:34,36`                                        | "the first **board** account", "**the board** can generate password-reset links"                                                                                                                                                            |
| `docs/adr/0002-core-boundary.md:31`                                    | "**The board** can edit the proposal."                                                                                                                                                                                                      |
| `docs/adr/0003-open-core-licensing-and-cla.md:23`                      | "Basic **board** views, such as who has paid, stay open."                                                                                                                                                                                   |
| Tests                                                                  | The three Polish sentences in `payment-history.test.tsx`, `e2e/member-sees-history.spec.ts` and `tests/integration/no-membership.int.test.ts`; the surname „Zarząd” in `list-members`, `member-card` and `member-details` integration tests |

„Panel zarządu” is renamed „Zaplecze” by #66 and is not in this list: `src/features/auth/panel-nav.ts:19` and `panel-nav.test.ts:18`, the Operator home's heading and metadata title (`src/app/(operator)/operator/page.tsx:8,23`), the `/` placeholder (`src/app/page.tsx:12`) and `e2e/member-signs-in.spec.ts:44,53,55`. Step 4's check confirms #66 removed them all. `packages/`, the Prisma schema and the demo seed contain no „zarząd”.

## 📝 Proposed Solution

1. **Member-facing Polish copy** (D39, Q2):
   - History intro → „Tu widzisz rozliczone przelewy na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.”
   - History empty state → „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj po rozliczeniu.” (D39's example)
   - `/no-membership` → „Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.” (D39's example)
2. **English prose says Operator(s).** `payment-history.tsx` doc comment ("the Transfers an Operator settled"), `server/auth.ts` comment ("created by an Operator or the demo seed"), `apps/web/package.json` description ("Member panel and Operator panel"), `SDLC.md` ("the Member and Operator panels"), `docs/hosting-options.md` ("the first Operator account", "an Operator can generate password-reset links"), ADR-0002 ("An Operator can edit the proposal"), ADR-0003 ("Basic Operator views") (Q4).
3. **Fixtures.** The surname „Zarząd” becomes „Wiśniewska” in the three integration tests. It must sort after the builder's default „Member” and after „Próbna” and „Testowy”, so `list-members`' `rows[0]` and any name order the tests rely on stay the same.
4. **A check that keeps it out** (Q3). A unit test, `apps/web/src/app/no-board-wording.test.ts`, resolves the repository root from the test file and runs `git ls-files -z -- apps/web` with that root as its working directory. A Git error or an empty result fails the check. The test reads the listed text files relative to the same root, excluding generated directories and binary assets. It normalizes each line to NFC (so a decomposed „ą” is caught) and reports the file and line of any match of `/zarz[aą]d/i`. The regex literal does not match its own text because „zarz” is followed by „[”. Build scanner test inputs with a Unicode escape such as `"zarz\u0105d"` so the test source does not contain the prohibited stem.

**Alternatives considered.**

- _Name another actor_ („gdy skarbnik go rozliczy”, „Skontaktuj się z operatorem”). Rejected by D39: no single role fits every Organization, and „operator” is not a word Members know.
- _An Organization setting for a contact name_. D39's revisit trigger, not this story; it needs a schema change and a settings screen (out of scope: wording only).
- _A grep in CI instead of a test_. A test runs in `npm run check` locally and in CI with no new script, and names the file.

**Research** (general knowledge, not re-checked against current product versions). Membership tools that serve many kinds of clubs, such as CiviCRM, tend to word member-facing notices passively or point to "your organization", and leave a named contact to a configurable setting. That matches D39 now and its revisit path later; nothing else is worth borrowing for a copy change.

## 📝 Delta

### Capability: member-panel

#### ADDED Requirement: Transfer history names no actor

The system SHALL explain the Transfer history without naming who settles Transfers.

##### Scenario: Member opens the history

- WHEN a Member opens „Historia wpłat”
- THEN the note above the list reads „Tu widzisz rozliczone przelewy na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.”

Frozen by: `apps/web/src/features/member-payments/components/payment-history.test.tsx` (it pins today's note, which no capability requirement records yet)

#### MODIFIED Requirement: Only settled Transfers are in the history

The system SHALL keep a Transfer out of every Member's history until its Settlement is saved, and show it on the next load after.

##### Scenario: Unsettled Transfer

- WHEN a Transfer has been added and not settled
- THEN it appears in no Member's history

##### Scenario: Settlement saved

- WHEN an Operator saves a Settlement with an Allocation to Ewa
- THEN Ewa's history shows that Transfer the next time `/me/payments` loads

##### Scenario: Settled Transfer deleted

- WHEN an Operator deletes a settled Transfer
- THEN it appears in no Member's history the next time `/me/payments` loads

##### Scenario: No settled Transfer

- WHEN a Member has no Allocation
- THEN the page shows „Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj po rozliczeniu.”

Frozen by: `apps/web/src/features/member-payments/components/payment-history.test.tsx` and `apps/web/e2e/member-sees-history.spec.ts`

### Capability: access

#### MODIFIED Requirement: Account without membership

The system SHALL show no panel data to an account that has no member profile in the configured Organization, and SHALL tell it to contact its organization without naming a board.

##### Scenario: Account without a profile

- WHEN such an account signs in or opens `/me`
- THEN it lands on `/no-membership`, which shows „Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.” and offers only sign-out

Frozen by: `apps/web/tests/integration/no-membership.int.test.ts`

### Capability: wording

#### ADDED Requirement: The app's own copy names no board

The app's own copy (every string in its source, seed and tests) SHALL contain no „zarząd” in any form, and the test suite SHALL fail when it does. User data, such as Member names, Organization names and Transfer titles from a bank export, is not copy and may contain the word.

##### Scenario: Contributor adds copy naming the board

- WHEN a tracked file under `apps/web`, outside `node_modules` and `.next`, contains „zarząd”, „Zarządu” or „zarzadem”
- THEN `npm run check` fails and names the file and line

## 📝 Architecture

`apps/web` and docs only. `packages/core`, the schema, routes, guards and Server Actions are untouched. The changed components are presentational (`PaymentHistory`, `NoMembershipNotice`); their consumers, `/me/payments` and `/no-membership`, change no code. The later Operator-without-membership story (#69, D37 and D41) sends such Operators to `/backoffice` when they open `/me`. The notice still serves accounts with neither role.

## 📝 Edge Cases & Failure Scenarios

| #   | Case                                                                                                   | What happens                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | A Member wants to know who settles their Transfers or whom to ask                                      | The app no longer says. D39 accepts this; an Organization contact setting is its revisit path.                                                                                       |
| E2  | #66 has not merged when this is built                                                                  | `no-board-wording.test.ts` fails on „Panel zarządu”. Build after #66 (Q6).                                                                                                           |
| E3  | A later story wants „Zarządzaj …” (Manage …) as a button label, or a test asserting the word's absence | The check fails (Q3). The author rewords („Edytuj”, „Ustawienia”), writes the word in a test with an escape (`"zarz\u0105d"`), or narrows the regex in the same PR, with the reason. |
| E6  | User data contains the word, such as a Transfer titled „Składka – zarząd”                              | Shown as entered. It is data, not copy; the requirement covers the app's own strings only.                                                                                           |
| E4  | Discovery prototypes, interviews and dated specs under `.ai/` say „zarząd”                             | Unchanged by design (Q5); they are not pages of the app and the check does not scan `.ai/`.                                                                                          |
| E5  | The new fixture surname changes a name-ordered assertion                                               | „Wiśniewska” sorts after every other surname those tests use, as „Zarząd” did; the integration suite confirms it.                                                                    |

## 📝 Risks & Impact Review

- **No contract changes.** Copy is not a protected surface in BACKWARD_COMPATIBILITY.md; no URL, schema, action or role value changes. Rollback is a revert.
- **Merge order with PR #72.** #66's spec PR also adds `Superseded by` lines below the H1 of the transfer-history and access-sign-in specs. Whichever merges second resolves a one-line conflict by keeping both lines.
- **Accepted cost.** Members lose the hint of whom to ask (D39). Product direction, owned by the product owner; no repository rule is at stake.

## 📝 Decisions in play

| Id      | How this spec uses it                                                                      | Owner                           |
| ------- | ------------------------------------------------------------------------------------------ | ------------------------------- |
| D39     | The whole story: Member-facing sentences name no actor; English docs say Operator.         | Damian Tarnacki (product owner) |
| D38     | „Panel zarządu” → „Zaplecze” is #66's; this story depends on it (Q6).                      | Damian Tarnacki                 |
| D37     | Why an Operator may not be on a board; the copy also suits an Operator without membership. | Damian Tarnacki                 |
| D36     | Discovery prototypes stay as dated references (Q5).                                        | Damian Tarnacki                 |
| N01–N04 | Untouched: no SaaS, register, period or gateway work.                                      | Damian Tarnacki                 |

## 📋 Phasing

One phase. Each change is a few lines, and the check in step 4 only passes once all of them are in.

## 📋 Implementation Plan

Phase 1: copy that names no board. Start on `main` after #66 merges.

1. **Characterize.** On the unchanged code, run the tests named in `Frozen by:` (`payment-history.test.tsx`, `no-membership.int.test.ts`, `e2e/member-sees-history.spec.ts`) and confirm they pass. They already pin today's sentences, so nothing new is committed in this step.
2. **Polish copy.** Change the three sentences in `payment-history.tsx` and `no-membership-notice.tsx`, and update the same tests to the new text. Test: `npm run check`, `npm run test:integration` pass.
3. **English prose and fixtures.** Update the comments, `package.json` description, `SDLC.md`, `docs/hosting-options.md`, ADR-0002 and ADR-0003 (Proposed Solution 2), and the fixture surname (3). Test: `npm run check` and `npm run test:integration` pass; `git grep -nwi board -- apps docs SDLC.md README.md BACKWARD_COMPATIBILITY.md CODE_REVIEW.md` finds nothing.
4. **The check.** Add `apps/web/src/app/no-board-wording.test.ts` (Proposed Solution 4). Verify that the real checkout produces a nonempty file list. Check that the scanner reports the expected path and line for uppercase, ASCII and decomposed forms of the prohibited stem, using escaped input. Verify discovery end to end with a staged scratch file under `apps/web/src`, then unstage and remove it.
5. **E2E.** `npm run build` and `npm run test:e2e` pass with the new empty-state text in `member-sees-history.spec.ts`.
6. **Archive the Delta** into `.ai/specs/capabilities/member-panel.md`, `access.md` and a new `wording.md`, with `Source: .ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md` on each touched requirement.

The PR title is `feat(web): word member copy without naming a board`; its body says `Closes #67`.
