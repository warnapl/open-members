import {
  calendarDateFromIso,
  currencyFromCode,
  duesYearFromNumber,
  moneyFromMinorUnits,
  type CalendarDate,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SettleMember } from "../queries";
import {
  editedRowKeys,
  INITIAL_SETTLE_FORM_STATE,
  rowNote,
  serializeRows,
  settleFormContext,
  settleFormReducer,
  totalsText,
  yearOptions,
  type SettleFormData,
  type SettleFormEvent,
  type SettleFormState,
} from "./settle-form-state";
import {
  currentRowErrors,
  rowErrorsOf,
  settleFormMessage,
  SettleTransferForm,
  SettleTransferFormView,
  type RowErrors,
  type SettleTransferState,
} from "./settle-transfer-form";

// The action is covered by integration tests; here only the form's state and markup.
vi.mock("../actions", () => ({ settleTransferAction: vi.fn() }));

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";
/** A padded membership number, built so the design-token test does not read it as a colour. */
const no = (membershipNumber: number) => `#${String(membershipNumber).padStart(4, "0")}`;

// Synthetic values only (engineering standards, principle 5).
const EWA = "0195f1a0-0000-7000-8000-0000000000e1";
const KUBA = "0195f1a0-0000-7000-8000-0000000000e2";
const OLA = "0195f1a0-0000-7000-8000-0000000000e3";

function member(id: string, label: string, overrides: Partial<SettleMember> = {}): SettleMember {
  return { id, label, duesStartDate: date("2026-01-10"), allocatedByYear: [], ...overrides };
}

function formData(overrides: Partial<SettleFormData> = {}): SettleFormData {
  return {
    transfer: {
      id: "0195f1a0-0000-7000-8000-000000000001",
      version: 3,
      transferDate: date("2026-11-20"),
      amountMinor: money(24_000),
      currency: PLN,
      sender: "Ewa Nowak",
      title: "Składka 2026 Ewa i Kuba",
    },
    rates: [{ validFrom: date("2026-01-01"), rate: money(12_000), currency: PLN }],
    lastYear: unwrap(duesYearFromNumber(2036)),
    members: [
      member(EWA, `Nowak Ewa (${no(1)})`),
      member(KUBA, `Wiśniewski Kuba (${no(2)})`, {
        duesStartDate: date("2025-03-01"),
        // 2025 paid; 2026 half paid; 2027 paid in advance.
        allocatedByYear: [
          [2025, 12_000, 12_000],
          [2026, 6_000, 12_000],
          [2027, 12_000, 12_000],
        ],
      }),
      member(OLA, `Zając Ola (${no(3)})`),
    ],
    ...overrides,
  };
}

function run(events: SettleFormEvent[], data = formData()) {
  const context = settleFormContext(data);
  const reducer = settleFormReducer(context);
  const state = events.reduce(reducer, INITIAL_SETTLE_FORM_STATE);
  return { context, state };
}

/** Adds a Member, then sets its first row's year and amount and leaves the field. */
function rowFor(memberId: string, year: string, amount: string, key: number): SettleFormEvent[] {
  return [
    { type: "pick", memberId },
    { type: "addMember" },
    { type: "setYear", memberId, key, year },
    { type: "setAmount", memberId, key, amount },
    { type: "commitAmount", memberId, key },
  ];
}

const rowsOf = (state: SettleFormState, memberId: string) =>
  state.blocks
    .find((block) => block.memberId === memberId)
    ?.rows.map((row) => [row.year, row.amount]);

describe("the picker (P03, D15, D17)", () => {
  it("adds the picked Member with one empty row and resets the picker (Q4)", () => {
    const { state } = run([{ type: "pick", memberId: EWA }, { type: "addMember" }]);

    expect(state.blocks).toEqual([{ memberId: EWA, rows: [{ key: 1, year: "", amount: "" }] }]);
    expect(state.picked).toBe("");
  });

  it("asks to pick a Member when none is chosen", () => {
    const { state } = run([{ type: "addMember" }]);

    expect(state).toMatchObject({ blocks: [], pickerError: "Wybierz członka z listy." });
    expect(
      run([{ type: "addMember" }, { type: "pick", memberId: EWA }]).state.pickerError,
    ).toBeNull();
  });

  it("never adds one Member twice", () => {
    const { state } = run([
      { type: "pick", memberId: EWA },
      { type: "addMember" },
      { type: "pick", memberId: EWA },
      { type: "addMember" },
    ]);

    expect(state.blocks).toHaveLength(1);
  });

  it("ignores an id that is not in the list", () => {
    const { state } = run([{ type: "pick", memberId: "x" }, { type: "addMember" }]);

    expect(state).toMatchObject({ blocks: [], pickerError: "Wybierz członka z listy." });
  });
});

describe("rows", () => {
  it("adds and removes rows and Members", () => {
    const { state } = run([
      { type: "pick", memberId: EWA },
      { type: "addMember" },
      { type: "addRow", memberId: EWA },
      { type: "pick", memberId: OLA },
      { type: "addMember" },
      { type: "removeRow", memberId: EWA, key: 1 },
      { type: "removeMember", memberId: OLA },
    ]);

    expect(state.blocks).toEqual([{ memberId: EWA, rows: [{ key: 2, year: "", amount: "" }] }]);
  });

  it("keeps an amount that fits its year as typed", () => {
    const { state } = run(rowFor(EWA, "2026", " 120 ", 1));

    expect(rowsOf(state, EWA)).toEqual([["2026", " 120 "]]);
    expect(state.announcement).toBe("");
  });
});

describe("R09: an excess moves on (P10)", () => {
  it("keeps 120 zł for 2026 and moves 120 zł to a new 2027 row, announcing it", () => {
    const { state } = run(rowFor(EWA, "2026", "240", 1));

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "120,00"],
    ]);
    expect(state.announcement).toBe(
      `Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00${NBSP}zł.`,
    );
  });

  it("caps at what a half-paid year still owes and skips a year paid in advance", () => {
    const { state } = run(rowFor(KUBA, "2026", "180", 1));

    expect(rowsOf(state, KUBA)).toEqual([
      ["2026", "60,00"],
      ["2028", "120,00"],
    ]);
    expect(state.announcement).toBe(
      `Nadwyżkę przeniesiono na kolejne lata: 2028 – 120,00${NBSP}zł.`,
    );
  });

  it("tops up a following year's row instead of adding a second one", () => {
    const { state } = run([
      ...rowFor(EWA, "2026", "", 1),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 2, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "20" },
      { type: "setAmount", memberId: EWA, key: 1, amount: "200" },
      { type: "commitAmount", memberId: EWA, key: 1 },
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "100,00"],
    ]);
  });

  it("runs when the year changes too", () => {
    const { state } = run([
      { type: "pick", memberId: EWA },
      { type: "addMember" },
      { type: "setAmount", memberId: EWA, key: 1, amount: "130" },
      { type: "commitAmount", memberId: EWA, key: 1 },
      { type: "setYear", memberId: EWA, key: 1, year: "2036" },
    ]);

    // Nothing after the last year: the excess stays and the server will refuse it.
    expect(rowsOf(state, EWA)).toEqual([["2036", "130"]]);
    expect(state.announcement).toBe("");
  });

  it("keeps the typed amounts when a spread would overwrite an invalid amount", () => {
    const { state } = run([
      ...rowFor(EWA, "2026", "", 1),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 2, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "20,001" },
      { type: "setAmount", memberId: EWA, key: 1, amount: "200" },
      { type: "commitAmount", memberId: EWA, key: 1 },
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "200"],
      ["2027", "20,001"],
    ]);
    expect(state.announcement).toBe("");
  });

  it("leaves an amount that does not parse alone", () => {
    const { state } = run(rowFor(EWA, "2026", "12,345", 1));

    expect(rowsOf(state, EWA)).toEqual([["2026", "12,345"]]);
  });
});

describe("the reducer is pure (React StrictMode runs it twice)", () => {
  function deepFreeze<T>(value: T): T {
    if (value && typeof value === "object") {
      Object.values(value).forEach(deepFreeze);
      Object.freeze(value);
    }
    return value;
  }

  it("tops up a following year without changing the state it was given", () => {
    const { context, state } = run([
      ...rowFor(EWA, "2026", "", 1),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 2, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "20" },
      { type: "setAmount", memberId: EWA, key: 1, amount: "200" },
    ]);
    const reducer = settleFormReducer(context);
    const frozen = deepFreeze(state);
    const event: SettleFormEvent = { type: "commitAmount", memberId: EWA, key: 1 };

    const first = reducer(frozen, event);
    const second = reducer(frozen, event);

    expect(second).toEqual(first);
    expect(rowsOf(first, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "100,00"],
    ]);
    expect(rowsOf(frozen, EWA)).toEqual([
      ["2026", "200"],
      ["2027", "20"],
    ]);
  });
});

describe("which events make a server message stale (prototype fix 2)", () => {
  const { context, state } = run(rowFor(EWA, "2026", "60", 1));
  const reducer = settleFormReducer(context);
  const edited = (event: SettleFormEvent) => editedRowKeys(state, reducer(state, event));

  it("ignores leaving a field without a change, and the picker", () => {
    expect(edited({ type: "commitAmount", memberId: EWA, key: 1 })).toEqual([]);
    expect(edited({ type: "pick", memberId: OLA })).toEqual([]);
  });

  it("names the rows an edit, a spread, an added or a removed row touches", () => {
    expect(edited({ type: "setAmount", memberId: EWA, key: 1, amount: "70" })).toEqual([1]);
    expect(edited({ type: "setYear", memberId: EWA, key: 1, year: "2027" })).toEqual([1]);
    expect(edited({ type: "addRow", memberId: EWA })).toEqual([2]);
    expect(edited({ type: "removeMember", memberId: EWA })).toEqual([1]);
    const spread = reducer(
      reducer(state, { type: "setAmount", memberId: EWA, key: 1, amount: "240" }),
      { type: "commitAmount", memberId: EWA, key: 1 },
    );
    expect(editedRowKeys(state, spread).sort()).toEqual([1, 2]);
  });

  it("drops the row errors of edited rows only", () => {
    const errors: RowErrors = { 1: { amount: ["a"] }, 2: { year: ["b"] } };
    expect(currentRowErrors(errors, new Set([1]))).toEqual({ 2: { year: ["b"] } });
    expect(currentRowErrors(errors, new Set())).toEqual(errors);
  });
});

describe("what the form shows", () => {
  it("offers years from the start year to the last year with what each owes (P13)", () => {
    const { context } = run([]);

    const options = yearOptions(context, KUBA);
    expect(options[0]).toEqual({ value: "2025", label: "2025 (opłacony)", disabled: true });
    expect(options[1]).toEqual({
      value: "2026",
      label: `2026 (należne 60,00${NBSP}zł)`,
      disabled: false,
    });
    expect(options[2]).toMatchObject({ value: "2027", disabled: true });
    expect(options.at(-1)).toMatchObject({ value: "2036", disabled: false });
    expect(yearOptions(context, EWA)[0]?.value).toBe("2026");
  });

  it("shows each Rate by year", () => {
    const { context } = run(
      [],
      formData({
        rates: [
          { validFrom: date("2026-01-01"), rate: money(12_000), currency: PLN },
          { validFrom: date("2028-01-01"), rate: money(15_000), currency: PLN },
        ],
      }),
    );

    expect(
      yearOptions(context, EWA)
        .slice(0, 3)
        .map((option) => option.label),
    ).toEqual([
      `2026 (należne 120,00${NBSP}zł)`,
      `2027 (należne 120,00${NBSP}zł)`,
      `2028 (należne 150,00${NBSP}zł)`,
    ]);
  });

  it("notes whether a row's year ends up paid (P06)", () => {
    const { context, state } = run([
      ...rowFor(EWA, "2026", "60", 1),
      ...rowFor(OLA, "2026", "120", 2),
    ]);
    const [ewa, ola] = state.blocks;

    expect(rowNote(context, ewa!, ewa!.rows[0]!)).toBe(
      `Rok 2026 pozostanie nieopłacony: brakuje 60,00${NBSP}zł.`,
    );
    expect(rowNote(context, ola!, ola!.rows[0]!)).toBe("Rok 2026 zostanie opłacony.");
  });

  it("shows the running total and what is left (P05)", () => {
    const { context, state } = run(rowFor(EWA, "2026", "120", 1));

    expect(totalsText(context, state)).toBe(
      `Przypisano: 120,00${NBSP}zł z 240,00${NBSP}zł. Pozostało do przypisania: 120,00${NBSP}zł.`,
    );
    expect(totalsText(context, run(rowFor(EWA, "2026", "240", 1)).state)).toBe(
      `Przypisano: 240,00${NBSP}zł z 240,00${NBSP}zł.`,
    );
    expect(totalsText(context, run(rowFor(EWA, "2036", "300", 1)).state)).toBe(
      `Przypisano: 300,00${NBSP}zł z 240,00${NBSP}zł. Przypisania przekraczają kwotę przelewu o 60,00${NBSP}zł.`,
    );
  });

  it("shows the exact total and remainder beyond Money's range", () => {
    const defaults = formData();
    const { context, state } = run(
      [...rowFor(EWA, "2036", "90071992547409,91", 1), ...rowFor(OLA, "2036", "0,02", 2)],
      {
        ...defaults,
        transfer: { ...defaults.transfer, amountMinor: money(Number.MAX_SAFE_INTEGER) },
      },
    );

    expect(totalsText(context, state)).toBe(
      `Przypisano: 90${NBSP}071${NBSP}992${NBSP}547${NBSP}409,93${NBSP}zł z 90${NBSP}071${NBSP}992${NBSP}547${NBSP}409,91${NBSP}zł. Przypisania przekraczają kwotę przelewu o 0,02${NBSP}zł.`,
    );
  });

  it("sends the rows as JSON in block order, with a missing year as null", () => {
    const { state } = run([...rowFor(EWA, "2026", "120", 1), { type: "addRow", memberId: EWA }]);

    expect(JSON.parse(serializeRows(state))).toEqual([
      { memberId: EWA, duesYear: 2026, amount: "120" },
      { memberId: EWA, duesYear: null, amount: "" },
    ]);
  });
});

describe("server results", () => {
  const refused: SettleTransferState = {
    ok: false,
    formErrors: ["Dodaj co najmniej jednego członka."],
    fieldErrors: {
      "allocations.0.amount": ["Kwota przekracza składkę."],
      "allocations.1.member": ["Nie znaleziono członka. Odśwież stronę."],
      "allocations.5.year": ["Poza listą."],
    },
  };

  it("maps row errors onto the rows that were submitted", () => {
    expect(rowErrorsOf(refused, [7, 9])).toEqual({
      7: { amount: ["Kwota przekracza składkę."] },
      9: { member: ["Nie znaleziono członka. Odśwież stronę."] },
    });
    expect(rowErrorsOf(null, [7])).toEqual({});
  });

  it("gives action codes and form errors their message", () => {
    expect(settleFormMessage(refused)).toBe("Dodaj co najmniej jednego członka.");
    expect(settleFormMessage({ ok: false, error: "settlement.stale" })).toBe(
      "Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.",
    );
    expect(settleFormMessage(null)).toBeNull();
  });
});

function render({
  state = INITIAL_SETTLE_FORM_STATE,
  serverState = null,
  rowErrors = {},
  pending = false,
  from = null,
  data = formData(),
}: {
  state?: SettleFormState;
  serverState?: SettleTransferState;
  rowErrors?: RowErrors;
  pending?: boolean;
  from?: "new" | null;
  data?: SettleFormData;
} = {}) {
  return renderToStaticMarkup(
    <SettleTransferFormView
      action={() => {}}
      context={settleFormContext(data)}
      state={state}
      serverState={serverState}
      rowErrors={rowErrors}
      pending={pending}
      from={from}
      onEvent={() => {}}
      onSubmit={() => {}}
    />,
  );
}

describe("SettleTransferForm markup", () => {
  it("renders on the server with the picker, hidden fields and buttons", () => {
    const html = renderToStaticMarkup(<SettleTransferForm data={formData()} from={null} />);

    expect(html).toMatch(/<form[^>]*novalidate/i);
    expect(html).toMatch(/<label[^>]*for="settle-member"[^>]*>Członek<\/label>/);
    expect(html).toMatch(
      /<input type="hidden" name="transferId" value="0195f1a0-0000-7000-8000-000000000001"/,
    );
    expect(html).toMatch(/<input type="hidden" name="version" value="3"/);
    expect(html).toMatch(/<input type="hidden" name="allocations" value="\[\]"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Zapisz rozliczenie<\/button>/);
    expect(html).toContain('<p role="status" class="text-sm"></p>');
  });

  it("lists every Member in the picker, with no search, and marks one already added", () => {
    const { state } = run([{ type: "pick", memberId: KUBA }, { type: "addMember" }]);
    const html = render({ state });
    const picker = /<select[^>]*id="settle-member"[^>]*>(.*?)<\/select>/s.exec(html)?.[1] ?? "";

    expect(
      [...picker.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((match) => match[1]),
    ).toEqual([
      "Wybierz członka",
      `Nowak Ewa (${no(1)})`,
      `Wiśniewski Kuba (${no(2)}) – już dodany`,
      `Zając Ola (${no(3)})`,
    ]);
    expect(picker).toMatch(/<option value="0195f1a0-0000-7000-8000-0000000000e2" disabled="">/);
    expect(html).not.toMatch(/type="search"/);
  });

  it("shows the picker error under the picker", () => {
    const html = render({ state: run([{ type: "addMember" }]).state });

    expect(html).toMatch(
      /<select[^>]*aria-invalid="true"[^>]*aria-describedby="settle-member-error"/,
    );
    expect(html).toMatch(
      /<div role="alert"[^>]*id="settle-member-error"[^>]*>Wybierz członka z listy\.<\/div>/,
    );
  });

  it("shows a Member's block with start, paid-through date, years and note (P13)", () => {
    const { state } = run(rowFor(KUBA, "2026", "30", 1));
    const html = render({ state });

    expect(html).toContain("<legend");
    expect(html).toContain(`Wiśniewski Kuba (${no(2)})</legend>`);
    expect(html).toContain("Składki należne od: 01.03.2025");
    expect(html).toContain("Składka opłacona do: 31.12.2025");
    expect(html).toMatch(/<option value="2025" disabled="">2025 \(opłacony\)<\/option>/);
    expect(html).toContain(
      `<option value="2026" selected="">2026 (należne 60,00${NBSP}zł)</option>`,
    );
    expect(html).toMatch(/<label[^>]*for="row-1-amount"[^>]*>Kwota \(zł\)<\/label>/);
    expect(html).toContain(`Rok 2026 pozostanie nieopłacony: brakuje 30,00${NBSP}zł.`);
    expect(html).toContain("Dodaj rok");
    expect(html).toContain("Usuń członka");
  });

  it("has no Member selector in a block (characterizes #17, before #24 Q3)", () => {
    const html = render({ state: run(rowFor(EWA, "2026", "60", 1)).state });

    expect(html).not.toContain("Zmień członka");
    expect([...html.matchAll(/<select/g)]).toHaveLength(2);
  });

  it("lets a second row choose a year another row holds (characterizes #17, before #24 Q5)", () => {
    const { state } = run([...rowFor(EWA, "2026", "60", 1), { type: "addRow", memberId: EWA }]);
    const html = render({ state });
    const second = /<select[^>]*id="row-2-year"[^>]*>(.*?)<\/select>/s.exec(html)?.[1] ?? "";

    expect(second).toContain(`<option value="2026">2026 (należne 120,00${NBSP}zł)</option>`);
  });

  it("shows „brak” for a Member whose start year is unpaid", () => {
    const html = render({
      state: run([{ type: "pick", memberId: EWA }, { type: "addMember" }]).state,
    });

    expect(html).toContain("Składki należne od: 10.01.2026");
    expect(html).toContain("Składka opłacona do: brak");
  });

  it("shows row errors under their controls with aria-invalid and aria-describedby", () => {
    const { state } = run(rowFor(EWA, "2026", "60", 1));
    const html = render({
      state,
      rowErrors: {
        1: { amount: ["Kwota przekracza."], member: ["Nie znaleziono członka. Odśwież stronę."] },
      },
      serverState: { ok: false, formErrors: [], fieldErrors: {} },
    });

    expect(html).toMatch(
      /<input[^>]*id="row-1-amount"[^>]*aria-invalid="true"[^>]*aria-describedby="[^"]*row-1-amount-error"/,
    );
    expect(html).toMatch(/id="row-1-amount-error"[^>]*>Kwota przekracza\.<\/div>/);
    expect(html).toMatch(
      /<select[^>]*id="row-1-year"[^>]*aria-invalid="true"[^>]*aria-describedby="row-1-member-error"/,
    );
    // The rows are kept (P08).
    expect(html).toMatch(/<input[^>]*id="row-1-amount"[^>]*value="60"/);
  });

  it("shows an already-settled refusal with a link back to the register", () => {
    const html = render({ serverState: { ok: false, error: "settlement.already_settled" } });

    expect(html).toContain("Ten przelew jest już rozliczony.");
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
  });

  it("disables saving only while pending", () => {
    expect(render({ pending: true })).toMatch(
      /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Zapisywanie…<\/button>/,
    );
    expect(render()).not.toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });

  it("sends „Rozlicz później” to the saved Transfer after „Zapisz i rozlicz” (P11), else to the register", () => {
    expect(render({ from: "new" })).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\?saved=0195f1a0-0000-7000-8000-000000000001"[^>]*>Rozlicz później<\/a>/,
    );
    expect(render()).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Rozlicz później<\/a>/);
  });

  it("shows the running total", () => {
    expect(render()).toContain(
      `Przypisano: 0,00${NBSP}zł z 240,00${NBSP}zł. Pozostało do przypisania: 240,00${NBSP}zł.`,
    );
  });
});
