import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MemberDetailsList } from "./member-details-list";

// Synthetic values only (engineering standards, principle 5).
const details = { email: "ewa@demo.example", firstName: "Ewa", lastName: "Próbna" };

function render(values = details): string {
  return renderToStaticMarkup(<MemberDetailsList details={values} />);
}

describe("MemberDetailsList", () => {
  it("shows E-mail, Imię and Nazwisko with their values, in that order (AC1)", () => {
    const html = render();
    const pairs = [...html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g)].map(
      (match) => [match[1], match[2]],
    );

    expect(pairs).toEqual([
      ["E-mail", "ewa@demo.example"],
      ["Imię", "Ewa"],
      ["Nazwisko", "Próbna"],
    ]);
  });

  it("has no edit controls (AC2)", () => {
    const html = render();

    expect(html).not.toMatch(/<(form|input|textarea|select|button)\b/i);
    expect(html).not.toMatch(/contenteditable/i);
  });

  it("shows long and Polish values in full, escaped (E8)", () => {
    const longEmail = `${"a".repeat(107)}@demo.example`;
    expect(longEmail).toHaveLength(120);
    const html = render({
      email: longEmail,
      firstName: "Łucja",
      lastName: "Źdźbło-Wąsowska <b>&",
    });

    expect(html).toContain(`>${longEmail}</dd>`);
    expect(html).toContain(">Łucja</dd>");
    expect(html).toContain(">Źdźbło-Wąsowska &lt;b&gt;&amp;</dd>");
    expect(html).not.toContain("<b>");
  });
});
