import {
  currencyFromCode,
  moneyFromMinorUnits,
  type DuesYear,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MatrixCell, MatrixPage, MemberListPage, MemberListRow } from "../queries";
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

const render = (values: MemberListPage | MatrixPage) =>
  renderToStaticMarkup(<MembersList list={values} />);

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
    expect(html).not.toContain("strona</a>");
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

  it("opens „Lista” left of „Lata”, keeps the page, and starts „Lata” at the default window", () => {
    const html = render(list({ page: 2, pageCount: 3, total: 120 }));

    expect(html).not.toMatch(/<(form|input|select|textarea|button)\b/);
    expect(html).not.toMatch(/>(Poprzednie lata|Następne lata)</);
    expect(links(html)).toEqual([
      ["/backoffice/members?page=2", "Lista", true],
      ["/backoffice/members?page=2&view=matrix", "Lata", false],
      ["/backoffice/members?page=1", "Poprzednia strona", false],
      ["/backoffice/members?page=3", "Następna strona", false],
    ]);
  });
});

const year = (value: number) => value as DuesYear;

function matrix(overrides: Partial<MatrixPage> = {}): MatrixPage {
  const cells: MatrixCell[] = [
    { state: "notApplicable" },
    { state: "paid" },
    { state: "partial", dueMinor: money(6_000) },
    { state: "unpaid" },
  ];
  return {
    rows: [{ membershipNumber: 42, firstName: "Ewa", lastName: "Nowak", cells }],
    page: 2,
    pageCount: 3,
    total: 120,
    currency: PLN,
    window: {
      years: [year(2021), year(2022), year(2023), year(2024)],
      current: year(2026),
      previous: 2017,
      next: 2025,
    },
    ...overrides,
  };
}

/** Each link's href, text and whether it is marked as the current page. */
function links(html: string): [string, string, boolean][] {
  return [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map((match) => [
    (/href="([^"]*)"/.exec(match[1] ?? "")?.[1] ?? "").replaceAll("&amp;", "&"),
    (match[2] ?? "").replace(/<[^>]+>/g, ""),
    (match[1] ?? "").includes('aria-current="page"'),
  ]);
}

describe("MembersList in the „Lata” view", () => {
  it("states every cell in words, with the exact amount for a partial year", () => {
    expect(cells(render(matrix()))).toEqual([
      ["Członek", "2021", "2022", "2023", "2024"],
      [
        `${SIGN}0042|Nowak Ewa`,
        "Nie dotyczy",
        "Opłacono",
        `Częściowo|Brakuje 60,00${NBSP}zł`,
        "Nieopłacono",
      ],
    ]);
  });

  it("connects cells to their Member and year and scrolls in a labelled region", () => {
    const html = render(matrix());

    expect(html).toContain('<th scope="row"');
    expect(html.match(/<th scope="col"/g)).toHaveLength(5);
    expect(html).toContain("Składki według lat, strona 2 z 3</caption>");
    expect(html).toMatch(/role="region" aria-label="Tabela składek według lat" tabindex="0"/);
  });

  it("has a text legend and shows a future year apart from arrears", () => {
    const future = { state: "future" } as const;
    const html = render(
      matrix({
        rows: [
          {
            membershipNumber: 42,
            firstName: "Ewa",
            lastName: "Nowak",
            cells: [{ state: "paid" }, future, future, future],
          },
        ],
      }),
    );
    const legend = /<ul aria-label="Legenda"[^>]*>(.*?)<\/ul>/.exec(html)?.[1] ?? "";

    expect(legend.split(/<[^>]+>/).filter(Boolean)).toEqual([
      "Opłacono",
      "Częściowo",
      "Nieopłacono",
      "Przyszły rok",
      "Nie dotyczy",
    ]);
    expect(cells(html)[1]).toEqual([
      `${SIGN}0042|Nowak Ewa`,
      "Opłacono",
      "Przyszły rok",
      "Przyszły rok",
      "Przyszły rok",
    ]);
  });

  it("keeps the page and window in the view, range and pager links", () => {
    expect(links(render(matrix()))).toEqual([
      ["/backoffice/members?page=2", "Lista", false],
      ["/backoffice/members?page=2&view=matrix&year=2021", "Lata", true],
      ["/backoffice/members?page=2&view=matrix&year=2017", "Poprzednie lata", false],
      ["/backoffice/members?page=2&view=matrix&year=2025", "Następne lata", false],
      ["/backoffice/members?page=1&view=matrix&year=2021", "Poprzednia strona", false],
      ["/backoffice/members?page=3&view=matrix&year=2021", "Następna strona", false],
    ]);
  });

  it("leaves out the range link at a bound and names a one-year window", () => {
    const html = render(
      matrix({
        page: 1,
        pageCount: 1,
        total: 1,
        window: { years: [year(9999)], current: year(9999), previous: 9995, next: null },
      }),
    );

    expect(html).toContain("Składki według lat · 9999</h2>");
    expect(html).toContain(">Poprzednie lata</a>");
    expect(html).not.toContain("Następne lata");
  });

  it("shows only the empty state when the Organization has no Members", () => {
    expect(render(matrix({ rows: [], total: 0, pageCount: 1, page: 1 }))).toBe(
      "<p>W organizacji nie ma jeszcze członków.</p>",
    );
  });
});
