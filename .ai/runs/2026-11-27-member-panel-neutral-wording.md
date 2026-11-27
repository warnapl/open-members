# Execution plan: Member copy that does not name a board (#67)

Source doc: .ai/specs/2026-11-27-member-panel-neutral-wording.md
Issue: #67 (story), closed by this PR
Spec PR: #74 (merged, design-only)
Engine: om-auto-create-pr (steps: 7, --loop: no)
Claim-Run: oacp-67-1795794403-2115024437

## Goal

Members read copy that does not assume their Organization has a board (D39): the Transfer history and `/no-membership` name no actor, English docs say Operator, and a unit test keeps „zarząd” out of `apps/web` for good.

## Scope

- Polish copy: the history intro and empty state in `payment-history.tsx`, the `/no-membership` notice in `no-membership-notice.tsx`, and the tests that pin them (`payment-history.test.tsx`, `e2e/member-sees-history.spec.ts`, `tests/integration/no-membership.int.test.ts`).
- English prose: the `payment-history.tsx` doc comment, the `server/auth.ts` comment, the `apps/web/package.json` description, `SDLC.md`, `docs/hosting-options.md`, ADR-0002 and ADR-0003 (word only, Q4).
- Fixtures: surname „Zarząd” → „Wiśniewska” in `list-members`, `member-card` and `member-details` integration tests.
- New check: `apps/web/src/app/no-board-wording.test.ts`.
- Spec status line set to approved (owner approved in chat on 2026-11-27); Delta archived into `capabilities/member-panel.md`, `access.md` and a new `wording.md`.

## Non-goals

- Dated specs, research, interviews and discovery prototypes under `.ai/` (Q5).
- Any data, route, permission or schema change; an Organization contact setting (D39's revisit path).
- `.ai/` and `packages/` are not scanned by the new check (spec scope: tracked files under `apps/web`).

## Implementation Plan

### Phase 1: copy that names no board

1. Characterize: run the Frozen-by tests (`payment-history.test.tsx`, `no-membership.int.test.ts`, `e2e/member-sees-history.spec.ts`) on the unchanged code. They already pin today's sentences, so nothing is committed.
2. Polish copy: the three sentences and their tests. **Exit:** `npm run check`, `npm run test:integration`.
3. English prose and fixtures, plus the spec's Status line. **Exit:** `npm run check`, `npm run test:integration`; `git grep -nwi board -- apps docs SDLC.md README.md BACKWARD_COMPATIBILITY.md CODE_REVIEW.md` finds nothing.
4. The check: `no-board-wording.test.ts`. **Exit:** nonempty file list on the real checkout; scanner reports path and line for uppercase, ASCII and decomposed forms (escaped input); a staged scratch file under `apps/web/src` fails it, then is unstaged and removed.
5. E2E. **Exit:** `npm run build`, `npm run test:e2e`.
6. Archive the Delta into `capabilities/member-panel.md`, `access.md` and new `wording.md`. **Exit:** `npm run format:check`.
7. Full validation gate (`validation.commands`).

## Risks

- **`git grep` on Windows misses non-ASCII patterns** (observed: `git grep -i "zarząd"` returned nothing while ripgrep found 11 lines). The new test reads files with Node and applies the regex itself, so it does not depend on git's pattern matching; `git ls-files` only lists paths.
- **Fixture order.** „Wiśniewska” must sort where „Zarząd” did; the integration suite confirms it.

## Progress

PR: #76

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: copy that names no board

- [x] 1.1 Characterize the frozen tests on unchanged code — no commit (payment-history 8, no-membership 4 green on f9e8eb99; E2E green on main CI)
- [x] 1.2 Polish copy — 695d6e4b
- [x] 1.3 English prose, fixtures and spec status — ad5e3fab
- [x] 1.4 The no-board wording check — ba5466ef, 1b9b0bc0
- [x] 1.5 E2E — no commit (13 E2E tests green on 1b9b0bc0)
- [x] 1.6 Archive the Delta — e5711bf7
- [x] 1.7 Full validation gate — no commit (format, lint, typecheck, 979 unit, build, 568 integration green on e5711bf7)
- [x] Review: automated review APPROVED with one nit (no change), UI screenshots posted — no commit
