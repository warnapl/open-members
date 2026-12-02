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
import type { SettleMember, SettleSuggestion } from "../queries";
import {
  editedRowKeys,
  heldYears,
  INITIAL_SETTLE_FORM_STATE,
  initialSettleFormState,
  matchesMemberSearch,
  rowNote,
  serializeRows,
  settleFormContext,
  settleFormReducer,
  suggestionReasons,
  totalsText,
  unassigned,
  yearOptions,
  type SettleFormData,
  type SettleFormEvent,
  type SettleFormState,
} from "./settle-form-state";
import { memberItemText, NO_MEMBER_FOUND } from "./member-search";
import {
  blocksImplicitSubmit,
  currentRowErrors,
  formIdPrefix,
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
    { type: "addMember", memberId },
    { type: "setYear", memberId, key, year },
    { type: "setAmount", memberId, key, amount },
    { type: "commitAmount", memberId, key },
  ];
}

const ADD_EWA: SettleFormEvent[] = [{ type: "addMember", memberId: EWA }];
const ADD_KUBA: SettleFormEvent[] = [{ type: "addMember", memberId: KUBA }];
const swap = (memberId: string, to: string): SettleFormEvent => ({
  type: "changeMember",
  memberId,
  to,
});

const rowsOf = (state: SettleFormState, memberId: string) =>
  state.blocks
    .find((block) => block.memberId === memberId)
    ?.rows.map((row) => [row.year, row.amount]);

describe("the Member search (P03, #87)", () => {
  it("adds the chosen Member at once with their oldest unpaid year offered", () => {
    const { state } = run([{ type: "addMember", memberId: EWA }]);

    expect(state.blocks).toEqual([
      { key: 1, memberId: EWA, rows: [{ key: 2, year: "2026", amount: "120,00" }] },
    ]);
    expect(state.announcement).toBe(
      `Dodano: Nowak Ewa (${no(1)}). Proponowany rok 2026: 120,00${NBSP}zł.`,
    );
  });

  it("never adds one Member twice", () => {
    const { state } = run([
      { type: "addMember", memberId: EWA },
      { type: "addMember", memberId: EWA },
    ]);

    expect(state.blocks).toHaveLength(1);
  });

  it("ignores an id that is not in the list", () => {
    const { state } = run([{ type: "addMember", memberId: "x" }]);

    expect(state).toEqual(INITIAL_SETTLE_FORM_STATE);
  });
});

describe("rows", () => {
  it("adds and removes rows and Members", () => {
    const { state } = run([
      { type: "addMember", memberId: EWA },
      { type: "addRow", memberId: EWA },
      { type: "addMember", memberId: OLA },
      { type: "removeRow", memberId: EWA, key: 2 },
      { type: "removeMember", memberId: OLA },
    ]);

    // Removing a row or a Member never re-offers the other rows (E4).
    expect(state.blocks).toEqual([
      { key: 1, memberId: EWA, rows: [{ key: 3, year: "2027", amount: "120,00" }] },
    ]);
  });

  it("keeps an amount that fits its year as typed", () => {
    const { state } = run(rowFor(EWA, "2026", " 120 ", 2));

    expect(rowsOf(state, EWA)).toEqual([["2026", " 120 "]]);
    expect(state.announcement).toBe("");
  });
});

/** One Member paid in full for `paidYears`, from `duesStartDate`. */
function paidMember(id: string, label: string, duesStartDate: string, paidYears: number[]) {
  return member(id, label, {
    duesStartDate: date(duesStartDate),
    allocatedByYear: paidYears.map((year) => [year, 12_000, 12_000] as const),
  });
}

describe("#24: adding a Member offers their oldest unpaid year (R04)", () => {
  const add = (memberId: string): SettleFormEvent[] => [{ type: "addMember", memberId }];

  it("Arrears first: offers 2026 for a January 2027 Transfer to a Member paid through 2025", () => {
    const defaults = formData();
    const { state } = run(add(EWA), {
      ...defaults,
      transfer: {
        ...defaults.transfer,
        transferDate: date("2027-01-15"),
        amountMinor: money(12_000),
      },
      lastYear: unwrap(duesYearFromNumber(2037)),
      members: [paidMember(EWA, `Nowak Ewa (${no(1)})`, "2025-01-01", [2025])],
    });

    expect(rowsOf(state, EWA)).toEqual([["2026", "120,00"]]);
    expect(state.announcement).toBe(
      `Dodano: Nowak Ewa (${no(1)}). Proponowany rok 2026: 120,00${NBSP}zł.`,
    );
  });

  it("The demo scene: two Members who owe 2026 fill the Transfer with no typing", () => {
    const { context, state } = run([...add(EWA), ...add(OLA)]);

    expect(rowsOf(state, EWA)).toEqual([["2026", "120,00"]]);
    expect(rowsOf(state, OLA)).toEqual([["2026", "120,00"]]);
    expect(totalsText(context, state)).toBe(`Przypisano: 240,00${NBSP}zł z 240,00${NBSP}zł.`);
    expect(JSON.parse(serializeRows(state))).toEqual([
      { memberId: EWA, duesYear: 2026, amount: "120,00" },
      { memberId: OLA, duesYear: 2026, amount: "120,00" },
    ]);
  });

  it("Partly paid oldest year: offers what 2026 still owes", () => {
    const { state } = run(add(KUBA));

    expect(rowsOf(state, KUBA)).toEqual([["2026", "60,00"]]);
  });

  it("caps the offer at the unassigned remainder", () => {
    const { state } = run([...rowFor(EWA, "2026", "100", 2), ...add(OLA)]);

    expect(rowsOf(state, OLA)).toEqual([["2026", "120,00"]]);
    const { state: tight } = run([...rowFor(EWA, "2026", "120", 2), ...add(KUBA), ...add(OLA)]);
    expect(rowsOf(tight, OLA)).toEqual([["2026", "60,00"]]);
  });

  it("Nothing left to assign: offers the year with an empty amount", () => {
    const { context, state } = run([...rowFor(EWA, "2026", "240", 2), ...add(OLA)]);

    expect(rowsOf(state, OLA)).toEqual([["2026", ""]]);
    expect(state.announcement).toBe(`Dodano: Zając Ola (${no(3)}). Proponowany rok 2026.`);
    expect(totalsText(context, state)).toBe(`Przypisano: 240,00${NBSP}zł z 240,00${NBSP}zł.`);
  });

  it("offers nothing when every year up to the last one is paid (E1)", () => {
    const { state } = run(add(EWA), {
      ...formData(),
      members: [paidMember(EWA, `Nowak Ewa (${no(1)})`, "2036-01-01", [2036])],
    });

    expect(rowsOf(state, EWA)).toEqual([["", ""]]);
    expect(state.announcement).toBe(`Dodano: Nowak Ewa (${no(1)}).`);
  });

  it("Raising an offered amount moves the excess to the following years (R09)", () => {
    const { state } = run([
      ...add(EWA),
      { type: "setAmount", memberId: EWA, key: 2, amount: "240" },
      { type: "commitAmount", memberId: EWA, key: 2 },
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "120,00"],
    ]);
    expect(state.announcement).toBe(
      `Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00${NBSP}zł.`,
    );
  });
});

describe("#24: „Dodaj rok” offers the next year that still owes (R05)", () => {
  const addRow = (memberId: string): SettleFormEvent => ({ type: "addRow", memberId });

  it("Paying ahead: offers 2027, then 2028, to a Member paid through 2026", () => {
    const { state } = run([{ type: "addMember", memberId: EWA }, addRow(EWA)], {
      ...formData(),
      members: [paidMember(EWA, `Nowak Ewa (${no(1)})`, "2025-01-01", [2025, 2026])],
    });

    expect(rowsOf(state, EWA)).toEqual([
      ["2027", "120,00"],
      ["2028", "120,00"],
    ]);
    expect(state.announcement).toBe(`Proponowany rok 2028: 120,00${NBSP}zł.`);
  });

  it("A year paid in advance: skips 2027 after a 2026 row", () => {
    const { state } = run([{ type: "addMember", memberId: KUBA }, addRow(KUBA)]);

    expect(rowsOf(state, KUBA)).toEqual([
      ["2026", "60,00"],
      ["2028", "120,00"],
    ]);
  });

  it("offers the year after the latest row, not a gap before it (E6)", () => {
    const { state } = run([
      { type: "addMember", memberId: EWA },
      { type: "setAmount", memberId: EWA, key: 2, amount: "" },
      { type: "setYear", memberId: EWA, key: 2, year: "2028" },
      addRow(EWA),
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2028", ""],
      ["2029", "120,00"],
    ]);
  });

  it("offers the year with an empty amount when nothing is left to assign", () => {
    const { state } = run([...rowFor(EWA, "2026", "240", 2), addRow(EWA)]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "120,00"],
      ["2028", ""],
    ]);
    expect(state.announcement).toBe("Proponowany rok 2028.");
  });

  it("Nothing owed ahead: adds an empty row and says so", () => {
    const { state } = run([...rowFor(EWA, "2036", "120", 2), addRow(EWA)]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2036", "120"],
      ["", ""],
    ]);
    expect(state.announcement).toBe("Żaden kolejny rok nie jest należny.");
  });

  it("ignores a Member who has no block", () => {
    const { state } = run([addRow(EWA)]);

    expect(state).toEqual(INITIAL_SETTLE_FORM_STATE);
  });
});

describe("#24: the offer needs a ledger in the Transfer's currency (E10, ADR-0004)", () => {
  it("adds empty rows and announces no offer when the currencies differ", () => {
    const real = settleFormContext(formData());
    const context = { ...real, currency: "EUR" as typeof real.currency };
    const reducer = settleFormReducer(context);
    const state = ADD_EWA.reduce(reducer, INITIAL_SETTLE_FORM_STATE);

    expect(rowsOf(state, EWA)).toEqual([["", ""]]);
    expect(state.announcement).toBe(`Dodano: Nowak Ewa (${no(1)}).`);
    const withRow = reducer(state, { type: "addRow", memberId: EWA });
    expect(rowsOf(withRow, EWA)).toEqual([
      ["", ""],
      ["", ""],
    ]);
    expect(withRow.announcement).toBe("");
  });

  it("adds an empty row when the Member's ledger is unavailable", () => {
    const real = settleFormContext(formData());
    const reducer = settleFormReducer({ ...real, ledger: () => null });
    const state = ADD_EWA.reduce(reducer, INITIAL_SETTLE_FORM_STATE);

    expect(rowsOf(state, EWA)).toEqual([["", ""]]);
  });
});

describe("unassigned", () => {
  it("is the Transfer minus every row, an unparsed amount counting as 0, never below 0", () => {
    const { context, state } = run([
      ...rowFor(EWA, "2026", "abc", 2),
      ...rowFor(OLA, "2026", "100", 4),
    ]);

    expect(unassigned(context, state)).toBe(14_000);
    expect(unassigned(context, run(rowFor(EWA, "2036", "300", 2)).state)).toBe(0);
  });
});

describe("R09: an excess moves on (P10)", () => {
  it("keeps 120 zł for 2026 and moves 120 zł to a new 2027 row, announcing it", () => {
    const { state } = run(rowFor(EWA, "2026", "240", 2));

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "120,00"],
    ]);
    expect(state.announcement).toBe(
      `Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00${NBSP}zł.`,
    );
  });

  it("caps at what a half-paid year still owes and skips a year paid in advance", () => {
    const { state } = run(rowFor(KUBA, "2026", "180", 2));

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
      ...rowFor(EWA, "2026", "", 2),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 3, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 3, amount: "20" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "200" },
      { type: "commitAmount", memberId: EWA, key: 2 },
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "120,00"],
      ["2027", "100,00"],
    ]);
  });

  it("runs when the year changes too", () => {
    const { state } = run([
      { type: "addMember", memberId: EWA },
      { type: "setAmount", memberId: EWA, key: 2, amount: "130" },
      { type: "setYear", memberId: EWA, key: 2, year: "2036" },
    ]);

    // Nothing after the last year: the excess stays and the server will refuse it.
    expect(rowsOf(state, EWA)).toEqual([["2036", "130"]]);
    expect(state.announcement).toBe("");
  });

  it("keeps the typed amounts when a spread would overwrite an invalid amount", () => {
    const { state } = run([
      ...rowFor(EWA, "2026", "", 2),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 3, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 3, amount: "20,001" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "200" },
      { type: "commitAmount", memberId: EWA, key: 2 },
    ]);

    expect(rowsOf(state, EWA)).toEqual([
      ["2026", "200"],
      ["2027", "20,001"],
    ]);
    expect(state.announcement).toBe("");
  });

  it("leaves an amount that does not parse alone", () => {
    const { state } = run(rowFor(EWA, "2026", "12,345", 2));

    expect(rowsOf(state, EWA)).toEqual([["2026", "12,345"]]);
  });
});

describe("#24 Q3: „Zmień członka” swaps a block's Member", () => {
  it("Changing the Member: replaces the rows with the new Member's offer and announces it", () => {
    const { state } = run([...ADD_EWA, { type: "changeMember", memberId: EWA, to: OLA }]);

    expect(state.blocks).toEqual([
      { key: 1, memberId: OLA, rows: [{ key: 3, year: "2026", amount: "120,00" }] },
    ]);
    expect(state.announcement).toBe(
      `Zmieniono członka na: Zając Ola (${no(3)}). Proponowany rok 2026: 120,00${NBSP}zł.`,
    );
  });

  it("releases the dropped rows before offering, and keeps the block's place", () => {
    const { state } = run([
      ...rowFor(EWA, "2026", "240", 2),
      { type: "addMember", memberId: KUBA },
      { type: "changeMember", memberId: EWA, to: OLA },
    ]);

    // Ewa held all 240 zł; after the swap Ola is offered what 2026 owes.
    expect(state.blocks.map((block) => [block.key, block.memberId])).toEqual([
      [1, OLA],
      [4, KUBA],
    ]);
    expect(rowsOf(state, OLA)).toEqual([["2026", "120,00"]]);
    expect(rowsOf(state, KUBA)).toEqual([["2026", ""]]);
  });

  it("opens one block's search, closes it on Escape or a change, and on the block's removal", () => {
    const { context, state } = run([...ADD_EWA, ...ADD_KUBA]);
    const reducer = settleFormReducer(context);
    const open = reducer(state, { type: "startChange", memberId: EWA });

    expect(open.changing).toBe(EWA);
    expect(reducer(open, { type: "cancelChange" }).changing).toBeNull();
    expect(reducer(open, swap(EWA, OLA)).changing).toBeNull();
    expect(reducer(open, { type: "removeMember", memberId: EWA }).changing).toBeNull();
    expect(reducer(open, { type: "removeMember", memberId: KUBA }).changing).toBe(EWA);
    // Only a Member who has a block can be changed; closing a closed search changes nothing.
    expect(reducer(state, { type: "startChange", memberId: OLA })).toBe(state);
    expect(reducer(state, { type: "cancelChange" })).toBe(state);
  });

  it("keeps the search open when the change is refused", () => {
    const { context, state } = run([...ADD_EWA, ...ADD_KUBA]);
    const reducer = settleFormReducer(context);
    const open = reducer(state, { type: "startChange", memberId: EWA });

    expect(reducer(open, swap(EWA, KUBA))).toBe(open);
  });

  it("uses the shorter announcement when nothing is offered", () => {
    const { state } = run([...rowFor(EWA, "2026", "240", 2), ...ADD_KUBA, swap(KUBA, OLA)]);

    expect(state.announcement).toBe(
      `Zmieniono członka na: Zając Ola (${no(3)}). Proponowany rok 2026.`,
    );
  });

  it.each<[string, SettleFormEvent]>([
    ["the same Member", { type: "changeMember", memberId: EWA, to: EWA }],
    ["an id that is not in the list", { type: "changeMember", memberId: EWA, to: "x" }],
    ["a Member already in a block", { type: "changeMember", memberId: EWA, to: KUBA }],
    ["a Member who has no block", { type: "changeMember", memberId: OLA, to: EWA }],
  ])("ignores %s", (_name, event) => {
    const { context, state } = run([...ADD_EWA, ...ADD_KUBA]);

    expect(settleFormReducer(context)(state, event)).toBe(state);
  });

  it("names the dropped and the offered rows as edited, so their server errors clear (E5)", () => {
    const { context, state } = run([...rowFor(EWA, "2026", "240", 2)]);

    const next = settleFormReducer(context)(state, swap(EWA, OLA));

    expect(editedRowKeys(state, next).sort()).toEqual([2, 3, 4]);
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
      ...rowFor(EWA, "2026", "", 2),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 3, year: "2027" },
      { type: "setAmount", memberId: EWA, key: 3, amount: "20" },
      { type: "setAmount", memberId: EWA, key: 2, amount: "200" },
    ]);
    const reducer = settleFormReducer(context);
    const frozen = deepFreeze(state);
    const event: SettleFormEvent = { type: "commitAmount", memberId: EWA, key: 2 };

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

  it.each<[string, SettleFormEvent[], SettleFormEvent]>([
    ["adding a Member", [], { type: "addMember", memberId: OLA }],
    ["adding a year", ADD_EWA, { type: "addRow", memberId: EWA }],
    ["changing the Member", ADD_EWA, { type: "changeMember", memberId: EWA, to: OLA }],
  ])("offers the same row twice for %s, leaving the state alone", (_name, before, event) => {
    const { context, state } = run(before);
    const reducer = settleFormReducer(context);
    const frozen = deepFreeze(state);

    expect(reducer(frozen, event)).toEqual(reducer(frozen, event));
  });
});

describe("which events make a server message stale (prototype fix 2)", () => {
  const { context, state } = run(rowFor(EWA, "2026", "60", 2));
  const reducer = settleFormReducer(context);
  const edited = (event: SettleFormEvent) => editedRowKeys(state, reducer(state, event));

  it("ignores leaving a field without a change, and opening or closing a block's search", () => {
    expect(edited({ type: "commitAmount", memberId: EWA, key: 2 })).toEqual([]);
    expect(edited({ type: "startChange", memberId: EWA })).toEqual([]);
    expect(edited({ type: "cancelChange" })).toEqual([]);
  });

  it("names the rows an edit, a spread, an added or a removed row touches", () => {
    expect(edited({ type: "setAmount", memberId: EWA, key: 2, amount: "70" })).toEqual([2]);
    expect(edited({ type: "setYear", memberId: EWA, key: 2, year: "2027" })).toEqual([2]);
    expect(edited({ type: "addRow", memberId: EWA })).toEqual([3]);
    expect(edited({ type: "removeMember", memberId: EWA })).toEqual([2]);
    const spread = reducer(
      reducer(state, { type: "setAmount", memberId: EWA, key: 2, amount: "240" }),
      { type: "commitAmount", memberId: EWA, key: 2 },
    );
    expect(editedRowKeys(state, spread).sort()).toEqual([2, 3]);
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

  it("disables the years another row of the Member holds, and only those (#24 Q5)", () => {
    const { context, state } = run([
      ...rowFor(KUBA, "2026", "60", 2),
      { type: "addRow", memberId: KUBA },
      { type: "addRow", memberId: KUBA },
      { type: "setYear", memberId: KUBA, key: 4, year: "" },
    ]);
    const kuba = state.blocks[0]!;
    const [first, second, third] = kuba.rows;

    expect(heldYears(kuba, first!)).toEqual(new Set(["2028"]));
    expect(heldYears(kuba, third!)).toEqual(new Set(["2026", "2028"]));
    const options = yearOptions(context, KUBA, heldYears(kuba, second!));
    expect(options.slice(0, 4)).toEqual([
      { value: "2025", label: "2025 (opłacony)", disabled: true },
      { value: "2026", label: `2026 (należne 60,00${NBSP}zł) – już wybrany`, disabled: true },
      { value: "2027", label: "2027 (opłacony)", disabled: true },
      { value: "2028", label: `2028 (należne 120,00${NBSP}zł)`, disabled: false },
    ]);
    expect(options.filter((option) => option.label.endsWith("już wybrany"))).toHaveLength(1);
  });

  it("enables a held year again once the other row is removed (#24 Q5)", () => {
    const { state } = run([
      ...rowFor(EWA, "2026", "60", 2),
      { type: "addRow", memberId: EWA },
      { type: "removeRow", memberId: EWA, key: 2 },
    ]);
    const ewa = state.blocks[0]!;

    expect(heldYears(ewa, ewa.rows[0]!)).toEqual(new Set());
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
      ...rowFor(EWA, "2026", "60", 2),
      ...rowFor(OLA, "2026", "120", 4),
    ]);
    const [ewa, ola] = state.blocks;

    expect(rowNote(context, ewa!, ewa!.rows[0]!)).toBe(
      `Rok 2026 pozostanie nieopłacony: brakuje 60,00${NBSP}zł.`,
    );
    expect(rowNote(context, ola!, ola!.rows[0]!)).toBe("Rok 2026 zostanie opłacony.");
  });

  it("shows the running total and what is left (P05)", () => {
    const { context, state } = run(rowFor(EWA, "2026", "120", 2));

    expect(totalsText(context, state)).toBe(
      `Przypisano: 120,00${NBSP}zł z 240,00${NBSP}zł. Pozostało do przypisania: 120,00${NBSP}zł.`,
    );
    expect(totalsText(context, run(rowFor(EWA, "2026", "240", 2)).state)).toBe(
      `Przypisano: 240,00${NBSP}zł z 240,00${NBSP}zł.`,
    );
    expect(totalsText(context, run(rowFor(EWA, "2036", "300", 2)).state)).toBe(
      `Przypisano: 300,00${NBSP}zł z 240,00${NBSP}zł. Przypisania przekraczają kwotę przelewu o 60,00${NBSP}zł.`,
    );
  });

  it("shows the exact total and remainder beyond Money's range", () => {
    const defaults = formData();
    const { context, state } = run(
      [...rowFor(EWA, "2036", "90071992547409,91", 2), ...rowFor(OLA, "2036", "0,02", 4)],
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
    const { state } = run([
      ...rowFor(EWA, "2026", "120", 2),
      { type: "addRow", memberId: EWA },
      { type: "setYear", memberId: EWA, key: 3, year: "" },
    ]);

    expect(JSON.parse(serializeRows(state))).toEqual([
      { memberId: EWA, duesYear: 2026, amount: "120" },
      { memberId: EWA, duesYear: null, amount: "120,00" },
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

/** No suggestion: the title and Sender name nobody (#87). */
const NO_SUGGESTION: SettleSuggestion = { outcome: "none", candidates: [], fill: null };

function render({
  state = INITIAL_SETTLE_FORM_STATE,
  serverState = null,
  rowErrors = {},
  pending = false,
  from = null,
  data = formData(),
  suggestion = NO_SUGGESTION,
}: {
  state?: SettleFormState;
  serverState?: SettleTransferState;
  rowErrors?: RowErrors;
  pending?: boolean;
  from?: "new" | null;
  data?: SettleFormData;
  suggestion?: SettleSuggestion;
} = {}) {
  return renderToStaticMarkup(
    <SettleTransferFormView
      action={() => {}}
      context={settleFormContext(data)}
      suggestion={suggestion}
      state={state}
      serverState={serverState}
      rowErrors={rowErrors}
      pending={pending}
      from={from}
      cursor={CURSOR}
      onEvent={() => {}}
      onSubmit={() => {}}
    />,
  );
}

/** The Transfer's queue cursor, as the page passes it. */
const CURSOR = "2026-11-20~1794096000000~0195f1a0-0000-7000-8000-000000000001";
const NEXT_HREF = `/backoffice/transfers/settle?after=${CURSOR}`;

describe("formIdPrefix (#87)", () => {
  it("gives each Transfer's form its own id prefix from the end of its UUID", () => {
    expect(formIdPrefix("0195f1a0-0000-7000-8000-000000000001")).toBe("t000000000001-");
    expect(formIdPrefix("0195f1a0-0000-7000-8000-0000000000e2")).not.toBe(
      formIdPrefix("0195f1a0-0000-7000-8000-0000000000e3"),
    );
  });
});

describe("SettleTransferForm markup", () => {
  it("renders on the server with the picker, hidden fields and buttons", () => {
    const html = renderToStaticMarkup(
      <SettleTransferForm
        data={formData()}
        suggestion={NO_SUGGESTION}
        from={null}
        cursor={CURSOR}
      />,
    );

    expect(html).toMatch(/<form[^>]*novalidate/i);
    // Ids carry the Transfer's prefix (#87): a left settle page stays in the DOM, hidden.
    expect(html).toMatch(
      /<label[^>]*for="t000000000001-settle-member"[^>]*>Wyszukaj członka<\/label>/,
    );
    expect(html).toMatch(
      /<input[^>]*role="combobox"[^>]*id="t000000000001-settle-member"[^>]*placeholder="Nazwisko lub imię"/,
    );
    expect(html).not.toMatch(/ (id|for)="(settle|row|block)-/);
    expect(html).not.toContain("<select");
    expect(html).toMatch(
      /<input type="hidden" name="transferId" value="0195f1a0-0000-7000-8000-000000000001"/,
    );
    expect(html).toMatch(/<input type="hidden" name="version" value="3"/);
    expect(html).toMatch(/<input type="hidden" name="allocations" value="\[\]"/);
    const primary = /<button([^>]*)>Zapisz i przejdź do następnego<\/button>/.exec(html)?.[1];
    expect(primary).toContain('type="submit"');
    expect(primary).toContain('name="then"');
    expect(primary).toContain('value="next"');
    // The one status region, at the top, reads the suggestion's state (#87).
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain(
      '<p role="status" class="font-semibold">Brak sugestii. Wyszukaj członka.</p>',
    );
  });

  it("puts the search after the blocks and names it „Dodaj członka” once a Member is added", () => {
    const html = render({ state: run(ADD_KUBA).state });

    expect(html).toMatch(/<label[^>]*for="settle-member"[^>]*>Dodaj członka<\/label>/);
    expect(html.indexOf('id="settle-member"')).toBeGreaterThan(html.indexOf("Usuń członka"));
    expect(html).not.toContain("Wybierz członka z listy.");
  });

  it("lists an added Member as „– już dodany”, and the others by their label", () => {
    const { context, state } = run(ADD_KUBA);
    const taken = new Set(state.blocks.map((block) => block.memberId));
    const kuba = context.member(KUBA)!;
    const ewa = context.member(EWA)!;

    expect(memberItemText(kuba, taken)).toBe(`Wiśniewski Kuba (${no(2)}) – już dodany`);
    expect(memberItemText(ewa, taken)).toBe(`Nowak Ewa (${no(1)})`);
    expect(NO_MEMBER_FOUND).toBe("Nie znaleziono członka.");
  });

  it("shows a Member's block with start, paid-through date, years and note (P13)", () => {
    const { state } = run(rowFor(KUBA, "2026", "30", 2));
    const html = render({ state });

    expect(html).toContain("<legend");
    expect(html).toContain(`Wiśniewski Kuba (${no(2)})</legend>`);
    expect(html).toContain("Składki należne od: 01.03.2025");
    expect(html).toContain("Składka opłacona do: 31.12.2025");
    expect(html).toMatch(/<option value="2025" disabled="">2025 \(opłacony\)<\/option>/);
    expect(html).toContain(
      `<option value="2026" selected="">2026 (należne 60,00${NBSP}zł)</option>`,
    );
    expect(html).toMatch(/<label[^>]*for="row-2-amount"[^>]*>Kwota \(zł\)<\/label>/);
    expect(html).toContain(`Rok 2026 pozostanie nieopłacony: brakuje 30,00${NBSP}zł.`);
    expect(html).toContain("Dodaj rok");
    expect(html).toContain("Usuń członka");
  });

  it("gives each block a „Zmień członka” button that opens a search under the legend (#87)", () => {
    const { context, state } = run([...ADD_EWA, ...ADD_KUBA]);
    const closed = render({ state });

    expect(closed).toMatch(/<button[^>]*id="block-1-change"[^>]*>Zmień członka<span/);
    expect(closed).toContain(
      `Zmień członka<span class="sr-only">: Nowak Ewa (${no(1)})</span></button>`,
    );
    expect(closed).not.toContain('id="block-1-member"');

    const open = render({
      state: settleFormReducer(context)(state, { type: "startChange", memberId: EWA }),
    });
    expect(open).toMatch(/<label[^>]*for="block-1-member"[^>]*>Zmień członka<\/label>/);
    expect(open).toMatch(
      /<input[^>]*role="combobox"[^>]*id="block-1-member"[^>]*placeholder="Wyszukaj innego członka"/,
    );
    // Under the legend, before the start and paid-through lines; its button is gone meanwhile.
    expect(open.indexOf('id="block-1-member"')).toBeGreaterThan(open.indexOf("Nowak Ewa"));
    expect(open.indexOf('id="block-1-member"')).toBeLessThan(open.indexOf("Składki należne od"));
    expect(open).not.toContain('id="block-1-change"');
    expect(open).toContain('id="block-3-change"');
    expect(open).not.toContain('id="block-3-member"');
  });

  it("Changing the Member: the block, its rows and the picker follow the new Member", () => {
    const { state } = run([...ADD_EWA, { type: "changeMember", memberId: EWA, to: OLA }]);
    const html = render({ state });
    const taken = new Set(state.blocks.map((block) => block.memberId));

    expect(html).toContain(`Zając Ola (${no(3)})</legend>`);
    expect(html).toContain(`aria-label="Zając Ola (${no(3)}), wiersz 1"`);
    expect(html).toContain(`<span class="sr-only"> dla: Zając Ola (${no(3)})</span>`);
    expect(html).toContain(`<span class="sr-only">: Zając Ola (${no(3)})</span>`);
    expect(html).toContain(`Usuń<span class="sr-only"> wiersz 1: Zając Ola (${no(3)})</span>`);
    // Ewa is free in the search again; Ola is listed as already added.
    expect(taken).toEqual(new Set([OLA]));
  });

  it("A year another row holds: disabled in the other row's list only (#24 Q5)", () => {
    const { state } = run([...rowFor(EWA, "2026", "60", 2), { type: "addRow", memberId: EWA }]);
    const html = render({ state });
    const list = (key: number) =>
      new RegExp(`<select[^>]*id="row-${key}-year"[^>]*>(.*?)</select>`, "s").exec(html)?.[1] ?? "";

    expect(list(3)).toContain(
      `<option value="2026" disabled="">2026 (należne 120,00${NBSP}zł) – już wybrany</option>`,
    );
    expect(list(3)).toContain(
      `<option value="2027" selected="">2027 (należne 120,00${NBSP}zł)</option>`,
    );
    expect(list(2)).toContain(
      `<option value="2026" selected="">2026 (należne 120,00${NBSP}zł)</option>`,
    );
    expect(list(2)).toContain(
      `<option value="2027" disabled="">2027 (należne 120,00${NBSP}zł) – już wybrany</option>`,
    );
  });

  it("shows „brak” for a Member whose start year is unpaid", () => {
    const html = render({
      state: run([{ type: "addMember", memberId: EWA }]).state,
    });

    expect(html).toContain("Składki należne od: 10.01.2026");
    expect(html).toContain("Składka opłacona do: brak");
  });

  it("shows row errors under their controls with aria-invalid and aria-describedby", () => {
    const { state } = run(rowFor(EWA, "2026", "60", 2));
    const html = render({
      state,
      rowErrors: {
        2: { amount: ["Kwota przekracza."], member: ["Nie znaleziono członka. Odśwież stronę."] },
      },
      serverState: { ok: false, formErrors: [], fieldErrors: {} },
    });

    expect(html).toMatch(
      /<input[^>]*id="row-2-amount"[^>]*aria-invalid="true"[^>]*aria-describedby="[^"]*row-2-amount-error"/,
    );
    expect(html).toMatch(/id="row-2-amount-error"[^>]*>Kwota przekracza\.<\/div>/);
    expect(html).toMatch(
      /<select[^>]*id="row-2-year"[^>]*aria-invalid="true"[^>]*aria-describedby="row-2-member-error"/,
    );
    // The rows are kept (P08).
    expect(html).toMatch(/<input[^>]*id="row-2-amount"[^>]*value="60"/);
  });

  it.each(["settlement.already_settled", "transfer.not_found"] as const)(
    "offers „Przejdź do następnego” and the register after %s (#87)",
    (error) => {
      const html = render({ serverState: { ok: false, error } });

      expect(html).toContain(
        error === "settlement.already_settled"
          ? "Ten przelew jest już rozliczony."
          : "Nie ma takiego przelewu w rejestrze.",
      );
      expect(html).toContain(`href="${NEXT_HREF}"`);
      expect(html).toMatch(/<a[^>]*href="[^"]*after=[^"]*"[^>]*>Przejdź do następnego<\/a>/);
      expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
    },
  );

  it.each<[string, SettleTransferState]>([
    ["a stale form", { ok: false, error: "settlement.stale" }],
    ["a failed save", { ok: false, error: "settlement.save_failed" }],
    ["a sum mismatch", { ok: false, formErrors: ["Przypisz całą kwotę."], fieldErrors: {} }],
  ])("keeps the form and does not offer to move on after %s (#87)", (_, serverState) => {
    expect(render({ serverState })).not.toContain("Przejdź do następnego");
  });

  it("orders the actions: save and move on, save and close, then „Pomiń” (#87)", () => {
    const html = render();
    const order = ["Zapisz i przejdź do następnego", "Zapisz i zamknij", "Pomiń"].map((label) =>
      html.indexOf(label),
    );

    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((left, right) => left - right)).toEqual(order);
    // „Zapisz i zamknij” sends no `then`, so the save lands on the register as before.
    const close = /<button([^>]*)>Zapisz i zamknij<\/button>/.exec(html)?.[1];
    expect(close).toContain('type="submit"');
    expect(close).not.toContain("name=");
    const skip = /<a([^>]*)>Pomiń<\/a>/.exec(html)?.[1];
    expect(skip).toContain(`href="${NEXT_HREF}"`);
    expect(html).not.toContain("Rozlicz później");
  });

  it("disables both saves only while pending", () => {
    const pending = render({ pending: true });
    expect(pending).toMatch(
      /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Zapisywanie…<\/button>/,
    );
    expect(pending).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Zapisz i zamknij/);
    expect(render()).not.toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });

  it("keeps „Rozlicz później” to the saved Transfer after „Zapisz i rozlicz” (P11), in place of „Pomiń”", () => {
    const html = render({ from: "new" });

    expect(html).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\?saved=0195f1a0-0000-7000-8000-000000000001"[^>]*>Rozlicz później<\/a>/,
    );
    expect(html).not.toContain("Pomiń");
  });

  it("shows the running total", () => {
    expect(render()).toContain(
      `Przypisano: 0,00${NBSP}zł z 240,00${NBSP}zł. Pozostało do przypisania: 240,00${NBSP}zł.`,
    );
  });
});

describe("the suggestion (#87, D53)", () => {
  // Labels as regular-expression source, escaped and built with `no()`.
  const EWA_RE = String.raw`Nowak Ewa \(${no(1)}\)`;
  const OLA_RE = String.raw`Zając Ola \(${no(3)}\)`;
  // The demo scene: the title names Ewa and Kuba; Ola is a surname-only candidate.
  const FILLED: SettleSuggestion = {
    outcome: "filled",
    candidates: [
      { memberId: EWA, reasons: [{ code: "name_in_title" }] },
      {
        memberId: KUBA,
        reasons: [{ code: "name_in_title" }, { code: "sender_history", count: 3 }],
      },
      { memberId: OLA, reasons: [{ code: "surname_only", field: "title" }] },
    ],
    fill: [
      {
        memberId: EWA,
        reasons: [{ code: "name_in_title" }],
        rows: [{ year: unwrap(duesYearFromNumber(2026)), amountMinor: money(12_000) }],
      },
      {
        memberId: KUBA,
        reasons: [{ code: "name_in_title" }, { code: "sender_history", count: 3 }],
        rows: [
          { year: unwrap(duesYearFromNumber(2026)), amountMinor: money(6_000) },
          { year: unwrap(duesYearFromNumber(2028)), amountMinor: money(6_000) },
        ],
      },
    ],
  };
  const candidates = (
    outcome: SettleSuggestion["outcome"],
    entries: SettleSuggestion["candidates"] = [
      { memberId: EWA, reasons: [{ code: "ambiguous" }] },
      { memberId: OLA, reasons: [{ code: "ambiguous" }] },
    ],
  ): SettleSuggestion => ({ outcome, candidates: entries, fill: null });

  it("opens with the filled-in rows, block by block, keys never reused", () => {
    const context = settleFormContext(formData());
    const state = initialSettleFormState(context, FILLED.fill);

    expect(state).toEqual({
      blocks: [
        { key: 1, memberId: EWA, rows: [{ key: 2, year: "2026", amount: "120,00" }] },
        {
          key: 3,
          memberId: KUBA,
          rows: [
            { key: 4, year: "2026", amount: "60,00" },
            { key: 5, year: "2028", amount: "60,00" },
          ],
        },
      ],
      changing: null,
      announcement: "",
      nextKey: 6,
    });
    expect(totalsText(context, state)).toBe(`Przypisano: 240,00${NBSP}zł z 240,00${NBSP}zł.`);
    // Adding a Member afterwards takes fresh keys.
    const next = settleFormReducer(context)(state, { type: "addMember", memberId: OLA });
    expect(next.blocks.at(-1)?.key).toBe(6);
  });

  it("opens empty without a fill, and skips a Member the form does not list", () => {
    const context = settleFormContext(formData());
    expect(initialSettleFormState(context, null)).toBe(INITIAL_SETTLE_FORM_STATE);
    expect(
      initialSettleFormState(context, [
        { memberId: "unknown", reasons: [], rows: [] },
        ...(FILLED.fill ?? []).slice(0, 1),
      ]).blocks.map((block) => block.memberId),
    ).toEqual([EWA]);
  });

  it("gives a Member's reasons from the fill, else from the candidates, else none", () => {
    expect(suggestionReasons(FILLED, KUBA)).toEqual([
      { code: "name_in_title" },
      { code: "sender_history", count: 3 },
    ]);
    expect(suggestionReasons(FILLED, OLA)).toEqual([{ code: "surname_only", field: "title" }]);
    expect(suggestionReasons(NO_SUGGESTION, EWA)).toEqual([]);
  });

  it("filled: renders the rows on the server, so the suggestion saves without JavaScript", () => {
    const html = renderToStaticMarkup(
      <SettleTransferForm data={formData()} suggestion={FILLED} from={null} cursor={CURSOR} />,
    );

    expect(html).toContain("Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz.");
    const allocations = /name="allocations" value="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(JSON.parse(allocations.replaceAll("&quot;", '"'))).toEqual([
      { memberId: EWA, duesYear: 2026, amount: "120,00" },
      { memberId: KUBA, duesYear: 2026, amount: "60,00" },
      { memberId: KUBA, duesYear: 2028, amount: "60,00" },
    ]);
    expect(html).toMatch(new RegExp(`<legend[^>]*>${EWA_RE}</legend>`));
    // Each block names why; the picker then adds one more Member.
    expect(html).toContain("nadawca jak we wcześniejszych rozliczeniach: 3");
    expect(html).toMatch(/>Dodaj członka<\/label>/);
    // Nothing focuses or presses a save button for the Operator.
    expect(html).not.toMatch(/autofocus/i);
  });

  it("filled: folds the other candidates under „Inne dopasowania”", () => {
    const html = render({
      suggestion: FILLED,
      state: initialSettleFormState(settleFormContext(formData()), FILLED.fill),
    });

    expect(html).toMatch(
      /<details><summary[^>]*>Inne dopasowania \(1\)<\/summary>.*Zając Ola.*nazwisko w tytule.*<\/details>/s,
    );
    expect(html).not.toMatch(/<details>.*Nowak Ewa.*<\/details>/s);
  });

  it.each<[SettleSuggestion["outcome"], string, boolean]>([
    ["ambiguous", "Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego.", true],
    ["not_whole", "Sugerowani członkowie nie pokrywają całej kwoty.", true],
    [
      "currency_mismatch",
      "Waluta przelewu różni się od waluty składek, więc nic nie uzupełniono.",
      false,
    ],
    ["candidates_only", "Sprawdź sugerowanych członków i dodaj właściwych.", false],
  ])(
    "%s: says so and lists the candidates, each with „Dodaj” and reasons",
    (outcome, message, warn) => {
      const html = render({ suggestion: candidates(outcome) });

      expect(html).toContain(message);
      expect(
        html.includes(`<p role="status" class="font-semibold text-attention">${message}`),
      ).toBe(warn);
      expect(html).toMatch(
        new RegExp(
          `${EWA_RE}.*<button[^>]*type="button"[^>]*>Dodaj<span class="sr-only">: ${EWA_RE}</span></button>.*pasuje kilku członków`,
          "s",
        ),
      );
      expect(html).toMatch(new RegExp(`${OLA_RE}.*Dodaj<span class="sr-only">`, "s"));
      expect(html).toMatch(/<ul aria-label="Powody sugestii"/);
      expect(html).not.toContain("<details>");
      expect(html).toMatch(/<input type="hidden" name="allocations" value="\[\]"/);
    },
  );

  it("none: says „Brak sugestii. Wyszukaj członka.” with no list, before the picker", () => {
    const html = render();

    expect(html).toContain("Brak sugestii. Wyszukaj członka.");
    expect(html).not.toContain("Powody sugestii");
    expect(html.indexOf("Brak sugestii")).toBeLessThan(html.indexOf("Wyszukaj członka</label>"));
  });

  it("announces the Operator's last action in the status, then reads the suggestion again", () => {
    const added = run([{ type: "addMember", memberId: EWA }]).state;
    const html = render({ suggestion: candidates("ambiguous"), state: added });

    expect(added.announcement).not.toBe("");
    expect(html).toContain(`<p role="status" class="font-semibold">${added.announcement}</p>`);
    expect(html).not.toContain("Kilku członków pasuje");
    expect(render({ suggestion: candidates("ambiguous") })).toContain(
      '<p role="status" class="font-semibold text-attention">Kilku członków pasuje',
    );
  });

  it("shows an added candidate as „Dodany” instead of „Dodaj”", () => {
    const html = render({
      suggestion: candidates("ambiguous"),
      state: run([{ type: "addMember", memberId: EWA }]).state,
    });

    expect(html).toMatch(new RegExp(`${EWA_RE}</span><span[^>]*>Dodany</span>`));
    expect(html).toMatch(new RegExp(`${OLA_RE}</span><button`));
  });

  it("puts every reason into words", () => {
    const html = render({
      suggestion: candidates("candidates_only", [
        {
          memberId: EWA,
          reasons: [
            { code: "name_in_title" },
            { code: "name_in_sender" },
            { code: "sender_history", count: 2 },
            { code: "surname_only", field: "title" },
            { code: "surname_only", field: "sender" },
            { code: "ambiguous" },
          ],
        },
      ]),
    });

    expect(
      [...html.matchAll(/<li class="rounded-full[^"]*">([^<]*)<\/li>/g)].map((match) => match[1]),
    ).toEqual([
      "imię i nazwisko w tytule",
      "imię i nazwisko w nadawcy",
      "nadawca jak we wcześniejszych rozliczeniach: 2",
      "nazwisko w tytule",
      "nazwisko w nadawcy",
      "pasuje kilku członków",
    ]);
  });
});

describe("the Member search's matching (#87, D54)", () => {
  // The demo club's names that the spec's scenarios use.
  const ZOFIA = `Kamińska Zofia (${no(4)})`;
  const LUKASZ = `Michalski Łukasz (${no(18)})`;
  const EWA_NOWAK = `Nowak Ewa (${no(1)})`;
  const KUBA_W = `Wiśniewski Kuba (${no(2)})`;
  const TOMASZ_W = `Wiśniewski Tomasz (${no(8)})`;
  const labels = [ZOFIA, LUKASZ, EWA_NOWAK, KUBA_W, TOMASZ_W];
  const found = (query: string) => labels.filter((label) => matchesMemberSearch(label, query));

  it("Search: „wisniewski” lists both Wiśniewskis and nobody else", () => {
    expect(found("wisniewski")).toEqual([KUBA_W, TOMASZ_W]);
  });

  it("Diacritics: „lukasz” finds Michalski Łukasz", () => {
    expect(found("lukasz")).toEqual([LUKASZ]);
    expect(found("ŁUKASZ")).toEqual([LUKASZ]);
  });

  it("finds a first name and surname in either order, and a part of a word", () => {
    expect(found("ewa nowak")).toEqual([EWA_NOWAK]);
    expect(found("kam")).toEqual([ZOFIA]);
  });

  it("No match: text that names nobody finds nobody", () => {
    expect(found("zzzz")).toEqual([]);
    expect(found("kuba tomasz")).toEqual([]);
  });

  it("finds everyone for empty text or text with no letters", () => {
    expect(found("")).toEqual(labels);
    expect(found("  ")).toEqual(labels);
  });
});

describe("Enter in a field never submits the settle form (#87)", () => {
  const enter = (target: { tagName?: string; type?: string } | null, isComposing = false) =>
    blocksImplicitSubmit({ key: "Enter", isComposing, target });

  it("swallows Enter in the search, „Zmień członka” and amount fields", () => {
    expect(enter({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(enter({ tagName: "INPUT" })).toBe(true);
    expect(enter({ tagName: "INPUT", type: "search" })).toBe(true);
  });

  it("leaves buttons, selects, other keys and an input method's Enter alone", () => {
    expect(enter({ tagName: "INPUT", type: "submit" })).toBe(false);
    expect(enter({ tagName: "BUTTON", type: "submit" })).toBe(false);
    expect(enter({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(enter({ tagName: "SELECT" })).toBe(false);
    expect(enter(null)).toBe(false);
    expect(enter({ tagName: "INPUT", type: "text" }, true)).toBe(false);
    expect(
      blocksImplicitSubmit({ key: "a", isComposing: false, target: { tagName: "INPUT" } }),
    ).toBe(false);
  });
});
