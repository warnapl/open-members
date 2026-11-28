import "server-only";
import { z } from "zod";
import { resolveOrgContext } from "./guards";
import { hasRole, type OrgContext, type OrgRole } from "./org-context";

/**
 * The only way to build a Server Action besides the two hand-written auth actions
 * (operator-only spec, section 2; engineering standards, "Server-side role and ownership
 * checks"). Server Actions are public POST endpoints: a direct call that skips the UI
 * reaches the same function, so every check happens here, on every call.
 *
 * ```ts
 * export const renameThingAction = operatorAction(
 *   "renameThingAction", renameThingSchema, async (ctx, input) => { … },
 * );
 * ```
 *
 * `src/server/enforcement.test.ts` checks statically that every `actions.ts` export is
 * built this way, with the export name as the string literal.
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

/** Receives the caller's context and the parsed input. Never the raw input. */
export type ActionHandler<Input, T> = (ctx: OrgContext, input: Input) => Promise<ActionResult<T>>;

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

function wrapAction<Schema extends z.ZodType, T>(
  requiredRole: OrgRole,
  name: string,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T>,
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
    const { ctx } = resolved;

    // 2. The role. An Operator is also a Member, so only `operator` needs a check.
    if (requiredRole === "operator" && !hasRole(ctx, "operator")) {
      logRefusal({ event: "auth.forbidden", action: name, userId: ctx.userId });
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

/** For a Member or an Operator of the configured Organization. Needs an allow-list entry. */
export function memberAction<Schema extends z.ZodType, T>(
  name: string,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T>,
): WrappedAction<T> {
  return wrapAction("member", name, schema, handler);
}

/** For an Operator of the configured Organization. A Member gets `auth.forbidden`. */
export function operatorAction<Schema extends z.ZodType, T>(
  name: string,
  schema: Schema,
  handler: ActionHandler<z.output<Schema>, T>,
): WrappedAction<T> {
  return wrapAction("operator", name, schema, handler);
}
