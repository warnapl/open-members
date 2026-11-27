import { currencyFromCode, moneyFromMinorUnits, type Money } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { formatPaidYears, formatPartialYears } from "./format";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
// Polish formatting separates the amount and the symbol with a no-break space.
const NBSP = " ";

describe("formatPaidYears", () => {
  it.each<[string, { from: number; to: number }[], string]>([
    ["no fully paid year", [], "brak"],
    ["a single year", [{ from: 2025, to: 2025 }], "2025"],
    ["one range, with an en dash", [{ from: 2021, to: 2025 }], "2021–2025"],
    [
      "a range and a single year after a gap",
      [
        { from: 2021, to: 2023 },
        { from: 2025, to: 2025 },
      ],
      "2021–2023, 2025",
    ],
    [
      "several ranges",
      [
        { from: 2019, to: 2020 },
        { from: 2022, to: 2022 },
        { from: 2024, to: 2027 },
      ],
      "2019–2020, 2022, 2024–2027",
    ],
  ])("%s", (_, ranges, expected) => {
    expect(formatPaidYears(ranges)).toBe(expected);
  });
});

describe("formatPartialYears", () => {
  it("shows one year with the amount still due", () => {
    expect(formatPartialYears([{ year: 2026, dueMinor: money(6_000) }], PLN)).toBe(
      `2026 (brakuje 60,00${NBSP}zł)`,
    );
  });

  it("joins several years in the given order", () => {
    expect(
      formatPartialYears(
        [
          { year: 2025, dueMinor: money(6_000) },
          { year: 2026, dueMinor: money(2_000) },
        ],
        PLN,
      ),
    ).toBe(`2025 (brakuje 60,00${NBSP}zł), 2026 (brakuje 20,00${NBSP}zł)`);
  });

  it("is empty with no partial year", () => {
    expect(formatPartialYears([], PLN)).toBe("");
  });
});
