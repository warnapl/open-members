import "server-only";
import { z } from "zod";
import { resolveOrgContext } from "./guards";
import { hasRole, isMemberContext, type MemberContext, type OrgContext } from "./org-context";
import { permit, type Exact, type PermissionList, type PermittedContext } from "./permissions";

/**
 * The only way to build a Server Action besides the two hand-written auth actions
 * (operator-only spec, section 2; engineering standards, "Server-side role and ownership
 * checks"). Server Actions are public POST endpoints: a direct call that skips the UI
 * reaches the same function, so every check happens here, on every call.
 *
 * ```ts
 * export const renameThingAction = operatorAction(
 *   "renameThingAction", ["things.edit"], renameThingSchema, async (ctx, input) => { … },
 * );
 * ```
 *
 * `src/server/enforcement.test.ts` checks statically that every `actions.ts` export is
 * built this way, with the export name as the string literal and, for an `operatorAction`,
 * an array literal of named actions (named-actions spec, section 3).
 */

/** Error codes follow `area.reason`, for example `auth.forbidden` or `transfer.not_found`. */
export type ActionErrorCode =
  "auth.unauthenticated" | "auth.forbidden" | "action.invalid_call" | `${string}.${string}`;

/** `formErrors` and `fieldErrors` come from `z.flattenError`. */
export type ActionValidationError = {
  ok: false;
  formErrors: string[];
  fieldErrors: Partial<Record<string, string[]>>;
};

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: ActionErrorCode } | ActionValidationError;

/**
 * Receives the caller's context and the parsed input. Never the raw input. A `memberAction`
 * handler receives a `MemberContext`, an `operatorAction` handler a `PermittedContext` for
 * its named actions, which has no member profile when the Operator is not a Member (D37).
 */
export type ActionHandler<Input, T, Context extends OrgContext = OrgContext> = (
  ctx: Context,
  input: Input,
) => Promise<ActionResult<T>>;

/**
 * Accepts `(input)` from a plain `<form action>` or a direct call, and
 * `(prevState, input)` from `useActionState` (Q7). `input` is a plain object or
 * `FormData`; turning `FormData` into fields is the schema's job.
 */
export type WrappedAction<T> = (...args: unknown[]) => Promise<ActionResult<T>>;

/** Q6: the error code, the action name and the account id only. */
export interface RefusalLogEntry {
  event: "auth.unauthenticated" | "auth.forbidden";
  action: string;
  userId?: string;
}

function logRefusal(entry: RefusalLogEntry): void {
  console.warn(entry);
}

function wrapAction<Context extends OrgContext, Schema extends z.ZodType, T>(
  narrow: (ctx: OrgContext) => Context | null,
  name: string,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T, Context>,
): WrappedAction<T> {
  return async (...args: unknown[]): Promise<ActionResult<T>> => {
    // 1. The caller, loaded fresh on every call (E1, E2). No redirect (Q3).
    const resolved = await resolveOrgContext();
    if (!resolved.ok) {
      logRefusal(
        resolved.reason === "no_role"
          ? { event: "auth.unauthenticated", action: name, userId: resolved.userId }
          : { event: "auth.unauthenticated", action: name },
      );
      return { ok: false, error: "auth.unauthenticated" };
    }
    // 2. The wrapper's check, before the input is looked at: a Member action needs a member
    // profile, so it refuses an Operator without one (D37; operator-without-membership, Q5);
    // an Operator action needs every one of its named actions (named-actions spec, section 3).
    const ctx = narrow(resolved.ctx);
    if (!ctx) {
      logRefusal({ event: "auth.forbidden", action: name, userId: resolved.ctx.userId });
      return { ok: false, error: "auth.forbidden" };
    }

    // 3. The input, after the checks, so a refused caller learns nothing (Q7, E14).
    if (args.length !== 1 && args.length !== 2) {
      return { ok: false, error: "action.invalid_call" };
    }
    const input = args.length === 2 ? args[1] : args[0];

    // 4. Parse. Unknown keys such as `organizationId` are stripped by `z.object`.
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const { formErrors, fieldErrors } = z.flattenError(parsed.error) as {
        formErrors: string[];
        fieldErrors: Partial<Record<string, string[]>>;
      };
      return { ok: false, formErrors, fieldErrors };
    }

    // 5. Run. Exceptions are not caught: `redirect()` and programming errors propagate (E8).
    return handler(ctx, parsed.data);
  };
}

/**
 * For a Member of the configured Organization, with or without the Operator role. An
 * Operator without a member profile gets `auth.forbidden`. Needs an allow-list entry.
 */
export function memberAction<Schema extends z.ZodType, T>(
  name: string,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T, MemberContext>,
): WrappedAction<T> {
  return wrapAction(asMemberContext, name, schema, handler);
}

/**
 * For a caller whose roles hold every listed named action, with or without a member profile
 * (D37). Today that is an Operator of the configured Organization; anyone else gets
 * `auth.forbidden`. The list is a non-empty array literal, one named action per element.
 */
export function operatorAction<const P extends PermissionList, Schema extends z.ZodType, T>(
  name: string,
  permissions: P & Exact<P>,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T, PermittedContext<P[number]>>,
): WrappedAction<T> {
  return wrapAction((ctx) => permit<P>(ctx, permissions), name, schema, handler);
}

function asMemberContext(ctx: OrgContext): MemberContext | null {
  return hasRole(ctx, "member") && isMemberContext(ctx) ? ctx : null;
}
