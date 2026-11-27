import { describe, expect, it } from "vitest";
import { fileChoiceError } from "./file-choice";

describe("fileChoiceError", () => {
  it.each([
    ["no entry", null],
    ["the browser's empty file with no name", new File([], "")],
    ["text in place of a file", "wyciag.csv"],
  ])("asks for a file when there is %s", (_, file) => {
    expect(fileChoiceError(file)).toBe("Wybierz plik CSV z wyciągiem.");
  });

  it("stops a file over 1 000 000 bytes", () => {
    expect(fileChoiceError(new File([new Uint8Array(1_000_001)], "duzy.csv"))).toBe(
      "Plik jest za duży (najwyżej 1 MB). Wyeksportuj z banku krótszy okres.",
    );
  });

  it.each([
    ["a chosen file", new File(["a,b"], "wyciag.csv")],
    ["an empty chosen file, which the server refuses as not an export", new File([], "pusty.csv")],
    ["a file of exactly 1 000 000 bytes", new File([new Uint8Array(1_000_000)], "wyciag.csv")],
  ])("sends %s", (_, file) => {
    expect(fileChoiceError(file)).toBeNull();
  });
});
