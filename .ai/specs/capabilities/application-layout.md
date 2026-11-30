# Capability: application-layout

Members and Operators navigate workspaces suited to their roles. Operators can see how many transfers need settlement.

## Requirement: Operator navigation and overview support existing work

The system SHALL offer „Zaplecze”, „Członkowie” and „Przelewy” in every Operator workspace page; at narrow widths the destinations SHALL be accessible through a drawer, and at wide widths through a sidebar. The Operator home SHALL show its Organization's current unsettled Transfer count and direct shortcuts to existing Member list, Transfer register, manual entry and CSV import routes. Failed count loading SHALL be explicitly distinguishable from zero.

### Scenario: Outstanding work

- WHEN an Operator opens `/backoffice` with three unsettled Transfers in their Organization
- THEN the overview shows three and an actionable route to the register, with shortcuts to add/import and members.

### Scenario: No work or unavailable count

- WHEN there are no unsettled Transfers, or the count cannot be read
- THEN the overview shows the zero state or a clear unavailable message respectively, and shortcuts remain available.

### Scenario: Narrow menu

- WHEN an Operator at 390 CSS px opens and dismisses the drawer with keyboard or touch
- THEN all authorized destinations are reachable and focus returns appropriately; at wide width the sidebar supplies those same destinations.

Source: .ai/specs/implemented/2026-11-29-application-layout.md

## Requirement: Shared appearance and accessible layout

The system SHALL use a consistent visual identity on Member and Operator pages, `/sign-in` and `/no-membership`, follow the operating-system light/dark setting, provide visible labelled keyboard-accessible controls and avoid hiding information behind page-wide horizontal scroll or colour-only indicators.

### Scenario: Appearance and width

- WHEN a user opens the app in light and dark modes at 360 and 1440 CSS px
- THEN the appropriate workspace, all available actions and textual statuses remain accessible; only wide data tables may scroll inside labelled regions.

### Scenario: Signed-out and no-role screens

- WHEN `/sign-in` or `/no-membership` is displayed
- THEN shared visual styling is applied without adding auth controls, changing access rules or exposing panel data.

Source: .ai/specs/implemented/2026-11-29-application-layout.md
