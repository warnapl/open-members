import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  formInput,
  INVALID_FIELD_MESSAGE,
  requiredText,
  UNREADABLE_FORM_MESSAGE,
} from "./form-input";

const schema = formInput(
  ["name", "note"],
  z.object(
    { name: requiredText("Podaj nazwę."), note: z.string().optional() },
    { error: UNREADABLE_FORM_MESSAGE },
  ),
);

function form(entries: [string, string | Blob][]): FormData {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

function flatten(input: unknown) {
  const parsed = schema.safeParse(input);
  return parsed.success ? { data: parsed.data } : z.flattenError(parsed.error);
}

describe("formInput", () => {
  it("parses FormData and a plain object alike", () => {
    expect(flatten(form([["name", "Ewa"]]))).toEqual({ data: { name: "Ewa" } });
    expect(flatten({ name: "Ewa" })).toEqual({ data: { name: "Ewa" } });
  });

  it("ignores Next.js entries and organizationId in FormData (E9)", () => {
    const data = form([
      ["$ACTION_ID_abc", ""],
      ["$ACTION_REF_1", ""],
      ["name", "Ewa"],
      ["organizationId", "0195f1a0-0000-7000-8000-000000000000"],
    ]);

    expect(flatten(data)).toEqual({ data: { name: "Ewa" } });
  });

  it("strips organizationId from a plain object (E9)", () => {
    expect(flatten({ name: "Ewa", organizationId: "x" })).toEqual({ data: { name: "Ewa" } });
  });

  it.each([
    ["a missing key", form([])],
    ["an empty value", form([["name", ""]])],
    ["a missing property", {}],
  ])("reports %s as missing", (_, input) => {
    expect(flatten(input)).toEqual({ formErrors: [], fieldErrors: { name: ["Podaj nazwę."] } });
  });

  it.each([
    ["a File", form([["name", new Blob(["x"])]])],
    [
      "a repeated key (E10)",
      form([
        ["name", "Ewa"],
        ["name", "Kuba"],
      ]),
    ],
    ["a number in a direct call", { name: 42 }],
  ])("refuses %s with the invalid-value message", (_, input) => {
    expect(flatten(input)).toEqual({
      formErrors: [],
      fieldErrors: { name: [INVALID_FIELD_MESSAGE] },
    });
  });

  it.each([
    ["null", null],
    ["a number", 7],
    ["an array", [["name", "Ewa"]]],
    ["a string", "name=Ewa"],
  ])("fails %s at the root", (_, input) => {
    expect(flatten(input)).toEqual({ formErrors: [UNREADABLE_FORM_MESSAGE], fieldErrors: {} });
  });

  describe("with a file field (import-csv spec, section 5)", () => {
    const withFile = formInput(
      ["file", "name"],
      z.object({ file: z.instanceof(File, { error: INVALID_FIELD_MESSAGE }), name: z.string() }),
      { fileFields: ["file"] },
    );
    const parse = (input: unknown) => {
      const parsed = withFile.safeParse(input);
      return parsed.success ? { data: parsed.data } : z.flattenError(parsed.error);
    };
    const csv = () => new File(["a,b"], "wyciag.csv", { type: "text/csv" });

    it("passes one File through unchanged", () => {
      const file = csv();
      const result = parse(
        form([
          ["file", file],
          ["name", "Ewa"],
        ]),
      );

      expect(result).toEqual({ data: { file, name: "Ewa" } });
    });

    it.each([
      [
        "a string",
        form([
          ["file", "wyciag.csv"],
          ["name", "Ewa"],
        ]),
      ],
      [
        "a repeated file",
        form([
          ["file", csv()],
          ["file", csv()],
          ["name", "Ewa"],
        ]),
      ],
    ])("refuses %s in the file field", (_, input) => {
      expect(parse(input)).toEqual({
        formErrors: [],
        fieldErrors: { file: [INVALID_FIELD_MESSAGE] },
      });
    });

    it("still refuses a File in a text field", () => {
      expect(
        parse(
          form([
            ["file", csv()],
            ["name", csv()],
          ]),
        ),
      ).toEqual({
        formErrors: [],
        fieldErrors: { name: [expect.any(String)] },
      });
    });
  });
});
