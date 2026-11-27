import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  type Money,
} from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TransferForEdit } from "../queries";
import { AddTransferFormView, type AddTransferState } from "./add-transfer-form";
import { transferFormMessage } from "../messages";
import {
  CorrectionErrorLinks,
  correctionValues,
  CorrectTransferForm,
} from "./correct-transfer-form";

// The action is covered by integration tests; here only the form's markup.
vi.mock("../actions", () => ({
  correctTransferAction: vi.fn(),
  createTransferAction: vi.fn(),
  createTransferAndSettleAction: vi.fn(),
}));

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const ID = "0195f1a0-0000-7000-8000-000000000001";
const UNREADABLE = "Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.";

// Synthetic values only (engineering standards, principle 5).
const TRANSFER: TransferForEdit = {
  id: ID,
  version: 3,
  transferDate: unwrap(calendarDateFromIso("2026-11-20")),
  amountMinor: money(24_000),
  currency: unwrap(currencyFromCode("PLN")),
  sender: "Ewa Nowak",
  title: "Skladka 2026",
  settled: false,
};

/** The opening tag of the input with this id. */
function input(html: string, id: string): string {
  return new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? "";
}

describe("CorrectTransferForm", () => {
  // Server rendering is what a visitor without JavaScript receives.
  const html = renderToStaticMarkup(
    <CorrectTransferForm
      transfer={TRANSFER}
      maxDate="2026-11-24"
      currencySymbol="zł"
      links={<a href="/operator/transfers">Wróć do rejestru</a>}
    />,
  );

  it("fills #15's fields with the stored values, the amount without a symbol", () => {
    expect(input(html, "transferDate")).toMatch(/value="2026-11-20"/);
    expect(input(html, "amount")).toMatch(/value="240,00"/);
    expect(input(html, "sender")).toMatch(/value="Ewa Nowak"/);
    expect(input(html, "title")).toMatch(/value="Skladka 2026"/);
    expect(html).toMatch(/<label[^>]*for="amount"[^>]*>Kwota \(zł\)<\/label>/);
  });

  it("posts the Transfer's id and the version it showed as hidden fields", () => {
    expect(html).toMatch(new RegExp(`<input type="hidden" name="transferId" value="${ID}"/>`));
    expect(html).toMatch(/<input type="hidden" name="version" value="3"\/>/);
  });

  it("offers „Zapisz poprawkę” only, and the links after it", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Zapisz poprawkę<\/button>/);
    expect(html).not.toContain("Zapisz i rozlicz");
    expect(html).not.toContain("Zapisz przelew");
    expect(html.indexOf("Zapisz poprawkę")).toBeLessThan(html.indexOf("Wróć do rejestru"));
  });

  it("caps the date picker at today", () => {
    expect(input(html, "transferDate")).toMatch(/max="2026-11-24"/);
  });
});

describe("the correction view in its states", () => {
  function render(state: AddTransferState, pending = false) {
    return renderToStaticMarkup(
      <AddTransferFormView
        action={() => {}}
        state={state}
        pending={pending}
        values={correctionValues(TRANSFER)}
        onValueChange={() => {}}
        maxDate="2026-11-24"
        currencySymbol="zł"
        hiddenFields={{ transferId: ID, version: "3" }}
        submitLabel="Zapisz poprawkę"
        pendingLabel="Zapisywanie…"
        messageOf={transferFormMessage}
        errorId="correct-transfer-error"
      />,
    );
  }

  it("shows „Zapisywanie…” on a disabled button while saving", () => {
    expect(render(null, true)).toMatch(/<button[^>]*disabled=""[^>]*>Zapisywanie…<\/button>/);
  });

  it("shows #15's field messages next to the fields and keeps the typed values", () => {
    const html = render({
      ok: false,
      formErrors: [],
      fieldErrors: { amount: ["Kwota musi być większa od zera."] },
    });

    expect(html).toContain("Kwota musi być większa od zera.");
    expect(input(html, "amount")).toMatch(/aria-invalid="true"/);
    expect(input(html, "amount")).toMatch(/aria-describedby="amount-error"/);
    expect(html).not.toContain(UNREADABLE);
  });

  it("shows one form-level message for broken hidden fields, under no field", () => {
    const html = render({
      ok: false,
      formErrors: [],
      fieldErrors: { transferId: [UNREADABLE], version: [UNREADABLE] },
    });

    expect(html.split(UNREADABLE)).toHaveLength(2);
    expect(html).toMatch(new RegExp(`data-slot="form-error"[^>]*><p[^>]*>${UNREADABLE}</p>`));
    expect(html).not.toContain('aria-invalid="true"');
  });
});

describe("transferFormMessage", () => {
  it.each([
    ["transfer.not_found", "Nie ma takiego przelewu w rejestrze."],
    [
      "transfer.settled",
      "Ten przelew został w międzyczasie rozliczony. Rozliczonego przelewu nie można poprawić, można go tylko usunąć.",
    ],
    ["transfer.stale", "Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie."],
    [
      "transfer.correct_failed",
      "Nie udało się zapisać poprawki. Sprawdź w rejestrze, czy przelew się zmienił, zanim spróbujesz ponownie.",
    ],
    ["auth.unauthenticated", "Sesja wygasła. Zaloguj się ponownie."],
  ] as const)("shows %s as its message", (error, message) => {
    expect(transferFormMessage({ ok: false, error })).toBe(message);
  });

  it("shows nothing for field errors of the editable fields alone, or no result", () => {
    expect(transferFormMessage(null)).toBeNull();
    expect(
      transferFormMessage({ ok: false, formErrors: [], fieldErrors: { title: ["x"] } }),
    ).toBeNull();
  });

  it("shows the unreadable-form message once for a missing or malformed hidden field", () => {
    expect(
      transferFormMessage({ ok: false, formErrors: [], fieldErrors: { version: [UNREADABLE] } }),
    ).toBe(UNREADABLE);
  });
});

describe("CorrectionErrorLinks", () => {
  const links = (code: string | null) =>
    renderToStaticMarkup(<CorrectionErrorLinks code={code} transferId={ID} />);

  it("links back to the register for a missing Transfer", () => {
    expect(links("transfer.not_found")).toMatch(
      /<a[^>]*href="\/operator\/transfers"[^>]*>Wróć do rejestru<\/a>/,
    );
  });

  it("links to the deletion page for a Transfer settled meanwhile", () => {
    expect(links("transfer.settled")).toMatch(
      new RegExp(`<a[^>]*href="/operator/transfers/${ID}/delete"[^>]*>Usuń przelew</a>`),
    );
  });

  it("adds nothing for other codes", () => {
    expect(links("transfer.stale")).toBe("");
    expect(links(null)).toBe("");
  });
});
