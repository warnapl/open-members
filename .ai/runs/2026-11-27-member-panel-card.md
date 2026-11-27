# Execution plan: the member card on the Member panel home (member card, PR 2)

Source doc: .ai/specs/2026-11-26-member-panel-card.md
Issue: #21 (story), closed by this PR
Engine: om-auto-create-pr (steps: 6, --loop: no)
Previous run: .ai/runs/2026-11-26-member-panel-card.md (PR 1, #55, merged)

## Goal

Show the signed-in Member's card on `/me`: the membership number as `#0042`, first and last name, and „Składka opłacona do” from the core's `duesLedger(...).paidThrough`, or „brak opłaconej składki”. Give Ola a seeded settled Transfer so a demo card shows a date, add the "member sees card" E2E journey, and archive the Delta. This is the spec's PR 2 (Phases 2–3, steps 4–9).

## Readiness

- The #17 spec's PR 2 merged (#54): `allocations`, `dues_rates`, `member_profiles.dues_start_date`, `rateSchedule`, `duesLedger` and `settleTransfer` exist.
- #22 (members list) is not built: no `loadMemberDues`. Per the members-list spec's Dependencies, whichever of #21 PR 2 and #22 merges second extracts the loader, so `getOwnCard` reads the profile, Allocations and Rates itself here, as the #21 spec describes.
- #18 (history) is not built: this PR moves the surface helpers and `formatCalendarDate`.

## Scope

- `src/features/members/membership-number.ts` (`formatMembershipNumber`), with the settle picker's label („Nowak Ewa (#0001)”) moved onto it.
- `src/features/member-card/queries.ts` (`getOwnCard`), `components/member-card.tsx`, `surface.test.ts`, `member-card.test.tsx`; `tests/integration/member-card.int.test.ts`.
- `formatCalendarDate` moved to `src/features/dates/format.ts` (transfers import it there).
- The shared AST helpers moved from the Details surface test to `src/test-support/source-surface.ts`.
- `/me` page change.
- Ola's demo Settlement in `prisma/demo-seed.ts`; `seed.int.test.ts` extended.
- `e2e/member-sees-card.spec.ts`.
- Delta archived into `.ai/specs/capabilities/member-panel.md`.

## Non-goals

From the spec's Out of scope:

- arrears status, partly paid year or amount still due on the card (Q3);
- the Transfer history (#18), the members list and `loadMemberDues` (#22), demo setup instructions (#25);
- the Organization's name or logo, a printable card, a QR code (N04);
- other E2E journeys, `e2e/member-sees-details.spec.ts`;
- making `e2e` a required check.

## Implementation Plan

### Phase 2: The card

1. Add `formatMembershipNumber` with `membership-number.test.ts`, and switch the settle picker's `memberLabel` to it. **Exit:** `npm run check`.
2. Add `getOwnCard` and `member-card.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.
3. Move `formatCalendarDate` to `src/features/dates/format.ts`; add `MemberCard`, the `/me` page change, `member-card.test.tsx` and the card's surface test, with the surface helpers moved to `src/test-support/source-surface.ts`. **Exit:** `npm run check`, `npm run build`.
4. Add Ola's demo Settlement to the seed and extend `seed.int.test.ts`. **Exit:** `npm run test:integration`.
5. Add `e2e/member-sees-card.spec.ts`. **Exit:** `npm run build && npm run test:e2e`.

### Phase 3: Archive and QA

6. Archive the Delta into `.ai/specs/capabilities/member-panel.md`; run `npm run check`, `npm run build`, `npm run test:integration`, `npm run test:e2e`; M1–M4 with screenshots and the tested SHA in the PR. **Exit:** all green.

## Risks

- **Data scoping (risk-high).** The first Member-facing view of dues. The query takes only `ctx` and filters by Organization, Member and account; the integration test includes a same-numbered Member in another Organization and another Member's Allocations.
- **Seed imports the core.** `prisma/demo-seed.ts` runs through jiti outside Next.js; `@open-members/core` exports TypeScript source, which jiti transpiles. The seed integration test and the E2E setup both run the seed, so a resolution failure shows at once.
- **E2E order.** `settle-transfer.spec.ts` never saves a Settlement, so Ewa stays unpaid for the card journey.

## Progress

PR: #60

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 2: The card

- [x] 2.1 Add formatMembershipNumber and move the picker label onto it — 192912c6
- [x] 2.2 Add getOwnCard and its integration test — 811d5711
- [x] 2.3 Add the MemberCard component, the /me page and the surface test — 29383d93
- [x] 2.4 Add Ola's demo Settlement to the seed — af375482
- [x] 2.5 Add the member-sees-card E2E journey — 9d3f8078

### Phase 3: Archive and QA

- [x] 3.1 Archive the Delta and run the full checks and manual QA — f9522c0b

Manual QA M1–M4 passed on f9522c0b (built standalone server, demo seed, screenshots on the PR).

Merge of main (#59, settlement conflicts in the picker label): b816d1fd

Review fix (`om-auto-review-pr`, one nit): edb81d85

CI fix (E2E hydration race in `settle-transfer.spec.ts`): f2416dad
