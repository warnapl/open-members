import { describe, expect, it } from "vitest";
import { z } from "zod";
import { UNREADABLE_FORM_MESSAGE } from "@/features/forms/form-input";
import { MAX_SETTLEMENT_ROWS, settleTransferInputSchema } from "./schemas";

// Synthetic values only (engineering standards, principle 5).
const TRANSFER = "0195f1a0-0000-7000-8000-000000000001";
const EWA = "0195f1a0-0000-7000-8000-0000000000e1";
const KUBA = "0195f1a0-0000-7000-8000-0000000000e2";

function input(rows: unknown, overrides: Record<string, unknown> = {}) {
  return {
    transferId: TRANSFER,
    version: "1",
    allocations: typeof rows === "string" ? rows : JSON.stringify(rows),
    ...overrides,
  };
}

function parse(value: unknown) {
  const parsed = settleTransferInputSchema.safeParse(value);
  if (parsed.success) return { ok: true as const, data: parsed.data };
  const { formErrors, fieldErrors } = z.flattenError(parsed.error);
  return { ok: false as const, formErrors, fieldErrors };
}

function form(entries: Record<string, string | Blob | string[]>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(name, item);
  }
  return data;
}

const demoRows = [
  { memberId: EWA, duesYear: 2026, amount: "120" },
  { memberId: KUBA, duesYear: 2026, amount: "120,00" },
];

describe("settleTransferInputSchema", () => {
  it.each([
    ["a plain object", input(demoRows)],
    ["FormData", form(input(demoRows) as Record<string, string>)],
  ])("reads the demo Settlement from %s", (_, value) => {
    expect(parse(value)).toEqual({
      ok: true,
      data: {
        transferId: TRANSFER,
        version: 1,
        rows: [
          { memberId: EWA, duesYear: 2026, amount: { digits: 120n, decimals: 0 } },
          { memberId: KUBA, duesYear: 2026, amount: { digits: 12000n, decimals: 2 } },
        ],
        then: null,
      },
    });
  });

  it.each([
    ["next", "next"],
    ["close", null],
    ["NEXT", null],
    ["", null],
  ])("reads `then` %j as %j (#87)", (then, expected) => {
    expect(parse(input(demoRows, { then }))).toMatchObject({ ok: true, data: { then: expected } });
    expect(parse(form(input(demoRows, { then }) as Record<string, string>))).toMatchObject({
      ok: true,
      data: { then: expected },
    });
  });

  it("treats a repeated or non-text `then` as no `then`, keeping the Settlement readable", () => {
    expect(
      parse(form({ ...(input(demoRows) as Record<string, string>), then: ["next", "next"] })),
    ).toMatchObject({ ok: true, data: { then: null } });
    expect(parse(input(demoRows, { then: 1 }))).toMatchObject({ ok: true, data: { then: null } });
  });

  it("lower-cases ids and ignores unknown keys, in the input and in a row", () => {
    const result = parse({
      ...input([{ memberId: EWA.toUpperCase(), duesYear: 2026, amount: "60", note: "x" }], {
        transferId: TRANSFER.toUpperCase(),
      }),
      organizationId: "0195f1a0-0000-7000-8000-0000000000ff",
    });

    expect(result).toEqual({
      ok: true,
      data: {
        transferId: TRANSFER,
        version: 1,
        rows: [{ memberId: EWA, duesYear: 2026, amount: { digits: 60n, decimals: 0 } }],
        then: null,
      },
    });
  });

  it("passes an empty Settlement on to the core, which refuses it", () => {
    expect(parse(input([]))).toMatchObject({ ok: true, data: { rows: [] } });
  });

  it("accepts 100 rows", () => {
    const rows = Array.from({ length: MAX_SETTLEMENT_ROWS }, () => demoRows[0]);
    expect(parse(input(rows))).toMatchObject({ ok: true });
  });

  it.each([
    ["malformed JSON", "[{"],
    ["JSON that is not an array", JSON.stringify({ rows: demoRows })],
    ["101 rows", JSON.stringify(Array.from({ length: 101 }, () => demoRows[0]))],
    ["a row that is not an object", JSON.stringify(["x"])],
  ])("refuses %s as unreadable (E7)", (_, allocations) => {
    expect(parse(input(allocations))).toEqual({
      ok: false,
      formErrors: [UNREADABLE_FORM_MESSAGE],
      fieldErrors: {},
    });
  });

  it.each([
    ["a malformed Transfer id", { transferId: "not-a-uuid" }],
    ["a missing Transfer id", { transferId: undefined }],
    ["version 0", { version: "0" }],
    ["a version that is not a number", { version: "1.5" }],
    ["a numeric version", { version: 1 }],
    ["missing allocations", { allocations: undefined }],
  ])("refuses %s as unreadable", (_, overrides) => {
    expect(parse(input(demoRows, overrides))).toEqual({
      ok: false,
      formErrors: [UNREADABLE_FORM_MESSAGE],
      fieldErrors: {},
    });
  });

  it("refuses a repeated field from FormData", () => {
    const value = form({ ...(input(demoRows) as Record<string, string>), version: ["1", "2"] });
    expect(parse(value)).toMatchObject({ ok: false, formErrors: [UNREADABLE_FORM_MESSAGE] });
  });

  it("reports each bad row's controls under their own keys, together", () => {
    const result = parse(
      input([
        { memberId: "x", duesYear: 1899, amount: "" },
        { memberId: EWA, duesYear: "2026", amount: "12,345" },
        { memberId: KUBA, duesYear: 2026.5, amount: "-5" },
        { memberId: EWA, duesYear: 2027, amount: "abc" },
        { memberId: EWA, duesYear: 2028, amount: 120 },
      ]),
    );

    expect(result).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: {
        "allocations.0.member": ["Nie znaleziono członka. Odśwież stronę."],
        "allocations.0.year": ["Wybierz rok z listy."],
        "allocations.0.amount": ["Podaj kwotę."],
        "allocations.1.year": ["Wybierz rok z listy."],
        "allocations.2.year": ["Wybierz rok z listy."],
        "allocations.2.amount": ["Kwota musi być większa od zera."],
        "allocations.3.amount": ["Podaj kwotę, np. 120 lub 120,50."],
        "allocations.4.amount": ["Podaj kwotę."],
      },
    });
  });

  it("leaves a zero amount and too many decimals to the handler and the core", () => {
    const result = parse(input([{ memberId: EWA, duesYear: 2026, amount: "0,001" }]));
    expect(result).toMatchObject({
      ok: true,
      data: { rows: [{ amount: { digits: 1n, decimals: 3 } }] },
    });
  });
});
