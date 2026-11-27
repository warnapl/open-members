import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TransferForEdit } from "../queries";
import { EditTransferLinks, SettledTransferEditView } from "./edit-transfer-parts";
import { TransferDetails } from "./transfer-details";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";

// Synthetic values only (engineering standards, principle 5).
const SETTLED: TransferForEdit = {
  id: "0195f1a0-0000-7000-8000-000000000001",
  version: 2,
  transferDate: unwrap(calendarDateFromIso("2026-11-20")),
  amountMinor: money(24_000),
  currency: unwrap(currencyFromCode("PLN")),
  sender: "Ewa <b>Nowak</b>",
  title: "Składka 2026 Ewa i Kuba",
  settled: true,
};

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();

describe("TransferDetails", () => {
  it("lists the date, amount, Sender and title, escaped", () => {
    const html = renderToStaticMarkup(<TransferDetails transfer={SETTLED} />);

    expect(text(html)).toBe(
      `Data 20.11.2026 Kwota 240,00${NBSP}zł Nadawca Ewa &lt;b&gt;Nowak&lt;/b&gt; Tytuł Składka 2026 Ewa i Kuba`,
    );
    expect(html).toMatch(/^<dl/);
  });
});

describe("SettledTransferEditView (Delta › Edit URL of a settled Transfer)", () => {
  const html = renderToStaticMarkup(<SettledTransferEditView transfer={SETTLED} />);

  it("explains that a settled Transfer cannot be corrected, and has no form", () => {
    expect(html).toContain(
      "Rozliczonego przelewu nie można edytować. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.",
    );
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
  });

  it("shows the Transfer's details, a link to its deletion and one back to the register", () => {
    expect(html).toContain("<dl");
    expect(html).toMatch(
      new RegExp(`<a[^>]*href="/backoffice/transfers/${SETTLED.id}/delete"[^>]*>Usuń przelew</a>`),
    );
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
  });
});

describe("EditTransferLinks", () => {
  it("offers „Usuń przelew” before „Wróć do rejestru”", () => {
    const html = renderToStaticMarkup(<EditTransferLinks transferId={SETTLED.id} />);

    expect(
      [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[2], m[1]]),
    ).toEqual([
      ["Usuń przelew", `/backoffice/transfers/${SETTLED.id}/delete`],
      ["Wróć do rejestru", "/backoffice/transfers"],
    ]);
  });
});
