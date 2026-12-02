# Appearance control proposal for issue #101

Design revision 2 for [#101](https://github.com/warnapl/open-members/issues/101): people can choose **Jasny**, **Ciemny** or **Systemowy** with one button that moves to the next choice on each press. With no choice saved, the app follows the device setting, as it does today. It builds on the accepted [#86 design, revision 2](../application-layout/README.md) (SHA-256 `3a657f54…6e0`). Its base styles, shell and screens are copied unchanged, except for the changes listed below. The inspected application baseline is `26636c14`. The reviewed `index.html` has SHA-256 `48ec2424c68e7d760feba88b128ee81cf191cdc06db2b532f84cfbfde7eb2582`.

Acceptance: accepted revision 2 by the product owner on 2026-12-01 („approve rev 2, prototype looks ok”).

Decisions the product owner made on 2026-12-01:

- a single button that cycles through the choices, like the [animate-ui theme toggler button](https://animate-ui.com/docs/primitives/animate-ui/theme-toggler-button), instead of a menu (revision 1's dropdown was rejected);
- in the Member and Operator workspaces only, not on `/sign-in` or `/no-membership`;
- remembered **per signed-in account in each browser**: two people on one browser each keep their own choice. It is still a cookie, with no database change, so a new device starts on Systemowy;
- `/sign-in` and `/no-membership` always follow the device, whatever anyone saved.

## Open the connected design

Open [index.html](index.html) directly in a browser. Add `?role=dual`, `member` or `operator` to pick the role; the review panel also switches it. Expand **Prototyp #101 · rewizja 2** to see:

- the signed-in demo account, its saved choice, the OS setting and the theme actually shown;
- **Nowa przeglądarka (usuń zapisane wybory)**, which clears every account's saved choice.

To try the shared browser, sign out and sign in as `ewa@example.test` (Member and Operator), `kuba@example.test` (Member) or `ola@example.test` (Operator) with any password.

| Requirement (#101 „Done when”)                     | Where                                                                                | What to try                                                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No choice saved: follows the OS                    | Any screen after „Nowa przeglądarka”                                                 | Switch the OS (or DevTools) between light and dark. The page follows it.                                                                                                       |
| Choose Jasny or Ciemny: applies at once, no flash  | Operator sidebar „Wygląd” (≥1024 px), Member header icon, Operator drawer (<1024 px) | Press until it reads Ciemny with the OS in light. Reload: it stays dark from the first paint. Sign out: `/sign-in` follows the device again.                                   |
| Each account keeps its own choice (shared browser) | Sign out, sign in as another account                                                 | Ewa sets Ciemny and signs out. Kuba signs in and sees Systemowy, then sets Jasny. Ewa signs in again and gets Ciemny back.                                                     |
| Back to Systemowy                                  | Same button                                                                          | The third press from Jasny lands on Systemowy: the page follows the OS again, and the saved choice is cleared.                                                                 |
| Labelled, keyboard, current choice announced       | Any placement                                                                        | Tab to the button: its name is „Wygląd: systemowy”. Enter or Space moves to the next choice, and a polite live region says „Wygląd: jasny”. The tooltip names the next choice. |

## Design decisions in this revision

- **One button, three steps.** Each press goes Jasny → Ciemny → Systemowy → Jasny, the animate-ui default order. From the default Systemowy, the first press gives Jasny. Reaching the other theme takes at most two presses.
- **Two sizes.** The full button („Wygląd” plus the current value) sits in the Operator sidebar between the panel switch and „Wyloguj”, and in the drawer above „Wyloguj”. The Member header uses the 44 px icon variant beside the sign-out icon. The icon shows the current choice (sun, moon, monitor).
- **The icon turns.** The old icon turns 90° while it shrinks to half size, blurs (2 px) and fades. The new one turns in from −90° and grows to full size. It takes 0.3 s on `cubic-bezier(0.23, 1, 0.32, 1)`, and the button shrinks to 0.97 while pressed. With reduced motion, the icons only crossfade. The page colours change at once, with a 120 ms colour fade only when reduced motion is not requested; there is no full-page wipe.
- **What screen readers hear.** A cycling button can't use `aria-pressed`, so its name states the current choice („Wygląd: ciemny”) and a polite live region announces each change. The `title` also tells sighted mouse users what the next press does („Kliknij, aby zmienić na: systemowy.”).
- **Narrow header.** At 420 px and below, the Member header's side padding goes from 12 to 8 px and the action gap closes. A dual-role Member's header (brand, „Zaplecze”, appearance, sign out) then stays on one 68 px row at 360 px instead of wrapping.
- **Tokens unchanged.** Dark values are now selected by `:root[data-theme="dark"]`, or by the OS media query unless the person chose light (`:root:not([data-theme="light"])`). `color-scheme` follows the same rule.

## How the design maps to the application

| Design pattern             | Application source                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Placement in the shell     | [PanelShell / PanelNav](../../../apps/web/src/features/auth/components/panel-shell.tsx): Member `header` actions, Operator `aside` footer, and the children of `OperatorMenu`.                                                                                                                                                                                                                                                       |
| Button                     | `buttonVariants` in [button.tsx](../../../apps/web/src/components/ui/button.tsx): `ghost` style, as the full and the icon sign-out button use. Icons are inline SVG, as in `workspace-brand.tsx` (no `lucide-react`).                                                                                                                                                                                                                |
| Icon animation             | Plain CSS transitions, as in the prototype. The animate-ui component needs `motion` and a shadcn registry install; adding either is a new dependency that needs approval, and CSS is enough for one icon swap.                                                                                                                                                                                                                       |
| Tokens and theme selection | [globals.css](../../../apps/web/src/app/globals.css) selectors as above, `@custom-variant dark` for the `dark:` uses in `button.tsx`, and [design-tokens.test.ts](../../../apps/web/src/app/design-tokens.test.ts) for both selectors.                                                                                                                                                                                               |
| Per-user cookie, no flash  | One cookie per user, named with the user's id (for example `appearance-<userId>`), holding only `light` or `dark`; Systemowy deletes it. [layout.tsx](../../../apps/web/src/app/layout.tsx) renders `data-theme` on `<html>` only for a signed-in user inside a workspace, so it needs the session user's id there. The auth pages render none. The prototype stands in for this with a small script in `<head>` and `localStorage`. |

## Simulations and limits

- The choice lives in `localStorage` (`om-appearance-101:<account>`), standing in for the per-user cookie. File URLs can't hold cookies reliably.
- The choice does not follow a person to another device; that would need storage on the account (a schema change), which was not chosen.
- The real OS switch is not simulated; use the OS or DevTools' `prefers-color-scheme` emulation.
- No screen reader pass or native 200% zoom was checked. They belong to the implementation's QA.

## Verification evidence

The configured `agent-browser` (v0.41.1, Chromium) opened the file and walked:

- a fresh browser, OS light then dark: Systemowy follows it;
- four presses in the sidebar: Jasny, Ciemny, Systemowy (saved choice removed), Jasny. The name and live region said each one, and the saved value matched;
- the icon 120 ms into a press: the old icon at 0.10 opacity and turning out, the new one at 0.89 and turning in;
- Enter and Space on the focused button, each one step;
- reload: the account's choice applied at first paint; sign-out: `/sign-in` follows the device (light and dark OS);
- shared browser: Ewa's Ciemny, then Kuba signs in on Systemowy and sets Jasny (kept over a dark OS), then Ewa signs in to Ciemny again; `/no-membership` follows the device;
- the Operator drawer at 390 px: a press changes the theme, and the drawer stays open with focus on the button;
- reduced motion: the icons don't turn (`transform: none`).

Horizontal overflow was 0 at 360, 390, 420 and 1440 px, and no page errors were reported.

| Screen                    | Light                                                                                                                                         | Dark                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Operator sidebar, 1440 px | [Systemowy](evidence/rail-button-1440-light.png), [after presses: Jasny, focused](evidence/rail-button-1440-chosen.png)                       | [Ciemny](evidence/overview-1440-chosen-dark.png)                                                         |
| Member header             | [dual-role, 360 px](evidence/member-dual-360-button.png)                                                                                      | [card at 390](evidence/member-card-390-dark.png), [dual-role, 360 px](evidence/member-dual-360-dark.png) |
| Operator drawer, 390 px   | [after a press: Jasny](evidence/drawer-button-390.png)                                                                                        | [Systemowy, OS dark](evidence/drawer-390-system-osdark.png)                                              |
| Shared browser            | [`/sign-in` after Ewa chose Ciemny](evidence/sign-in-1440-light-after-ewa-dark.png), [Kuba on Systemowy](evidence/kuba-1440-system-light.png) |                                                                                                          |

The screenshots of Ciemny, the dark Member card and the dark drawer were captured with revision 1. The button looks the same at rest in both revisions; only its press behaviour changed.

Design: .ai/prototypes/appearance-switch/index.html

Source: https://github.com/warnapl/open-members/issues/101
