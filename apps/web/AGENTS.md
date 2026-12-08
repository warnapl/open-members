<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Notes for apps/web

Paths below are relative to `apps/web`. The root [AGENTS.md](../../AGENTS.md) still applies.

## Server code and authorization

- Pages call a guard from `src/server/guards.ts`: `requireMember()` in `(member)`, `requirePermission("<area>.<verb>", …)` in `(operator)`. Call it inside the `<Suspense>` boundary, because Cache Components is on. Only the shared panel chrome (`PanelNav`) calls `requireOrgContext()`: an Operator need not be a Member, so `requireMember()` there would loop on `/backoffice`.
- Operator pages and actions are authorized by named actions (`Permission` in `src/server/permissions.ts`), never by the role. A new Operator page or action names the ones it needs; a new kind of Operator work adds a named action to `PERMISSIONS` and to the role map in `src/server/role-permissions.ts`. Pass named actions as string literals: a union, `Permission` or a plain array does not compile.
- Ask about a role with `hasRole(ctx, "operator")` only for navigation and buttons, never by reading `memberId`. `requireMember()` and `memberAction` handlers get a `MemberContext`; `requirePermission()` and `operatorAction` handlers a `PermittedContext` whose `memberId` may be null.
- Build every Server Action as `export const xAction = operatorAction("xAction", ["<area>.<verb>"], xSchema, async (ctx, input) => …)`, or with `memberAction("xAction", xSchema, …)`, both from `src/server/action-wrappers.ts`. The name literal equals the export name. `signInAction` and `signOutAction` are the only hand-written actions.
- `src/server/enforcement.test.ts` checks this statically. A new `memberAction` also goes on `memberActionAllowList`, and a new Backoffice page on `backofficeRoutePermissions` with its named actions, both in `src/server/enforcement.ts`.
- Register every Operator action, with its `permissions`, and every query in `tests/integration/authorization/operator-registry.ts` in the same PR.
- Import the Prisma client only from `src/server/db.ts`. Look records up by `(ctx.organizationId, id)`.
- Copy these: the guarded page `src/app/(operator)/backoffice/transfers/[transferId]/edit/page.tsx`, the action `correctTransferAction` in `src/features/transfers/actions.ts` and the query `getTransferForEdit` in `src/features/transfers/queries.ts`.

## UI and design system

- Build screens from the shadcn/ui components in `src/components/ui` (`Button`, `Field`, `FieldGroup`, `FieldLabel`, `FieldError`, `FormError`, `Input`, `Label`). The form to copy is `src/features/auth/components/sign-in-form.tsx`.
- For a missing component, run `npx shadcn@4.23.0 add <component>` from `apps/web`. The style is `base-luma` on Base UI, not Radix. Trim it to what the story needs and list your changes in a comment at the top, as `src/components/ui/field.tsx` does. A component that needs a new package, such as `lucide-react`, is a new dependency: ask first.
- Take colours only from the tokens in `src/app/globals.css`, through their Tailwind names: `bg-background`, `text-foreground`, `bg-primary`, `text-primary-foreground`, `text-muted-foreground`, `border-border`, `border-input`, `ring-ring`. Status colours carry meaning: `text-success` for positive, `text-attention` for needs action, `text-destructive` for errors.
- Never write raw colour values (`#hex`, `rgb()`, `oklch()`) in components; `src/app/design-tokens.test.ts` fails. Do not use Tailwind palette classes such as `text-red-600` either; the test does not catch them.
- A new token gets its light value in `:root`, its dark value in the `@variant dark { … }` block nested at the end of `:root`, and a mapping in `@theme inline`, with text contrast of at least 4.5:1 on `--background`. The token test checks all three.
- Dark mode follows the operating system unless the signed-in account chose Jasny or Ciemny with the „Wygląd” button, which sets `data-theme` on `<html>` (`src/features/appearance`). The custom `dark` variant in `globals.css` covers both, for the tokens and for `dark:` utilities, so use `dark:` and never a `.dark` class or `@media (prefers-color-scheme)` of your own. `/sign-in` and `/no-membership` always follow the device.
- Server Components by default. Forms post to a Server Action, work without JavaScript, and show `fieldErrors` next to their fields. Colour is never the only signal.
- UI text is Polish; code and comments are English.

## Database (Prisma)

- Create a migration from the repository root with `npm run db:migrate -w @open-members/web -- --name <snake_case_change>`. The root `npm run db:migrate` does not forward `--name`, so Prisma would wait for an interactive prompt.
- Install `prisma` only with an exact version: its npm `latest` tag points to a release candidate.
- The rest of the data rules are in the [engineering standards](../../.ai/specs/engineering-standards.md#data-and-migrations).
