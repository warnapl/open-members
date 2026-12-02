import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  type CalendarDate,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TransferPage, TransferRow } from "../queries";
import { TransferRegister } from "./transfer-register";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";

// Synthetic values only (engineering standards, principle 5).
function row(overrides: Partial<TransferRow> = {}): TransferRow {
  return {
    id: "0195f1a0-0000-7000-8000-000000000001",
    transferDate: date("2026-11-20"),
    amountMinor: money(24_000),
    currency: PLN,
    sender: "Ewa Nowak",
    title: "Składka 2027 Ewa i Kuba",
    settled: false,
    ...overrides,
  };
}

function register(overrides: Partial<TransferPage> = {}): TransferPage {
  const rows = overrides.rows ?? [row()];
  return {
    rows,
    page: 1,
    pageCount: 1,
    total: rows.length,
    unsettledTotal: rows.length,
    savedId: null,
    settledId: null,
    correctedId: null,
    deleted: false,
    imported: null,
    ...overrides,
  };
}

const render = (page: TransferPage) => renderToStaticMarkup(<TransferRegister register={page} />);

const UNSETTLED_CELL = `Nierozliczony Rozlicz przelew z 20.11.2026 na 240,00${NBSP}zł`;
const UNSETTLED_ACTIONS = `Edytuj przelew z 20.11.2026, 240,00${NBSP}zł Usuń przelew z 20.11.2026, 240,00${NBSP}zł`;
const SETTLED_ACTIONS = `Usuń przelew z 20.11.2026, 240,00${NBSP}zł`;

/** The text of each cell in each body row. */
function cells(html: string): string[][] {
  const body = /<tbody>(.*)<\/tbody>/s.exec(html)?.[1] ?? "";
  return [...body.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((match) =>
    [...(match[1] ?? "").matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((cell) =>
      (cell[1] ?? "")
        .replace(/<[^>]+>/g, " ")
        // ASCII whitespace only: amounts keep their no-break spaces.
        .replace(/[ \t\r\n]+/g, " ")
        .trim(),
    ),
  );
}

describe("TransferRegister", () => {
  it("shows a row's date, amount, Sender, title and status as text (AC1, AC3 stage 1)", () => {
    const html = render(register());

    expect(html).toMatch(
      /<th[^>]*>Data<\/th><th[^>]*>Kwota<\/th><th[^>]*>Nadawca<\/th><th[^>]*>Tytuł<\/th><th[^>]*>Status<\/th><th[^>]*>Działania<\/th>/,
    );
    expect(cells(html)).toEqual([
      [
        "20.11.2026",
        `240,00${NBSP}zł`,
        "Ewa Nowak",
        "Składka 2027 Ewa i Kuba",
        UNSETTLED_CELL,
        UNSETTLED_ACTIONS,
      ],
    ]);
  });

  it("labels a settled row „Rozliczony” and an unsettled one „Nierozliczony”", () => {
    const html = render(
      register({
        rows: [row({ id: "a", settled: true }), row({ id: "b", settled: false })],
      }),
    );

    expect(cells(html).map((cellsOfRow) => cellsOfRow[4])).toEqual(["Rozliczony", UNSETTLED_CELL]);
    expect(cells(html).map((cellsOfRow) => cellsOfRow[5])).toEqual([
      SETTLED_ACTIONS,
      UNSETTLED_ACTIONS,
    ]);
  });

  it("offers „Rozlicz” on unsettled rows only, each link told apart by its date and amount", () => {
    const html = render(
      register({
        rows: [
          row({ id: "0195f1a0-0000-7000-8000-00000000000a", settled: true }),
          row({ id: "0195f1a0-0000-7000-8000-00000000000b" }),
          row({
            id: "0195f1a0-0000-7000-8000-00000000000c",
            transferDate: date("2026-11-21"),
            amountMinor: money(6_000),
          }),
        ],
      }),
    );

    const settleLinks = [
      ...html.matchAll(/<a[^>]*href="([^"]+\/[0-9a-f-]{36}\/settle)"[^>]*>(.*?)<\/a>/g),
    ].map((match) => [match[1], (match[2] ?? "").replace(/<[^>]+>/g, "")]);
    expect(settleLinks).toEqual([
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000b/settle",
        `Rozlicz przelew z 20.11.2026 na 240,00${NBSP}zł`,
      ],
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000c/settle",
        `Rozlicz przelew z 21.11.2026 na 60,00${NBSP}zł`,
      ],
    ]);
    expect(html).toMatch(/<span class="sr-only"> przelew z 20\.11\.2026/);
  });

  // Characterization (edit-transfer spec, step 1), updated in steps 4 and 6 to the MODIFIED
  // register requirement: „Rozlicz” and „Edytuj” on unsettled rows only, „Usuń” on every row
  // (New Transfers are unsettled; Settled Transfers offer deletion only).
  it("gives a settled row „Usuń” only and an unsettled row „Rozlicz”, „Edytuj” and „Usuń”", () => {
    const html = render(
      register({
        rows: [
          row({ id: "0195f1a0-0000-7000-8000-00000000000a", settled: true }),
          row({ id: "0195f1a0-0000-7000-8000-00000000000b" }),
        ],
      }),
    );

    const rowLinks = [
      ...(/<tbody>(.*)<\/tbody>/s.exec(html)?.[1] ?? "").matchAll(/<tr[^>]*>(.*?)<\/tr>/gs),
    ].map((match) =>
      [...(match[1] ?? "").matchAll(/<a[^>]*>(.*?)<\/a>/g)].map(
        (link) => (link[1] ?? "").replace(/<[^>]+>/g, "").split(" ")[0],
      ),
    );
    expect(rowLinks).toEqual([["Usuń"], ["Rozlicz", "Edytuj", "Usuń"]]);
  });

  it("links „Usuń” to each row's deletion page, told apart by its date and amount", () => {
    const html = render(
      register({
        rows: [
          row({ id: "0195f1a0-0000-7000-8000-00000000000a", settled: true }),
          row({
            id: "0195f1a0-0000-7000-8000-00000000000c",
            transferDate: date("2026-11-21"),
            amountMinor: money(6_000),
          }),
        ],
      }),
    );

    const deleteLinks = [...html.matchAll(/<a[^>]*href="([^"]+\/delete)"[^>]*>(.*?)<\/a>/g)].map(
      (match) => [match[1], (match[2] ?? "").replace(/<[^>]+>/g, "")],
    );
    expect(deleteLinks).toEqual([
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000a/delete",
        `Usuń przelew z 20.11.2026, 240,00${NBSP}zł`,
      ],
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000c/delete",
        `Usuń przelew z 21.11.2026, 60,00${NBSP}zł`,
      ],
    ]);
  });

  it("shows the deleted notice with no marked row (Deleted notice)", () => {
    const html = render(register({ deleted: true, page: 2, pageCount: 2, total: 51 }));

    expect(html).toMatch(/<p role="status"[^>]*>Przelew został usunięty\.<\/p>/);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).not.toContain("aria-current");
    expect(html).toContain("Strona 2 z 2");
  });

  it("shows the deleted notice when the last Transfer is gone", () => {
    const html = render(register({ rows: [], total: 0, unsettledTotal: 0, deleted: true }));

    expect(html).toMatch(/<p role="status"[^>]*>Przelew został usunięty\.<\/p>/);
    expect(html).toContain("Nie ma jeszcze żadnych przelewów.");
    expect(html).not.toContain("Nierozliczone");
  });

  it("links „Edytuj” to the row's edit page, told apart by its date and amount", () => {
    const html = render(
      register({
        rows: [
          row({ id: "0195f1a0-0000-7000-8000-00000000000b" }),
          row({
            id: "0195f1a0-0000-7000-8000-00000000000c",
            transferDate: date("2026-11-21"),
            amountMinor: money(6_000),
          }),
        ],
      }),
    );

    const editLinks = [...html.matchAll(/<a[^>]*href="([^"]+\/edit)"[^>]*>(.*?)<\/a>/g)].map(
      (match) => [match[1], (match[2] ?? "").replace(/<[^>]+>/g, "")],
    );
    expect(editLinks).toEqual([
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000b/edit",
        `Edytuj przelew z 20.11.2026, 240,00${NBSP}zł`,
      ],
      [
        "/backoffice/transfers/0195f1a0-0000-7000-8000-00000000000c/edit",
        `Edytuj przelew z 21.11.2026, 60,00${NBSP}zł`,
      ],
    ]);
  });

  it("shows the corrected notice and marks the corrected row „Edytowany”", () => {
    const html = render(
      register({
        rows: [row({ id: "other" }), row({ id: "corrected-id", title: "Składka 2026" })],
        correctedId: "corrected-id",
      }),
    );

    expect(html).toMatch(/<p role="status"[^>]*>Przelew został zmieniony.<\/p>/);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(cells(html)[0]?.[0]).toBe("20.11.2026");
    expect(cells(html)[1]?.slice(0, 5)).toEqual([
      "Edytowany 20.11.2026",
      `240,00${NBSP}zł`,
      "Ewa Nowak",
      "Składka 2026",
      UNSETTLED_CELL,
    ]);
    expect(html.match(/data-corrected="true"/g)).toHaveLength(1);
    expect(html).not.toContain("data-saved");
    expect(html).not.toContain("data-settled");
  });

  it("has no corrected, deleted or imported notice without a request for one", () => {
    const html = render(register());

    expect(html).not.toContain("Przelew został zmieniony.");
    expect(html).not.toContain("Przelew został usunięty.");
    expect(html).not.toContain("Zaimportowano");
    expect(html).not.toContain("Edytowany");
  });

  // Import-csv spec, MODIFIED register requirement: the import link and the imported notice.
  it.each([
    ["with Transfers", register()],
    ["when empty", register({ rows: [], total: 0, unsettledTotal: 0 })],
  ])("offers „Importuj z pliku CSV” beside „Dodaj przelew” %s", (_, page) => {
    const html = render(page);

    const links = [
      ...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(Dodaj przelew|Importuj[^<]*)<\/a>/g),
    ];
    expect(links.map((match) => [match[1], match[2]])).toEqual([
      ["/backoffice/transfers/new", "Dodaj przelew"],
      ["/backoffice/transfers/import", "Importuj z pliku CSV"],
    ]);
  });

  it.each([
    [1, "Zaimportowano 1 przelew."],
    [4, "Zaimportowano 4 przelewy."],
    [5, "Zaimportowano 5 przelewów."],
    [22, "Zaimportowano 22 przelewy."],
    [1000, "Zaimportowano 1000 przelewów."],
  ])("shows the imported notice for %i with no marked row", (imported, notice) => {
    const html = render(register({ imported }));

    expect(html).toContain(
      `<p role="status" class="w-full rounded-2xl border border-success/50 px-3 py-2 text-sm text-success">${notice}</p>`,
    );
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).not.toContain("aria-current");
  });

  it("shows only the deleted notice when both are set", () => {
    const html = render(register({ imported: 4, deleted: true }));

    expect(html).toContain("Przelew został usunięty.");
    expect(html).not.toContain("Zaimportowano");
  });

  it("keeps the imported count out of the page links", () => {
    const html = render(register({ imported: 4, page: 1, pageCount: 2, total: 51 }));

    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers\?page=2"[^>]*>Następna strona<\/a>/);
    expect(html).not.toMatch(/href="[^"]*imported/);
  });

  it("shows the settled notice and marks the settled row „Właśnie rozliczony” (Q5)", () => {
    const settled = row({ id: "settled-id", settled: true });
    const html = render(
      register({ rows: [row({ id: "other" }), settled], settledId: "settled-id" }),
    );

    expect(html).toMatch(/<p role="status"[^>]*>Przelew został rozliczony\.<\/p>/);
    expect(html).not.toContain("Przelew został zapisany.");
    expect(cells(html)[0]?.[0]).toBe("20.11.2026");
    expect(cells(html)[1]?.[0]).toBe("Właśnie rozliczony 20.11.2026");
    expect(cells(html)[1]?.[4]).toBe("Rozliczony");
    expect(html.match(/data-settled="true"/g)).toHaveLength(1);
    expect(html).not.toContain("data-saved");
  });

  it("escapes a Sender and a title with HTML (E6)", () => {
    const html = render(register({ rows: [row({ sender: "<b>Ewa</b>", title: "A & <i>B</i>" })] }));

    expect(html).toContain("&lt;b&gt;Ewa&lt;/b&gt;");
    expect(html).toContain("A &amp; &lt;i&gt;B&lt;/i&gt;");
    expect(html).not.toContain("<b>Ewa");
  });

  it("shows the notice and marks the saved row „Nowy” (Q14)", () => {
    const saved = row({ id: "saved-id" });
    const html = render(register({ rows: [row({ id: "other" }), saved], savedId: "saved-id" }));

    expect(html).toMatch(/<p role="status"[^>]*>Przelew został zapisany\.<\/p>/);
    expect(cells(html)[0]?.[0]).toBe("20.11.2026");
    expect(cells(html)[1]?.[0]).toBe("Nowy 20.11.2026");
    expect(html.match(/data-saved="true"/g)).toHaveLength(1);
  });

  it("shows no notice and no mark without a saved id", () => {
    const html = render(register());

    expect(html).not.toContain("Przelew został zapisany.");
    expect(html).not.toContain("Przelew został rozliczony.");
    expect(html).not.toContain("Nowy");
    expect(html).not.toContain("Właśnie rozliczony");
  });

  it("shows the unsettled count above the table (Q16)", () => {
    const html = render(register({ unsettledTotal: 3, total: 5 }));

    expect(html).toContain("Nierozliczone: 3");
    expect(html.indexOf("Nierozliczone: 3")).toBeLessThan(html.indexOf("<table"));
  });

  it("offers „Rozliczaj po kolei” above the table only while Transfers wait (#87)", () => {
    const waiting = render(register({ unsettledTotal: 3, total: 5 }));

    expect(waiting).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/settle"[^>]*>Rozliczaj po kolei<\/a>/,
    );
    expect(waiting.indexOf("Rozliczaj po kolei")).toBeLessThan(waiting.indexOf("<table"));
    expect(render(register({ unsettledTotal: 0, total: 5 }))).not.toContain("Rozliczaj po kolei");
  });

  it("links to the add form", () => {
    expect(render(register())).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/new"[^>]*>Dodaj przelew<\/a>/,
    );
  });

  it("shows the empty state with the add link, and no count, table or notice", () => {
    const html = render(register({ rows: [], total: 0, unsettledTotal: 0 }));

    expect(html).toContain("Nie ma jeszcze żadnych przelewów.");
    expect(html).toContain('href="/backoffice/transfers/new"');
    expect(html).not.toContain("Nierozliczone");
    expect(html).not.toContain("<table");
    expect(html).not.toContain('role="status"');
  });

  it("keeps the table in a horizontally scrollable container", () => {
    expect(render(register())).toMatch(
      /<div role="region" aria-label="Tabela przelewów" tabindex="0" class="[^"]*overflow-x-auto[^"]*"><table/i,
    );
  });

  it("positions the scroll container, so a link's hidden text cannot widen the page (M6)", () => {
    expect(render(register())).toMatch(
      /<div [^>]*class="relative [^"]*overflow-x-auto[^"]*"><table/,
    );
  });

  describe("page navigation", () => {
    const links = (html: string) =>
      [
        ...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(Poprzednia strona|Następna strona)<\/a>/g),
      ].map((match) => [match[2], match[1]]);

    it("shows only the total on a single page", () => {
      const html = render(register({ total: 12, unsettledTotal: 12 }));

      expect(html).toMatch(/<nav aria-label="Strony rejestru"[^>]*>/);
      expect(html).toContain("Przelewów: 12");
      expect(html).not.toContain("Strona 1");
      expect(links(html)).toEqual([]);
    });

    it("offers only the next page on the first page", () => {
      const html = render(register({ page: 1, pageCount: 7, total: 312, savedId: "x" }));

      expect(html).toContain("Strona 1 z 7");
      expect(html).toContain("Przelewów: 312");
      expect(links(html)).toEqual([["Następna strona", "/backoffice/transfers?page=2"]]);
    });

    it("offers both links in the middle, without the saved id", () => {
      const html = render(register({ page: 2, pageCount: 7, total: 312, savedId: "saved-id" }));

      expect(links(html)).toEqual([
        ["Poprzednia strona", "/backoffice/transfers?page=1"],
        ["Następna strona", "/backoffice/transfers?page=3"],
      ]);
      expect(links(html).flat().join(" ")).not.toContain("saved");
    });

    it("offers only the previous page on the last page", () => {
      const html = render(register({ page: 7, pageCount: 7, total: 312 }));

      expect(html).toContain("Strona 7 z 7");
      expect(links(html)).toEqual([["Poprzednia strona", "/backoffice/transfers?page=6"]]);
    });
  });
});
