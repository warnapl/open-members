import { currencyFromCode, type CalendarDate, type Money } from "@open-members/core";
import { describe, expect, it } from "vitest";
import type { ImportPreviewRow } from "./preview";
import {
  emptySelectionMessage,
  importRowsField,
  selectionState,
  selectionSummary,
  toggleAll,
  toggleRow,
} from "./selection";

const currency = currencyFromCode("PLN");
if (!currency.ok) throw new Error(currency.error);
const PLN = currency.value;

// Synthetic values only (engineering standards, principle 5).
function row(line: number, amountMinor: number, possibleDuplicate = false): ImportPreviewRow {
  return {
    line,
    transferDate: "2026-11-20" as CalendarDate,
    amountMinor: amountMinor as Money,
    sender: `NADAWCA ${line}`,
    title: `Składka ${line}`,
    possibleDuplicate,
  };
}

const rows = [row(5, 12_000, true), row(6, 24_000), row(7, 5_000), row(9, 12_000)];

/** `Intl` writes non-breaking spaces; the assertions read plain ones. */
const spaces = (text: string) => text.replace(/\s/gu, " ");

describe("the selection (D27, D32)", () => {
  it("starts with nothing ticked", () => {
    expect(selectionState(rows, new Set())).toBe("none");
    expect(spaces(selectionSummary(rows, new Set(), PLN))).toBe("Zaznaczono: 0 z 4 (0,00 zł).");
  });

  it("ticks every row with „Zaznacz wszystkie”, marked ones included, then none", () => {
    const all = toggleAll(rows, new Set());

    expect([...all]).toEqual([5, 6, 7, 9]);
    expect(selectionState(rows, all)).toBe("all");
    expect(toggleAll(rows, all).size).toBe(0);
  });

  it("is partly checked after one row is unticked, and ticks all again when pressed", () => {
    const some = toggleRow(toggleAll(rows, new Set()), 6);

    expect(selectionState(rows, some)).toBe("some");
    expect(spaces(selectionSummary(rows, some, PLN))).toBe("Zaznaczono: 3 z 4 (290,00 zł).");
    expect(selectionState(rows, toggleAll(rows, some))).toBe("all");
  });

  it("sends exactly the ticked rows, in file order, as minor-unit text", () => {
    const ticked = toggleRow(toggleRow(new Set(), 9), 5);

    expect(JSON.parse(importRowsField(rows, ticked))).toEqual([
      {
        transferDate: "2026-11-20",
        amountMinor: "12000",
        sender: "NADAWCA 5",
        title: "Składka 5",
      },
      {
        transferDate: "2026-11-20",
        amountMinor: "12000",
        sender: "NADAWCA 9",
        title: "Składka 9",
      },
    ]);
  });

  it("asks for a row instead of sending an empty selection", () => {
    expect(emptySelectionMessage(rows, new Set())).toBe(
      "Zaznacz co najmniej jeden przelew do importu.",
    );
    expect(emptySelectionMessage(rows, new Set([7]))).toBeNull();
  });

  it("totals large amounts exactly", () => {
    const big = [row(1, Number.MAX_SAFE_INTEGER), row(2, Number.MAX_SAFE_INTEGER)];

    expect(spaces(selectionSummary(big, new Set([1, 2]), PLN))).toBe(
      "Zaznaczono: 2 z 2 (180 143 985 094 819,82 zł).",
    );
  });
});
