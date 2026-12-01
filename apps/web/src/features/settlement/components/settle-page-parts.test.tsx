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
  SettledPreviousNotice,
  SettledTransferView,
  SettleQueueDone,
  SettleQueuePane,
  SettleQueueProgress,
  SettleTransferDetails,
} from "./settle-page-parts";
import { SettleHeading } from "./settle-heading";
import type { SettleQueueItem } from "../queries";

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
      cursor={`2026-11-20~1~${transfer.id}`}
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

  it("offers no form, only „Przejdź do następnego” after it and the way back (#87)", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/settle\?after=2026-11-20~1~0195f1a0-0000-7000-8000-000000000001"[^>]*>Przejdź do następnego<\/a>/,
    );
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
    expect(html.indexOf("Przejdź do następnego")).toBeLessThan(html.indexOf("Wróć do rejestru"));
  });
});

describe("SettledPreviousNotice (#87)", () => {
  it("says the previous Transfer was settled, with fixed text", () => {
    expect(renderToStaticMarkup(<SettledPreviousNotice />)).toMatch(
      /<p role="status"[^>]*>Poprzedni przelew został rozliczony\.<\/p>/,
    );
  });
});

describe("SettleQueueDone (#87)", () => {
  it("All done: says every Transfer is settled and leads back to „Zaplecze”", () => {
    const html = renderToStaticMarkup(<SettleQueueDone unsettled={0} />);

    expect(text(html)).toBe("Wszystkie przelewy są rozliczone. Wróć do Zaplecza");
    expect(html).toMatch(/<a[^>]*href="\/backoffice"[^>]*>Wróć do Zaplecza<\/a>/);
  });

  it("Skipped ones remain: counts them and starts again from the oldest", () => {
    const html = renderToStaticMarkup(<SettleQueueDone unsettled={1} />);

    expect(text(html)).toBe(
      "Do końca listy nie ma już przelewów do rozliczenia. Nierozliczone wcześniej: 1 . Zacznij od najstarszego Wróć do rejestru",
    );
    expect(html).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/settle"[^>]*>Zacznij od najstarszego<\/a>/,
    );
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Wróć do rejestru<\/a>/);
  });
});

function queued(index: number, date = `2026-11-2${index}`): SettleQueueItem {
  return {
    id: `0195f1a0-0000-7000-8000-00000000010${index}`,
    transferDate: unwrap(calendarDateFromIso(date)),
    amountMinor: money(12_000),
    currency: unwrap(currencyFromCode("PLN")),
    sender: `Nadawca ${index}`,
    title: `Składka ${index} z bardzo długim tytułem, który się nie mieści`,
  };
}

describe("SettleQueueProgress (#87)", () => {
  it("Next: shows „Przelew 1 z 2 nierozliczonych” and nothing earlier", () => {
    const html = renderToStaticMarkup(
      <SettleQueueProgress queue={{ unsettledTotal: 2, earlier: 0, previous: [], upcoming: [] }} />,
    );

    expect(text(html)).toBe("Przelew 1 z 2 nierozliczonych");
  });

  it("Skip: counts the Transfers earlier in order and starts again from the oldest", () => {
    const html = renderToStaticMarkup(
      <SettleQueueProgress queue={{ unsettledTotal: 3, earlier: 1, previous: [], upcoming: [] }} />,
    );

    expect(text(html)).toBe(
      "Przelew 2 z 3 nierozliczonych Wcześniej na liście: 1 · Zacznij od najstarszego",
    );
    expect(html).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/settle"[^>]*>Zacznij od najstarszego<\/a>/,
    );
  });
});

describe("SettleQueuePane (#87, Q6)", () => {
  it("lists every unsettled Transfer in order as links, the open one highlighted, from lg only", () => {
    const html = renderToStaticMarkup(
      <SettleQueuePane
        transfer={transfer}
        queue={{
          unsettledTotal: 4,
          earlier: 1,
          previous: [queued(9, "2026-11-19")],
          upcoming: [queued(1), queued(2)],
        }}
      />,
    );

    expect(html).toMatch(/^<nav aria-labelledby="queue-title" class="[^"]*max-lg:hidden/);
    // The pane stays in view and its list scrolls.
    expect(html).toMatch(/^<nav[^>]*class="[^"]*lg:sticky/);
    expect(html).toContain(
      '<h2 id="queue-title" class="border-b px-4 py-3 font-semibold">Do rozliczenia</h2>',
    );
    const items = [...html.matchAll(/<li([^>]*)>(.*?)<\/li>/g)];
    expect(items.map((match) => text(match[2] ?? ""))).toEqual([
      `19.11.2026 120,00${NBSP}zł Nadawca 9 Składka 9 z bardzo długim tytułem, który się nie mieści`,
      `20.11.2026 240,00${NBSP}zł Ewa &lt;b&gt;Nowak&lt;/b&gt; Składka 2026 Ewa i Kuba`,
      `21.11.2026 120,00${NBSP}zł Nadawca 1 Składka 1 z bardzo długim tytułem, który się nie mieści`,
      `22.11.2026 120,00${NBSP}zł Nadawca 2 Składka 2 z bardzo długim tytułem, który się nie mieści`,
    ]);
    // The Transfer the Operator left stays in the list and opens again.
    expect(items[0]?.[2]).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/0195f1a0-0000-7000-8000-000000000109\/settle"/,
    );
    expect(items[1]?.[1]).toContain('aria-current="page"');
    expect(items[1]?.[2]).not.toContain("<a");
    expect(items[2]?.[2]).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/0195f1a0-0000-7000-8000-000000000101\/settle"/,
    );
    // The full title stays available where it is truncated.
    expect(html).toContain('title="Składka 1 z bardzo długim tytułem, który się nie mieści"');
    expect(html).not.toContain("To ostatni przelew na liście.");
    expect(html).not.toContain("jeszcze:");
  });

  it("says when the open Transfer is the last one", () => {
    const html = renderToStaticMarkup(
      <SettleQueuePane
        transfer={transfer}
        queue={{ unsettledTotal: 2, earlier: 1, previous: [queued(9, "2026-11-19")], upcoming: [] }}
      />,
    );

    expect(text(html)).toContain("To ostatni przelew na liście.");
  });

  it("counts the Transfers past the listed ones on each side of a very long queue", () => {
    const html = renderToStaticMarkup(
      <SettleQueuePane
        transfer={transfer}
        queue={{
          unsettledTotal: 250,
          earlier: 120,
          previous: [queued(9, "2026-11-19")],
          upcoming: [queued(1), queued(2)],
        }}
      />,
    );

    expect(text(html)).toMatch(/^Do rozliczenia Wcześniej jeszcze: 119 19\.11\.2026/);
    expect(text(html)).toMatch(/ Dalej jeszcze: 127$/);
  });
});

describe("SettleHeading (#87)", () => {
  it("is a heading that can take focus but is not in the tab order", () => {
    expect(renderToStaticMarkup(<SettleHeading>Rozlicz przelew</SettleHeading>)).toMatch(
      /^<h1 tabindex="-1"[^>]*>Rozlicz przelew<\/h1>$/,
    );
  });
});
