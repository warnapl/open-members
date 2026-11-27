import { calendarDateFromIso, currencyFromCode } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  checkTransfer,
  correctTransferInputSchema,
  createTransferInputSchema,
  deleteTransferInputSchema,
} from "./schemas";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const TODAY = unwrap(calendarDateFromIso("2026-11-24"));

// Synthetic values only (engineering standards, principle 5).
const valid = {
  transferDate: "2026-11-20",
  amount: "240,00",
  sender: "Ewa Nowak",
  title: "Składka 2027 Ewa i Kuba",
};

/** Both stages, as the action runs them: the schema, then `checkTransfer`. */
function submit(input: unknown) {
  const parsed = createTransferInputSchema.safeParse(input);
  if (!parsed.success) {
    const { formErrors, fieldErrors } = z.flattenError(parsed.error);
    return { stage: 1, formErrors, fieldErrors };
  }
  const checked = checkTransfer(parsed.data, PLN, TODAY);
  return checked.ok
    ? { stage: "saved", value: checked.value }
    : { stage: 2, formErrors: [], fieldErrors: checked.fieldErrors };
}

function form(entries: Record<string, string | Blob | string[]>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(name, item);
  }
  return data;
}

describe("a valid Transfer", () => {
  it.each([
    ["a plain object", valid],
    ["FormData", form(valid)],
  ])("is saved from %s", (_, input) => {
    expect(submit(input)).toEqual({
      stage: "saved",
      value: {
        transferDate: "2026-11-20",
        amount: 24_000,
        currency: "PLN",
        sender: "Ewa Nowak",
        title: "Składka 2027 Ewa i Kuba",
      },
    });
  });

  it.each([
    ["120.5", 12_050],
    ["120,5", 12_050],
    ["120", 12_000],
    ["1 234,50", 123_450],
    [" 0,01 ", 1],
    ["90071992547409,91", 9_007_199_254_740_991],
  ])("stores the amount %j as %s minor units", (amount, expected) => {
    expect(submit({ ...valid, amount })).toMatchObject({
      stage: "saved",
      value: { amount: expected },
    });
  });

  it("trims a padded 140-code-point Sender and title", () => {
    const sender = "😀".repeat(140);
    const title = "a".repeat(140);

    expect(submit({ ...valid, sender: `  ${sender}  `, title: ` ${title} ` })).toMatchObject({
      stage: "saved",
      value: { sender, title },
    });
  });

  it("accepts today and the 1900–9999 bounds, with HTML and Polish letters (E3, E6)", () => {
    for (const transferDate of ["2026-11-24", "1900-01-01", "2024-02-29"]) {
      expect(submit({ ...valid, transferDate }).stage).toBe("saved");
    }
    expect(submit({ ...valid, title: "Zażółć <b>gęślą</b> & jaźń" })).toMatchObject({
      value: { title: "Zażółć <b>gęślą</b> & jaźń" },
    });
  });

  it("ignores organizationId, version, id and $ACTION_ entries (E9)", () => {
    const extra = {
      organizationId: "0195f1a0-0000-7000-8000-000000000000",
      version: "7",
      id: "0195f1a0-0000-7000-8000-000000000001",
    };

    expect(submit({ ...valid, ...extra })).toMatchObject({ stage: "saved" });
    expect(submit(form({ ...valid, ...extra, $ACTION_ID_abc: "" }))).toMatchObject({
      stage: "saved",
    });
    const saved = submit({ ...valid, ...extra }) as { value?: object };
    expect(Object.keys(saved.value ?? {}).sort()).toEqual([
      "amount",
      "currency",
      "sender",
      "title",
      "transferDate",
    ]);
  });
});

describe("refusals (input table)", () => {
  it.each<[string, Record<string, unknown>, string, string, 1 | 2]>([
    ["a missing date", { transferDate: undefined }, "transferDate", "Podaj datę przelewu.", 1],
    ["an empty date", { transferDate: "" }, "transferDate", "Podaj datę przelewu.", 1],
    ["2026-02-29", { transferDate: "2026-02-29" }, "transferDate", "Podaj prawidłową datę.", 1],
    ["0000-01-01", { transferDate: "0000-01-01" }, "transferDate", "Podaj prawidłową datę.", 1],
    ["1899-12-31", { transferDate: "1899-12-31" }, "transferDate", "Podaj prawidłową datę.", 1],
    ["24.11.2026", { transferDate: "24.11.2026" }, "transferDate", "Podaj prawidłową datę.", 1],
    [
      "a date after today",
      { transferDate: "2026-11-25" },
      "transferDate",
      "Data przelewu nie może być późniejsza niż dzisiaj.",
      2,
    ],
    ["a missing amount", { amount: undefined }, "amount", "Podaj kwotę.", 1],
    ["an empty amount", { amount: "" }, "amount", "Podaj kwotę.", 1],
    ["an amount of spaces", { amount: "   " }, "amount", "Podaj kwotę.", 1],
    ["abc", { amount: "abc" }, "amount", "Podaj kwotę, np. 120 lub 120,50.", 1],
    ["120,50505", { amount: "120,50505" }, "amount", "Podaj kwotę, np. 120 lub 120,50.", 1],
    ["1.234,50", { amount: "1.234,50" }, "amount", "Podaj kwotę, np. 120 lub 120,50.", 1],
    ["1 2,50", { amount: "1 2,50" }, "amount", "Podaj kwotę, np. 120 lub 120,50.", 1],
    ["12 34,50", { amount: "12 34,50" }, "amount", "Podaj kwotę, np. 120 lub 120,50.", 1],
    ["-5", { amount: "-5" }, "amount", "Kwota musi być większa od zera.", 1],
    ["0", { amount: "0" }, "amount", "Kwota musi być większa od zera.", 2],
    ["0,00", { amount: "0,00" }, "amount", "Kwota musi być większa od zera.", 2],
    ["120,505", { amount: "120,505" }, "amount", "Kwota ma za dużo miejsc po przecinku.", 2],
    ["90071992547409,92", { amount: "90071992547409,92" }, "amount", "Kwota jest za duża.", 2],
    ["a missing Sender", { sender: undefined }, "sender", "Podaj nadawcę przelewu.", 1],
    ["an empty Sender", { sender: "" }, "sender", "Podaj nadawcę przelewu.", 1],
    ["a Sender of spaces", { sender: "   " }, "sender", "Podaj nadawcę przelewu.", 2],
    [
      "a Sender of 141 emoji",
      { sender: "😀".repeat(141) },
      "sender",
      "Nadawca może mieć najwyżej 140 znaków.",
      2,
    ],
    [
      "a Sender with a newline (E7)",
      { sender: "Ewa\nNowak" },
      "sender",
      "Nadawca zawiera niedozwolone znaki.",
      1,
    ],
    ["a missing title", { title: undefined }, "title", "Podaj tytuł przelewu.", 1],
    ["a title of spaces", { title: "   " }, "title", "Podaj tytuł przelewu.", 2],
    [
      "a title of 141 characters",
      { title: "a".repeat(141) },
      "title",
      "Tytuł może mieć najwyżej 140 znaków.",
      2,
    ],
    ["a title with a tab (E7)", { title: "a\tb" }, "title", "Tytuł zawiera niedozwolone znaki.", 1],
    [
      "a title with NUL (E7)",
      { title: "a\u0000b" },
      "title",
      "Tytuł zawiera niedozwolone znaki.",
      1,
    ],
    [
      "a title with DEL (E7)",
      { title: "a\u007Fb" },
      "title",
      "Tytuł zawiera niedozwolone znaki.",
      1,
    ],
    ["a number in a direct call", { amount: 120 }, "amount", "Nieprawidłowa wartość pola.", 1],
  ])("refuses %s", (_, change, field, message, stage) => {
    const input: Record<string, unknown> = { ...valid, ...change };
    for (const key of Object.keys(input)) if (input[key] === undefined) delete input[key];

    expect(submit(input)).toEqual({ stage, formErrors: [], fieldErrors: { [field]: [message] } });
  });

  it.each([
    ["a repeated amount (E10)", form({ ...valid, amount: ["120", "240"] }), "amount"],
    ["a file in the title (E10)", form({ ...valid, title: new Blob(["x"]) }), "title"],
  ])("refuses %s with the invalid-value message", (_, input, field) => {
    expect(submit(input)).toEqual({
      stage: 1,
      formErrors: [],
      fieldErrors: { [field]: ["Nieprawidłowa wartość pola."] },
    });
  });

  it.each([null, 42, [valid], "transferDate=2026-11-20"])("refuses %j at the root", (input) => {
    expect(submit(input)).toEqual({
      stage: 1,
      formErrors: ["Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie."],
      fieldErrors: {},
    });
  });
});

describe("several errors (Delta)", () => {
  it("reports all four rule errors together, each under its field", () => {
    expect(submit({ transferDate: "2026-12-01", amount: "0", sender: "  ", title: "   " })).toEqual(
      {
        stage: 2,
        formErrors: [],
        fieldErrors: {
          transferDate: ["Data przelewu nie może być późniejsza niż dzisiaj."],
          amount: ["Kwota musi być większa od zera."],
          sender: ["Podaj nadawcę przelewu."],
          title: ["Podaj tytuł przelewu."],
        },
      },
    );
  });

  it("reports a malformed field first, then the rule errors once it is fixed", () => {
    const first = { ...valid, transferDate: "2026-12-01", amount: "abc", title: "   " };

    expect(submit(first)).toEqual({
      stage: 1,
      formErrors: [],
      fieldErrors: { amount: ["Podaj kwotę, np. 120 lub 120,50."] },
    });
    expect(submit({ ...first, amount: "120" })).toEqual({
      stage: 2,
      formErrors: [],
      fieldErrors: {
        transferDate: ["Data przelewu nie może być późniejsza niż dzisiaj."],
        title: ["Podaj tytuł przelewu."],
      },
    });
  });

  it("reports every malformed field at once", () => {
    expect(submit({})).toEqual({
      stage: 1,
      formErrors: [],
      fieldErrors: {
        transferDate: ["Podaj datę przelewu."],
        amount: ["Podaj kwotę."],
        sender: ["Podaj nadawcę przelewu."],
        title: ["Podaj tytuł przelewu."],
      },
    });
  });

  it("keeps a conversion error alone on the amount, with the other rule errors", () => {
    expect(submit({ ...valid, amount: "120,505", sender: " " })).toEqual({
      stage: 2,
      formErrors: [],
      fieldErrors: {
        amount: ["Kwota ma za dużo miejsc po przecinku."],
        sender: ["Podaj nadawcę przelewu."],
      },
    });
  });
});

// Edit-transfer spec, section 2: the correction shares the four field parsers, and both new
// schemas take the Transfer's id and the version the page showed as hidden fields.
const ID = "0195f1a0-1234-7abc-8def-0123456789ab";
const UNREADABLE = "Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.";

type Flattened =
  | { ok: true; data: unknown }
  | { ok: false; formErrors: string[]; fieldErrors: Partial<Record<string, string[]>> };

function flatten(schema: z.ZodType, input: unknown): Flattened {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const { formErrors, fieldErrors } = z.flattenError(parsed.error) as {
    formErrors: string[];
    fieldErrors: Partial<Record<string, string[]>>;
  };
  return { ok: false, formErrors, fieldErrors };
}

describe("correctTransferInputSchema", () => {
  const correction = { ...valid, transferId: ID.toUpperCase(), version: "3" };

  it.each([
    ["a plain object", correction],
    ["FormData", form(correction)],
  ])("parses the four fields as the add form does, and the hidden fields, from %s", (_, input) => {
    const created = createTransferInputSchema.parse(valid);
    expect(flatten(correctTransferInputSchema, input)).toEqual({
      ok: true,
      data: { ...created, transferId: ID, version: 3 },
    });
  });

  it("gives the add form's field messages for the editable fields", () => {
    const input = { ...correction, amount: "abc", sender: "" };
    expect(flatten(correctTransferInputSchema, input)).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: {
        amount: ["Podaj kwotę, np. 120 lub 120,50."],
        sender: ["Podaj nadawcę przelewu."],
      },
    });
  });

  it("drops an organizationId", () => {
    const parsed = flatten(correctTransferInputSchema, { ...correction, organizationId: ID });
    expect(parsed.ok).toBe(true);
    expect(Object.keys(parsed.ok ? (parsed.data as object) : {})).not.toContain("organizationId");
  });
});

describe("deleteTransferInputSchema", () => {
  it.each([
    ["a plain object", { transferId: ID, version: "1" }],
    ["FormData", form({ transferId: ID, version: "1" })],
  ])("parses %s", (_, input) => {
    expect(flatten(deleteTransferInputSchema, input)).toEqual({
      ok: true,
      data: { transferId: ID, version: 1 },
    });
  });

  it("accepts the largest version", () => {
    expect(flatten(deleteTransferInputSchema, { transferId: ID, version: "999999999" })).toEqual({
      ok: true,
      data: { transferId: ID, version: 999_999_999 },
    });
  });
});

describe.each([
  ["correctTransferInputSchema", correctTransferInputSchema, valid],
  ["deleteTransferInputSchema", deleteTransferInputSchema, {}],
] as const)("the hidden fields of %s", (_, schema, fields) => {
  it.each([
    ["a missing id and version", {}],
    ["a malformed id", { transferId: "not-a-uuid", version: "1" }],
    ["version 0", { transferId: ID, version: "0" }],
    ["a negative version", { transferId: ID, version: "-1" }],
    ["a fractional version", { transferId: ID, version: "1.5" }],
    ["a leading zero", { transferId: ID, version: "01" }],
    ["a version too large", { transferId: ID, version: "1000000000" }],
    ["a repeated id", form({ transferId: [ID, ID], version: "1" })],
  ])("reads %s as an unreadable form", (__, hidden) => {
    let input: FormData | Record<string, string>;
    if (hidden instanceof FormData) {
      for (const [name, value] of Object.entries(fields)) hidden.set(name, value);
      input = hidden;
    } else {
      input = { ...fields, ...hidden };
    }
    const result = flatten(schema, input);
    expect(result.ok).toBe(false);
    const messages = Object.values(result.ok ? {} : result.fieldErrors).flat();
    expect(messages.length).toBeGreaterThan(0);
    expect(new Set(messages)).toEqual(new Set([UNREADABLE]));
  });
});
