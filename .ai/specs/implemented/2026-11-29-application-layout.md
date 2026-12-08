# Application layout: distinct Member and Operator workspaces

> ⚠️ Superseded by `.ai/specs/2026-12-01-appearance-switch.md` (2026-12-01) — sections: Architecture › Visual foundation, in part (no appearance switch; OS media query only). Current state: see the new spec.
> ⚠️ Superseded by `.ai/specs/2026-12-08-members-register-add-edit.md` (2026-12-08) — sections: Delta › members-list › „Only Operators see the members list, and only their Organization's Members” (its „no … Member edit” clause); Page compositions and actions (its „No member details or new editing links” clause for `/backoffice/members`). Current state: see the new spec.

Status: **Approved (revision 3), 2026-11-29.** The product owner approved revision 3 in chat on 2026-11-29 (“approve rev 3”), including the referenced design revision 2 and the workspace breakpoint.

Implemented: [#97](https://github.com/warnapl/open-members/pull/97). Moved to `implemented/` on 2026-12-01.

Issue: [#86](https://github.com/warnapl/open-members/issues/86). Follow-up: [#87](https://github.com/warnapl/open-members/issues/87).

Extends: .ai/specs/implemented/2026-11-26-member-panel-card.md

Supersedes: .ai/specs/implemented/2026-11-26-member-panel-transfer-history.md — sections: shared panel navigation only

Supersedes: .ai/specs/implemented/2026-11-28-access-operator-without-membership.md — sections: navigation presentation only

Supersedes: .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md — sections: shared navigation presentation only

Supersedes: .ai/specs/implemented/2026-11-26-operator-panel-members-list.md — sections: members-list presentation, compact-only view, presentation controls and associated scenarios only

## 📝 TLDR

Members need a simple place to check their card and payments. Operators need an efficient administrative workspace. The design gives Open Members a shared accounting-ledger look, distinct Member and Zaplecze navigation, an action-oriented Operator home, and two read-only dues views in light and dark appearance.

## 📝 Resolved decisions (owner, 2026-11-29)

| Question | Confirmed answer                                | Consequence                                                                       |
| -------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| Q1       | Separate workspaces with a visible panel switch | A dual-role person can switch between homes; no mixed primary navigation.         |
| Q2       | Action-oriented overview                        | `/backoffice` remains the landing page and displays unsettled work and shortcuts. |
| Q3       | Both views                                      | Compact paid-year ranges and a year-by-year matrix; neither replaces the other.   |
| Q4       | Member bottom navigation, Operator drawer       | Desktop Member top navigation; desktop Operator sidebar; distinct narrow layouts. |
| Q5       | Include sign-in and no-membership pages         | Apply the same identity without changing authentication or access.                |

### Confirmed defaults

- Open „Lista” by default and place it to the left of „Lata”. The initial matrix shows four years starting with the current Warsaw calendar year.
- Keep the view and window in shareable URL parameters, with no saved preference.
- The MVP shipped in release `v0.1.0`. This proposal follows that release.

### Approved design choices

- Use the existing Tailwind `lg` breakpoint (`64rem`, equivalent to 1024 CSS px at the default browser font size) for both workspace navigation variants. This is a viewport breakpoint. The table scrolls inside its own container whenever the columns need more room.
- Use [design revision 2](../../prototypes/application-layout/README.md), including its cyan and neutral surfaces, labelled matrix states and the existing register as the destination for outstanding work.

## 📝 Problem Statement

The owner reported in the design discussion that the basic shadcn UI has not yet been given deliberate page compositions. The shared `PanelShell` currently limits both panels to `max-w-3xl` and a single header. `/backoffice` offers plain links to the Member list and Transfer register. The Members list currently exposes fully paid ranges and partial amounts, with unpaid years implied by their absence. This is verified against the files listed under Architecture. No usability study or measured speed improvement is claimed; the expected improvement is clearer navigation, scannable dues and appropriate space for each role.

The product brief's evidence is that Members seek their own dues and Operators spend time retrieving that information, especially at larger membership counts. The new presentation supports these jobs without expanding the product beyond its existing membership and payment capabilities. Use the existing demo club and fixtures, not real membership records, for evidence.

## 📝 Proposed Solution

One shared shell foundation, two workspace variants and a shared authentication presentation. Use the existing shadcn base-luma primitives and Geist, semantic colours, meaningful hierarchy, generous member-facing spacing and denser operator tables. Prefer flat sections and one dominant task rather than a dashboard of decorative cards. Keep each existing route as the navigation and browser-history boundary. The combined navigation and a compact-only dues table were reasonable initial implementations; owner decisions Q1 and Q3 now replace those restrictions. A single uniform layout or a comprehensive design system was rejected in the discussion in favour of role-specific ergonomics and small reusable primitives.

### Research (direction check, not user validation)

- [Galette dashboard](https://doc.galette.eu/en/master/usermanual/generalites.html) offers role-appropriate shortcuts on login. Adopt role-scoped task access, not news widgets, preferences or other dashboard clutter.
- [Galette membership management](https://galette.eu/site/membership-management/) and [fees management](https://galette.eu/site/membership-fees-management/) emphasize seeing dues and member information at a glance. Retain the Open Members calendar-year ledger instead of adding configurable memberships, reminders, accounts or exports.
- [CiviCRM membership dashboard](https://beta.docs.civicrm.org/site/fr/user/membership/finding-and-viewing-memberships/) connects summary figures to actionable lists. Borrow the connection between work and destination; do not introduce a CRM, charts, broad membership status definitions or filtering in #86. The unsettled count links to the existing register, not a newly invented filtered queue.

## 📝 Architecture

Reviewed at `aabe8d442eb68e6ebffbdcdb1115adc1189e0c6d`. Current sources include `apps/web/src/features/auth/components/panel-shell.tsx`, `apps/web/src/features/auth/panel-nav.ts`, both route-group layouts, `apps/web/src/app/globals.css` and `apps/web/src/components/ui/`. Both group layouts render the same shell. `PanelNav` reads roles using `requireOrgContext()` inside Suspense. Individual pages call their own guards.

### Prior spec drift

- The `access` capability's “Email and password sign-in” requirement still says that an account without a profile goes to `/no-membership` and that Operators are offered „Mój panel”. The later “An Operator who is not a Member uses only „Zaplecze”” requirement and `apps/web/src/server/guards.ts` distinguish Operator-only, dual-role and no-role accounts. The access Delta aligns the earlier wording while preserving actual landing rules.
- The dated backoffice spec describes shared navigation. Its archived route contract, “The Operator panel is „Zaplecze” at /backoffice”, remains valid when the link is in the workspace switch, sidebar or drawer. The dated spec is superseded only for its shared-navigation presentation.

### Shared shell and navigation

- Route groups choose an explicit `member` or `operator` shell variant; no client-supplied role or workspace becomes authorization. Keep role-dependent links derived from the verified context. Continue to stream session-dependent navigation under Suspense; retain per-page guards and action wrappers, including the guard-enforcement classification tests. Do not fetch dues in shared chrome or serialize operator data on a Member page.
- Split the existing `panelNavItems` model into workspace-specific links and an optional link to the other workspace. Maintain the existing `PanelNav` accessible landmark name `Panel` where practical; additional landmarks have distinct names. Use `aria-current="page"` for the actual destination; a nested transfer route may visually indicate its parent section without claiming that parent is the current page. No duplicate tabbable desktop/mobile navigation.
- Role-dependent switch links: Member workspace → „Zaplecze” (`/backoffice`) only for a dual-role caller; Operator workspace → „Mój panel” (`/me`) only for a dual-role caller. Switch is a normal navigation link, not a permission or session change. No account selector, organization switch or role management.
- Use existing Base UI primitives for interactive overlays if already present; otherwise choose an accessible native disclosure/dialog approach or copy a shadcn primitive only when it introduces no new dependency. No Radix replacement, icon package or third-party fonts. Drawer is the only new shell client interaction; active-route indication can use a small client component. Normal links, pagination and forms remain server-backed and usable without JS. With JS disabled, a visible in-flow menu/disclosure fallback provides the same destinations and sign-out.

### Operator overview

`apps/web/src/app/(operator)/backoffice/page.tsx` already calls `requireOperator()` and links to the lists. Add one scoped read for the unsettled count using the same predicate as `listTransfers` in `apps/web/src/features/transfers/queries.ts` (`organizationId`, `allocations: { none: {} }`). Use `OrgContext` and a shared predicate or helper that preserves the register's transaction snapshot. Return only the count, with a separate Suspense and failure surface around that read. Keep the guard outside the count's failure handler so redirects propagate. Register the new query in `apps/web/tests/integration/authorization/operator-registry.ts`. Exercise denied access, another Organization's transfers, and freshness after settlement/deletion. The overview exposes an unsettled count and links to existing actions.

### Members list: two views, one read model

Current `apps/web/src/features/members/queries.ts` uses `listMembers`, `loadMemberDues` and `summarizeDues` in one RepeatableRead transaction; its DTO includes paid ranges and partial amounts but cannot distinguish a pre-membership year from an unpaid one. Preserve that compact result and extend the internal request/DTO for a bounded matrix window, using the existing `duesLedger`, `duesYearFromNumber`, `duesYearOf`, `lastAllocatableYear` from `@open-members/core`. Use `todayInWarsaw` at the app boundary. Keep the financial calculation in the ledger: a pure projection may live in core if necessary under the existing rules; it must not recompute dues, change core behavior or reinterpret paid-through dates.

For each visible Member, classify each of at most four requested years in this order:

| Condition                                            | State and visible meaning                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Year before `ledger.startYear`                       | `notApplicable` · „Nie dotyczy”; never paid even though `due = 0`.                          |
| At or after start and ledger `due = 0`               | `paid` · „Opłacono”, including an advance-paid year.                                        |
| At or after start, `allocated > 0`, `due > 0`        | `partial` · „Częściowo” and exact remaining amount from ledger, including advance payments. |
| No allocation, year at or before current Warsaw year | `unpaid` · „Nieopłacono”; not a claim about a payment deadline.                             |
| No allocation, future year at or after start         | `future` · „Przyszły rok”; not arrears.                                                     |

Only partial cells need a remaining amount; no new balance or aggregate arrears screen. Include state and partial amount, not IDs, emails, raw allocations, rate schedules or complete member ledgers in the DTO. Respect the existing 50-row page, sort order, Organization scope and transaction snapshot. On matrix requests calculate up to 200 cells; no N+1 DB reads. Keep compact ranges exhaustive, including historic and advance paid years. The matrix is not an allocation editor and does not permit direct settlement. Future and historic windows do not change allocatable-year rules.

### Contracts and data model

The change adds two query parameters to `/backoffice/members`. It preserves schema, actions, core export meanings, errors and bookmarks, including `/me/payments`, transfer register marks and `?from=new`.

- `view=compact|matrix`. Missing, unknown or repeated values select compact. Year selection applies only to matrix.
- `year=YYYY` is the first displayed year. An absent, repeated or malformed value, or a value before 1900, falls back to the current Warsaw year. Use one Warsaw date snapshot per response. The display cap is `lastAllocatableYear(todayInWarsaw())`. The latest allowed start is the greater of the current Warsaw year and three years before the cap. Clamp valid later starts to that bound. The last displayed year is the earlier of the start plus three and the display cap. Individual Transfer allocation rules use the date of that Transfer.
- The minimum window start is 1900. Previous/Next subtract/add four to the first year and clamp to the corresponding bound. With current year 2026, Previous opens 2022–2025. At the lower end, Previous from 1902–1905 opens 1900–1903 and disappears. Next from the default opens 2030–2033, then 2033–2036. The final two windows overlap at the cap. Browser Back restores the exact bookmark. At either bound omit the corresponding action.
- View/window links keep the clamped Member page. Pager links preserve the view and its effective year window. Switching from compact to matrix starts at the default window. The URL is the sole view state. Existing page parsing and handling of unrelated parameters stay intact.

### Visual foundation

Keep Geist/Geist Mono and current preset as the foundation. Extend `globals.css` semantic background, surface, sidebar/navigation, status and focus tokens only when needed, with mappings in `@theme inline`, light and dark values and tests in `apps/web/src/app/design-tokens.test.ts`. No raw component colours, Tailwind palette shortcuts, gradients, `.dark` class or appearance switch. Use the existing OS media query and `color-scheme`. Target WCAG AA: at least 4.5:1 for normal text on its actual surface; visible focus and meaningful non-text boundaries at least 3:1. State has text, not colour alone. Use the existing cyan primary colour and neutral surfaces, expressed through semantic tokens. Use 4/8px spacing increments, existing radius scale, tabular numerals for money and years; use 44px target sizes for narrow-screen primary controls. Respect reduced motion; drawer transitions are brief and optional. Avoid decorative charts, photos or branding that implies a real club in the shipped app.

## 📝 UI/UX

Prototype: .ai/prototypes/application-layout/index.html

The approved artifact is prototype revision 2, SHA-256 `3a657f5414a043ea67f5eb19d4be5d9bb797ddb5181dea6f3f17116aedf894e0`.

### Navigation and responsive layout

Use Tailwind's existing `lg` viewport breakpoint for the shell. Table containers govern their own overflow independently of when the shell switches.

| Width                | Member                                                                                                                                                                                     | Operator                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Below 1024 CSS px    | Branded top bar with accessible sign-out and eligible panel switch. Fixed bottom navigation with three labelled destinations; content and focus targets clear the bar and safe-area inset. | Compact top bar with eligible panel switch and labelled „Otwórz menu” control. The drawer lists „Zaplecze”, „Członkowie”, „Przelewy” and „Wyloguj”. |
| At least 1024 CSS px | Horizontal navigation, centered readable main column (roughly existing 48rem), prominent card.                                                                                             | Persistent sidebar around 15rem, fluid content (no shared 48rem cap); bounded form width inside it, lists fill available space.                     |

Keep the full Polish destination names „Mój panel”, „Historia wpłat”, „Moje dane” and „Zaplecze”. Allow labels to wrap rather than clip. Drawer's accessible name, focus trapping, Escape/backdrop close, focus return and close-on-navigation are required; do not trap focus in a closed drawer. The visible workspace switch is in the top bar or persistent sidebar; in narrow Operator mode place it in the top bar if eligible, not only behind the menu. A dual-role user can reach the other home with one activation. Single-role users see no inert switch. Provide a skip-to-main link and visible focus.

### Page compositions and actions

- `/me`: „Mój panel”, membership card as anchor, with the existing number, full name and „Składka opłacona do” as the strongest value. Do not show email, raw bank sender/title or another Member's data. Preserve read-only behavior, neutral styling for any date (may be historic), and explicit „brak opłaconej składki” with attention styling. Long names wrap.
- `/me/payments`: readable newest-first list/table; each row retains date, own total and each year's amount. Preserve neutral copy, empty state and exact privacy boundary. `/me/details`: simple read-only description list; no new edit action or form.
- `/backoffice`: heading „Zaplecze”; an unsettled count with link to „Przelewy”, one primary action for outstanding work if count > 0, and direct shortcuts to „Członkowie”, „Dodaj przelew”, „Importuj z pliku CSV”. At zero show „Brak nierozliczonych przelewów” and the same shortcuts; no fabricated activity. A count read failure must not display zero; show „Nie udało się wczytać liczby nierozliczonych przelewów.” and keep navigation/shortcuts accessible.
- `/backoffice/members`: heading „Członkowie”; labelled view selector with „Lista” on the left and „Lata” on the right; compact retains current paid/partial lines, matrix has sticky member number/name (where space permits), year headers and a text legend. Column alignment and accessible table headers connect every cell with its Member and year. Visible partial amounts are never tooltip-only. Range control „Poprzednie lata” / „Następne lata” with visible year range; no disabled links that appear actionable. On narrow screens the matrix scrolls horizontally within its own labelled focusable region, not the whole page. Empty list shows existing text and no grid; no phantom data or actions. Both views keep current pagination and stable ordering. No member details or new editing links.
- `/backoffice/transfers`: prominent count, „Dodaj przelew” and „Importuj z pliku CSV” remain discoverable, register rows show full date, currency amount, sender, title and text status. Preserve `Rozlicz` and `Edytuj` for unsettled only, `Usuń` for every transfer. On narrow screens use a labelled table scroll region; row actions and all text remain accessible. Keep existing row marks, notices, page navigation and confirmation routes. Avoid duplicating the full register in a new split-pane view: #86 delivers the wider workspace and reusable layout patterns; the actual settlement inbox is #87.
- Existing add/edit/import/settle/delete pages: refresh headings, form spacing, actions and semantic surfaces only. Preserve field controls, error behavior, selected CSV preview semantics, settlement suggestions/save validation/redirects and deletion impact preview. Destructive action is explicit and distinct from primary action. No change to successful or refused form behavior, including the separately tracked expired-session gap #45.
- `/sign-in`: centered brand and form, existing labels, validation, throttling and generic failure copy; no sign-up, account recovery or alternate auth. `/no-membership`: same presentation, existing notice and sign-out only; requires its existing session guard and discloses no panel data.

### State coverage and evidence

The [connected design and evidence matrix](../../prototypes/application-layout/README.md) use fictional Klub Gumowej Kaczki cases. Screens include paid/unpaid and historical Member cards, own share of a split payment, empty history, details, the overview with work/zero/loading/error, both dues views, the marked register, transfer and CSV forms, deletion impact, settlement, sign-in and the no-membership notice. Before implementation changes, capture the current app's authenticated demo screens for direct comparison. Retest the shipped journeys at desktop and mobile sizes in both system appearances, including keyboard, 200% browser zoom and a screen reader.

## 📝 Edge Cases & Failure Scenarios

- Anonymous, expired-session, no-role, Member-only, Operator-only and dual-role paths retain current redirect and denial behavior; hidden navigation is never enforcement. No cross-Organization reads. No member card for Operator without membership.
- Streamed chrome/count/list reads: accessible loading text, no misleading zero, failure recovery using existing error boundaries or scoped count fallback. Do not log PII, input or database messages. No blank navigation that becomes unusable while data resolves; show static brand and neutral loading indication.
- Names and titles at existing maximum lengths, amounts/currency, translated labels, long year ranges, 500 Members, no members and multiple pages: wrap text, retain accessible full values, keep page-level horizontal overflow absent. Matrix/transfer table scrolling is local and labelled.
- Year before start with anomalous old allocations remains not applicable (as summary ignores such allocations). Partial year never appears as paid; future unpaid year never appears overdue; correct historical paid gaps; fresh snapshot after settlement and deletion; data/currency errors remain errors, not guessed statuses.
- Direct bookmarked URL, back/forward, view switch, pagination and invalid/repeated params preserve existing page clamping and do not mutate data. When JS is disabled, drawer fallback, links and forms still work.
- Light/dark change via OS, reduced motion, narrow height, keyboard, touch and screen reader: no hidden/unreachable actions, focus not behind fixed navigation, no colour-only state or motion-dependent feedback.

## 📝 Delta

### Capability: member-panel

#### MODIFIED Requirement: Member panel navigation

The system SHALL offer every Member „Mój panel”, „Historia wpłat” and „Moje dane”, in that order, in the Member workspace. A Member who is also an Operator SHALL have a visible link to „Zaplecze” from every Member workspace page and a visible link to „Mój panel” from every Operator workspace page. An Operator without a Member profile SHALL have no Member navigation or switch. Both workspaces SHALL offer sign-out. Mobile Member navigation SHALL be bottom navigation; wide Member navigation SHALL be horizontal.

##### Scenario: Member-only navigation

- WHEN a Member without the Operator role opens any Member page
- THEN the three destinations and sign-out are reachable, the current page is indicated, and no Operator switch is offered.

##### Scenario: Dual role

- WHEN a dual-role caller chooses the other-workspace link
- THEN the other workspace home opens, its own destinations are offered, and the link back is available; the session and permissions are unchanged.

##### Scenario: Narrow Member navigation

- WHEN a Member opens a page at 390 CSS px
- THEN the three labelled destinations remain accessible at the bottom, and the content is not obscured.

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`, `apps/web/tests/integration/panel-nav.int.test.ts`, `apps/web/e2e/member-signs-in.spec.ts`

#### ADDED Requirement: The membership card prioritizes the paid-through value

The system SHALL present the Member's existing card fields with the paid-through value prominent, with no positive status inferred solely from the presence of a date.

##### Scenario: Historical date

- WHEN a Member has a paid-through date in a past year
- THEN that date is prominent but is not described as currently paid or coloured as a success solely for being present.

##### Scenario: Unpaid member

- WHEN the paid-through date is absent
- THEN the card visibly states „brak opłaconej składki”.

### Capability: access

#### MODIFIED Requirement: Email and password sign-in

The system SHALL sign in an account with matching email and password through the sign-in form. It SHALL send an Operator to `/backoffice`, a Member who is not an Operator to `/me`, and an account with neither a Member profile nor the Operator role in the configured Organization to `/no-membership`. The Operator landing SHALL offer a Member-workspace link only to Operators who are also Members.

##### Scenario: Member signs in

- WHEN a Member who is not an Operator submits correct credentials
- THEN a session is set and `/me` opens.

##### Scenario: Operator signs in

- WHEN an Operator submits correct credentials
- THEN a session is set and `/backoffice` opens; „Mój panel” is offered only if they have a Member profile.

##### Scenario: No role

- WHEN an account with neither role submits correct credentials
- THEN a session is set and `/no-membership` opens with its existing notice and sign-out.

Frozen by: `apps/web/e2e/member-signs-in.spec.ts`

#### MODIFIED Requirement: An Operator who is not a Member uses only „Zaplecze”

The system SHALL let an Operator without a Member profile in the configured Organization use every Operator page and action, with Operator-specific navigation („Zaplecze”, „Członkowie”, „Przelewy”, sign-out), and SHALL give them no Member navigation, panel switch, card, membership number, dues or Member-list/picker entry. Operators who are also Members SHALL retain their own Member panel, card, dues and Member-list entry, with visible links between workspaces. Member routes SHALL redirect Operator-only accounts to `/backoffice`; Member-only actions for such accounts SHALL be refused with `auth.forbidden` without changes. An Operator only in another Organization with no role here SHALL reach `/no-membership` and receive `auth.unauthenticated` from actions.

##### Scenario: Operator-only navigation

- WHEN an Operator without a Member profile opens an Operator page
- THEN the three Operator destinations and sign-out are reachable and no Member link is shown.

##### Scenario: Both roles

- WHEN an Operator with a Member profile signs in
- THEN `/backoffice` opens with Operator navigation and a link to their own Member home; their card, dues and Member-list row are unchanged.

##### Scenario: Operator opens Member route or action

- WHEN an Operator without a Member profile opens `/me`, `/me/payments` or `/me/details`, or calls a Member action
- THEN page requests redirect to `/backoffice` without Member data; the action refuses with `auth.forbidden`, without changes.

##### Scenario: Operator-only account in member list or picker

- WHEN the members list or settle Member picker is opened
- THEN an account without a Member profile is absent.

##### Scenario: Operator role only elsewhere

- WHEN an account with the Operator role only in a different Organization and no Member profile here signs in or calls an action
- THEN `/no-membership` is the landing and the action returns `auth.unauthenticated`.

Frozen by: `apps/web/src/features/auth/panel-nav.test.ts`, `apps/web/tests/integration/panel-nav.int.test.ts`, `apps/web/e2e/member-signs-in.spec.ts`, `apps/web/tests/integration/list-members.int.test.ts`

### Capability: members-list

#### MODIFIED Requirement: An Operator sees every Member with their paid dues years

The system SHALL list every Member of the Operator's Organization, one row each, with membership number padded to at least four digits, last and first name, fully paid and partial dues years, sorted by last name, first name and membership number. The compact view SHALL show fully paid years as ranges and single years, with gaps preserved, and „Opłacone: brak” when none. The matrix view SHALL show the same Members and ledger-derived status for each year of the selected bounded window. A Member is a member profile; an Operator without one is not listed.

##### Scenario: Compact paid ranges

- WHEN 2021–2023 and 2025 are fully paid and 2024 has no allocation
- THEN compact view reads „Opłacone: 2021–2023, 2025”.

##### Scenario: Matrix gap and pre-start

- WHEN a Member started in 2022 and 2022–2023 and 2025 are paid, and nothing is allocated for 2024
- THEN the 2022–2025 window shows 2022–2023 and 2025 paid and 2024 unpaid. A bookmarked 2021–2024 window shows 2021 as not applicable.

##### Scenario: Default matrix window

- WHEN an Operator first opens the list in Warsaw calendar year 2026
- THEN „Lista” is active on the left of „Lata”. Choosing „Lata” shows 2026–2029, and Previous opens 2022–2025.

##### Scenario: Advance year

- WHEN a future year is fully paid and the following future year has no allocation
- THEN the matrix shows the former as paid and the latter as a future year, not overdue.

##### Scenario: Account-independent stable list

- WHEN a Member has no account or is also an Operator, and several Members share a name
- THEN both views include every Member profile (no Operator-only accounts), sorted by last name, first name and membership number.

Frozen by: `apps/web/src/features/members/components/members-list.test.tsx`, `apps/web/tests/integration/list-members.int.test.ts`

#### MODIFIED Requirement: A partly paid year is shown apart with what is still due

Only fully paid years SHALL appear under „Opłacone”. Compact view SHALL show all partly paid years on a „Częściowo:” line below „Opłacone”, ascending with each remaining amount. Matrix view SHALL mark each partly paid year explicitly and show its exact remaining amount. Both SHALL reflect the ledger on the next load.

##### Scenario: Partial year

- WHEN 60,00 zł of a 120,00 zł Rate is allocated for 2026
- THEN compact view shows „Częściowo: 2026 (brakuje 60,00 zł)” and matrix marks 2026 partial with 60,00 zł remaining.

##### Scenario: Several partial years

- WHEN 2025 and 2026 are partial
- THEN compact shows both in ascending order with amounts, and matrix shows each in the appropriate visible cell.

##### Scenario: Completion

- WHEN a new Settlement completes that year
- THEN the next load marks it fully paid in both views.

Frozen by: `apps/web/src/features/members/components/members-list.test.tsx`, `apps/web/tests/integration/list-members.int.test.ts`

#### MODIFIED Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues. It SHALL offer compact and matrix view selection, year-window navigation in matrix view, and existing pagination, but no search, data filter, export, Member edit or allocation controls. Unrecognized URL parameters SHALL remain ignored. The Operator home and navigation SHALL offer „Członkowie”.

##### Scenario: Denied access

- WHEN a Member without Operator role opens the list with either view parameter
- THEN the request redirects to `/me` without Member-list data.

##### Scenario: Organization isolation

- WHEN another Organization has the same member number and Allocations
- THEN neither view includes its data or counts its Allocations.

##### Scenario: View controls

- WHEN an Operator changes view or navigates a year window
- THEN the same clamped Member page is shown in that view, and no data is saved; `q` and `export` remain ignored.

Frozen by: `apps/web/src/features/members/components/members-list.test.tsx`, `apps/web/tests/integration/list-members.int.test.ts`

### Capability: application-layout (new)

#### ADDED Requirement: Operator navigation and overview support existing work

The system SHALL offer „Zaplecze”, „Członkowie” and „Przelewy” in every Operator workspace page; at narrow widths the destinations SHALL be accessible through a drawer, and at wide widths through a sidebar. The Operator home SHALL show its Organization's current unsettled Transfer count and direct shortcuts to existing Member list, Transfer register, manual entry and CSV import routes. Failed count loading SHALL be explicitly distinguishable from zero.

##### Scenario: Outstanding work

- WHEN an Operator opens `/backoffice` with three unsettled Transfers in their Organization
- THEN the overview shows three and an actionable route to the register, with shortcuts to add/import and members.

##### Scenario: No work or unavailable count

- WHEN there are no unsettled Transfers, or the count cannot be read
- THEN the overview shows the zero state or a clear unavailable message respectively, and shortcuts remain available.

##### Scenario: Narrow menu

- WHEN an Operator at 390 CSS px opens and dismisses the drawer with keyboard or touch
- THEN all authorized destinations are reachable and focus returns appropriately; at wide width the sidebar supplies those same destinations.

#### ADDED Requirement: Shared appearance and accessible layout

The system SHALL use a consistent visual identity on Member and Operator pages, `/sign-in` and `/no-membership`, follow the operating-system light/dark setting, provide visible labelled keyboard-accessible controls and avoid hiding information behind page-wide horizontal scroll or colour-only indicators.

##### Scenario: Appearance and width

- WHEN a user opens the app in light and dark modes at 360 and 1440 CSS px
- THEN the appropriate workspace, all available actions and textual statuses remain accessible; only wide data tables may scroll inside labelled regions.

##### Scenario: Signed-out and no-role screens

- WHEN `/sign-in` or `/no-membership` is displayed
- THEN shared visual styling is applied without adding auth controls, changing access rules or exposing panel data.

## 📝 Risks & Impact Review

- Phase 1 is `risk-medium` when shipped on its own as visual work. Phases 2–4 are `risk-high` under [SDLC risk classification](../../../SDLC.md#label-state-machine): Phase 2 changes shared workspace navigation, Phase 3 adds an Organization-scoped count, and Phase 4 adds a scoped matrix read and query parameters to a shared route. Apply the higher label to any PR that combines phases. Use `needs-qa` and independent QA for Phases 2–4. Include integration evidence for preserved role boundaries in Phase 2 and denied access and Organization isolation in Phases 3–4. Exercise existing and additive URLs from the consuming side in Phase 4.
- Protected routes and query semantics retained; view/year additive only. Existing sign-in/out actions, Transfer save/edit/delete/import/settle actions and error codes unchanged. Existing schema unchanged; rolling back presentation code needs no data migration or preference cleanup.
- Dual-role visibility and pre-start matrix states are the highest UX correctness risks; freeze old navigation and table behavior first, then update characterization tests as intentional change. The existing member-panel navigation and access requirements overlap, so archive both deltas together with implementation, not before.
- The action-oriented home count and matrix query must remain fresh and scoped. Measure representative 500-member fixture pagination; 50 records and <=200 matrix cells per page, no extra query per row. Do not add dashboard totals, a year-wide unbounded fetch or duplicate financial calculations.
- Existing expired-session behavior #45 remains tracked. The fresh-context scope review surfaced window boundary semantics, switch placement, the current navigation integration test and the Operator authorization registry. This revision addresses those points. The review applies to the specification and simulated design. Application QA takes place with implementation.

## 📝 Decisions in play

The product brief says under D34, “The members list has one row per Member, with the paid years as text, not a column per year.” [D51](../research/decisions/d51-member-dues-views.md) replaces the text-only restriction and retains one row per Member and the compact option. [D52](../research/decisions/d52-distinct-workspace-navigation.md) replaces shared navigation and the older single-link Operator navigation presentation. D37–D41 role and landing semantics, D33, D35, D45, N02, R01/R06/R09 and D24 govern the design. D15/D17 matching changes are tracked in #87.

## 📋 Phasing

1. Shared visual primitives and auth screens (no behavioral changes).
2. Role-specific workspace navigation and Member presentation (cohesive change with tests).
3. Operator overview and register/form presentation (read-only overview addition; existing actions unchanged).
4. Compact/matrix Member list with bounded year window (read-only view addition).
5. Cross-journey responsive verification, decision records and Delta archive.

One cohesive specification because the shared identity and role-specific application structure are the product capability; phases are independently testable and shippable. Do not make #87 a prerequisite. Separate implementation PRs are allowed if each phase leaves the app usable, and capability archival accompanies the phase implementing its Delta.

Under [ADR-0005](../../../docs/adr/0005-gitflow-branching.md), the design branch and implementation branches start from `develop`, and their PRs target `develop`. The design PR references #86. Issue closure belongs to the implementation PR that completes #86 and meets its acceptance criteria.

## 📋 Implementation Plan

### Phase 1 — shared visual foundation

1. Capture current authenticated screenshots using the demo on `develop`. Compare them with the approved prototype linked above before changing application source.
2. Update semantic tokens and shared presentational primitives; prove contrast on actual surfaces, no raw colours, both OS modes and native controls. Exit: `design-tokens.test.ts`, `npm run check`.
3. Restyle `sign-in` and `no-membership` pages without touching auth actions/guards or adding controls. Exit: existing sign-in/no-role/error journeys and responsive screenshots.

### Phase 2 — workspaces and Member presentation

4. Characterize combined navigation and role cases before changing code. Include `panel-nav.int.test.ts` and add the missing dual-role journey. Run the tests against the unchanged application and commit characterization alone. Reuse fixtures and verify both single-role paths and the no-role redirect.
5. Introduce explicit shell variants, workspace-local link model, visible conditional switch, active indication, responsive navigation and drawer/fallback. Keep guards, Suspense and semantic landmarks. Update the characterization tests to new contract. Exit: navigation unit, keyboard/drawer/no-JS checks, both-role E2E and guard enforcement; no change in permissions.
6. Restyle card, history and details using their existing DTOs/components; preserve card date meaning and privacy, empty states and read-only form contract. Exit: existing member card/details/history tests, long name and paid/unpaid appearance checks.

### Phase 3 — Operator overview and operational pages

7. Add scoped unsettled count helper and guarded overview, with explicit loading/error/zero states and links to existing destinations. Exit: integration test for wrong scope and fresh counts, zero/failure behavior; E2E shortcut navigation.
8. Restyle register and add/edit/import/settle/delete forms within fluid workspace, preserving every action, mark, validation and redirect. Exit: existing transfer/settlement/import/deletion E2E, including demo split transfer and deletion impact, and narrow-screen local scrolling; #87 unchanged.

### Phase 4 — both Member dues views

9. Freeze current compact-only behavior, no-controls behavior and parser semantics using `members-list.test.tsx`, `list-members.int.test.ts`, existing page-param tests, green on unchanged code; commit characterization alone. Document the intentional D34 presentation supersession.
10. Add bounded year-window parsing and route links. Build the matrix projection on the existing ledger and scoped list snapshot. Register the matrix invocation of `listMembers` in the Operator authorization registry. Test invalid/repeated inputs, Warsaw year boundary, 1900/9999 bounds, off-grid windows, 10-year display cap, pre-start with old allocation, unpaid gap, partial, paid advance and empty future. Exit: unit and wrong-scope/denied integration tests, including unchanged compact summaries.
11. Add view selector and semantic matrix, range and page navigation; ensure stable order, local scroll and full partial amounts, link behavior without JS. Update characterization tests to preserve compact assertions and assert matrix/view controls. Exit: unit and E2E view navigation, 51-member pagination, invalid URLs, data refresh after settlement/deletion, 500-member representative fixture.

### Phase 5 — verify and archive

12. Verify visual states at 360/390, 1024 and 1440 CSS px, both OS modes, 200% zoom, reduced motion, keyboard and screen reader checks. Capture evidence and compare to accepted design. Run `npm run check`, `npm run build`, `npm run test:integration`, `npm run test:e2e`; report results and any unavailable checks. Verify existing `/healthz`, `/operator` not-found and protected URLs. Independent review and risk reassessment per SDLC; no self-asserted approval.
13. Include the implemented Delta in `.ai/specs/capabilities/member-panel.md`, `access.md`, `members-list.md` and new `application-layout.md` in the associated implementation PR so it lands on `develop` with the code. Update README screenshots and demo documentation as needed. Close #86 after implementation acceptance. Track #87 separately.
