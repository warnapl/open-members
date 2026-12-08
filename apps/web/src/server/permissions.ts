import "server-only";
import type { OrgContext } from "./org-context";
import { rolePermissions } from "./role-permissions";

/**
 * Named actions (named-actions spec, section 1; D56). Every Backoffice page and Operator
 * Server Action is authorized by one or more of them, never by a role directly, so a new
 * role can later be given a subset by changing the role map only. Operator queries still
 * take an `OrgContext`; they take a checked context in the spec's Phase 2. In code a named
 * action is a `Permission`, to keep it apart from Server Actions.
 *
 * `src/server/enforcement.ts` reads this list from the source text, so keep it one array
 * literal of strings.
 */
export const PERMISSIONS = [
  "members.view",
  "transfers.view",
  "transfers.create",
  "transfers.edit",
  "transfers.delete",
  "transfers.import",
  "transfers.settle",
  "organization.edit",
  "rates.edit",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Whether one of the context's roles holds the named action. The one way code asks. */
export function can(ctx: OrgContext, permission: Permission): boolean {
  return ctx.roles.some((role) => rolePermissions[role].includes(permission));
}

declare const granted: unique symbol;

/**
 * A context checked for every named action in `P` (section 4). The brand exists only in
 * the type: it cannot be met by an object literal, and the one cast that creates it is in
 * `permit`, after the check.
 */
export type PermittedContext<P extends Permission> = OrgContext & {
  readonly [granted]: { readonly [K in P]: true };
};

/** A context checked for at least one named action in `P`. */
export type AnyPermittedContext<P extends Permission> = P extends Permission
  ? PermittedContext<P>
  : never;

type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;

/**
 * The list must have one shape, and each element must be exactly one named action, so a
 * context is never typed with more than the run-time check proved (E10). A union element,
 * or `Permission` itself, becomes `never`; so does the whole list when its type allows more
 * than one list: a union of tuples (`["a"] | ["b", "c"]`), a rest element or an optional
 * element. Each of those would type the context with every named action any shape holds.
 */
export type Exact<P extends readonly Permission[]> =
  IsUnion<P> extends true
    ? never
    : number extends P["length"]
      ? never
      : IsUnion<P["length"]> extends true
        ? never
        : { readonly [K in keyof P]: IsUnion<P[K]> extends true ? never : P[K] };

/** A non-empty list of named actions, as `permit`, `requirePermission` and `operatorAction` take it. */
export type PermissionList = readonly [Permission, ...Permission[]];

/**
 * The context typed as checked when its roles hold every listed named action; otherwise
 * null. It answers from the real role map, so calling it cannot forge a context. An empty
 * list does not compile, and is refused at run time too: it would check nothing.
 */
export function permit<const P extends PermissionList>(
  ctx: OrgContext,
  permissions: P & Exact<P>,
): PermittedContext<P[number]> | null {
  if (permissions.length === 0) return null;
  if (!permissions.every((permission) => can(ctx, permission))) return null;
  return ctx as PermittedContext<P[number]>;
}
