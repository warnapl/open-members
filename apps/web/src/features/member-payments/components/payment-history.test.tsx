import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  type CalendarDate,
  type CurrencyCode,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { formatMoney } from "@/features/money/format";
import type { OwnPayment } from "../queries";
import { PaymentHistory } from "./payment-history";

// The real formatter, recorded, so the test can see which currency each amount is shown in.
vi.mock("@/features/money/format", async (importOriginal) => {
  const actual = await importOriginal<{ formatMoney: typeof formatMoney }>();
  return { ...actual, formatMoney: vi.fn(actual.formatMoney) };
});

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const PLN: CurrencyCode = unwrap(currencyFromCode("PLN"));
// Polish formatting separates the amount and the symbol with a no-break space.
const NBSP = " ";

// Synthetic values only (engineering standards, principle 5): Ola's 180 zł for two years,
// then her older 120 zł.
const payments: OwnPayment[] = [
  {
    transferDate: date("2026-01-20"),
    currency: PLN,
    total: money(18_000),
    years: [
      { year: 2025, amount: money(12_000) },
      { year: 2026, amount: money(6_000) },
    ],
  },
  {
    transferDate: date("2025-03-05"),
    currency: PLN,
    total: money(12_000),
    years: [{ year: 2025, amount: money(12_000) }],
  },
];

function render(values: OwnPayment[] = payments): string {
  return renderToStaticMarkup(<PaymentHistory payments={values} />);
}

/** Each body row's cells as text, the years list as its items. */
function rows(html: string): (string | string[])[][] {
  const body = /<tbody>(.*)<\/tbody>/.exec(html)?.[1] ?? "";
  return [...body.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map((row) =>
    [...(row[1] ?? "").matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((cell) => {
      const content = cell[1] ?? "";
      const items = [...content.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((item) => item[1] ?? "");
      return items.length > 0 ? items : content.replace(/<[^>]+>/g, "");
    }),
  );
}

describe("PaymentHistory", () => {
  it("explains above the list that a shared Transfer shows only the Member's part", () => {
    expect(render()).toContain(
      "Tu widzisz przelewy rozliczone przez zarząd na Twoje składki. Jeśli przelew opłacał też składki innych osób, widzisz tylko swoją część.",
    );
  });

  it("is a table captioned „Rozliczone wpłaty” with three column headers", () => {
    const html = render();

    expect(html).toMatch(/<caption[^>]*>Rozliczone wpłaty<\/caption>/);
    expect([...html.matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map((m) => m[1])).toEqual([
      "Data przelewu",
      "Kwota",
      "Na składki za",
    ]);
  });

  it("shows each row's date as DD.MM.YYYY, its total and one list item per year (Q1)", () => {
    expect(rows(render())).toEqual([
      ["20.01.2026", `180,00${NBSP}zł`, [`2025 – 120,00${NBSP}zł`, `2026 – 60,00${NBSP}zł`]],
      ["05.03.2025", `120,00${NBSP}zł`, [`2025 – 120,00${NBSP}zł`]],
    ]);
  });

  it("gives each date a machine-readable dateTime", () => {
    expect(render()).toContain('<time dateTime="2026-01-20">20.01.2026</time>');
  });

  it("formats every amount with formatMoney in the row's own currency (ADR-0004)", () => {
    vi.mocked(formatMoney).mockClear();
    render(payments.slice(0, 1));

    expect(vi.mocked(formatMoney).mock.calls).toEqual([
      [18_000, PLN],
      [12_000, PLN],
      [6_000, PLN],
    ]);
  });

  it("gives no amount a status colour (Q3)", () => {
    expect(render()).not.toMatch(/text-(attention|success|destructive)/);
  });

  it("shows the empty state instead of the table when nothing is settled (P4)", () => {
    const html = render([]);

    expect(html).toContain(
      "Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj, gdy zarząd go rozliczy.",
    );
    expect(html).not.toContain("<table");
  });

  it("has no form control, button, link or editable element", () => {
    for (const html of [render(), render([])]) {
      expect(html).not.toMatch(/<(form|input|textarea|select|button|a)\b/i);
      expect(html).not.toMatch(/contenteditable/i);
    }
  });
});
