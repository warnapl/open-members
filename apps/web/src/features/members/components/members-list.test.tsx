import { currencyFromCode, moneyFromMinorUnits, type Money } from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MemberListPage, MemberListRow } from "../queries";
import { MembersList } from "./members-list";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";
// `design-tokens.test.ts` reads test files too and takes `#0042` for a hex colour, so the
// expected numbers are built from the sign.
const SIGN = "#";

// Synthetic values only (engineering standards, principle 5).
function row(overrides: Partial<MemberListRow> = {}): MemberListRow {
  return {
    membershipNumber: 42,
    firstName: "Ewa",
    lastName: "Nowak",
    paidYears: [
      { from: 2021, to: 2023 },
      { from: 2025, to: 2025 },
    ],
    partialYears: [],
    ...overrides,
  };
}

function list(overrides: Partial<MemberListPage> = {}): MemberListPage {
  const rows = overrides.rows ?? [row()];
  return { rows, page: 1, pageCount: 1, total: rows.length, currency: PLN, ...overrides };
}

const render = (values: MemberListPage) => renderToStaticMarkup(<MembersList list={values} />);

/** The text of each cell, row by row, tags stripped. */
function cells(html: string): string[][] {
  return [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map((match) =>
    [...(match[1] ?? "").matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((cell) =>
      (cell[1] ?? "")
        .replace(/<[^>]+>/g, "|")
        .replace(/\|+/g, "|")
        .replace(/^\||\|$/g, ""),
    ),
  );
}

describe("MembersList", () => {
  it("has three columns and one row per Member, the years as text (D34)", () => {
    expect(cells(render(list()))).toEqual([
      ["Nr", "Nazwisko i imię", "Lata składkowe"],
      [`${SIGN}0042`, "Nowak Ewa", "Opłacone: 2021–2023, 2025"],
    ]);
  });

  it("shows „Opłacone: brak” in the foreground colour when no year is fully paid (P2, P3)", () => {
    const html = render(list({ rows: [row({ paidYears: [] })] }));

    expect(html).toContain("<p>Opłacone: brak</p>");
    expect(html).not.toContain("text-attention");
  });

  it("shows partly paid years on a second line, apart, with what is still due (D33, P4)", () => {
    const html = render(
      list({
        rows: [
          row({
            paidYears: [{ from: 2021, to: 2024 }],
            partialYears: [
              { year: 2025, dueMinor: money(6_000) },
              { year: 2026, dueMinor: money(2_000) },
            ],
          }),
        ],
      }),
    );

    expect(html).toContain("<p>Opłacone: 2021–2024</p>");
    expect(html).toContain(
      `<p class="text-attention">Częściowo: 2025 (brakuje 60,00${NBSP}zł), 2026 (brakuje 20,00${NBSP}zł)</p>`,
    );
  });

  it("names the page in a visually hidden caption", () => {
    expect(render(list({ page: 2, pageCount: 5, total: 240 }))).toContain(
      '<caption class="sr-only">Członkowie, strona 2 z 5</caption>',
    );
  });

  it("shows only the total with one page (P5)", () => {
    const html = render(list());

    expect(html).toContain("<span>Członków: 1</span>");
    expect(html).not.toContain("Strona 1 z 1");
    expect(html).not.toContain("<a ");
  });

  it("links the previous and next pages on a middle page", () => {
    const html = render(list({ page: 2, pageCount: 3, total: 120 }));

    expect(html).toContain("<span>Strona 2 z 3</span>");
    expect(html).toContain("<span>Członków: 120</span>");
    expect(html).toContain('href="/backoffice/members?page=1"');
    expect(html).toContain('href="/backoffice/members?page=3"');
    expect(html).toContain(">Poprzednia strona</a>");
    expect(html).toContain(">Następna strona</a>");
  });

  it("leaves out „Poprzednia strona” on the first page and „Następna strona” on the last", () => {
    const first = render(list({ page: 1, pageCount: 2, total: 51 }));
    const last = render(list({ page: 2, pageCount: 2, total: 51 }));

    expect(first).not.toContain("Poprzednia strona");
    expect(first).toContain('href="/backoffice/members?page=2"');
    expect(last).not.toContain("Następna strona");
    expect(last).toContain('href="/backoffice/members?page=1"');
  });

  it("shows the empty state and no table for an Organization with no Members (P7)", () => {
    const html = render(list({ rows: [], total: 0 }));

    expect(html).toBe("<p>W organizacji nie ma jeszcze członków.</p>");
  });

  it("offers only the pager, without controls for selecting a view or year window", () => {
    const html = render(list({ page: 2, pageCount: 3, total: 120 }));

    expect(html).not.toMatch(/<(form|input|select|textarea|button)\b/);
    expect(html).not.toMatch(/>(Lista|Lata|Poprzednie lata|Następne lata)</);
    expect([...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1])).toEqual([
      "/backoffice/members?page=1",
      "/backoffice/members?page=3",
    ]);
  });
});
