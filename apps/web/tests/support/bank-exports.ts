// Synthetic bank exports for the CSV import's tests (import-csv spec, Verification plan).
// The Windows-1250 and BOM variants are written as bytes here, not checked in as encoded
// files.
import { readFileSync } from "node:fs";
import path from "node:path";

const FIXTURES = path.resolve(import.meta.dirname, "../fixtures/bank-exports");

export type BankExportFixture =
  "operations-12.csv" | "bank-layout-dashed-dates.csv" | "missing-columns.csv" | "header-only.csv";

/** A fixture's text, as checked in (UTF-8, no BOM). */
export function bankExportText(name: BankExportFixture): string {
  return readFileSync(path.join(FIXTURES, name), "utf8");
}

export function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** UTF-8 with a byte order mark. */
export function utf8BomBytes(text: string): Uint8Array {
  return new Uint8Array([0xef, 0xbb, 0xbf, ...utf8Bytes(text)]);
}

// Windows-1250's upper half, read back from the runtime's own decoder.
let windows1250: Map<string, number> | undefined;

/** Encodes text in Windows-1250. Throws for a character the code page lacks. */
export function windows1250Bytes(text: string): Uint8Array {
  if (!windows1250) {
    const decoder = new TextDecoder("windows-1250");
    windows1250 = new Map();
    for (let byte = 0x80; byte <= 0xff; byte++) {
      const character = decoder.decode(new Uint8Array([byte]));
      if (character !== "�") windows1250.set(character, byte);
    }
  }
  const table = windows1250;
  return new Uint8Array(
    [...text].map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code < 0x80) return code;
      const byte = table.get(character);
      if (byte === undefined) throw new Error(`Not in Windows-1250: ${character}`);
      return byte;
    }),
  );
}

/** A `File` as the browser sends it. */
export function csvFile(bytes: Uint8Array, name = "wyciag.csv"): File {
  return new File([new Uint8Array(bytes)], name, { type: "text/csv" });
}
