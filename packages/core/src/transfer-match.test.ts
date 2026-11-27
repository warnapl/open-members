import { describe, expect, it } from "vitest";
import { calendarDateFromIso, type CalendarDate } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { transferMatchKey, type TransferMatchFields } from "./transfer-match.ts";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const PLN: CurrencyCode = unwrap(currencyFromCode("PLN"));
// The core supports PLN only; the key must still tell currencies apart.
const EUR = "EUR" as CurrencyCode;

// Synthetic values only (engineering standards, principle 5).
const saved: TransferMatchFields = {
  transferDate: date("2026-11-20"),
  amount: money(12_000),
  currency: PLN,
  sender: "Anna Wiśniewska",
  title: "Składka 2027 A. Wiśniewska",
};

describe("transferMatchKey", () => {
  it.each<[string, Partial<TransferMatchFields>]>([
    ["the same values", {}],
    ["the Sender in capitals", { sender: "ANNA WIŚNIEWSKA" }],
    ["the title with a repeated space", { title: "Składka  2027 A. Wiśniewska" }],
    [
      "surrounding spaces and a tab",
      { sender: "\tAnna Wiśniewska  ", title: " Składka 2027 A. Wiśniewska " },
    ],
    ["a line break inside the title", { title: "Składka 2027\nA. Wiśniewska" }],
    ["NFD letters", { sender: "Anna Wiśniewska".normalize("NFD") }],
  ])("matches %s", (_, change) => {
    expect(transferMatchKey({ ...saved, ...change })).toBe(transferMatchKey(saved));
  });

  it("lower-cases Polish capitals such as Ł", () => {
    expect(transferMatchKey({ ...saved, sender: "PAWEŁ ŻÓŁW", title: "SKŁADKA" })).toBe(
      transferMatchKey({ ...saved, sender: "Paweł Żółw", title: "składka" }),
    );
  });

  it.each<[string, Partial<TransferMatchFields>]>([
    ["another date", { transferDate: date("2026-11-21") }],
    ["another amount", { amount: money(12_001) }],
    ["another currency", { currency: EUR }],
    ["another Sender", { sender: "Anna Wiśniewski" }],
    ["another title", { title: "Składka 2026 A. Wiśniewska" }],
    ["a Polish letter written without its mark", { title: "Skladka 2027 A. Wiśniewska" }],
    ["a space removed inside a word", { sender: "AnnaWiśniewska" }],
  ])("does not match %s", (_, change) => {
    expect(transferMatchKey({ ...saved, ...change })).not.toBe(transferMatchKey(saved));
  });

  it("keeps the Sender and the title apart", () => {
    const left = transferMatchKey({ ...saved, sender: 'a","b', title: "c" });
    const right = transferMatchKey({ ...saved, sender: "a", title: 'b","c' });

    expect(left).not.toBe(right);
  });
});
