import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SettleTransfer } from "../queries";
import {
  ARRIVAL_NOTICE,
  SettleArrivalNotice,
  SettledTransferView,
  SettleTransferDetails,
} from "./settle-page-parts";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const NBSP = " ";
/** A padded membership number, built so the design-token test does not read it as a colour. */
const no = (membershipNumber: number) => `#${String(membershipNumber).padStart(4, "0")}`;

// Synthetic values only (engineering standards, principle 5).
const transfer: SettleTransfer = {
  id: "0195f1a0-0000-7000-8000-000000000001",
  version: 2,
  transferDate: unwrap(calendarDateFromIso("2026-11-20")),
  amountMinor: money(24_000),
  currency: unwrap(currencyFromCode("PLN")),
  sender: "Ewa <b>Nowak</b>",
  title: "Składka 2026 Ewa i Kuba",
};

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    // ASCII whitespace only: amounts keep their no-break spaces.
    .replace(/[ \t\r\n]+/g, " ")
    .trim();

describe("SettleTransferDetails (Q6)", () => {
  it("shows the date, amount, Sender and title, escaped", () => {
    const html = renderToStaticMarkup(<SettleTransferDetails transfer={transfer} />);

    expect(text(html)).toBe(
      `Data 20.11.2026 Kwota 240,00${NBSP}zł Nadawca Ewa &lt;b&gt;Nowak&lt;/b&gt; Tytuł Składka 2026 Ewa i Kuba`,
    );
    expect(html).toMatch(/^<dl/);
  });
});

describe("SettleArrivalNotice (P11)", () => {
  it("announces that the Transfer is saved unsettled", () => {
    expect(renderToStaticMarkup(<SettleArrivalNotice />)).toMatch(
      new RegExp(`<p role="status"[^>]*>${ARRIVAL_NOTICE}</p>`),
    );
    expect(ARRIVAL_NOTICE).toBe(
      "Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.",
    );
  });
});

describe("SettledTransferView (Q8, P14)", () => {
  const html = renderToStaticMarkup(
    <SettledTransferView
      transfer={transfer}
      allocations={[
        { memberLabel: `Nowak Ewa (${no(1)})`, duesYear: 2026, amountMinor: money(12_000) },
        { memberLabel: `Wiśniewski Kuba (${no(2)})`, duesYear: 2026, amountMinor: money(12_000) },
      ]}
    />,
  );

  it("says the Transfer is settled and lists its Allocations, read only", () => {
    expect(html).toMatch(/<p role="status"[^>]*>Ten przelew jest już rozliczony\.<\/p>/);
    expect(html).toMatch(/<th[^>]*>Członek<\/th><th[^>]*>Rok<\/th><th[^>]*>Kwota<\/th>/);
    const rows = [...html.matchAll(/<tr class="border-t">(.*?)<\/tr>/g)].map((match) =>
      text(match[1] ?? ""),
    );
    expect(rows).toEqual([
      `Nowak Ewa (${no(1)}) 2026 120,00${NBSP}zł`,
      `Wiśniewski Kuba (${no(2)}) 2026 120,00${NBSP}zł`,
    ]);
  });

  it("offers no form, only the way back to the register", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
  });
});
