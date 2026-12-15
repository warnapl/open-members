import { describe, expect, it } from "vitest";
import { organizationNameSchema } from "./schemas";

function errorOf(name: string): string | undefined {
  const result = organizationNameSchema.safeParse(name);
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("organizationNameSchema", () => {
  it("trims the name", () => {
    expect(organizationNameSchema.parse("  Klub Testowy  ")).toBe("Klub Testowy");
  });

  it("accepts 120 characters and refuses 121", () => {
    expect(organizationNameSchema.parse("K".repeat(120))).toHaveLength(120);
    expect(errorOf("K".repeat(121))).toBe("organization.name_too_long");
  });

  it.each(["", "   "])("refuses the empty name %j", (name) => {
    expect(errorOf(name)).toBe("organization.name_required");
  });

  it.each(["Klub\tTestowy", "Klub\u0000Testowy", "Klub\nTestowy"])(
    "refuses the control character in %j",
    (name) => {
      expect(errorOf(name)).toBe("organization.name_control_character");
    },
  );
});
