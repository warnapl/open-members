// The settle queue (#87 spec, Phase 2): the order `(transferDate, createdAt, id)` with its
// ties, the cursor of a deleted or another Organization's Transfer, a malformed cursor, the
// completion counts and the queue summary on the settle screen. The authorization matrix
// covers who may call `resolveSettleQueue` and `getSettleForm`.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getSettleForm, resolveSettleQueue } from "@/features/settlement/queries";
import { QUEUE_PANE_SIDE, queueCursorOf } from "@/features/settlement/queue";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

let ctx: OrgContext;
let orgB: string;

beforeEach(async () => {
  testRequest.reset();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  const org = await buildConfiguredOrganization();
  orgB = (await buildOrganization()).id;
  const operator = await buildMember(org.id, { role: "operator" });
  await signInAs(operator.user.email, operator.password);
  ctx = await requirePermission("transfers.settle");
});

afterAll(async () => {
  await db.$disconnect();
});

/** Settles a Transfer by giving it one Allocation, bypassing the action. */
async function settled(organizationId: string, transferDate: string) {
  const transfer = await buildTransfer(organizationId, { transferDate });
  const member = await buildMemberProfile(organizationId, { duesStartDate: "2026-01-01" });
  await buildAllocation(organizationId, {
    transferId: transfer.id,
    memberId: member.id,
    duesYear: 2026,
    amountMinor: transfer.amountMinor,
  });
  return transfer;
}

const at = (iso: string) => new Date(iso);

async function nextAfter(transfer: Parameters<typeof queueCursorOf>[0] | null) {
  return resolveSettleQueue(ctx, transfer ? queueCursorOf(transfer) : undefined);
}

describe("the queue order (Q4)", () => {
  it("goes by date, then entry time, then id, skipping settled Transfers", async () => {
    const third = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-03" });
    const first = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    await settled(ctx.organizationId, "2026-11-02");
    const second = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-02" });

    expect(await nextAfter(null)).toEqual({ kind: "next", transferId: first.id });
    expect(await nextAfter(first)).toEqual({ kind: "next", transferId: second.id });
    expect(await nextAfter(second)).toEqual({ kind: "next", transferId: third.id });
    expect(await nextAfter(third)).toEqual({ kind: "done", unsettled: 3 });
  });

  it("Same date: the one entered later comes next", async () => {
    const later = await buildTransfer(ctx.organizationId, {
      transferDate: "2026-11-01",
      createdAt: at("2026-11-05T10:00:00.002Z"),
    });
    const earlier = await buildTransfer(ctx.organizationId, {
      transferDate: "2026-11-01",
      createdAt: at("2026-11-05T10:00:00.001Z"),
    });

    expect(await nextAfter(null)).toEqual({ kind: "next", transferId: earlier.id });
    expect(await nextAfter(earlier)).toEqual({ kind: "next", transferId: later.id });
  });

  it("breaks a tie of date and entry time by id", async () => {
    const createdAt = at("2026-11-05T10:00:00.000Z");
    const pair = [
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01", createdAt }),
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01", createdAt }),
    ].sort((left, right) => left.id.localeCompare(right.id));
    const [low, high] = pair;
    if (!low || !high) throw new Error("Two Transfers expected.");

    expect(await nextAfter(null)).toEqual({ kind: "next", transferId: low.id });
    expect(await nextAfter(low)).toEqual({ kind: "next", transferId: high.id });
    expect(await nextAfter(high)).toEqual({ kind: "done", unsettled: 2 });
  });
});

describe("the cursor", () => {
  it("of a deleted Transfer moves the run forward, not back to the oldest", async () => {
    await buildTransfer(ctx.organizationId, { transferDate: "2026-10-01" });
    const left = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    const next = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-02" });
    const cursor = queueCursorOf(left);
    await db.transfer.delete({ where: { id: left.id } });

    expect(await resolveSettleQueue(ctx, cursor)).toEqual({ kind: "next", transferId: next.id });
  });

  it("of another Organization only positions the run in the caller's own queue", async () => {
    const before = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    const after = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-03" });
    const ofB = await buildTransfer(orgB, { transferDate: "2026-11-02" });
    await buildTransfer(orgB, { transferDate: "2026-11-02" });

    expect(await nextAfter(ofB)).toEqual({ kind: "next", transferId: after.id });
    expect(await nextAfter(before)).toEqual({ kind: "next", transferId: after.id });
    expect(await nextAfter(after)).toEqual({ kind: "done", unsettled: 2 });
  });

  it.each([
    ["missing", undefined],
    ["malformed", "2026-11-02~x~y"],
    ["out of range", "2026-02-30~1~0195f1a0-0000-7000-8000-000000000001"],
  ])("that is %s starts the run from the oldest", async (_, after) => {
    await buildTransfer(ctx.organizationId, { transferDate: "2026-11-02" });
    const oldest = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });

    expect(await resolveSettleQueue(ctx, after)).toEqual({ kind: "next", transferId: oldest.id });
  });
});

describe("the completion state", () => {
  it("All done: nothing is unsettled", async () => {
    const last = await settled(ctx.organizationId, "2026-11-01");
    await buildTransfer(orgB, { transferDate: "2026-11-05" });

    expect(await nextAfter(last)).toEqual({ kind: "done", unsettled: 0 });
    expect(await resolveSettleQueue(ctx, undefined)).toEqual({ kind: "done", unsettled: 0 });
  });

  it("Skipped ones remain: counts the unsettled Transfers before the cursor", async () => {
    const skipped = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    const last = await settled(ctx.organizationId, "2026-11-02");

    expect(await nextAfter(last)).toEqual({ kind: "done", unsettled: 1 });
    expect(await resolveSettleQueue(ctx, undefined)).toEqual({
      kind: "next",
      transferId: skipped.id,
    });
  });
});

describe("the settle screen's queue summary", () => {
  it("counts the unsettled Transfers, those earlier, and lists all of them around this one", async () => {
    const days = Array.from(
      { length: 14 },
      (_, index) => `2026-10-${String(index + 1).padStart(2, "0")}`,
    );
    const transfers = [];
    for (const day of days) {
      transfers.push(await buildTransfer(ctx.organizationId, { transferDate: day }));
    }
    await settled(ctx.organizationId, "2026-10-02");
    await buildTransfer(orgB, { transferDate: "2026-10-05" });
    const current = transfers[2];
    if (!current) throw new Error("The Transfer of 3 October is missing.");

    const form = await getSettleForm(ctx, current.id);

    expect(form?.kind).toBe("unsettled");
    if (form?.kind !== "unsettled") return;
    expect(form.cursor).toBe(queueCursorOf(current));
    expect(form.queue.unsettledTotal).toBe(14);
    expect(form.queue.earlier).toBe(2);
    // The Transfers left before this one stay listed, in order (product owner, PR #100).
    expect(form.queue.previous.map((item) => item.id)).toEqual(
      transfers.slice(0, 2).map((transfer) => transfer.id),
    );
    expect(form.queue.upcoming.map((item) => item.id)).toEqual(
      transfers.slice(3).map((transfer) => transfer.id),
    );
    expect(form.queue.upcoming[0]).toEqual({
      id: transfers[3]?.id,
      transferDate: "2026-10-04",
      amountMinor: 12_000,
      currency: "PLN",
      sender: transfers[3]?.sender,
      title: transfers[3]?.title,
    });
  });

  it(`lists at most ${QUEUE_PANE_SIDE} on each side, the nearest ones`, async () => {
    const createdAt = at("2026-11-01T10:00:00.000Z");
    const rows = (count: number, day: string) =>
      Array.from({ length: count }, (_, index) => ({
        organizationId: ctx.organizationId,
        transferDate: at(`${day}T00:00:00Z`),
        amountMinor: 12_000n,
        currency: "PLN",
        sender: "Ewa Testowa",
        title: `Składka ${index}`,
        createdAt: new Date(createdAt.getTime() + index),
      }));
    const side = QUEUE_PANE_SIDE + 3;
    await db.transfer.createMany({ data: rows(side, "2026-10-01") });
    const current = await buildTransfer(ctx.organizationId, { transferDate: "2026-10-15" });
    await db.transfer.createMany({ data: rows(side, "2026-10-30") });

    const form = await getSettleForm(ctx, current.id);

    if (form?.kind !== "unsettled") throw new Error("The Transfer should be unsettled.");
    expect(form.queue).toMatchObject({ unsettledTotal: 2 * side + 1, earlier: side });
    expect(form.queue.previous).toHaveLength(QUEUE_PANE_SIDE);
    expect(form.queue.upcoming).toHaveLength(QUEUE_PANE_SIDE);
    // The nearest ones: the last before this Transfer and the first after it, in order.
    expect(form.queue.previous.map((item) => item.title)).toEqual(
      Array.from({ length: QUEUE_PANE_SIDE }, (_, index) => `Składka ${index + 3}`),
    );
    expect(form.queue.upcoming.map((item) => item.title)).toEqual(
      Array.from({ length: QUEUE_PANE_SIDE }, (_, index) => `Składka ${index}`),
    );
  });

  it("gives a settled Transfer its cursor for „Przejdź do następnego”", async () => {
    const transfer = await settled(ctx.organizationId, "2026-11-01");

    const form = await getSettleForm(ctx, transfer.id);

    expect(form).toMatchObject({ kind: "settled", cursor: queueCursorOf(transfer) });
  });
});
