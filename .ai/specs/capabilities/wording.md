# Capability: wording

Members and Operators read app copy that fits every Organization, whether or not it has a board.

## Requirement: The app's own copy names no board

The app's own copy (every string in its source, seed and tests) SHALL contain no „zarząd” in any form, and the test suite SHALL fail when it does. User data, such as Member names, Organization names and Transfer titles from a bank export, is not copy and may contain the word.

### Scenario: Contributor adds copy naming the board

- WHEN a tracked file under `apps/web`, outside `node_modules` and `.next`, contains „zarząd”, „Zarządu” or „zarzadem”
- THEN `npm run check` fails and names the file and line

Source: .ai/specs/implemented/2026-11-27-member-panel-neutral-wording.md
