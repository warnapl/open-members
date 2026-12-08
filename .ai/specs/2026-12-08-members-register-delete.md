# An Operator deletes a Member added by mistake

Extends: .ai/specs/2026-12-08-members-register-add-edit.md

Status: **Approved, 2026-12-08.** The owner answered Q1–Q3 on 2026-12-08, the review findings were applied, and the owner approved the spec in chat („approve and open PR”). The same day it was aligned with the merged #127 spec (add and edit, with the profile `version` and the number counter) and the #133 spec (named actions). Issue #128 (story `members-register/delete`, epic #121). Depends on #127, its task #135 and #133.

Issues: #128

## 📝 TLDR

Proposed: an Operator who added a Member by mistake (a duplicate, the wrong person, a number taken by error) can delete that Member in the Backoffice, from the Member's edit page or from their row in the members list, as long as nothing has been settled for them (D61). Today Members come only from the demo seed and none can be removed; once #127 lets Operators type Members in, a mistaken entry would otherwise stay in the members list and the Member picker for good, holding a membership number and an email the right record needs. Deleting removes only the member profile: a sign-in account and an Operator role stay (D61, D37). A Member with anything settled is refused on the confirmation page with the reason.

## 📝 Resolved decisions (owner, 2026-12-08)

- Q1: the delete starts from a „Usuń członka” link on the Member's edit page (`/backoffice/members/[memberId]/edit`, #127) and from a „Usuń” link on each row of the members list, in both views. Both lead to one confirmation page at `/backoffice/members/[memberId]/delete`.
- Q2: the links show for every Member. For a Member with anything settled, the confirmation page shows the reason and no delete button, and the action refuses too.
- Q3: the refusal gives the reason only: no count and no list of the Transfers.

## 📝 Problem Statement

From #127 an Operator types Members in by hand: number, names, „Członek od”, „Składki od” and an optional email (D60). Typing makes mistakes that editing cannot fix: the same person entered twice, a person added who never joined. A mistaken Member shows in the members list and its „Członków: N”, is offered in the Member picker when settling, and holds a membership number and an email that are unique per Organization (D60), so the right record cannot take them. D60 and D61 decided that Operators delete Members, and only while nothing is settled for them. Undoing settled money first is D03's path: delete those Transfers, then the Member.

Not this story: removing a Member who resigned or was struck off (N03 keeps resignations and removals out), deleting or disabling sign-in accounts, and managing Operators (S6).

## 📝 What happens today, and what #127 and #133 add first

In the code today:

- `member_profiles` rows come only from the demo seed and SQL; no page or action creates, edits or deletes one (`apps/web/prisma/schema.prisma`, `MemberProfile`).
- The database already refuses to delete a profile that has Allocations: `allocations` references it through the composite key `(organization_id, member_id)` with `ON DELETE RESTRICT`. A profile's `user_id` points at the account, so deleting a profile never touches `users`; the Operator role lives in `organization_roles`, keyed by the account, not the profile.
- Saving a Settlement locks the proposed Members' rows `FOR UPDATE` in id order and refuses a Member that is gone with `settlement.member_not_found` (`apps/web/src/features/settlement/save-settlement.ts`, `lockAndReadMembers`).
- The context is loaded fresh on every request (`src/server/org-context.ts`), so an account whose profile is gone stops being a Member on its next request: an Operator lands in the Backoffice, anyone else on `/no-membership`.
- Deleting a Transfer is the pattern to follow: a guarded confirmation page, an `operatorAction` running one transaction at the version the page showed, a hard delete with no trace (D26), a safe failure log, and a redirect to the register at the page the row was on with a deleted notice (`src/features/transfers/delete-transfer.ts`, `app/(operator)/backoffice/transfers/[transferId]/delete/page.tsx`).

Before this story is built, the approved #127 and #133 specs add:

- A `version` on `member_profiles` for optimistic concurrency, `member.not_found` and `member.stale`, and `organizations.last_membership_number`, a counter that only ever rises (#127, Q4).
- The register's write code in `src/features/member-register/`, outside `src/features/members/`, whose `surface.test.ts` keeps the list read only: name links to the edit page are the only row links it allows, and `[memberId]/edit` is the only dynamic segment (#127).
- Named actions: `requirePermission(...)` on pages, `operatorAction(name, [named actions], schema, handler)`, queries typed by `PermittedContext<…>`, the catalogue in `src/server/permissions.ts`, the role map in `src/server/role-permissions.ts` and each page's named actions in `backofficeRoutePermissions` (#133).

## 📝 Proposed Solution

One confirmation page and one action:

1. The Operator opens `/backoffice/members/[memberId]/delete` from the edit page or a list row. The page names the Member (`#0042 Jan Kowalski`) and says that only the member profile goes. When the profile is the signed-in Operator's own, it also says that the Member panel goes and the Backoffice stays.
2. When anything is settled for the Member, the page shows the reason instead of the delete button. Otherwise „Usuń członka” posts the Member's id and the `version` the page showed to `deleteMemberAction`.
3. The action runs one transaction: lock the Member's row `FOR UPDATE` (the same row lock a Settlement and #127's edit take), refuse with `member.stale` if the version differs, refuse with `member.settled` if any Allocation names the Member, otherwise find the Member's page in the list's order and delete the row. The `RESTRICT` foreign key stays as the last line of defence; its violation maps to the same `member.settled`.
4. On success the Operator lands on the members list at the page the Member was on, with „Usunięto członka z rejestru.” The Member is gone from the list, its count and the Member picker; their number and email can be used again. The number counter is not lowered, so the add form never suggests that number again (#127).

"Settled for the Member" means at least one Allocation names them, whichever Transfer it belongs to. It is the only test; dues years, Rates and the Member's account play no part.

Alternatives considered:

- Soft delete or a trash with restore (CiviCRM moves deleted contacts to a trash). Rejected: deletion here is only for records that should never have existed and hold no money, a restore would need its own screen and rules, and keeping a mistaken person's data serves no purpose under GDPR data minimisation. The hard delete matches D26 for Transfers.
- Archive or "inactive" status for leavers (Wild Apricot, Odoo memberships). That is resignations and removals, kept out by N03; this story does not pretend to cover it.
- Deleting a settled Member together with their Allocations, as a settled Transfer's deletion does. Rejected by D61: it would reopen dues years on Transfers the Operator is not looking at.
- Refusing with a count or a list of the settled Transfers (Q3). The owner chose the reason only.

## 📝 Delta

### Capability: members-register

#### ADDED Requirement: An Operator deletes a Member with nothing settled

The system SHALL let an Operator delete a Member of their Organization for whom no Allocation exists, after a confirmation page that names the Member, reached from the Member's edit page and from their row in the members list. After deleting, the Operator SHALL land on the members list at the page the Member was on, with the notice „Usunięto członka z rejestru.”, and the Member SHALL no longer appear in the members list, its total or the Member picker.

##### Scenario: Delete from the list

- WHEN an Operator chooses „Usuń” on the row of #0042 Jan Kowalski, who has no Allocation, and confirms with „Usuń członka”
- THEN the members list opens at the page #0042 was on, shows „Usunięto członka z rejestru.”, has no row for #0042 and counts one Member fewer

##### Scenario: Delete from the edit page

- WHEN an Operator chooses „Usuń członka” on #0042's edit page
- THEN the same confirmation page opens

##### Scenario: Gone from the Member picker

- WHEN a Member has been deleted and an Operator opens the settle screen of an unsettled Transfer
- THEN the Member picker does not offer them

##### Scenario: Number and email can be used again

- WHEN #0042 with email jan@example.org has been deleted
- THEN an Operator can add a new Member with number #0042, typed in, and that email; the add form does not suggest #0042

##### Scenario: Cancel

- WHEN an Operator opens the confirmation page and chooses „Anuluj”
- THEN the members list opens and nothing is deleted

##### Scenario: Changed while confirming

- WHEN an Operator opened the confirmation page of #0042, and another Operator saves an edit of #0042 before they confirm
- THEN confirming shows #127's `member.stale` message and nothing is deleted

#### ADDED Requirement: Deleting a Member with anything settled is refused with the reason

The system SHALL refuse to delete a Member for whom at least one Allocation exists. The confirmation page SHALL then show „Nie można usunąć tego członka, bo rozliczono dla niego przelew. Członka można usunąć tylko wtedy, gdy nic dla niego nie rozliczono.” and no delete button, and the action SHALL return `member.settled` and delete nothing.

##### Scenario: Settled Member

- WHEN an Operator opens the confirmation page of a Member with one Allocation, on a Transfer split with another Member
- THEN the page shows the reason and no „Usuń członka” button

##### Scenario: Settled while confirming

- WHEN an Operator opened the confirmation page of a Member with nothing settled, and a Settlement for that Member is saved before they confirm
- THEN confirming shows the same reason in the form's error and the Member stays

##### Scenario: Deleting the Transfers first

- WHEN the only settled Transfer naming a Member has been deleted
- THEN the Member can be deleted

#### ADDED Requirement: Deleting a Member removes only the member profile

The system SHALL delete only the member profile. The Member's sign-in account and any Operator role SHALL remain. When the profile is the signed-in Operator's own and nothing is settled for it, the confirmation page SHALL also say „To Twój profil członka. Po usunięciu nie będzie panelu członka, a dostęp do Zaplecza zostanie.” When something is settled for it, the page SHALL show only the refusal, as for any other Member.

##### Scenario: Member with an account and no other role

- WHEN a Member with a sign-in account and no Operator role is deleted
- THEN the account still exists, and on its next request it lands on `/no-membership`

##### Scenario: Member who is also an Operator

- WHEN an Operator who is also a Member is deleted by another Operator
- THEN their Operator role remains, they keep the Backoffice, and `/me` sends them to `/backoffice`

##### Scenario: Own profile

- WHEN an Operator opens the confirmation page of their own member profile, with nothing settled
- THEN the page shows the own-profile note, and after confirming they stay in the Backoffice without a Member panel

##### Scenario: Own profile with something settled

- WHEN an Operator opens the confirmation page of their own member profile, which has an Allocation
- THEN the page shows the refusal, no own-profile note and no button

#### ADDED Requirement: Only Operators delete Members, and only their Organization's

The system SHALL authorize the confirmation page, its query and the action with the named action `members.delete`, which the Operator role holds (D56), and SHALL check it before reading any Member data. Another Organization's Member and an unknown id SHALL be answered as missing: `notFound()` on the page, `member.not_found` from the action. A malformed id SHALL be not found on the page, and from the action SHALL fail input validation with the form-level message „Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.”, as the Transfer deletion's does, deleting nothing.

##### Scenario: Member without the Operator role

- WHEN a Member who is not an Operator opens a confirmation page or calls `deleteMemberAction`
- THEN the page redirects to `/me` before any Member is read, and the action returns `auth.forbidden` and deletes nothing

##### Scenario: Malformed id

- WHEN an Operator opens `/backoffice/members/abc/delete`, or posts `memberId=abc`
- THEN the page is not found, and the form shows the unreadable-form message and nothing is deleted

##### Scenario: Session expired

- WHEN an Operator's session has ended before they confirm
- THEN the form shows „Sesja wygasła. Zaloguj się ponownie.” with a „Zaloguj się” link, and nothing is deleted

##### Scenario: Another Organization's Member

- WHEN an Operator of Organization A opens the confirmation page of a Member of Organization B, or posts that Member's id
- THEN the page is not found, and the action returns `member.not_found` and deletes nothing

##### Scenario: Already deleted

- WHEN two Operators confirm the deletion of the same Member and the first one succeeds
- THEN the second gets #127's `member.not_found` message and nothing else changes

### Capability: members-list

This story only adds to the members list. It does not restate the requirement "Only Operators see the members list, and only their Organization's Members", which #127 (its „no … Member edit” clause is lifted there, with name links to the edit page) and #129 (search) change. Whatever that requirement says when this story merges stays in force, including any search already shipped.

#### ADDED Requirement: Each row of the members list links to that Member's deletion

The system SHALL show on every row, in both views, a „Usuń” link to that Member's delete confirmation page. Its accessible name SHALL include the Member's number and name. The row SHALL get no delete form or button; deleting happens only on the confirmation page.

##### Scenario: Delete link per row

- WHEN an Operator opens either view
- THEN each row has a „Usuń” link to `/backoffice/members/<that Member's id>/delete`, read by a screen reader as „Usuń członka #0042 Jan Kowalski”, and no delete form or button

#### ADDED Requirement: The members list confirms a deletion

The system SHALL show „Usunięto członka z rejestru.” as a status message above the list when the URL carries `deleted=1`, including on a list left empty. It SHALL clamp the page as it does for any other page number.

##### Scenario: Last Member of the last page

- WHEN the Operator deletes the only Member on page 3 of 3
- THEN the list opens at page 2 of 2 with the notice

##### Scenario: Last Member of the Organization

- WHEN the Operator deletes the Organization's only Member
- THEN the list shows the notice and „W organizacji nie ma jeszcze członków.”

## 📝 Architecture

Primary module: `apps/web/src/features/member-register/`, #127's write area. No change to `packages/core`: whether a Member may be deleted is a fact about stored rows (any Allocation), not a dues rule, so it lives in the transaction that also enforces it.

- New in `member-register/`: `delete-member.ts` (server-only transaction), `deleteMemberAction` in `actions.ts`, `deleteMemberInputSchema` in `schemas.ts`, `member.settled` and `member.delete_failed` in `messages.ts`, `getMemberDeletion` in `queries.ts`, and `components/delete-member-view.tsx`. The route `app/(operator)/backoffice/members/[memberId]/delete/page.tsx`. `memberDeleteHref` and `memberDeletedHref` beside #127's edit-route helper.
- Changed in `members/` (the read-only list): `components/members-list.tsx` and `components/dues-matrix.tsx` render the row link from the row's `id`, which #127's name links already carry, and the deleted notice; `page-params.ts` reads `deleted`. `surface.test.ts` keeps forbidding form controls; it also allows links built by the delete-route helper and `[memberId]/delete` as a second dynamic segment whose page calls `requirePermission("members.delete")`.
- #127's edit page gets a „Usuń członka” link to `memberDeleteHref(id)`.
- Named action (#133): add `members.delete` to the catalogue in `src/server/permissions.ts`, give it to the `operator` role in `src/server/role-permissions.ts`, and list it for the delete page in `backofficeRoutePermissions`. The page calls `requirePermission("members.delete")` before it reads the route parameter or the database. The action is `operatorAction("deleteMemberAction", ["members.delete"], deleteMemberInputSchema, …)`. `getMemberDeletion` takes a `PermittedContext<"members.delete">`, so the compiler rejects an unchecked call. Both are registered in `tests/integration/authorization/operator-registry.ts` with their named actions: the action with the cross-Organization and missing-target inputs and `formData: true`, the query with exactly what A's Operator gets.
- Unchanged consumers: the settle screen's Member picker, the settle queue's suggestions, the Member card and the Operator overview read `member_profiles` per request, so a deleted Member disappears from them with no code change. `save-settlement.ts` already answers a vanished Member with `settlement.member_not_found`.

Concurrency: the delete locks one row, the Member's, `FOR UPDATE`, which is the lock `lockAndReadMembers` and #127's `updateMemberAction` take. A Settlement that locked first commits its Allocations, and the delete then sees them and refuses. An edit that locked first raises the version, and the delete then refuses as stale. A delete that locked first commits, and the Settlement or edit then finds no profile and refuses. Deleting a Transfer never adds Allocations, so a concurrent Transfer deletion can at worst make the delete refuse a Member who becomes deletable a moment later. The delete locks a single row, so it cannot deadlock with a Settlement's id-ordered locks.

## 📝 Data Model

No schema change and no migration. The delete uses #127's `version` column. The existing `ON DELETE RESTRICT` from `allocations` to `member_profiles` stays as the database's guarantee that a settled Member is never deleted. Deleting a row frees `(organization_id, membership_number)` and the unique profile email (#135). It never touches `organizations.last_membership_number` (#127).

The deletion is a hard delete with no trace in the app, as for Transfers (D26). Logs carry no personal data: a failure is logged as `{ event: "member.delete_failed", action, error: safeErrorLabel(error) }`; a success is not logged, as for Transfers.

## 📝 API Contracts

`deleteMemberAction`, posted by a plain form that works without JavaScript.

- Input: `{ memberId: string, version: number }`, read through `formInput(["memberId", "version"], schema)`: `memberId` a UUID, `version` a positive integer, as in #127's `updateMemberAction`. A malformed value fails parsing with the form-level `UNREADABLE_FORM_MESSAGE`, as the Transfer deletion's hidden fields do. The wrapper returns that before the handler runs. No Organization selector.
- Order inside one `db.$transaction` at ReadCommitted: (1) `SELECT … FROM member_profiles WHERE organization_id = $org AND id = $id FOR UPDATE`; none → `member.not_found`. (2) `version` differs → `member.stale`. (3) Any Allocation for `(organization_id, member_id)` → `member.settled`. (4) The Member's position in the list's order (last name, first name, membership number). (5) Delete.
- Success: `redirect(memberDeletedHref(page))`, that is `/backoffice/members?deleted=1&page=<page>`, where `page` comes from step 4. The list clamps a page past the end, so deleting the only Member of the last page lands on the new last page. The position costs one count query, as the Transfer deletion's does; it keeps an Operator who deletes from page 7 of a 50-per-page list on page 7 rather than back on page 1.
- Refusals, as `{ ok: false, error }`, with nothing deleted:
  - `member.not_found` and `member.stale`: #127's codes and messages, with the same meaning.
  - `member.settled` (new): an Allocation names the Member. The count under the row lock finds it; a foreign-key violation (Prisma `P2003`, PostgreSQL `23503` or `23001`) maps to the same code as a guard against a future writer that skips the lock. The reason text above.
  - `member.delete_failed` (new): any other error inside the deletion transaction, logged safely. „Nie udało się usunąć członka. Spróbuj ponownie.”
  - The wrapper's own `auth.unauthenticated`, `auth.forbidden` and `action.invalid_call`. The form shows them through `actionErrorMessage`, with a „Zaloguj się” link for `auth.unauthenticated`. Any code it does not know falls back to „Nie udało się wykonać operacji. Spróbuj ponownie.”
- Before the handler: the wrapper resolves the caller through `resolveOrgContext()`, which throws when the database is unreachable (engineering standards). The action then returns no result and Next.js shows its error page, as for every other action. `member.delete_failed` covers only failures once the deletion transaction has started.

`getMemberDeletion(ctx: PermittedContext<"members.delete">, memberId)` returns `{ id, version, membershipNumber, firstName, lastName, settled: boolean, ownProfile: boolean }` or `null` for a malformed, unknown or other-Organization id. `ownProfile` is `ctx.memberId === id`. It returns no email, dates or Allocation detail.

Protected surfaces (BACKWARD_COMPATIBILITY.md): §3 gains `/backoffice/members/[memberId]/delete` and `?deleted=` on `/backoffice/members`; §5 gains `member.settled` and `member.delete_failed`.

## 📝 UI/UX

Confirmation page, built from the Transfer deletion's layout and the design-system `Button` and `FormError`:

- Title „Usuń członka · Open Members”, heading „Usuń członka”, then the Member as `#0042 Jan Kowalski` (number padded as in the list, D09).
- Nothing settled: „Usunięty zostanie tylko profil członka. Konto logowania i rola w Zapleczu, jeśli są, zostaną.”, the own-profile note when it applies, a destructive „Usuń członka” submit button and an „Anuluj” link to the members list. A refused submit shows its message in the form's `FormError`.
- Something settled: the reason, no button, and a „Wróć do listy członków” link.

Members list: a trailing „Usuń” link on each row in both views, with a visually hidden „członka #0042 Jan Kowalski” so each link has a distinct accessible name. It is a link, not a button: nothing happens until the confirmation. The deleted notice sits above the table like #127's saved notice and the Transfer register's, and is announced with `role="status"`; it also shows on an empty list („W organizacji nie ma jeszcze członków.”).

No new component, token or dependency.

## 📝 Edge Cases & Failure Scenarios

- A Settlement saved between opening and confirming: refused with `member.settled` (scenario above).
- The Member edited by another Operator between opening and confirming: refused with `member.stale`; the Operator reopens the page and sees the current record.
- The Member deleted meanwhile by another Operator: `member.not_found`. Opening the confirmation page afterwards: not found.
- A settle screen open with the deleted Member already picked: saving it returns `settlement.member_not_found` („Nie znaleziono członka. Odśwież stronę.”), existing behaviour. An edit page open for the deleted Member: saving returns `member.not_found` (#127).
- A deleted Member signed in on another device: their next request has no profile; they land on `/no-membership`, or in the Backoffice if they are an Operator. Their session is not revoked, and the account can still sign in. Removing accounts is S6.
- An Operator deleting their own profile: allowed (D61), with the own-profile note; they keep the Backoffice.
- The highest membership number deleted: the counter keeps it, so the add form suggests the next number up and never reuses it. An Operator can still type it in, with #127's lower-number warning.
- Deleting from a searched list (#129): the return goes to the unsearched list at the Member's page; the search is not kept.
- Database unreachable: if it fails during the deletion transaction, the action returns `member.delete_failed`, deletes nothing and writes a safe log. If it fails before that, while the wrapper resolves the caller, the request throws and Next.js shows its error page, as for any action today. A page load fails the same way.

## 📝 Risks & Impact Review

- Irreversible: a deleted profile cannot be restored, and the app keeps no trace. The confirmation page is the safeguard, and the rule limits the loss to a record with no money on it. An Operator who deletes the wrong Member adds them again (#127).
- An account left without a profile still exists and can sign in to `/no-membership`. This is D61's decision; cleaning such accounts up belongs to S6.
- The profile id points to one identifiable person, so it is personal data under GDPR Article 4(1). #127's name links already put it in the list's rows; this story adds it to the delete links, the confirmation page's URL and its hidden field, Operator pages only, as Transfer ids are. It never goes in the deletion's failure log, which holds only the event, the action and the error label.
- Coordination: #127 and #129 change the same members-list requirement, and #127 owns `src/features/member-register/`. This Delta only adds requirements to the members list, so it cannot undo their changes.
- New protected surfaces: one page URL with its `?deleted=` parameter and two error codes (BACKWARD_COMPATIBILITY.md §3 and §5). No schema change and no dependency. Rollback before release is reverting the PR; after release, the URL and codes follow the compatibility rules.

## 📝 Decisions in play

- D61 (deletion only when nothing is settled; only the profile goes) and D37 (an Operator need not be a Member): relied on, product owner.
- D60 (Operators keep the register, including delete), D56 (named actions), D26 (hard delete, as for Transfers), D03 (undo settled money by deleting the Transfers), D09 (`#0000`), D39 (copy names no board): relied on.
- N03 (no resignations or removals): respected; this is not a removal of a leaver.
- N02: its register clause is superseded by D60 already; filters and export stay out.
- No decision is superseded.

## 📋 Phasing

One phase, shippable alone once #133, #127 and #135 are merged: the named action, the confirmation page, the action, the list links and the edit-page link.

## 📋 Implementation Plan

Phase 1: An Operator deletes a Member added by mistake

1. Baseline: branch from `develop` after #133, #127 and #135 have merged. Run `surface.test.ts`, `members-list.test.tsx`, `list-members.int.test.ts`, `members-register.int.test.ts` and the members E2E tests unchanged. No requirement is MODIFIED, so there is no characterization commit; this step only fixes the baseline the later steps change.
2. Named action: add `members.delete` to the catalogue and give it to `operator` in the role map. Tests: the catalogue test and the role-map test.
3. Transaction and query: `delete-member.ts`, `getMemberDeletion`, the schema and the messages in `member-register/`. Integration tests in `tests/integration/delete-member.int.test.ts`:
   - deletes a Member with nothing settled and returns their page;
   - refuses `member.settled` with one Allocation, including one on a split Transfer;
   - deletes a Member once the last settled Transfer naming them has been deleted;
   - `member.not_found` for an unknown id, another Organization's id, and a second deletion of the same Member;
   - `member.stale` when the version has moved on;
   - leaves the account, its sessions and the Operator role in place. On the next request (`resolveOrgContext()`), a linked account with no other role has `no_role`, and an Operator has `memberId: null` with the `operator` role;
   - frees the number and email for a new profile and leaves `last_membership_number` unchanged;
   - the settle picker no longer lists the Member;
   - concurrency, with the order fixed by holding the first transaction open on the Member's row lock. Settlement first, then delete → `member.settled`. Delete first, then Settlement → `settlement.member_not_found`.

   Unit tests for the messages and for the error mapping: a foreign-key error maps to `member.settled`, any other error to `member.delete_failed`. The lock keeps the foreign key from firing in an integration test, so a unit test covers it.

4. Action and page: `deleteMemberAction`, the confirmation route with its `backofficeRoutePermissions` entry, and `DeleteMemberView`.
   - Register the action and `getMemberDeletion` in `operator-registry.ts` with `members.delete`. The matrix then covers: a Member without the role, no session, another Organization's target, a missing target and `FormData` input.
   - Integration tests: the page's guard refuses a Member without the role before `getMemberDeletion` runs (a spy on the query sees no call); a malformed id is not found on the page; posting a malformed id or version returns the unreadable-form error and deletes nothing.
   - Component tests for the page states: deletable, settled, own profile with nothing settled, and own profile with something settled (refusal only).
   - Component tests for the form: `member.settled`, `member.stale`, `member.not_found` and `member.delete_failed` show their messages; `auth.unauthenticated` shows the „Zaloguj się” link; an unknown code shows the generic fallback.
5. Members list: the „Usuń” row link in both views, and `deleted=1` with its notice.
   - Same commit: `surface.test.ts` allows links built by the delete-route helper and the `[memberId]/delete` segment (its page calls `requirePermission("members.delete")`), and still forbids form controls and any other link or segment. `members-list.test.tsx` checks the link's accessible name.
   - Component tests for the notice on a page and on an empty list. An integration test that clamps the post-delete redirect page when the Member was the only one on the last page.
6. Edit-page link: add „Usuń członka” to #127's edit page, with its component test.
7. End to end. With JavaScript on, an Operator adds a Member with #127's form, deletes them from the list and sees the notice. With JavaScript off (`test.use({ javaScriptEnabled: false })`), the same delete succeeds through the plain form post. A seeded Member with a settled Transfer shows the refusal and no button. Run `npm run check`, `npm run build`, `npm run test:integration` and `npm run test:e2e`.
8. Docs and archive. BACKWARD_COMPATIBILITY.md §3 (`/backoffice/members/[memberId]/delete`, `?deleted=`) and §5 (`member.settled`, `member.delete_failed`); the routes block in the engineering standards. Archive the Delta: add the members-register requirements to `.ai/specs/capabilities/members-register.md` and the two members-list requirements to `.ai/specs/capabilities/members-list.md`, each with `Source:` this spec.
