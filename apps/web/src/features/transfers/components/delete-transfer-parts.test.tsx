import {
  calendarDateFromIso,
  currencyFromCode,
  duesYearFromNumber,
  moneyFromMinorUnits,
  type CalendarDate,
  type DuesYear,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AffectedMember, TransferDeletion } from "../queries";
import {
  DeleteTransferView,
  paidThroughLine,
  reopenedYearLine,
  SettledDeletionPreview,
  UnsettledDeletionNote,
} from "./delete-transfer-parts";

// The form's action is covered by integration tests; here only the page's markup.
vi.mock("../actions", () => ({ deleteTransferAction: vi.fn() }));

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const year = (value: number): DuesYear => unwrap(duesYearFromNumber(value));
const NBSP = " ";
// Built, not written out: the design-token test reads `#0001` as a hex colour.
const EWA = `Nowak Ewa (${"#"}0001)`;
const KUBA = `Wiśniewski Kuba (${"#"}0002)`;

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();

// Synthetic values only (engineering standards, principle 5): the demo Transfer (Q2).
function member(overrides: Partial<AffectedMember> = {}): AffectedMember {
  return {
    label: EWA,
    paidThroughNow: date("2026-12-31"),
    paidThroughAfter: null,
    years: [{ year: year(2026), dueBeforeMinor: money(0), dueAfterMinor: money(12_000) }],
    ...overrides,
  };
}

const DEMO: TransferDeletion = {
  transfer: {
    id: "0195f1a0-0000-7000-8000-000000000001",
    version: 2,
    transferDate: date("2026-11-20"),
    amountMinor: money(24_000),
    currency: PLN,
    sender: "Ewa Nowak",
    title: "Składka 2026 Ewa i Kuba",
    settled: true,
  },
  allocations: [
    { memberLabel: EWA, duesYear: year(2026), amountMinor: money(12_000) },
    { memberLabel: KUBA, duesYear: year(2026), amountMinor: money(12_000) },
  ],
  members: [member(), member({ label: KUBA })],
};

describe("paidThroughLine", () => {
  it.each([
    ["a date that goes", member(), `${EWA}: składka opłacona do 31.12.2026 → brak`],
    [
      "a date that moves back",
      member({ paidThroughAfter: date("2025-12-31") }),
      `${EWA}: składka opłacona do 31.12.2026 → 31.12.2025`,
    ],
    [
      "an unchanged date",
      member({ paidThroughNow: date("2025-12-31"), paidThroughAfter: date("2025-12-31") }),
      `${EWA}: składka opłacona do 31.12.2025 (bez zmian)`,
    ],
  ])("reads %s", (_, affected, line) => {
    expect(paidThroughLine(affected)).toBe(line);
  });
});

describe("reopenedYearLine", () => {
  it("says a year that owed nothing will be due again", () => {
    expect(
      reopenedYearLine(
        { year: year(2026), dueBeforeMinor: money(0), dueAfterMinor: money(6_000) },
        PLN,
      ),
    ).toBe(`Rok 2026 będzie znowu należny: 60,00${NBSP}zł.`);
  });

  it("says by how much a year that already owed will owe more", () => {
    expect(
      reopenedYearLine(
        { year: year(2026), dueBeforeMinor: money(3_000), dueAfterMinor: money(6_000) },
        PLN,
      ),
    ).toBe(`Rok 2026: należne wzrośnie z 30,00${NBSP}zł do 60,00${NBSP}zł.`);
  });

  it("has no line for a year whose due does not change (E11)", () => {
    expect(
      reopenedYearLine(
        { year: year(2026), dueBeforeMinor: money(0), dueAfterMinor: money(0) },
        PLN,
      ),
    ).toBeNull();
  });
});

describe("UnsettledDeletionNote (Q3)", () => {
  it("says the app keeps no trace", () => {
    expect(text(renderToStaticMarkup(<UnsettledDeletionNote />))).toBe(
      "Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.",
    );
  });
});

describe("SettledDeletionPreview (Q2, Delta › The demo Transfer)", () => {
  const html = renderToStaticMarkup(<SettledDeletionPreview deletion={DEMO} />);

  it("lists every Allocation that goes: Member, year, amount", () => {
    const body = /<tbody>(.*)<\/tbody>/s.exec(html)?.[1] ?? "";
    const rows = [...body.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((match) => text(match[1] ?? ""));
    expect(html).toContain(
      "Ten przelew jest rozliczony. Razem z nim zostaną usunięte jego przypisania:",
    );
    expect(html).toMatch(/<th[^>]*>Członek<\/th><th[^>]*>Rok<\/th><th[^>]*>Kwota<\/th>/);
    expect(rows).toEqual([`${EWA} 2026 120,00${NBSP}zł`, `${KUBA} 2026 120,00${NBSP}zł`]);
  });

  it("shows each Member's paid-through date before and after, and the reopened year", () => {
    const preview = text(html.slice(html.indexOf("Przewidywana zmiana składek:")));
    expect(preview).toBe(
      [
        "Przewidywana zmiana składek:",
        "Te kwoty i daty wyliczono przy otwarciu strony. Rozliczenie lub usunięcie innego przelewu może je zmienić.",
        `${EWA}: składka opłacona do 31.12.2026 → brak`,
        `Rok 2026 będzie znowu należny: 120,00${NBSP}zł.`,
        `${KUBA}: składka opłacona do 31.12.2026 → brak`,
        `Rok 2026 będzie znowu należny: 120,00${NBSP}zł.`,
        "Aplikacja nie zachowa śladu po usuniętym przelewie. Aby poprawić rozliczenie, wprowadź przelew ponownie i rozlicz go.",
      ].join(" "),
    );
  });

  it("keeps an Allocation with no change in due in the table, with no year line (E11)", () => {
    const unchanged: TransferDeletion = {
      ...DEMO,
      allocations: [DEMO.allocations[0] ?? DEMO.allocations[1]!],
      members: [
        member({
          paidThroughNow: null,
          paidThroughAfter: null,
          years: [{ year: year(2026), dueBeforeMinor: money(0), dueAfterMinor: money(0) }],
        }),
      ],
    };
    const markup = renderToStaticMarkup(<SettledDeletionPreview deletion={unchanged} />);

    expect(markup).toContain(`120,00${NBSP}zł`);
    expect(markup).not.toContain("Rok 2026 będzie");
    expect(markup).toContain(`${EWA}: składka opłacona do brak (bez zmian)`);
  });

  it("escapes a Member's label", () => {
    const markup = renderToStaticMarkup(
      <SettledDeletionPreview deletion={{ ...DEMO, members: [member({ label: "<b>Ewa</b>" })] }} />,
    );
    expect(markup).toContain("&lt;b&gt;Ewa&lt;/b&gt;");
    expect(markup).not.toContain("<b>Ewa");
  });
});

describe("DeleteTransferView, the deletion page in its two states", () => {
  it("shows a settled Transfer's details, the preview and the button naming its Allocations", () => {
    const html = renderToStaticMarkup(<DeleteTransferView deletion={DEMO} />);

    expect(html.indexOf("<dl")).toBeLessThan(html.indexOf("Ten przelew jest rozliczony."));
    expect(html).toContain("Przewidywana zmiana składek:");
    expect(html).not.toContain("Usunięty przelew zniknie z rejestru.");
    expect(html).toMatch(/<input type="hidden" name="version" value="2"\/>/);
    expect(html).toMatch(/<button[^>]*>Usuń przelew i jego przypisania<\/button>/);
  });

  it("shows an unsettled Transfer's details, the short note and „Usuń przelew” (Q3)", () => {
    const unsettled: TransferDeletion = {
      transfer: { ...DEMO.transfer, settled: false, version: 1 },
      allocations: [],
      members: [],
    };
    const html = renderToStaticMarkup(<DeleteTransferView deletion={unsettled} />);

    expect(html).toContain("<dl");
    expect(html).toContain(
      "Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.",
    );
    expect(html).not.toContain("Przewidywana zmiana składek:");
    expect(html).not.toContain("<table");
    expect(html).toMatch(/<input type="hidden" name="version" value="1"\/>/);
    expect(html).toMatch(/<button[^>]*>Usuń przelew<\/button>/);
  });
});
