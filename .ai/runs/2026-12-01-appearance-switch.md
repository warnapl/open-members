# Application layout: choose light, dark or system appearance (#101)

Source doc: .ai/specs/2026-12-01-appearance-switch.md

## Goal

A Member or Operator presses one „Wygląd” button in their workspace to step through Jasny → Ciemny → Systemowy. The choice is kept for that account in that browser and applied from the first paint. `/sign-in` and `/no-membership` keep following the device.

## Scope

All three phases of the spec in one PR. Phase 1 alone changes nothing visible, and Phase 3 archives the whole Delta, so splitting would ship a PR with no user value.

- `apps/web/src/app/globals.css`: the `@custom-variant dark` and the dark tokens in a `@variant dark` block inside `:root`. Icon, label and motion rules for the button.
- `apps/web/src/app/layout.tsx`: the `<head>` script, `AppearanceRouteGuard`, `suppressHydrationWarning`.
- New `apps/web/src/features/appearance/`: `appearance.ts`, `appearance-script.ts`, `appearance-key.ts`, `components/appearance-sync.tsx`, `components/appearance-route-guard.tsx`, `components/appearance-button.tsx`, with unit tests.
- `apps/web/src/features/auth/components/panel-shell.tsx`, `operator-menu` slot: the button in the Member header, the Operator sidebar and the drawer.
- `apps/web/e2e/appearance.spec.ts`.
- `apps/web/AGENTS.md` UI rules; archive into `.ai/specs/capabilities/application-layout.md`.

## Non-goals

- No schema, query, Server Action, route or cookie change. No new dependency (no `motion`, no `lucide-react`, no jsdom).
- No change to any colour value.
- No appearance control on `/sign-in` or `/no-membership`.

## Decisions recorded for this run

- The spec's status line reads „Proposed”. Its spec PR #103 asked for overrides before merge, and the product owner merged it on 2026-12-01 with none. The run treats the four defaults (Q1–Q4) as accepted.
- The component test (Phase 2 step 1) uses the repository's existing pattern: `renderToStaticMarkup` for the markup, and the pure `setAppearance` against a stub `document`/`localStorage` for the press. The repository has no DOM test environment, and adding one is a new dependency. The press, announcement and motion in a real browser are covered by the E2E.

## Implementation plan

### Phase 1: Theme selection by attribute

1. Characterize: `e2e/appearance.spec.ts` checks `/me` and `/sign-in` follow the OS (`color-scheme` and `--background`) in light and dark. Green on unchanged code, committed alone.
2. CSS: custom variant, dark values moved into `@variant dark` inside `:root`; retarget `design-tokens.test.ts` and add the variant test; extend the E2E to the six OS × choice combinations and a `dark:` utility.
3. Pure helpers and the head script with Vitest tests.
4. Head script, route guard, account key and `AppearanceSync`; E2E for first paint, `/sign-in` and the redirect case.

### Phase 2: The button

5. `AppearanceButton` (compact and full), icon/label CSS, live region, motion; tests.
6. Placement in `PanelNav`'s three slots; narrow-header check at 360/390/420 px.
7. E2E for the ADDED scenarios, the `dark:` utility on both paths and the two-tab `storage` event; update the MODIFIED requirement's frozen scenarios.

### Phase 3: Record

8. `apps/web/AGENTS.md` theme and token rules.
9. Archive the Delta into `.ai/specs/capabilities/application-layout.md`.

## Risks

- Dark tokens rely on Tailwind expanding `@variant dark` inside `:root`; the E2E checks the computed values for all six combinations, and the build output is inspected once.
- The inline script needs a hash or nonce if a CSP is added later; recorded in its comment.
- A brief wrong theme on a full load is possible when two accounts share a browser (spec, Edge cases).

## Progress

PR: #104

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Theme selection by attribute

- [x] 1.1 Characterize the OS-driven appearance of /me and /sign-in — 35e8e983
- [x] 1.2 Select dark tokens through the custom dark variant — 81cbc196
- [x] 1.3 Add the appearance helpers and the head script source — f242a038
- [x] 1.4 Apply the choice with the head script, route guard and sync — e9192dae

### Phase 2: The button

- [x] 2.1 Add the appearance button — e9f15db0
- [x] 2.2 Place the button in the workspace chrome — 4d1bad8c
- [x] 2.3 Cover the choice journeys end to end — 4bf951b6

### Phase 3: Record

- [x] 3.1 Update the theme and token rules in apps/web/AGENTS.md — 9ac10417
- [x] 3.2 Archive the Delta into the application-layout capability — 89a158a2
- [x] Post-review fix: hold the head script to the workspace path rule — 5a096954
- [x] Owner feedback: footer actions fill the sidebar and drawer, left-aligned like the panel links — a2134681
- [x] Owner feedback: pointer cursor over enabled buttons — 2a9226c6
