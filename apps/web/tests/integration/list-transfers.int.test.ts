// Add-transfer spec: the register's paging, order, saved page and unsettled count (Q5, Q14,
// Q16, E15, E16, E19). Settle-transfer spec: the settled state and count from Allocations,
// and the settled page (section 2, Delta › transfers). The authorization matrix covers who
// may read it.
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  countUnsettledTransfers,
  listTransfers,
  organizationCurrency,
} from "@/features/transfers/queries";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import {
  buildConfiguredOrganization,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";

let ctxA: OrgContext;
let orgB: string;

beforeEach(async () => {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, organizations",
  );
  const orgA = await buildConfiguredOrganization();
  orgB = (await buildOrganization()).id;
  // listTransfers reads only the Organization from the context.
  ctxA = {
    organizationId: orgA.id,
    userId: "test-user",
    memberId: randomUUID(),
    roles: ["member", "operator"],
  };
});

afterAll(async () => {
  await db.$disconnect();
});

/** `count` Transfers in A, dated one day apart, newest first: 2026-11-30, 2026-11-29, … */
async function buildDescending(count: number) {
  const start = Date.UTC(2026, 10, 30);
  const transfers = [];
  for (let index = 0; index < count; index++) {
    const day = new Date(start - index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    transfers.push(await buildTransfer(ctxA.organizationId, { transferDate: day }));
  }
  return transfers;
}

describe("listTransfers", () => {
  it("keeps the overview count current after settlement and deletion within its Organization", async () => {
    await buildTransfer(orgB);
    expect(await countUnsettledTransfers(ctxA)).toBe(0);
    const paid = await buildTransfer(ctxA.organizationId);
    const removed = await buildTransfer(ctxA.organizationId);
    expect(await countUnsettledTransfers(ctxA)).toBe(2);
    const member = await buildMemberProfile(ctxA.organizationId);
    await buildAllocation(ctxA.organizationId, { transferId: paid.id, memberId: member.id });
    expect(await countUnsettledTransfers(ctxA)).toBe(1);
    await db.transfer.delete({ where: { id: removed.id } });
    expect(await countUnsettledTransfers(ctxA)).toBe(0);
  });

  it("gives an empty register page 1 of 1 with no rows", async () => {
    expect(await listTransfers(ctxA, { page: 1 })).toEqual({
      rows: [],
      page: 1,
      pageCount: 1,
      total: 0,
      unsettledTotal: 0,
      savedId: null,
      settledId: null,
      correctedId: null,
      deleted: false,
      imported: null,
    });
  });

  it("splits 51 Transfers into pages of 50 and 1, newest first", async () => {
    const transfers = await buildDescending(51);

    const first = await listTransfers(ctxA, { page: 1 });
    const second = await listTransfers(ctxA, { page: 2 });

    expect(first.rows.map((row) => row.id)).toEqual(transfers.slice(0, 50).map((t) => t.id));
    expect(first).toMatchObject({ page: 1, pageCount: 2, total: 51, unsettledTotal: 51 });
    expect(second.rows.map((row) => row.id)).toEqual([transfers[50]?.id]);
    expect(second).toMatchObject({ page: 2, pageCount: 2 });
  });

  it.each([
    ["a page after the last", 99, 2],
    ["page 0", 0, 1],
    ["a negative page", -1, 1],
    ["NaN", Number.NaN, 1],
  ])("clamps %s", async (_, page, expected) => {
    await buildDescending(51);

    expect((await listTransfers(ctxA, { page })).page).toBe(expected);
  });

  it("orders equal dates by creation time, then by id, newest first", async () => {
    const early = new Date("2026-11-20T10:00:00.000Z");
    const late = new Date("2026-11-20T11:00:00.000Z");
    const first = await buildTransfer(ctxA.organizationId, { createdAt: early });
    const second = await buildTransfer(ctxA.organizationId, { createdAt: late });
    const tieA = await buildTransfer(ctxA.organizationId, { createdAt: early });
    const tieB = await buildTransfer(ctxA.organizationId, { createdAt: early });

    const page = await listTransfers(ctxA, { page: 1 });

    const earlyByIdDesc = [first, tieA, tieB]
      .map((t) => t.id)
      .sort()
      .reverse();
    expect(page.rows.map((row) => row.id)).toEqual([second.id, ...earlyByIdDesc]);
  });

  it("opens on the page that holds a backdated saved Transfer", async () => {
    await buildDescending(50);
    const backdated = await buildTransfer(ctxA.organizationId, { transferDate: "2026-01-15" });

    const page = await listTransfers(ctxA, { page: 1, savedId: backdated.id });

    expect(page).toMatchObject({ page: 2, pageCount: 2, savedId: backdated.id });
    expect(page.rows.map((row) => row.id)).toEqual([backdated.id]);
  });

  it("finds the right page for rows that tie on date and creation time at the page break", async () => {
    const createdAt = new Date("2026-11-20T10:00:00.000Z");
    const built = [];
    for (let index = 0; index < 51; index++) {
      built.push(await buildTransfer(ctxA.organizationId, { createdAt }));
    }
    const ordered = built
      .map((t) => t.id)
      .sort()
      .reverse();

    for (const [index, expectedPage] of [
      [49, 1],
      [50, 2],
    ] as const) {
      const savedId = ordered[index] ?? "";
      const page = await listTransfers(ctxA, { page: 1, savedId });
      expect(page.page, `row ${index}`).toBe(expectedPage);
      expect(page.rows.map((row) => row.id)).toContain(savedId);
    }
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
  ])("ignores a saved id of %s and clamps the page", async (_, kind) => {
    await buildDescending(3);
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const savedId = kind === "B" ? ofB.id : randomUUID();

    const page = await listTransfers(ctxA, { page: 5, savedId });

    expect(page).toMatchObject({ page: 1, pageCount: 1, total: 3, savedId: null });
    expect(JSON.stringify(page)).not.toMatch(/B-|Obca/);
    expect(JSON.stringify(page)).not.toContain(ofB.id);
  });

  it("lists Transfers without Allocations as unsettled, with the count equal to the total", async () => {
    await buildDescending(51);

    const pages = [await listTransfers(ctxA, { page: 1 }), await listTransfers(ctxA, { page: 2 })];

    for (const page of pages) {
      expect(page).toMatchObject({ total: 51, unsettledTotal: 51 });
      expect(page.rows.every((row) => !row.settled)).toBe(true);
    }
  });

  it("marks a Transfer with Allocations settled and counts the rest (Q16)", async () => {
    const [newest, middle, oldest] = await buildDescending(3);
    const member = await buildMemberProfile(ctxA.organizationId);
    for (const duesYear of [2026, 2027]) {
      await buildAllocation(ctxA.organizationId, {
        transferId: middle?.id ?? "",
        memberId: member.id,
        duesYear,
        amountMinor: 6_000,
      });
    }

    const page = await listTransfers(ctxA, { page: 1 });

    expect(page).toMatchObject({ total: 3, unsettledTotal: 2 });
    expect(page.rows.map((row) => [row.id, row.settled])).toEqual([
      [newest?.id, false],
      [middle?.id, true],
      [oldest?.id, false],
    ]);
  });

  it("does not count another Organization's settled Transfer", async () => {
    await buildDescending(2);
    const ofB = await buildTransfer(orgB);
    const memberOfB = await buildMemberProfile(orgB);
    await buildAllocation(orgB, { transferId: ofB.id, memberId: memberOfB.id });

    expect(await listTransfers(ctxA, { page: 1 })).toMatchObject({ total: 2, unsettledTotal: 2 });
  });

  it("opens on the page that holds a settled Transfer, as for a saved one", async () => {
    await buildDescending(50);
    const backdated = await buildTransfer(ctxA.organizationId, { transferDate: "2026-01-15" });

    const page = await listTransfers(ctxA, { page: 1, settledId: backdated.id });

    expect(page).toMatchObject({ page: 2, savedId: null, settledId: backdated.id });
    expect(page.rows.map((row) => row.id)).toEqual([backdated.id]);
  });

  it("lets saved win when both a saved and a settled id are given", async () => {
    const [newest, oldest] = await buildDescending(2);

    const page = await listTransfers(ctxA, {
      page: 1,
      savedId: oldest?.id ?? "",
      settledId: newest?.id ?? "",
    });

    expect(page).toMatchObject({ savedId: oldest?.id, settledId: null });
  });

  // Characterization (edit-transfer spec, step 1), updated in steps 3 and 6 to the MODIFIED
  // register requirement: `corrected` is a mark handled as `saved`, and `deleted` only adds
  // the notice (Deleted notice).
  it("shows the deleted notice on the requested page, clamped, with no marked row", async () => {
    await buildDescending(51);

    expect(await listTransfers(ctxA, { page: 2, deleted: true })).toMatchObject({
      page: 2,
      deleted: true,
      savedId: null,
      settledId: null,
      correctedId: null,
    });
    expect(await listTransfers(ctxA, { page: 9, deleted: true })).toMatchObject({
      page: 2,
      deleted: true,
    });
    expect(await listTransfers(ctxA, { page: 2 })).toMatchObject({ deleted: false });
  });

  // Import-csv spec, MODIFIED register requirement: `imported` only adds the notice; the
  // count is not checked against the database.
  it("returns the imported count on page 1 with no marked row", async () => {
    await buildDescending(3);

    expect(await listTransfers(ctxA, { page: 1, imported: 4 })).toMatchObject({
      page: 1,
      total: 3,
      imported: 4,
      deleted: false,
      savedId: null,
      settledId: null,
      correctedId: null,
    });
    expect(await listTransfers(ctxA, { page: 1 })).toMatchObject({ imported: null });
  });

  it("opens on the page that holds a corrected Transfer, as for a saved one", async () => {
    await buildDescending(50);
    const backdated = await buildTransfer(ctxA.organizationId, { transferDate: "2026-01-15" });

    const page = await listTransfers(ctxA, { page: 1, correctedId: backdated.id });

    expect(page).toMatchObject({
      page: 2,
      savedId: null,
      settledId: null,
      correctedId: backdated.id,
    });
    expect(page.rows.map((row) => row.id)).toEqual([backdated.id]);
  });

  it.each([
    ["saved", { savedId: "newest", settledId: "oldest", correctedId: "oldest" }, "savedId"],
    ["settled", { settledId: "newest", correctedId: "oldest" }, "settledId"],
  ] as const)("lets %s win over the later marks", async (_, ids, winner) => {
    const [newest, oldest] = await buildDescending(2);
    const idOf = { newest: newest?.id ?? "", oldest: oldest?.id ?? "" };
    const request = Object.fromEntries(
      Object.entries(ids).map(([key, which]) => [key, idOf[which]]),
    );

    const page = await listTransfers(ctxA, { page: 1, ...request });

    expect(page).toMatchObject({
      savedId: null,
      settledId: null,
      correctedId: null,
      deleted: false,
      [winner]: newest?.id,
    });
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
  ])("ignores a corrected id of %s and clamps the page", async (_, kind) => {
    await buildDescending(3);
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const correctedId = kind === "B" ? ofB.id : randomUUID();

    const page = await listTransfers(ctxA, { page: 5, correctedId });

    expect(page).toMatchObject({ page: 1, pageCount: 1, total: 3, correctedId: null });
    expect(JSON.stringify(page)).not.toMatch(/B-|Obca/);
    expect(JSON.stringify(page)).not.toContain(ofB.id);
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
  ])("ignores a settled id of %s and clamps the page", async (_, kind) => {
    await buildDescending(3);
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const settledId = kind === "B" ? ofB.id : randomUUID();

    const page = await listTransfers(ctxA, { page: 5, settledId });

    expect(page).toMatchObject({ page: 1, pageCount: 1, total: 3, settledId: null });
    expect(JSON.stringify(page)).not.toMatch(/B-|Obca/);
    expect(JSON.stringify(page)).not.toContain(ofB.id);
  });
});

describe("organizationCurrency", () => {
  it("is PLN by default", async () => {
    expect(await organizationCurrency(ctxA)).toBe("PLN");
  });

  it("throws for a well-formed code missing from the core's table (E18)", async () => {
    await db.organization.update({ where: { id: ctxA.organizationId }, data: { currency: "EUR" } });

    await expect(organizationCurrency(ctxA)).rejects.toThrow("currency.unsupported");
  });
});
