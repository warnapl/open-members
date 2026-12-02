# Capability: members-list

An Operator sees every Member of their Organization with the dues years each has fully or partly paid, read only and paged.

## Requirement: An Operator sees every Member with their paid dues years

The system SHALL list every Member of the Operator's Organization, one row each, with membership number padded to at least four digits, last and first name, fully paid and partial dues years, sorted by last name, first name and membership number. The compact view SHALL show fully paid years as ranges and single years, with gaps preserved, and „Opłacone: brak” when none. The matrix view SHALL show the same Members and ledger-derived status for each year of the selected bounded window. A Member is a member profile; an Operator without one is not listed.

### Scenario: Compact paid ranges

- WHEN 2021–2023 and 2025 are fully paid and 2024 has no allocation
- THEN compact view reads „Opłacone: 2021–2023, 2025”.

### Scenario: Matrix gap and pre-start

- WHEN a Member started in 2022 and 2022–2023 and 2025 are paid, and nothing is allocated for 2024
- THEN the 2022–2025 window shows 2022–2023 and 2025 paid and 2024 unpaid. A bookmarked 2021–2024 window shows 2021 as not applicable.

### Scenario: Default matrix window

- WHEN an Operator first opens the list in Warsaw calendar year 2026
- THEN „Lista” is active on the left of „Lata”. Choosing „Lata” shows 2026–2029, and Previous opens 2022–2025.

### Scenario: Advance year

- WHEN a future year is fully paid and the following future year has no allocation
- THEN the matrix shows the former as paid and the latter as a future year, not overdue.

### Scenario: Account-independent stable list

- WHEN a Member has no account or is also an Operator, and several Members share a name
- THEN both views include every Member profile (no Operator-only accounts), sorted by last name, first name and membership number.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: A partly paid year is shown apart with what is still due

Only fully paid years SHALL appear under „Opłacone”. Compact view SHALL show all partly paid years on a „Częściowo:” line below „Opłacone”, ascending with each remaining amount. Matrix view SHALL mark each partly paid year explicitly and show its exact remaining amount. Both SHALL reflect the ledger on the next load.

### Scenario: Partial year

- WHEN 60,00 zł of a 120,00 zł Rate is allocated for 2026
- THEN compact view shows „Częściowo: 2026 (brakuje 60,00 zł)” and matrix marks 2026 partial with 60,00 zł remaining.

### Scenario: Several partial years

- WHEN 2025 and 2026 are partial
- THEN compact shows both in ascending order with amounts, and matrix shows each in the appropriate visible cell.

### Scenario: Completion

- WHEN a new Settlement completes that year
- THEN the next load marks it fully paid in both views.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: The members list is paged

The system SHALL show 50 Members per page with the total and, when there is more than one page, the page number and links to the previous and next page.

### Scenario: One page

- WHEN the Organization has 12 Members
- THEN all 12 rows and „Członków: 12” are shown, with no page number and no page links

### Scenario: Second page

- WHEN the Organization has 51 Members and the Operator opens „Następna strona”
- THEN page 2 of 2 shows the last Member in the sort order, and „Członków: 51”

### Scenario: Page out of range

- WHEN the Operator opens `/backoffice/members?page=99` or `?page=abc`
- THEN the last page or the first page is shown

### Scenario: Empty Organization

- WHEN the Organization has no Members
- THEN the page shows „W organizacji nie ma jeszcze członków.” and no table

Source: .ai/specs/implemented/2026-11-26-operator-panel-members-list.md, modified by .ai/specs/implemented/2026-11-27-operator-panel-backoffice.md

## Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues. It SHALL offer compact and matrix view selection, year-window navigation in matrix view, and existing pagination, but no search, data filter, export, Member edit or allocation controls. Unrecognized URL parameters SHALL remain ignored. The Operator home and navigation SHALL offer „Członkowie”.

### Scenario: Denied access

- WHEN a Member without Operator role opens the list with either view parameter
- THEN the request redirects to `/me` without Member-list data.

### Scenario: Organization isolation

- WHEN another Organization has the same member number and Allocations
- THEN neither view includes its data or counts its Allocations.

### Scenario: View controls

- WHEN an Operator changes view or navigates a year window
- THEN the same clamped Member page is shown in that view, and no data is saved; `q` and `export` remain ignored.

Source: .ai/specs/implemented/2026-11-29-application-layout.md
