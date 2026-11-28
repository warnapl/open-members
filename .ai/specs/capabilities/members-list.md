# Capability: members-list

An Operator sees every Member of their Organization with the dues years each has fully or partly paid, read only and paged.

## Requirement: An Operator sees every Member with their paid dues years

The system SHALL list every Member of the Operator's Organization, one row each, with the membership number as `#0000`, the last and first name, and the fully paid dues years as text, sorted by last name, first name and membership number. A Member is a member profile; an Operator without one is not listed.

### Scenario: Paid years as a range

- WHEN Ewa's start year is 2021 and 2021–2025 are each fully paid
- THEN her row reads „Opłacone: 2021–2025”

### Scenario: A gap in the paid years

- WHEN 2021–2023 and 2025 are fully paid and nothing is allocated for 2024
- THEN the row reads „Opłacone: 2021–2023, 2025”

### Scenario: No fully paid year

- WHEN a Member has no fully paid year
- THEN the row reads „Opłacone: brak”

### Scenario: Members without an account, and Operators

- WHEN a member profile has no account, or belongs to an Operator
- THEN it is listed like any other Member, and an Operator without a member profile has no row

### Scenario: Sort order

- WHEN the Organization has Nowak Ewa (#0002), Nowak Adam (#0005), Nowak Adam (#0003) and Kowal Jan (#0001)
- THEN the rows read Kowal Jan, Nowak Adam (#0003), Nowak Adam (#0005), Nowak Ewa

Source: .ai/specs/2026-11-26-operator-panel-members-list.md, modified by .ai/specs/2026-11-28-access-operator-without-membership.md

## Requirement: A partly paid year is shown apart with what is still due

Only fully paid years SHALL appear under „Opłacone”. The system SHALL show all partly paid years on one „Częściowo:” line below „Opłacone”, in ascending year order, with the amount still due for each.

### Scenario: Partial year

- WHEN 2021–2025 are fully paid and 60,00 zł of a 120,00 zł Rate is allocated for 2026
- THEN the row reads „Opłacone: 2021–2025” and „Częściowo: 2026 (brakuje 60,00 zł)”

### Scenario: Several partial years

- WHEN a Member still owes 60,00 zł for 2025 and 20,00 zł for 2026 after partial payments
- THEN the row includes one line „Częściowo: 2025 (brakuje 60,00 zł), 2026 (brakuje 20,00 zł)”

### Scenario: Top-up completes the year

- WHEN a second Settlement allocates the remaining 60,00 zł for 2026
- THEN the next load reads „Opłacone: 2021–2026” and no „Częściowo” line

Source: .ai/specs/2026-11-26-operator-panel-members-list.md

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

Source: .ai/specs/2026-11-26-operator-panel-members-list.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md

## Requirement: Only Operators see the members list, and only their Organization's Members

The system SHALL show the members list only to Operators, with only their Organization's Members and dues, and SHALL offer no search, filter or export.

### Scenario: Member opens the list

- WHEN a Member without the Operator role opens `/backoffice/members`
- THEN they are redirected to `/me` and the response holds no list data

### Scenario: Another Organization

- WHEN Organization B has a Member with the same membership number and Allocations for the same years
- THEN the Operator of A sees only A's Members, and A's years do not count B's Allocations

### Scenario: No search, filter or export

- WHEN an Operator opens the list
- THEN it has no input, button or link other than the page links, and a query string other than `page`, such as `?q=Nowak` or `?export=csv`, changes nothing

### Scenario: Entry point

- WHEN an Operator opens „Zaplecze”
- THEN it offers „Członkowie”, which opens the list

Source: .ai/specs/2026-11-26-operator-panel-members-list.md, modified by .ai/specs/2026-11-27-operator-panel-backoffice.md
