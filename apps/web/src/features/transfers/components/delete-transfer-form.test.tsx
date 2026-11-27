import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  DeleteTransferForm,
  DeleteTransferFormView,
  type DeleteTransferState,
} from "./delete-transfer-form";

// The action is covered by integration tests; here only the form's markup.
vi.mock("../actions", () => ({ deleteTransferAction: vi.fn() }));

const ID = "0195f1a0-0000-7000-8000-000000000001";
const UNREADABLE = "Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.";

function render(state: DeleteTransferState, { pending = false, settled = false } = {}) {
  return renderToStaticMarkup(
    <DeleteTransferFormView
      action={() => {}}
      state={state}
      pending={pending}
      transferId={ID}
      version={4}
      settled={settled}
    />,
  );
}

describe("DeleteTransferForm", () => {
  // Server rendering is what a visitor without JavaScript receives.
  const html = renderToStaticMarkup(
    <DeleteTransferForm transferId={ID} version={4} settled={false} />,
  );

  it("posts the Transfer's id and the version the page showed", () => {
    expect(html).toMatch(new RegExp(`<input type="hidden" name="transferId" value="${ID}"/>`));
    expect(html).toMatch(/<input type="hidden" name="version" value="4"\/>/);
  });

  it("offers a destructive „Usuń przelew” and „Anuluj” back to the register", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Usuń przelew<\/button>/);
    expect(html).toMatch(/<button[^>]*class="[^"]*text-destructive[^"]*"/);
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Anuluj<\/a>/);
  });

  it("keeps an empty live region for errors", () => {
    expect(html).toContain('<div aria-live="polite" aria-atomic="true" data-slot="form-error"');
  });
});

describe("DeleteTransferFormView", () => {
  it("names the Allocations on a settled Transfer's button", () => {
    expect(render(null, { settled: true })).toMatch(
      /<button[^>]*>Usuń przelew i jego przypisania<\/button>/,
    );
  });

  it("shows „Usuwanie…” on a disabled button while deleting (E5)", () => {
    expect(render(null, { pending: true })).toMatch(
      /<button[^>]*disabled=""[^>]*>Usuwanie…<\/button>/,
    );
  });

  it.each([
    ["transfer.stale", "Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie."],
    [
      "transfer.delete_failed",
      "Nie udało się usunąć przelewu. Sprawdź w rejestrze, czy nadal tam jest, zanim spróbujesz ponownie.",
    ],
    ["transfer.not_found", "Nie ma takiego przelewu w rejestrze."],
  ] as const)("shows %s in the form error", (error, message) => {
    expect(render({ ok: false, error })).toMatch(
      new RegExp(`data-slot="form-error"[^>]*><p[^>]*>${message.replace(/[.]/g, "\\.")}</p>`),
    );
  });

  it("links back to the register for a missing Transfer", () => {
    const html = render({ ok: false, error: "transfer.not_found" });
    expect(html.match(/href="\/backoffice\/transfers"/g)).toHaveLength(2);
  });

  it("offers „Zaloguj się” for an ended session", () => {
    expect(render({ ok: false, error: "auth.unauthenticated" })).toMatch(
      /<a[^>]*href="\/sign-in"[^>]*>Zaloguj się<\/a>/,
    );
  });

  it("shows one form-level message for broken hidden fields", () => {
    const html = render({
      ok: false,
      formErrors: [],
      fieldErrors: { transferId: [UNREADABLE], version: [UNREADABLE] },
    });
    expect(html.split(UNREADABLE)).toHaveLength(2);
  });
});
