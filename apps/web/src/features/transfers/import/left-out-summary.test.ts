import { currencyFromCode } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { leftOutSummary } from "./left-out-summary";
import { LEFT_OUT_REASONS } from "./map-export-row";

const currency = currencyFromCode("PLN");
if (!currency.ok) throw new Error(currency.error);
const PLN = currency.value;

describe("leftOutSummary", () => {
  it("lists the reasons with a count, in the reasons' order (D30)", () => {
    expect(leftOutSummary({ no_title: 1, outgoing: 2, other_currency: 1 }, PLN)).toBe(
      "Pominięto 4 operacje, których nie można zaimportować " +
        "(w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2; bez tytułu: 1).",
    );
  });

  it("is null when nothing was left out", () => {
    expect(leftOutSummary({}, PLN)).toBeNull();
    expect(leftOutSummary({ outgoing: 0 }, PLN)).toBeNull();
  });

  it.each([
    [1, "Pominięto 1 operację, której nie można zaimportować"],
    [2, "Pominięto 2 operacje, których nie można zaimportować"],
    [5, "Pominięto 5 operacji, których nie można zaimportować"],
    [12, "Pominięto 12 operacji, których nie można zaimportować"],
    [22, "Pominięto 22 operacje, których nie można zaimportować"],
    [25, "Pominięto 25 operacji, których nie można zaimportować"],
  ])("uses the Polish plural for %i", (count, start) => {
    expect(leftOutSummary({ unreadable: count }, PLN)).toBe(`${start} (nieczytelne: ${count}).`);
  });

  it("has a label for every reason", () => {
    const all = Object.fromEntries(LEFT_OUT_REASONS.map((reason) => [reason, 1]));

    expect(leftOutSummary(all, PLN)).toBe(
      "Pominięto 8 operacji, których nie można zaimportować (nieczytelne: 1; " +
        "w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 1; " +
        "z datą późniejszą niż dzisiaj: 1; bez nadawcy: 1; z nadawcą dłuższym niż 140 znaków: 1; " +
        "bez tytułu: 1; z tytułem dłuższym niż 140 znaków: 1).",
    );
  });
});
