// Test-only actions and queries for the authorization harness (operator-only spec, Q2).
// No real Operator operation exists yet, so these act on `member_profiles`, the only
// Organization-owned table today. They are never shipped in `src/`.
import { z } from "zod";
import { memberAction } from "@/server/action-wrappers";

/** Turns `FormData` into a plain object, so one schema accepts both input shapes. */
export function formFields(value: unknown): unknown {
  return value instanceof FormData ? Object.fromEntries(value) : value;
}

/** A `memberAction` that returns the caller's own member id. Not an Operator operation. */
export const fixtureMemberEchoAction = memberAction(
  "fixtureMemberEchoAction",
  z.preprocess(formFields, z.object({})),
  async (ctx) => ({ ok: true, data: { memberId: ctx.memberId } }),
);
