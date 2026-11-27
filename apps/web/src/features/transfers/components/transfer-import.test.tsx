import { currencyFromCode, type CalendarDate, type Money } from "@open-members/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ImportPreview, ImportPreviewRow } from "../import/preview";
import {
  ImportFileFormView,
  ImportPreviewView,
  TransferImport,
  type ImportPreviewViewProps,
  type PreviewState,
} from "./transfer-import";

// The actions are covered by integration tests; here only the markup.
vi.mock("../import/actions", () => ({
  previewTransferImportAction: vi.fn(),
  importTransfersAction: vi.fn(),
}));

const currency = currencyFromCode("PLN");
if (!currency.ok) throw new Error(currency.error);
const PLN = currency.value;

// Synthetic values only (engineering standards, principle 5).
function row(line: number, amountMinor: number, possibleDuplicate = false): ImportPreviewRow {
  return {
    line,
    transferDate: "2026-11-20" as CalendarDate,
    amountMinor: amountMinor as Money,
    sender: `NADAWCA ${line}`,
    title: `Składka ${line}`,
    possibleDuplicate,
  };
}

const preview: ImportPreview = {
  operationCount: 12,
  currency: PLN,
  rows: [row(5, 12_000, true), row(6, 24_000), row(7, 5_000)],
  leftOut: { outgoing: 2, other_currency: 1, no_title: 1 },
};

function renderPreview(props: Partial<ImportPreviewViewProps> = {}) {
  return renderToStaticMarkup(
    <ImportPreviewView
      preview={preview}
      fileName="wyciag-listopad.csv"
      selected={new Set()}
      onToggleAll={() => {}}
      onToggleRow={() => {}}
      action={() => {}}
      state={null}
      pending={false}
      onChooseAnother={() => {}}
      {...props}
    />,
  );
}

function renderFileForm(state: PreviewState, pending = false, clientError: string | null = null) {
  return renderToStaticMarkup(
    <ImportFileFormView
      action={() => {}}
      state={state}
      pending={pending}
      clientError={clientError}
    />,
  );
}

/** The opening tag of the element with this id. */
function tag(html: string, id: string): string {
  return new RegExp(`<[a-z]+[^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? "";
}

describe("TransferImport, step 1", () => {
  const html = renderToStaticMarkup(<TransferImport />);

  it("says what is read and kept, and offers the file field and its buttons", () => {
    expect(html).toContain(
      "Import odczytuje kolumny: Data księgowania, Kwota, Waluta, Dane kontrahenta i Tytuł operacji.",
    );
    expect(html).toContain("zapisujemy tylko nazwę nadawcy, nigdy adres.");
    expect(html).toContain("Zaimportowane przelewy będą nierozliczone. Rozliczysz je w rejestrze.");
    expect(html).toMatch(/<label[^>]*for="import-file"[^>]*>Plik CSV z banku<\/label>/);
    expect(tag(html, "import-file")).toMatch(/type="file"/);
    expect(tag(html, "import-file")).toMatch(/accept="\.csv,text\/csv"/);
    expect(tag(html, "import-file")).toMatch(/name="file"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Wczytaj plik<\/button>/);
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Anuluj<\/a>/);
  });

  it("shows the server's file message under the field, linked to it", () => {
    const message = "Plik nie zawiera żadnych operacji.";
    const refused = renderFileForm({ ok: false, formErrors: [], fieldErrors: { file: [message] } });

    expect(tag(refused, "import-file")).toMatch(/aria-invalid="true"/);
    expect(tag(refused, "import-file")).toMatch(/aria-describedby="import-file-error"/);
    expect(refused).toContain(message);
  });

  it("shows the client's size message the same way", () => {
    const refused = renderFileForm(null, false, "Plik jest za duży.");

    expect(tag(refused, "import-file")).toMatch(/aria-invalid="true"/);
    expect(refused).toContain("Plik jest za duży.");
  });

  it("disables the button while the file is read", () => {
    expect(renderFileForm(null, true)).toMatch(
      /<button[^>]*disabled=""[^>]*>Wczytywanie pliku…<\/button>/,
    );
  });

  it("shows a refusal with the sign-in link", () => {
    const html = renderFileForm({ ok: false, error: "auth.unauthenticated" });

    expect(html).toContain("Sesja wygasła. Zaloguj się ponownie.");
    expect(html).toMatch(/<a[^>]*href="\/sign-in"[^>]*>Zaloguj się<\/a>/);
  });
});

describe("the preview (AC1, AC3, AC5, AC6)", () => {
  it("shows the counts, the left-out summary and the file name", () => {
    const html = renderPreview();

    expect(html).toContain("wyciag-listopad.csv");
    expect(html).toContain("Operacji w pliku: 12. Do wyboru: 3.");
    expect(html).toContain(
      "Pominięto 4 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; " +
        "przelewy wychodzące lub zerowe: 2; bez tytułu: 1).",
    );
  });

  it("lists the rows with date, amount, Sender and title, none ticked", () => {
    const html = renderPreview();

    expect(html).toContain("20.11.2026");
    expect(html).toMatch(/240,00\s*zł/);
    expect(html).toContain("NADAWCA 6");
    expect(html).toContain("Składka 6");
    for (const line of [5, 6, 7]) {
      expect(tag(html, `import-row-${line}`)).not.toMatch(/checked/);
      expect(html).toContain(`Importuj operację z wiersza ${line}`);
    }
    expect(html).toContain('data-selection="none"');
    expect(html).toContain("Zaznacz wszystkie (3)");
    expect(html).toMatch(/<p role="status"[^>]*>Zaznaczono: 0 z 3 \(0,00\s*zł\)\.<\/p>/);
    expect(html).toContain("Importuj zaznaczone (0)");
  });

  it("marks a possible duplicate in text, linked to its checkbox (D28)", () => {
    const html = renderPreview();

    expect(tag(html, "import-row-5")).toMatch(/aria-describedby="import-row-5-hint"/);
    expect(tag(html, "import-row-5-hint")).toBeTruthy();
    expect(html).toContain("Możliwy duplikat: taki przelew jest już w rejestrze.");
    expect(tag(html, "import-row-6")).not.toMatch(/aria-describedby/);
  });

  it("shows a partial selection, its total and the rows it will send", () => {
    const html = renderPreview({ selected: new Set([5, 7]) });

    expect(html).toContain('data-selection="some"');
    expect(tag(html, "import-row-5")).toMatch(/checked/);
    expect(tag(html, "import-row-6")).not.toMatch(/checked/);
    expect(html).toMatch(/Zaznaczono: 2 z 3 \(170,00\s*zł\)\./);
    expect(html).toContain("Importuj zaznaczone (2)");
    const rows = /<input type="hidden" name="rows" value="([^"]*)"/.exec(html)?.[1] ?? "";
    const sent = JSON.parse(rows.replaceAll("&quot;", '"')) as { sender: string }[];
    expect(sent.map((item) => item.sender)).toEqual(["NADAWCA 5", "NADAWCA 7"]);
  });

  it("puts „Zaznacz wszystkie” in the checkbox column's header, named with the count", () => {
    const html = renderPreview();

    const firstHeader = /<thead[^>]*><tr><th[^>]*>(.*?)<\/th>/s.exec(html)?.[1] ?? "";
    expect(firstHeader).toMatch(/<input type="checkbox"[^>]*data-selection="none"/);
    expect(firstHeader).toContain('<span class="sr-only">Zaznacz wszystkie (3)</span>');
    expect(html.match(/data-selection=/g)).toHaveLength(1);
  });

  it("checks „Zaznacz wszystkie” when every row is ticked", () => {
    const html = renderPreview({ selected: new Set([5, 6, 7]) });

    const selectAll = /<input [^>]*data-selection="all"[^>]*>/.exec(html)?.[0] ?? "";
    expect(selectAll).toMatch(/checked=""/);
  });

  it("shows the empty-selection message", () => {
    expect(
      renderPreview({ emptyMessage: "Zaznacz co najmniej jeden przelew do importu." }),
    ).toContain("Zaznacz co najmniej jeden przelew do importu.");
  });

  it("shows a refused import above the buttons and keeps the ticks", () => {
    const html = renderPreview({
      selected: new Set([6]),
      state: { ok: false, error: "transfer_import.save_failed" },
    });

    expect(html).toContain(
      "Nie udało się zaimportować przelewów. Sprawdź w rejestrze, czy się nie zapisały, zanim spróbujesz ponownie.",
    );
    expect(tag(html, "import-row-6")).toMatch(/checked/);
  });

  it("disables the import button while importing", () => {
    expect(renderPreview({ pending: true })).toMatch(
      /<button[^>]*disabled=""[^>]*>Importowanie…<\/button>/,
    );
  });

  it("offers another file and the way back", () => {
    const html = renderPreview();

    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Wybierz inny plik<\/button>/);
    expect(html).toMatch(/<a[^>]*href="\/backoffice\/transfers"[^>]*>Anuluj<\/a>/);
  });

  it("says nothing can be imported when no row is offered", () => {
    const html = renderPreview({
      preview: { ...preview, operationCount: 2, rows: [], leftOut: { outgoing: 2 } },
    });

    expect(html).toContain("Operacji w pliku: 2. Do wyboru: 0.");
    expect(html).toContain("Pominięto 2 operacje, których nie można zaimportować");
    expect(html).toContain("Żadnej operacji z tego pliku nie można zaimportować.");
    expect(html).not.toContain("Importuj zaznaczone");
    expect(html).toContain("Wybierz inny plik");
  });
});
