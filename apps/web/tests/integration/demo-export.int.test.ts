// The demo bank export on a freshly seeded demo (demo self-host spec, Delta: „Preview of the
// demo export” and „Further Transfers fit the seeded dues”). The file is read as the import
// screen reads it; each further Transfer is settled with the rows the settle form offers,
// computed by the form's own reducer, and nothing typed.
import { readFileSync } from "node:fs";
import path from "node:path";
import { currencyFromCode } from "@open-members/core";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { settleTransferAction } from "@/features/settlement/actions";
import {
  INITIAL_SETTLE_FORM_STATE,
  serializeRows,
  settleFormContext,
  settleFormReducer,
  type SettleFormState,
} from "@/features/settlement/components/settle-form-state";
import { getSettleForm, type SettleForm } from "@/features/settlement/queries";
import {
  importTransfersAction,
  previewTransferImportAction,
} from "@/features/transfers/import/actions";
import { leftOutSummary } from "@/features/transfers/import/left-out-summary";
import type { ImportPreview, ImportPreviewRow } from "@/features/transfers/import/preview";
import { db } from "@/server/db";
import { serverEnv } from "@/server/env";
import { requireOperator } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { DEMO_OPERATOR, DEMO_ORGANIZATION, runDemoSeed } from "../../prisma/demo-seed";
import { csvFile } from "../support/bank-exports";
import { stableJson } from "./authorization/probes";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

const DEMO_EXPORT = path.resolve(
  import.meta.dirname,
  "../../prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv",
);
const password = "demo-export-test-password";
const pln = currencyFromCode("PLN");
if (!pln.ok) throw new Error(pln.error);
const PLN = pln.value;
let ctx: OrgContext;

beforeEach(async () => {
  testRequest.reset();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  await runDemoSeed(db, { password });
  // A demo deployment configures the demo Organization's slug; here the configured slug is the
  // test one, so the seeded Organization takes it (as in seed.int.test.ts).
  await db.organization.update({
    where: { slug: DEMO_ORGANIZATION.slug },
    data: { slug: serverEnv().OPEN_MEMBERS_ORG_SLUG },
  });
  await signInAs(DEMO_OPERATOR.email, password);
  ctx = await requireOperator();
});

afterAll(async () => {
  await db.$disconnect();
});

/** The demo export's preview, as the import page holds it after Ola chooses the file. */
async function previewOfDemoExport(): Promise<ImportPreview> {
  const form = new FormData();
  form.set("file", csvFile(readFileSync(DEMO_EXPORT), "wyciag-klub-gumowej-kaczki-2026-11.csv"));
  const result = await previewTransferImportAction(form);
  if (!result.ok) throw new Error(stableJson(result));
  return result.data as ImportPreview;
}

/** Imports the ticked rows and returns their new Transfer ids, newest first. */
async function importRows(rows: readonly ImportPreviewRow[]): Promise<string[]> {
  const field = JSON.stringify(
    rows.map((row) => ({
      transferDate: row.transferDate,
      amountMinor: String(row.amountMinor),
      sender: row.sender,
      title: row.title,
    })),
  );
  await redirectTarget(importTransfersAction({ rows: field }));
  const imported = await db.transfer.findMany({
    where: { organizationId: ctx.organizationId, transferDate: { gte: new Date("2026-11-01") } },
    orderBy: { transferDate: "desc" },
    select: { id: true, sender: true },
  });
  return rows.map((row) => {
    const match = imported.find((transfer) => transfer.sender === row.sender);
    if (!match) throw new Error(`${row.sender} was not imported`);
    return match.id;
  });
}

/**
 * Opens „Rozlicz” on a Transfer and adds the Members by label, then presses „Dodaj rok” for
 * each Member in `addYearFor`; returns the offered rows as `label year – amount` and the state.
 */
async function offeredSettlement(
  transferId: string,
  labels: readonly string[],
  addYearFor: readonly string[] = [],
): Promise<{ rows: string[]; state: SettleFormState; version: number }> {
  const form = await getSettleForm(ctx, transferId);
  if (form?.kind !== "unsettled") throw new Error("The Transfer is not open to settle.");
  const context = settleFormContext(form);
  const reduce = settleFormReducer(context);
  const idOf = (label: string) => {
    const member = form.members.find((entry) => entry.label === label);
    if (!member) throw new Error(`${label} is not in the picker`);
    return member.id;
  };
  let state = INITIAL_SETTLE_FORM_STATE;
  for (const label of labels) {
    state = reduce(state, { type: "addMember", memberId: idOf(label) });
  }
  for (const label of addYearFor) state = reduce(state, { type: "addRow", memberId: idOf(label) });
  const labelOf = (id: string) => form.members.find((entry) => entry.id === id)?.label ?? id;
  const rows = state.blocks.flatMap((block) =>
    block.rows.map((row) => `${labelOf(block.memberId)} ${row.year} – ${row.amount}`),
  );
  return { rows, state, version: form.transfer.version };
}

/** The rows the settle form opens with, as `label year – amount`. */
function openingRows(form: Extract<SettleForm, { kind: "unsettled" }>): string[] {
  const labelOf = (id: string) => form.members.find((entry) => entry.id === id)?.label ?? id;
  return INITIAL_SETTLE_FORM_STATE.blocks.flatMap((block) =>
    block.rows.map((row) => `${labelOf(block.memberId)} ${row.year} – ${row.amount}`),
  );
}

describe("the demo export (demo self-host spec)", () => {
  it("previews 7 of its 10 operations with none possibly imported, and names the 3 left out", async () => {
    const preview = await previewOfDemoExport();

    expect(preview.operationCount).toBe(10);
    expect(preview.leftOut).toEqual({ other_currency: 1, outgoing: 2 });
    expect(leftOutSummary(preview.leftOut, PLN)).toBe(
      "Pominięto 3 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2).",
    );
    expect(preview.rows.map((row) => [row.transferDate, row.amountMinor, row.sender])).toEqual([
      ["2026-11-24", 24_000, "ANNA NOWAK"],
      ["2026-11-23", 12_000, "MAREK LEWANDOWSKI"],
      ["2026-11-21", 6_000, "ZOFIA KAMIŃSKA"],
      ["2026-11-19", 24_000, "PIOTR ZIELIŃSKI"],
      ["2026-11-17", 24_000, "JAN KOWALSKI"],
      ["2026-11-12", 12_000, "TOMASZ WIŚNIEWSKI"],
      ["2026-11-10", 5_000, "FUNDACJA KACZY STAW"],
    ]);
    expect(preview.rows[0]?.title).toBe("Składka 2026 Ewa Nowak i Kuba Wiśniewski");
    expect(preview.rows.every((row) => !row.possibleDuplicate)).toBe(true);
  });

  it("opens every dues Transfer of the export with no rows: the Operator adds each Member", async () => {
    const preview = await previewOfDemoExport();
    const ids = await importRows(preview.rows.slice(0, 6));

    for (const [index, transferId] of ids.entries()) {
      const form = await getSettleForm(ctx, transferId);
      if (form?.kind !== "unsettled") throw new Error("The Transfer is not open to settle.");
      expect(openingRows(form), preview.rows[index]?.sender).toEqual([]);
    }
  });

  it("suggests the filled rows of the spec's demo table for each Transfer the export offers (#87)", async () => {
    const preview = await previewOfDemoExport();
    const ids = await importRows(preview.rows);
    const expected: Record<string, [string, string[]]> = {
      "ANNA NOWAK": [
        "filled",
        ["Nowak Ewa (#0001) 2026 – 12000", "Wiśniewski Kuba (#0002) 2026 – 12000"],
      ],
      "MAREK LEWANDOWSKI": ["filled", ["Lewandowski Marek (#0003) 2026 – 12000"]],
      "ZOFIA KAMIŃSKA": ["filled", ["Kamińska Zofia (#0004) 2026 – 6000"]],
      "PIOTR ZIELIŃSKI": [
        "filled",
        ["Zieliński Piotr (#0005) 2024 – 12000", "Zieliński Piotr (#0005) 2026 – 12000"],
      ],
      "JAN KOWALSKI": [
        "filled",
        ["Kowalski Jan (#0006) 2026 – 12000", "Kowalska Maria (#0007) 2026 – 12000"],
      ],
      "TOMASZ WIŚNIEWSKI": ["filled", ["Wiśniewski Tomasz (#0008) 2027 – 12000"]],
      "FUNDACJA KACZY STAW": ["none", []],
    };

    for (const [index, row] of preview.rows.entries()) {
      const form = await getSettleForm(ctx, ids[index]!);
      if (form?.kind !== "unsettled") throw new Error("The Transfer is not open to settle.");
      const labelOf = (id: string) => form.members.find((entry) => entry.id === id)?.label ?? id;
      const rows = (form.suggestion.fill ?? []).flatMap((entry) =>
        entry.rows.map(
          (offer) => `${labelOf(entry.memberId)} ${offer.year} – ${offer.amountMinor}`,
        ),
      );
      expect([form.suggestion.outcome, rows], row.sender).toEqual(expected[row.sender]);
    }
  });

  it("settles the scene's 240 zł Transfer as 120 zł for Ewa's and for Kuba's 2026 with the offered rows", async () => {
    const preview = await previewOfDemoExport();
    const [transferId] = await importRows(preview.rows.slice(0, 1));

    const offered = await offeredSettlement(transferId!, [
      "Nowak Ewa (#0001)",
      "Wiśniewski Kuba (#0002)",
    ]);

    expect(offered.rows).toEqual([
      "Nowak Ewa (#0001) 2026 – 120,00",
      "Wiśniewski Kuba (#0002) 2026 – 120,00",
    ]);
    await expect(
      redirectTarget(
        settleTransferAction({
          transferId: transferId!,
          version: String(offered.version),
          allocations: serializeRows(offered.state),
        }),
      ),
    ).resolves.toMatch(/^\/backoffice\/transfers\?settled=/);
  });

  it("settles each further dues Transfer with the rows the form offers for the Members its title names", async () => {
    const preview = await previewOfDemoExport();
    const further = preview.rows.slice(1, 6);
    const ids = await importRows(further);
    const plans: [string, string[], string[], string[]][] = [
      [
        "MAREK LEWANDOWSKI",
        ["Lewandowski Marek (#0003)"],
        [],
        ["Lewandowski Marek (#0003) 2026 – 120,00"],
      ],
      ["ZOFIA KAMIŃSKA", ["Kamińska Zofia (#0004)"], [], ["Kamińska Zofia (#0004) 2026 – 60,00"]],
      [
        "PIOTR ZIELIŃSKI",
        ["Zieliński Piotr (#0005)"],
        ["Zieliński Piotr (#0005)"],
        ["Zieliński Piotr (#0005) 2024 – 120,00", "Zieliński Piotr (#0005) 2026 – 120,00"],
      ],
      [
        "JAN KOWALSKI",
        ["Kowalski Jan (#0006)", "Kowalska Maria (#0007)"],
        [],
        ["Kowalski Jan (#0006) 2026 – 120,00", "Kowalska Maria (#0007) 2026 – 120,00"],
      ],
      [
        "TOMASZ WIŚNIEWSKI",
        ["Wiśniewski Tomasz (#0008)"],
        [],
        ["Wiśniewski Tomasz (#0008) 2027 – 120,00"],
      ],
    ];

    for (const [sender, labels, addYearFor, expected] of plans) {
      const index = further.findIndex((row) => row.sender === sender);
      const transferId = ids[index]!;
      const offered = await offeredSettlement(transferId, labels, addYearFor);

      expect(offered.rows, sender).toEqual(expected);
      await expect(
        redirectTarget(
          settleTransferAction({
            transferId,
            version: String(offered.version),
            allocations: serializeRows(offered.state),
          }),
        ),
        sender,
      ).resolves.toMatch(/^\/backoffice\/transfers\?settled=/);
    }
    expect(await db.allocation.count({ where: { transferId: { in: ids } } })).toBe(7);
  });
});
