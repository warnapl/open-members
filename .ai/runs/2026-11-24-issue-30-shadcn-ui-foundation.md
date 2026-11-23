# Execution plan: shadcn/ui and design tokens for the first form (#30)

- Issue: #30 (backlog id `access/sign-in/ui-foundation`, story #11)
- Source doc: issue #30. The issue records "No separate spec": the change surface is set by ADR-0001 and `.ai/specs/engineering-standards.md` (UI, "Dependencies and supply chain"). Form requirements come from `.ai/specs/2026-11-23-access-sign-in.md` (UI/UX section).
- Engine: `om-auto-create-pr` (steps: 7, --loop: no), driven by `om-auto-fix-issue` (feature route)
- Branch: `feat/issue-30-shadcn-ui-foundation`

## Goal

Give `apps/web` a shadcn/ui base, with its own light and dark tokens and the input, label, button and error display that #11's sign-in form needs, so #11 is reviewed on auth logic only.

## Scope

- shadcn/ui initialized for Tailwind CSS 4.3 and Next.js 16.4, with `components.json`, and components copied into `apps/web/src/components/ui`.
- `globals.css`: shadcn token set for light and dark, replacing `--background` and `--foreground`. Dark mode follows the operating system (`prefers-color-scheme`), as the starter did; nothing in the app sets a `.dark` class.
- Body font: the Geist variables loaded in `layout.tsx` take effect (no Arial).
- Components: button, input, label, and field (only the parts a form needs: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`), plus a form-level error region with `aria-live`.
- Proposed status tokens (success, attention; error uses `destructive`, muted uses `muted-foreground`), used by the home page `StatusRow`.
- Dependencies kept to what these components use; new ones named and justified in the PR.

**Non-goals:** any page, route or logic from #11; next-intl; a theme toggle; components no current story needs (separator, dialogs, icons, animations).

## Implementation Plan

### Phase 1: shadcn/ui foundation

1. Initialize shadcn/ui with the CLI pinned to `shadcn@4.23.0` (`base-nova` preset: Base UI primitives, neutral base colour). Remove what the CLI added but the components do not use: the `shadcn` package itself (its CSS adds variants only animated components use), `tw-animate-css`, `lucide-react`, `src/lib/utils.ts` (components import `cn` directly).
2. Replace the starter tokens in `globals.css` with the shadcn set for light and dark. Dark tokens apply under `prefers-color-scheme: dark`. Restore `--font-sans` to the Geist variable (the CLI made it self-referencing). Add the status tokens.
3. Add input, label and field; drop `separator` and `FieldSeparator`, and make label and field Server Component compatible (no `"use client"`, no `useMemo`). Add `FormError`, an always-present `aria-live` region for form-level errors.

### Phase 2: adopt and guard

1. Move the home page from `emerald`, `red` and `zinc` palette classes onto the tokens.
2. Add a Vitest project for `apps/web` and tests: component rendering (field error, form error region, label association) with `react-dom/server`; token parity (every light token has a dark value); no raw colours in TSX.
3. Record the UI setup decisions in ADR-0001 (Base UI primitives, `cn`, dark mode by media query, status tokens pending confirmation).

### Phase 3: validation

1. Run the full gate (`npm run check`, `npm run build`) and capture light and dark screenshots of the home page.

## Risks

- Base UI is the primitive library every later shadcn component will use. Switching to Radix later means re-adding components. Base UI is the shadcn CLI default in 4.23.
- Status token values are a proposal; a human confirms them in review.
- `cn` is a 0.x package (shadcn's replacement for clsx + tailwind-merge). Its API is one function; replacing it is a one-file change.
- `.uxproof/` does not exist on `main`, so its `no-raw-color-in-tsx` guard is enforced here by a unit test instead.

## Progress

PR: #32

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: shadcn/ui foundation

- [x] 1.1 Initialize shadcn/ui and prune unused dependencies — 593409ad
- [x] 1.2 Replace starter tokens with light and dark shadcn tokens — 5eb6b716
- [x] 1.3 Add input, label, field and form error components — 0b2ad588

### Phase 2: adopt and guard

- [x] 2.1 Move the home page onto tokens — 9acb70ce
- [x] 2.2 Add web unit tests for components and tokens — 34fc4f42
- [x] 2.3 Record UI setup decisions in ADR-0001 — 381dc596

### Phase 3: validation

- [x] 3.1 Run the full gate and capture screenshots — gate green, screenshots on the PR
