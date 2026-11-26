import {
  currencyFromCode,
  moneyFromMinorUnits,
  type Money,
  type SettlementErrorCode,
} from "@open-members/core";
import { describe, expect, it } from "vitest";
import { settlementActionErrorMessage, settlementIssueErrors, type IssueContext } from "./messages";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";

function context(overrides: Partial<IssueContext> = {}): IssueContext {
  return {
    currency: PLN,
    transferAmount: money(24_000),
    rows: [{ duesYear: 2026, amount: money(12_000) }],
    dueOf: () => money(6_000),
    startYearOf: () => 2026,
    ...overrides,
  };
}

const errorsOf = (code: SettlementErrorCode, row: number | null, c = context()) =>
  settlementIssueErrors([{ code, row }], c);

describe("settlementIssueErrors", () => {
  it.each<[SettlementErrorCode, string]>([
    ["settlement.empty", "Dodaj co najmniej jednego członka."],
    [
      "settlement.currency_mismatch",
      "Waluta przelewu różni się od waluty składki. Tego przelewu nie można rozliczyć.",
    ],
  ])("puts %s above the buttons", (code, message) => {
    expect(errorsOf(code, null)).toEqual({ formErrors: [message], fieldErrors: {} });
  });

  it("shows what is left to allocate (P05)", () => {
    expect(errorsOf("settlement.sum_mismatch", null).formErrors).toEqual([
      `Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00${NBSP}zł.`,
    ]);
  });

  it("shows by how much the rows exceed the Transfer (P05)", () => {
    const c = context({
      rows: [
        { duesYear: 2026, amount: money(12_000) },
        { duesYear: 2027, amount: money(15_000) },
      ],
    });
    expect(errorsOf("settlement.sum_mismatch", null, c).formErrors).toEqual([
      `Przypisania przekraczają kwotę przelewu o 30,00${NBSP}zł.`,
    ]);
  });

  it("shows the exact overage when the aggregate exceeds Money's range", () => {
    const largest = money(Number.MAX_SAFE_INTEGER);
    const c = context({
      transferAmount: largest,
      rows: [
        { duesYear: 2026, amount: largest },
        { duesYear: 2027, amount: money(2) },
      ],
    });

    expect(errorsOf("settlement.sum_mismatch", null, c).formErrors).toEqual([
      `Przypisania przekraczają kwotę przelewu o 0,02${NBSP}zł.`,
    ]);
  });

  it.each<[SettlementErrorCode, string, string]>([
    ["settlement.amount_not_positive", "amount", "Podaj kwotę większą od zera."],
    ["settlement.duplicate_year", "year", "Rok 2026 jest już przypisany temu członkowi."],
    ["settlement.year_before_start", "year", "Składki tego członka są należne od roku 2026."],
    ["settlement.year_out_of_range", "year", "Wybierz rok z listy."],
    [
      "settlement.exceeds_due",
      "amount",
      `Kwota przekracza składkę należną za rok 2026 (należne: 60,00${NBSP}zł).`,
    ],
    ["settlement.member_not_found", "member", "Nie znaleziono członka. Odśwież stronę."],
  ])("puts %s under the row's %s", (code, field, message) => {
    expect(errorsOf(code, 0)).toEqual({
      formErrors: [],
      fieldErrors: { [`allocations.0.${field}`]: [message] },
    });
  });

  it("puts a Member's currency mismatch above the buttons once, whatever its rows", () => {
    expect(
      settlementIssueErrors(
        [
          { code: "settlement.currency_mismatch", row: null },
          { code: "settlement.currency_mismatch", row: 0 },
          { code: "settlement.currency_mismatch", row: 1 },
        ],
        context(),
      ),
    ).toEqual({
      formErrors: [
        "Waluta przelewu różni się od waluty składki. Tego przelewu nie można rozliczyć.",
      ],
      fieldErrors: {},
    });
  });

  it("collects issues of several rows together, keyed by row", () => {
    const c = context({
      rows: [
        { duesYear: 2025, amount: money(12_000) },
        { duesYear: 2027, amount: money(13_000) },
      ],
      dueOf: (row) => money(row === 1 ? 12_000 : 0),
      startYearOf: () => 2026,
    });
    expect(
      settlementIssueErrors(
        [
          { code: "settlement.year_before_start", row: 0 },
          { code: "settlement.exceeds_due", row: 1 },
        ],
        c,
      ),
    ).toEqual({
      formErrors: [],
      fieldErrors: {
        "allocations.0.year": ["Składki tego członka są należne od roku 2026."],
        "allocations.1.amount": [
          `Kwota przekracza składkę należną za rok 2027 (należne: 120,00${NBSP}zł).`,
        ],
      },
    });
  });
});

describe("settlementActionErrorMessage", () => {
  it.each([
    ["settlement.already_settled", "Ten przelew jest już rozliczony."],
    [
      "settlement.stale",
      "Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.",
    ],
    ["transfer.not_found", "Nie ma takiego przelewu w rejestrze."],
    [
      "settlement.save_failed",
      "Nie udało się zapisać rozliczenia. Nic nie zostało zapisane, a przelew pozostaje " +
        "nierozliczony. Spróbuj ponownie albo rozlicz go później.",
    ],
    ["auth.forbidden", "Nie masz uprawnień do tej operacji."],
    ["something.else", "Nie udało się wykonać operacji. Spróbuj ponownie."],
  ] as const)("gives %s its message", (code, message) => {
    expect(settlementActionErrorMessage(code)).toBe(message);
  });
});
