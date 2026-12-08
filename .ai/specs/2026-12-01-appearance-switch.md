# Application layout: choose light, dark or system appearance

Status: **Proposed, 2026-12-01.** On issue #101 the product owner answered the ticket questions (kind of control, where it appears, storage per account) and accepted design revision 2. The four implementation defaults under Resolved assumptions are open for override on the spec PR.

Issues: #101

Issue: [#101](https://github.com/warnapl/open-members/issues/101). Depends on: [#86](https://github.com/warnapl/open-members/issues/86), shipped in `6c67b423`.

Extends: .ai/specs/implemented/2026-11-29-application-layout.md

Supersedes: .ai/specs/implemented/2026-11-29-application-layout.md — sections: Architecture › Visual foundation, in part (the clauses „No … `.dark` class or appearance switch” and „Use the existing OS media query and `color-scheme`”)

## 📝 TLDR

Members and Operators see whatever light or dark appearance their device uses, and the app offers no way to choose. This spec adds one „Wygląd” button to the Member and Operator workspaces. Each press steps through Jasny → Ciemny → Systemowy, and the choice is remembered for that account in that browser. Systemowy, the default, keeps today's behaviour. `/sign-in` and `/no-membership` always follow the device.

## 📝 Resolved assumptions (autonomous defaults)

The owner's decisions (2026-12-01, issue #101) are fixed: a single cycling button like the [animate-ui theme toggler button](https://animate-ui.com/docs/primitives/animate-ui/theme-toggler-button), the workspaces only, one choice per signed-in account in each browser with no schema change, and the auth pages follow the device. These implementation questions were left open and are answered here with reversible defaults:

| Q   | Question                                         | Applied default                                                                                                                                                                                                             | Why                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Where is the choice stored?                      | `localStorage`, not a cookie. Only an inline script and the button read it.                                                                                                                                                 | The issue proposed a cookie read by the root layout. Under Cache Components, reading `cookies()` in the root layout makes every segment below it blocking (Next 16 guide „Preventing flash before hydration”, Themes). The server never needs the value. |
| Q2  | How is the account identified in the browser?    | A key derived on the server as the first 16 hex characters of SHA-256(`"appearance:" + userId`), passed to the client components. Never the raw user id.                                                                    | Someone else using a shared browser can read its storage. An unsalted hash only keeps the raw id from casual reading; it is no secret to anyone who can enumerate ids, and it needs to be none, because the stored value is only a colour preference.    |
| Q3  | How are the dark tokens selected by either path? | **Owner's choice, 2026-12-01:** write each dark value once, next to its light value, in a Tailwind `@variant dark { … }` block inside `:root`. The same `@custom-variant dark` drives the tokens and the `dark:` utilities. | Tailwind generates both selectors (OS dark unless Jasny; explicit Ciemny) from one source, so the two paths can't drift apart. Checked with the repository's Tailwind 4.3.5 and in Chromium (UI/UX, Verified).                                           |
| Q4  | How is the icon animated?                        | CSS transitions only. No `motion`, no animate-ui registry install.                                                                                                                                                          | A new dependency needs approval (root `AGENTS.md`). The accepted design's turn, shrink and blur need nothing more than CSS.                                                                                                                              |

## 📝 Problem Statement

Today `apps/web/src/app/globals.css` selects the dark tokens only through `@media (prefers-color-scheme: dark)`. `apps/web/AGENTS.md` says „Do not add a `.dark` class or a theme switch”, and the #86 layout spec says the same. Someone who wants the other look has to change their whole device. Examples: an Operator settling Transfers in the evening on a light-themed office PC, or a Member whose phone is set to dark and who finds the dues table easier to read in light. The product owner asked for the choice on 2026-12-01 (#101), and for each account on a shared browser to keep its own.

## 📝 Prior spec drift

None material. The #86 Visual foundation describes the current code: the OS media query, `color-scheme`, no `.dark` class. This spec changes that behaviour on purpose; nothing in it restores drifted behaviour.

## 📝 Proposed Solution

1. **Theme selection by attribute.** `<html>` carries `data-theme="light"` or `data-theme="dark"` when the signed-in account chose one. Without it, the OS decides as today. The tokens keep their values; each dark value moves into a `@variant dark` block beside its light value (Q3).
2. **No flash on load.** A static inline script in the root layout's `<head>` runs before the first paint. It applies the choice saved for the account that last used a workspace in this browser, and only when the path is exactly `/me` or `/backoffice`, or starts with `/me/` or `/backoffice/`. The root layout stays static.
3. **Correct account on every navigation.** A small client component in the workspace chrome applies the current account's choice when it mounts and records that account as the last one. It never clears the attribute on unmount: the next workspace's chrome streams behind a Suspense fallback, so clearing there would flash the device theme on a workspace switch. A separate route guard in the root layout clears the attribute whenever the path is outside the workspaces. That covers sign-out, `/no-membership`, and a server `redirect()` from a guard after the head script has already run (an expired session on a full load of `/me`).
4. **The button.** It sits in the panel chrome and is a client component. Each press calls one shared `setAppearance(key, value)`, which writes storage, updates the attribute and dispatches a change event. CSS picks the icon and label from the attribute on `<html>`, so the server render always matches, there is no hydration mismatch, and the sidebar and drawer instances always agree. The button has no state-dependent `title`, since that could only be correct after hydration.

### Alternatives considered

- **Cookie read by the server in the root layout.** It would put the right attribute in the HTML, but it blocks every route under Cache Components and adds per-request work for a cosmetic preference (Q1).
- **Storing the choice on the account.** It would follow the person across devices, but the owner turned it down because it needs a migration and a Server Action.
- **Two hand-written dark blocks** (the OS media block re-selected as `:root:not([data-theme="light"])`, plus an identical `:root[data-theme="dark"]` block, with a test keeping them equal). It's the smallest diff, but every colour change would have to be made twice. The owner rejected it (Q3).
- **`light-dark()` tokens.** One value per token and `color-scheme: light dark` on `:root`. It's elegant, but it rewrites every token and the contrast tests' parser, and it fails completely in browsers older than 2024. Possible later (Q3).
- **A menu (revision 1) or a segmented control.** The owner rejected these for a single cycling button.

### Research (direction check)

next-themes, the de-facto React solution, uses the same three parts: an attribute on `<html>`, a blocking inline script, and a `system` mode that defers to `prefers-color-scheme`. Like animate-ui, it puts `system` in the cycle. Neither keys the choice by account, because they have no notion of one. That part is specific to Open Members and lives entirely in the key (Q2).

## 📝 Architecture

New area `apps/web/src/features/appearance/`:

| File                                    | Kind          | Responsibility                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appearance.ts`                         | pure          | `type Appearance = "light" \| "dark" \| "system"`, `nextAppearance` (light → dark → system → light), `parseStoredAppearance` (anything other than `light`/`dark` is `system`), storage key names, Polish labels. Unit-tested.                                                                                                                                                      |
| `appearance-script.ts`                  | pure          | The inline script source as a string constant, built from `appearance.ts` names, and `isWorkspacePath(path)` (`/me`, `/me/…`, `/backoffice`, `/backoffice/…` only; not `/members`). The script applies only on workspace paths, wraps all storage access in `try/catch`, and sets only `light` or `dark`. Unit-tested by running it against a stub `document`/`localStorage`.      |
| `appearance-key.ts`                     | `server-only` | `appearanceKey(userId)`: Web Crypto SHA-256, truncated (Q2). Web Crypto runs in both Node and the Worker build. `node:crypto` `createHash` (synchronous, also available under `nodejs_compat`) is an equal choice.                                                                                                                                                                 |
| `components/appearance-sync.tsx`        | client        | One per workspace, in `PanelNav`. Mount: read `om-appearance:{key}`, set or remove `data-theme`, write `om-appearance:last = key`, with a layout effect so it lands before paint. It listens for `storage` events on its key (another tab changed the choice) and for the change event, and owns the single polite live region that announces „Wygląd: jasny”. No unmount cleanup. |
| `components/appearance-route-guard.tsx` | client        | Rendered once in the root layout, inside `<Suspense fallback={null}>` if the build requires it for `usePathname()`. Whenever the path is not a workspace path, it removes `data-theme`, with a layout effect. On `pageshow` with `persisted` (back-forward cache) it re-checks the path.                                                                                           |
| `components/appearance-button.tsx`      | client        | `compact` (44 px icon) and full („Wygląd” plus the value) variants; the press handler calling `setAppearance`; CSS-driven icon and label (Proposed Solution 4). No live region of its own: two instances (sidebar and drawer) must not announce twice.                                                                                                                             |

Changes to existing code:

- `src/app/layout.tsx`: the `<head>` script (Next's documented pattern), `AppearanceRouteGuard`, and `suppressHydrationWarning` on `<html>`, since the script edits that attribute before hydration.
- `src/app/globals.css`: the custom variant, defined once and matching `<html>` itself as well as its descendants:

  ```css
  @custom-variant dark {
    @media (prefers-color-scheme: dark) {
      &:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *) {
        @slot;
      }
    }
    &:where([data-theme="dark"], [data-theme="dark"] *) {
      @slot;
    }
  }
  ```

  The current `@media (prefers-color-scheme: dark) { :root { … } }` block is removed. Each of its declarations, `color-scheme: dark` included, moves into one `@variant dark { … }` block nested at the end of `:root`. The values don't change. The same variant makes the existing `dark:` utilities (in `button.tsx`, `combobox.tsx`, `input.tsx` and `native-select.tsx`) follow the choice. The file also gets the icon/value visibility rules and the reduced-motion rules.

- `src/features/auth/components/panel-shell.tsx` (`PanelNav`): it already has `requireOrgContext()`, so it computes `appearanceKey(context.userId)`, renders one `AppearanceSync`, and places `AppearanceButton` in the Member header, the Operator sidebar footer and the `OperatorMenu` drawer.
- `apps/web/AGENTS.md`: replace „Dark mode follows the operating system. Do not add a `.dark` class or a theme switch.” with the new rule, and update the token rule: a new token gets its light value in `:root`, its dark value in the `@variant dark` block inside `:root`, and a mapping in `@theme inline`.

```mermaid
flowchart LR
  subgraph Browser
    S[head script<br/>new] -->|first paint| H[html data-theme]
    Y[AppearanceSync<br/>new] --> H
    B[AppearanceButton<br/>new] --> H
    G[AppearanceRouteGuard<br/>new, root layout] -->|outside workspaces: clear| H
    B --> L[(localStorage<br/>om-appearance:key)]
    S --> L
    Y --> L
  end
  P[PanelNav<br/>existing] -->|appearanceKey userId| Y
  P --> B
  C[globals.css<br/>changed selectors] --> H
```

The server only hashes the user id it already has. Everything else runs in the browser, and no request, query or authorization path changes.

## 📝 Data Model

No schema change. Browser storage only:

| Key                   | Value             | Written by                           | Notes                                                                                                                   |
| --------------------- | ----------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `om-appearance:{key}` | `light` \| `dark` | the button                           | Removed when the account returns to Systemowy. `{key}` is the 16-hex hash from Q2.                                      |
| `om-appearance:last`  | `{key}`           | `AppearanceSync`, on workspace mount | Tells the head script which account's choice to apply on a full load. Never cleared, because sign-out does not need to. |

Neither value is personal data, and neither ever leaves the browser.

## 📝 API Contracts

None. No route, Server Action, query or cookie changes.

## 📝 UI/UX

Prototype: .ai/prototypes/appearance-switch/README.md

The accepted version is revision 2, `index.html` SHA-256 `48ec2424c68e7d760feba88b128ee81cf191cdc06db2b532f84cfbfde7eb2582`. The product owner accepted it on 2026-12-01 („approve rev 2, prototype looks ok”). The accepted scope is the Member header, the Operator sidebar and drawer, the cycle, the icon motion, the narrow header, and `/sign-in` following the device. The prototype's README has the screen table, the walkthrough and the evidence.

- **Placement.** The Operator sidebar has the full button between the panel switch and „Wyloguj”, and the drawer has it above „Wyloguj”. The Member header has the compact icon button beside the sign-out icon. Use `buttonVariants` `ghost`, like the sign-out button, with `size-11` for the compact variant.
- **Cycle.** Jasny → Ciemny → Systemowy → Jasny. From the default Systemowy the first press gives Jasny.
- **Icons.** Monitor (Systemowy), sun (Jasny), moon (Ciemny), drawn as inline SVG in `WorkspaceIcon`'s style (no `lucide-react`). On a press, the old icon turns 90°, shrinks to half size, blurs 2 px and fades, while the new one turns in from −90°. It takes 0.3 s on `cubic-bezier(0.23, 1, 0.32, 1)`, and the button shrinks to 0.97 while pressed. Under `prefers-reduced-motion: reduce` the icons only crossfade, and nothing turns or scales. The page colours change at once; there is no page wipe.
- **Accessible name and announcement.** The accessible name states the current choice: „Wygląd: systemowy” on the compact button; the full button's visible text reads „Wygląd Systemowy”. The text comes from spans that CSS shows or hides by the attribute. `AppearanceSync`'s single polite live region says „Wygląd: jasny” after a press. Unlike the prototype, there is no `title` naming the next step: it depends on stored state, so it could not be rendered correctly on the server. Do not use `aria-pressed`: the button has three states.
- **Narrow header.** A dual-role Member's header (brand, „Zaplecze”, appearance, sign out) must stay on one row at 360 CSS px. If the app's header wraps there (it uses `px-4` and `gap-2` today), reduce its padding and gaps below 420 px as the prototype does. Check this in the browser, not by arithmetic.
- **Tokens.** No new or changed colour values. Contrast is covered by the existing token tests.

### Verified (Q3 mechanism)

On 2026-12-01 a test stylesheet using the custom variant above and `:root { --background: …; @variant dark { color-scheme: dark; --background: …; } }` was compiled with the repository's Tailwind 4.3.5 (`@tailwindcss/node`). It emitted one `:root` rule with the dark values under both the media-query selector and the `[data-theme="dark"]` selector, and a `dark:bg-red-500` utility under the same two selectors. In Chromium, all six combinations behaved as the Delta requires:

| OS    | No choice | Jasny | Ciemny |
| ----- | --------- | ----- | ------ |
| light | light     | light | dark   |
| dark  | dark      | light | dark   |

The check covered `--background`, `color-scheme` and the `dark:` utility. The output keeps CSS nesting (`&`); production minification and the browsers the app supports handle it, and the Phase 1 build step confirms it.

## 📝 Edge Cases & Failure Scenarios

| Case                                                            | What happens                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storage unavailable (blocked, private mode quota) or unreadable | Every read falls back to Systemowy, and writes are caught. The theme still changes for the current page view, but isn't remembered. Nothing throws.                                                                                                                     |
| JavaScript disabled                                             | The script and the button do nothing. The app follows the device, as today. The button is visible but inert; forms aren't affected. Accepted: this is a client-side preference.                                                                                         |
| Full load as account B after account A used this browser last   | The head script applies A's choice; then B's `AppearanceSync` corrects it when the panel chrome commits. A brief wrong theme is possible only in this case: one browser, two accounts, and a full reload or deep link. A soft sign-in from `/sign-in` doesn't hit this. |
| Sign-in (soft navigation from `/sign-in`)                       | `/sign-in` has no attribute. The account's choice applies when the workspace chrome commits; page content streaming earlier may show the device appearance for that moment.                                                                                             |
| Sign-out, `/no-membership`, `/`                                 | `AppearanceRouteGuard` removes the attribute once the path is outside the workspaces, and the script never applies there. They follow the device.                                                                                                                       |
| Expired session or no role on a full load of `/me`              | The head script has applied the last account's choice; the guard's server `redirect()` then lands on `/sign-in` or `/no-membership`, where `AppearanceRouteGuard` clears it. The device theme shows.                                                                    |
| Back button after sign-out (back-forward cache)                 | The restored page keeps its old DOM. On `pageshow` with `persisted`, the route guard re-checks the path; a restored workspace page is then reloaded by the guard's normal session check on the next request. Accepted: any colour mismatch lasts until that navigation. |
| Another tab changes the choice                                  | That tab's `AppearanceSync` receives the `storage` event for its key and applies it.                                                                                                                                                                                    |
| Tampered storage value                                          | Anything other than `light`/`dark` reads as Systemowy. The script only ever writes those two literal attribute values, never the stored string itself.                                                                                                                  |
| OS setting changes while on Systemowy                           | The CSS media query follows at once, as today. On Jasny or Ciemny the attribute wins.                                                                                                                                                                                   |
| Dual-role person switches workspace                             | The attribute stays set: nothing clears it inside the workspaces, and the new chrome's `AppearanceSync` re-applies the same key's value when it streams in. No flash.                                                                                                   |

## 📝 Risks & Impact Review

- **Tokens depend on a Tailwind feature.** The dark values only exist if Tailwind expands `@variant dark` inside `:root`. A Tailwind upgrade that changed that would silently drop dark mode. Mitigation: the Phase 1 E2E checks the computed `--background` and `color-scheme` for all six OS/choice combinations, and the build output is checked as below.
- **Inline script.** It's a static string with no user input, and the app sets no Content-Security-Policy today. If a CSP is added later, this script needs a hash or a nonce. Record that in the script's comment.
- **Superseding an approved spec line.** The #86 Visual foundation forbade an appearance switch. The product owner asked for this change on #101 (2026-12-01); this spec records the supersession, and its PR adds the `Superseded by` line to the #86 spec. No product-brief decision is affected.
- **Rollback.** Revert the PR. Stored `om-appearance:*` keys are then ignored, and the app follows the device again. There's no data to migrate.

## 📝 Decisions in play

- D52 (separate workspace navigation) is unchanged. The button is added to both workspaces' existing chrome.
- No Non-goal or Business rule is touched. N04 (native app) and the brief's scope are unaffected.
- Supersedes only the #86 spec's Visual-foundation clauses, approved by the product owner on #101.

## 📝 Delta

### Capability: application-layout

#### MODIFIED Requirement: Shared appearance and accessible layout

The system SHALL use a consistent visual identity on Member and Operator pages, `/sign-in` and `/no-membership`. Pages SHALL follow the operating-system light/dark setting unless the signed-in account has chosen Jasny or Ciemny in a workspace (see „Appearance choice per account”). `/sign-in` and `/no-membership` SHALL always follow the operating system. Controls SHALL be visible, labelled and keyboard-accessible, and no information SHALL be hidden behind page-wide horizontal scroll or colour-only indicators.

##### Scenario: Appearance and width

- WHEN a user with no saved choice opens the app with the OS in light and in dark mode, at 360 and 1440 CSS px
- THEN the workspace follows the OS, all available actions and textual statuses remain accessible, and only wide data tables scroll, inside labelled regions.

##### Scenario: Signed-out and no-role screens

- WHEN `/sign-in` or `/no-membership` is displayed, including right after an account with a saved Ciemny choice signed out
- THEN it follows the OS setting, with shared styling, without auth controls, access changes or panel data.

Frozen by: `apps/web/e2e/appearance.spec.ts`

#### ADDED Requirement: Appearance choice per account

The system SHALL offer a „Wygląd” button in the Member and Operator workspaces. Each press SHALL move the choice to the next of Jasny, Ciemny and Systemowy, apply it at once, and announce it. The choice SHALL be remembered per signed-in account in the browser and applied from the first paint on a later full load. Systemowy SHALL forget the choice and follow the operating system.

##### Scenario: Choose and keep

- WHEN Kuba, with the OS in light mode, presses „Wygląd” twice (Jasny, then Ciemny) and reloads `/me`
- THEN the page is dark from the first paint and the button reads „Wygląd: ciemny”.

##### Scenario: Back to the device

- WHEN Kuba presses „Wygląd” again (Systemowy) with the OS in dark mode
- THEN the page is dark, the button reads „Wygląd: systemowy”, and after he switches the OS to light the page is light.

##### Scenario: Two accounts on one browser

- WHEN Kuba has chosen Ciemny and signs out, and Ewa signs in on the same browser
- THEN `/sign-in` follows the OS, Ewa's workspace follows the OS (she chose nothing), and when Kuba signs in again his workspace is dark.

##### Scenario: Keyboard and reduced motion

- WHEN the button is focused and activated with Enter or Space, with reduced motion requested
- THEN each activation moves one step, the new choice is announced, and the icon changes without turning or scaling.

## 📋 Phasing

- **Phase 1 — theme selection by attribute.** CSS selectors, the `dark:` variant, the head script and the sync component. Nothing is visible yet: with no stored value, behaviour is unchanged. It ships on its own.
- **Phase 2 — the button.** Placement, cycle, announcement, motion and the narrow header. It makes Phase 1 usable.
- **Phase 3 — record.** The `AGENTS.md` rule and the Delta archive.

## 📋 Implementation Plan

### Phase 1 — theme selection by attribute

1. **Characterize.** Add `apps/web/e2e/appearance.spec.ts`. With `colorScheme: "dark"`, Kuba's `/me` and `/sign-in` have `color-scheme: dark` on `html` and the dark background token. With `colorScheme: "light"`, both are light. Run it green on unchanged code and commit it alone.
2. **CSS.** In `globals.css`, add the `@custom-variant dark` above, and move every dark declaration into `@variant dark { … }` at the end of `:root`, removing the media block. Retarget `design-tokens.test.ts`: the light set is `:root`'s own declarations up to the nested `@variant dark {`, and the dark set is that block's declarations. Keep all existing assertions: every colour has a dark value, `color-scheme` is light/dark, contrast holds in both modes, and the status tokens exist. Add a test that the custom variant names both `prefers-color-scheme: dark` with `:not([data-theme="light"])` and `[data-theme="dark"]`, each matching the element itself (`:root`, `[data-theme="dark"]`) as well as its descendants. Extend the Phase 1 E2E to all six OS × choice combinations (stored value seeded): computed `--background`, `color-scheme`, and one `dark:` utility. `npm run check` and `npm run build` stay green, and the app looks the same with no choice stored.
3. **Pure helpers and script.** Add `appearance.ts` and `appearance-script.ts` with Vitest tests: the cycle order, parsing, `isWorkspacePath` (`/me`, `/me/payments` and `/backoffice/members` yes; `/members`, `/meetings`, `/sign-in` and `/` no), and the script against stubs (a path outside the workspace does nothing; `light`/`dark` set the attribute; a missing or garbage value, or storage that throws, does nothing).
4. **Head script, route guard and sync.** In `layout.tsx`, add the `<head>` script, `AppearanceRouteGuard` and `suppressHydrationWarning`. Add `appearance-key.ts` with a unit test (stable 16-hex output, different users get different keys, the raw id never appears) and `AppearanceSync` in `PanelNav`. Extend the E2E: with `om-appearance:{key}` = `dark` seeded through `page.evaluate` (the key read from `om-appearance:last` after a first visit) and the OS light, reload `/me` and it is dark. Prove the first paint with `page.addInitScript` recording `data-theme` at `DOMContentLoaded`, before hydration. `/sign-in` stays light, and so does `/sign-in` after loading `/me` with the session cookie cleared (redirect case).

### Phase 2 — the button

1. **Button component.** Add `AppearanceButton` (compact and full), with the icon/label CSS, the live region, `title` and the motion rules. Add a component test that one press applies the next choice and writes storage, and that it announces.
2. **Placement.** Put it in `PanelNav`'s three slots. Check the dual-role Member header at 360, 390 and 420 px in the browser, and tighten the narrow-header padding only if it wraps.
3. **E2E.** Extend `appearance.spec.ts` with the Delta's ADDED scenarios: choose and keep, back to the device, two accounts (Kuba, then Ewa, then Kuba), and keyboard with `reducedMotion: "reduce"` (no `transform` on the icons). Add a `dark:` utility check: an outline `Button`'s background under OS dark with no choice, and under `data-theme="dark"` with the OS light, proving the custom variant compiles for both paths. Add a two-tab `storage` event check. Also update the MODIFIED requirement's frozen scenarios.

### Phase 3 — record

1. Update `apps/web/AGENTS.md`'s UI rules (the theme rule, and the token rule: light value in `:root`, dark value in its `@variant dark` block, mapping in `@theme inline`).
2. **Archive the Delta** into `.ai/specs/capabilities/application-layout.md`: replace „Shared appearance and accessible layout” and add „Appearance choice per account”, each with `Source:` pointing at this spec.
