import { describe, expect, it } from "vitest";
import { safeErrorLabel } from "./safe-error";

class FakePrismaError extends Error {
  override name = "PrismaClientKnownRequestError";
  constructor(
    message: string,
    readonly code: string,
    readonly meta: unknown,
  ) {
    super(message);
  }
}

describe("safeErrorLabel", () => {
  it("keeps the name and a Prisma code, never the message or meta", () => {
    const error = new FakePrismaError("Failed for title 'Składka Ewa'", "P2002", {
      target: "Ewa Nowak",
    });

    const label = safeErrorLabel(error);

    expect(label).toEqual({ name: "PrismaClientKnownRequestError", code: "P2002" });
    expect(JSON.stringify(label)).not.toMatch(/Ewa|Składka/);
  });

  it("keeps a PostgreSQL SQLSTATE", () => {
    expect(safeErrorLabel(Object.assign(new Error("x"), { code: "23514" }))).toEqual({
      name: "Error",
      code: "23514",
    });
  });

  it.each([
    ["a code that holds data", { name: "Error", code: "Ewa Nowak" }],
    ["a lowercase code", { name: "Error", code: "p2002" }],
    ["a numeric code", { name: "Error", code: 23514 }],
  ])("drops %s", (_, error) => {
    expect(safeErrorLabel(error)).toEqual({ name: "Error" });
  });

  it.each([
    ["a name with spaces", { name: "Ewa Nowak" }],
    ["no name", {}],
    ["a string", "Ewa Nowak"],
    ["null", null],
  ])("labels %s as unknown", (_, error) => {
    expect(safeErrorLabel(error)).toEqual({ name: "unknown" });
  });

  it("ignores the cause", () => {
    const error = new Error("outer", { cause: new Error("Składka Ewa") });

    expect(JSON.stringify(safeErrorLabel(error))).not.toContain("Ewa");
  });
});
