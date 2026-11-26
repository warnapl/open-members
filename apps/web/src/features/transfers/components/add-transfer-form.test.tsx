import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AddTransferForm,
  AddTransferFormView,
  formMessage,
  type AddTransferState,
  type AddTransferValues,
} from "./add-transfer-form";

// The action is covered by integration tests; here only the form's markup.
vi.mock("../actions", () => ({
  createTransferAction: vi.fn(),
  createTransferAndSettleAction: vi.fn(),
}));

const EMPTY: AddTransferValues = { transferDate: "", amount: "", sender: "", title: "" };

function render(state: AddTransferState, values: AddTransferValues = EMPTY, pending = false) {
  return renderToStaticMarkup(
    <AddTransferFormView
      action={() => {}}
      settleAction={() => {}}
      state={state}
      pending={pending}
      values={values}
      onValueChange={() => {}}
      maxDate="2026-11-24"
      currencySymbol="zł"
    />,
  );
}

/** The opening tag of the input with this id. */
function input(html: string, id: string): string {
  return new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? "";
}

describe("AddTransferForm", () => {
  // Server rendering is what a visitor without JavaScript receives.
  const html = renderToStaticMarkup(<AddTransferForm maxDate="2026-11-24" currencySymbol="zł" />);

  it("offers the four labelled fields in order and the save button", () => {
    const labels = [...html.matchAll(/<label[^>]*for="([^"]+)"[^>]*>([^<]*)<\/label>/g)].map(
      (match) => [match[1], match[2]],
    );
    expect(labels).toEqual([
      ["transferDate", "Data przelewu"],
      ["amount", "Kwota (zł)"],
      ["sender", "Nadawca"],
      ["title", "Tytuł"],
    ]);
    expect(html).toMatch(/<form[^>]*novalidate/i);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Zapisz przelew<\/button>/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Zapisz i rozlicz<\/button>/);
  });

  it("uses a date picker capped at today, and a decimal keyboard for the amount", () => {
    expect(input(html, "transferDate")).toMatch(/type="date"/);
    expect(input(html, "transferDate")).toMatch(/max="2026-11-24"/);
    expect(input(html, "amount")).toMatch(/inputMode="decimal"/i);
  });

  it("leaves length checks to the server: no maxLength on the Sender or the title", () => {
    expect(input(html, "sender")).not.toMatch(/maxlength/i);
    expect(input(html, "title")).not.toMatch(/maxlength/i);
  });

  it("shows the hints under the Sender and the title", () => {
    expect(html).toContain("Imię i nazwisko lub nazwa nadawcy, najwyżej 140 znaków.");
    expect(html).toContain("Najwyżej 140 znaków.");
    expect(input(html, "sender")).toMatch(/aria-describedby="sender-hint"/);
  });

  it("keeps an empty live region for form errors and shows no field error", () => {
    expect(html).toContain('<div aria-live="polite" aria-atomic="true" data-slot="form-error"');
    expect(html).not.toContain('role="alert"');
  });
});

describe("AddTransferFormView", () => {
  it("shows field errors under their fields, with aria-invalid and aria-describedby", () => {
    const html = render(
      {
        ok: false,
        formErrors: [],
        fieldErrors: { amount: ["Podaj kwotę."], title: ["Podaj tytuł przelewu."] },
      },
      { ...EMPTY, sender: "Ewa Nowak" },
    );

    expect(input(html, "amount")).toMatch(/aria-invalid="true"/);
    expect(input(html, "amount")).toMatch(/aria-describedby="amount-error"/);
    expect(html).toMatch(/<div role="alert"[^>]*id="amount-error"[^>]*>Podaj kwotę\.<\/div>/);
    expect(input(html, "title")).toMatch(/aria-describedby="title-hint title-error"/);
    expect(html).toMatch(/id="title-error"[^>]*>Podaj tytuł przelewu\.<\/div>/);
    expect(input(html, "sender")).not.toMatch(/ aria-invalid="/);
  });

  it("keeps the typed values", () => {
    const html = render(
      { ok: false, formErrors: [], fieldErrors: { amount: ["Podaj kwotę."] } },
      { transferDate: "2026-11-20", amount: "abc", sender: "Ewa Nowak", title: "Składka" },
    );

    expect(input(html, "transferDate")).toMatch(/value="2026-11-20"/);
    expect(input(html, "amount")).toMatch(/value="abc"/);
    expect(input(html, "sender")).toMatch(/value="Ewa Nowak"/);
    expect(input(html, "title")).toMatch(/value="Składka"/);
  });

  it("joins formErrors into the FormError", () => {
    const html = render({ ok: false, formErrors: ["Pierwszy.", "Drugi."], fieldErrors: {} });

    expect(html).toMatch(/data-slot="form-error"[^>]*><p[^>]*>Pierwszy\. Drugi\.<\/p>/);
  });

  it("shows the session message with a separate sign-in link", () => {
    const html = render({ ok: false, error: "auth.unauthenticated" });

    expect(html).toContain("Sesja wygasła. Zaloguj się ponownie.");
    expect(html).toMatch(/<a[^>]*href="\/sign-in"[^>]*>Zaloguj się<\/a>/);
  });

  it.each([
    ["auth.forbidden", "Nie masz uprawnień do tej operacji."],
    ["action.invalid_call", "Nie udało się wysłać formularza. Odśwież stronę i spróbuj ponownie."],
    [
      "transfer.save_failed",
      "Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.",
    ],
    ["something.else", "Nie udało się wykonać operacji. Spróbuj ponownie."],
  ] as const)("shows %s in the FormError, with no sign-in link", (error, message) => {
    const html = render({ ok: false, error });

    expect(html).toContain(message);
    expect(html).not.toContain('href="/sign-in"');
  });

  it("disables both buttons while either save is pending (P15)", () => {
    const html = render(null, EMPTY, true);

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Zapisz przelew/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Zapisz i rozlicz/);
    expect(render(null, EMPTY, false)).not.toMatch(/<button[^>]*disabled=""/);
  });

  it("offers „Zapisz i rozlicz” after „Zapisz przelew”, as a second submit button", () => {
    const html = render(null);
    const buttons = [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((match) => match[1]);

    expect(buttons).toEqual(["Zapisz przelew", "Zapisz i rozlicz"]);
  });
});

describe("formMessage", () => {
  it("is null before a submission and for field errors only", () => {
    expect(formMessage(null)).toBeNull();
    expect(formMessage({ ok: false, formErrors: [], fieldErrors: { amount: ["x"] } })).toBeNull();
  });
});
