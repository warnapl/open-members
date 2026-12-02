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

The system SHALL use a consistent visual identity on Member and Operator pages, `/sign-in` and `/no-membership`. Pages SHALL follow the operating-system light/dark setting unless the signed-in account has chosen Jasny or Ciemny in a workspace (see „Appearance choice per account”). `/sign-in` and `/no-membership` SHALL always follow the operating system. Controls SHALL be visible, labelled and keyboard-accessible, and no information SHALL be hidden behind page-wide horizontal scroll or colour-only indicators.

### Scenario: Appearance and width

- WHEN a user with no saved choice opens the app with the OS in light and in dark mode, at 360 and 1440 CSS px
- THEN the workspace follows the OS, all available actions and textual statuses remain accessible, and only wide data tables scroll, inside labelled regions.

### Scenario: Signed-out and no-role screens

- WHEN `/sign-in` or `/no-membership` is displayed, including right after an account with a saved Ciemny choice signed out
- THEN it follows the OS setting, with shared styling, without auth controls, access changes or panel data.

Source: .ai/specs/2026-12-01-appearance-switch.md

## Requirement: Appearance choice per account

The system SHALL offer a „Wygląd” button in the Member and Operator workspaces. Each press SHALL move the choice to the next of Jasny, Ciemny and Systemowy, apply it at once, and announce it. The choice SHALL be remembered per signed-in account in the browser and applied from the first paint on a later full load. Systemowy SHALL forget the choice and follow the operating system.

### Scenario: Choose and keep

- WHEN Kuba, with the OS in light mode, presses „Wygląd” twice (Jasny, then Ciemny) and reloads `/me`
- THEN the page is dark from the first paint and the button reads „Wygląd: ciemny”.

### Scenario: Back to the device

- WHEN Kuba presses „Wygląd” again (Systemowy) with the OS in dark mode
- THEN the page is dark, the button reads „Wygląd: systemowy”, and after he switches the OS to light the page is light.

### Scenario: Two accounts on one browser

- WHEN Kuba has chosen Ciemny and signs out, and Ewa signs in on the same browser
- THEN `/sign-in` follows the OS, Ewa's workspace follows the OS (she chose nothing), and when Kuba signs in again his workspace is dark.

### Scenario: Keyboard and reduced motion

- WHEN the button is focused and activated with Enter or Space, with reduced motion requested
- THEN each activation moves one step, the new choice is announced, and the icon changes without turning or scaling.

Source: .ai/specs/2026-12-01-appearance-switch.md
