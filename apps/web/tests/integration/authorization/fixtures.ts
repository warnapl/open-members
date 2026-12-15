// Test-only actions and queries for the authorization harness (operator-only spec, Q2).
// No real Operator operation exists yet, so these act on `member_profiles`, the only
// Organization-owned table today. They are never shipped in `src/`.
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { calendarDateToDb, todayInWarsaw } from "@/features/transfers/dates";
import { organizationCurrency } from "@/features/transfers/queries";
import { transferSavedHref } from "@/features/transfers/routes";
import { checkTransfer, createTransferInputSchema } from "@/features/transfers/schemas";
import { memberAction, operatorAction, type ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";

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

const renameProfileSchema = z.preprocess(
  formFields,
  z.object({ profileId: z.uuid(), firstName: z.string().trim().min(1).max(100) }),
);
type RenameProfileInput = z.output<typeof renameProfileSchema>;
type RenameProfileResult = ActionResult<{ profileId: string }>;

/** Renames a profile of the caller's Organization, found by `(ctx.organizationId, id)`. */
export const fixtureRenameProfileAction = operatorAction(
  "fixtureRenameProfileAction",
  ["members.view"],
  renameProfileSchema,
  async (ctx, input): Promise<RenameProfileResult> => {
    const { count } = await db.memberProfile.updateMany({
      where: { organizationId: ctx.organizationId, id: input.profileId },
      data: { firstName: input.firstName },
    });
    return count === 1
      ? { ok: true, data: { profileId: input.profileId } }
      : { ok: false, error: "profile.not_found" };
  },
);

/** Profile ids and first names of the caller's Organization, in id order. */
export async function fixtureListProfileIds(
  ctx: OrgContext,
): Promise<{ id: string; firstName: string }[]> {
  return db.memberProfile.findMany({
    where: { organizationId: ctx.organizationId },
    select: { id: true, firstName: true },
    orderBy: { id: "asc" },
  });
}

// ---------------------------------------------------------------------------------------
// Negative fixtures. Each one breaks a guarantee, and authorization-negative.int.test.ts
// proves that the probes catch it. They are not in the Operator registry.

/** Forgets the Organization filter: returns every Organization's profiles. */
export async function fixtureUnscopedListProfileIds(
  _ctx: OrgContext,
): Promise<{ id: string; firstName: string }[]> {
  return db.memberProfile.findMany({
    select: { id: true, firstName: true },
    orderBy: { id: "asc" },
  });
}

/** Finds the target by `id` only, so it can rename another Organization's profile. */
export const fixtureUnscopedRenameAction = operatorAction(
  "fixtureUnscopedRenameAction",
  ["members.view"],
  renameProfileSchema,
  async (_ctx, input: RenameProfileInput): Promise<RenameProfileResult> => {
    const { count } = await db.memberProfile.updateMany({
      where: { id: input.profileId },
      data: { firstName: input.firstName },
    });
    return count === 1
      ? { ok: true, data: { profileId: input.profileId } }
      : { ok: false, error: "profile.not_found" };
  },
);

/** Reports success without writing anything. */
export const fixtureNoopRenameAction = operatorAction(
  "fixtureNoopRenameAction",
  ["members.view"],
  renameProfileSchema,
  async (_ctx, input: RenameProfileInput): Promise<RenameProfileResult> => ({
    ok: true,
    data: { profileId: input.profileId },
  }),
);

/** Redirects as a successful save would, without saving anything. */
export const fixtureNoopSaveTransferAction = operatorAction(
  "fixtureNoopSaveTransferAction",
  ["transfers.create"],
  createTransferInputSchema,
  async (): Promise<ActionResult<never>> => {
    redirect(transferSavedHref(randomUUID()));
  },
);

/** Saves the Transfer, then redirects to a different id. */
export const fixtureMisdirectTransferAction = operatorAction(
  "fixtureMisdirectTransferAction",
  ["transfers.create"],
  createTransferInputSchema,
  async (ctx, fields): Promise<ActionResult<never>> => {
    const checked = checkTransfer(fields, await organizationCurrency(ctx), todayInWarsaw());
    if (!checked.ok) return { ok: false, formErrors: [], fieldErrors: checked.fieldErrors };
    await db.transfer.create({
      data: {
        organizationId: ctx.organizationId,
        transferDate: calendarDateToDb(checked.value.transferDate),
        amountMinor: BigInt(checked.value.amount),
        currency: checked.value.currency,
        sender: checked.value.sender,
        title: checked.value.title,
      },
    });
    redirect(transferSavedHref(randomUUID()));
  },
);
