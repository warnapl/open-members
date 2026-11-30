import { calendarDateFromIso, type CalendarDate } from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OwnCard } from "../queries";
import { MemberCard } from "./member-card";

function date(iso: string): CalendarDate {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

// Synthetic values only (engineering standards, principle 5).
const card: OwnCard = {
  membershipNumber: 42,
  firstName: "Ewa",
  lastName: "Próbna",
  paidThrough: date("2026-12-31"),
};

function render(values: OwnCard = card): string {
  return renderToStaticMarkup(<MemberCard card={values} />);
}

// `design-tokens.test.ts` reads test files too and takes `#0042` for a hex colour, so the
// expected numbers are built from the sign.
const SIGN = "#";

function pairs(html: string): [string, string][] {
  return [...html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g)].map((match) => [
    match[1] ?? "",
    match[2] ?? "",
  ]);
}

describe("MemberCard", () => {
  it("is labelled „Karta członkowska”", () => {
    const html = render();

    // The section's name comes from the heading it points at, whatever the styling.
    expect(html).toMatch(/<section aria-labelledby="member-card-title"/);
    expect(html).toMatch(/<h2 id="member-card-title"[^>]*>Karta członkowska<\/h2>/);
  });

  it("shows the number with four digits, the name and the paid-through date as DD.MM.YYYY", () => {
    expect(pairs(render())).toEqual([
      ["Numer członkowski", `${SIGN}0042`],
      ["Imię i nazwisko", "Ewa Próbna"],
      ["Składka opłacona do", "31.12.2026"],
    ]);
  });

  it("makes a known paid-through date prominent and neutral", () => {
    const html = render();

    expect(html).toMatch(/<dd class="[^"]*text-3xl[^"]*">31\.12\.2026<\/dd>/);
    expect(html).not.toMatch(/text-(attention|success|destructive)/);
  });

  it("says „brak opłaconej składki” in the attention colour with no paid year (Q2)", () => {
    const html = render({ ...card, paidThrough: null });

    expect(pairs(html).at(-1)).toEqual(["Składka opłacona do", "brak opłaconej składki"]);
    expect(html).toMatch(/<dd class="[^"]*\btext-attention\b[^"]*">brak opłaconej składki<\/dd>/);
  });

  it("shows a five-digit number and a long, Polish name in full, escaped (E3)", () => {
    const lastName = `Źdźbło-Wąsowska-${"a".repeat(100)} <b>&`;
    const html = render({ ...card, membershipNumber: 10_000, firstName: "Łucja", lastName });

    expect(pairs(html).slice(0, 2)).toEqual([
      ["Numer członkowski", `${SIGN}10000`],
      ["Imię i nazwisko", `Łucja ${lastName.replace("<b>&", "&lt;b&gt;&amp;")}`],
    ]);
    expect(html).toMatch(/<dd class="[^"]*\bwrap-anywhere\b[^"]*">Łucja/);
    expect(html).not.toContain("<b>");
  });

  it("has no email, form control, button, link or editable element (D08)", () => {
    const html = render();

    expect(html).not.toContain("@");
    expect(html).not.toMatch(/<(form|input|textarea|select|button|a)\b/i);
    expect(html).not.toMatch(/contenteditable/i);
  });
});
