import { currencyFromCode, type CurrencyCode } from "@open-members/core";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { MAX_MINOR_UNITS } from "../money/amount";
import {
  currencySchema,
  monthlyRateSchema,
  operatorEmailSchema,
  personNameSchema,
} from "./schemas";

const PLN = (() => {
  const currency = currencyFromCode("PLN");
  if (!currency.ok) throw new Error("PLN must be supported");
  return currency.value;
})() satisfies CurrencyCode;

function errorOf(schema: z.ZodType, value: string): string | undefined {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("personNameSchema", () => {
  it("trims the name and accepts up to 100 characters", () => {
    expect(personNameSchema.parse("  Zając ")).toBe("Zając");
    expect(personNameSchema.parse("Ż".repeat(100))).toHaveLength(100);
  });

  it.each([
    ["", "person.name_required"],
    ["  ", "person.name_required"],
    ["Ż".repeat(101), "person.name_too_long"],
    ["Ola\tZając", "person.name_control_character"],
  ])("refuses %j with %s", (name, error) => {
    expect(errorOf(personNameSchema, name)).toBe(error);
  });
});

describe("operatorEmailSchema", () => {
  it("trims and lowercases the email", () => {
    expect(operatorEmailSchema.parse("  Ola@Example.ORG ")).toBe("ola@example.org");
  });

  it.each([
    ["", "email.required"],
    ["ola", "email.invalid"],
    ["ola@", "email.invalid"],
    [`${"a".repeat(64)}@${"b".repeat(186)}.org`, "email.too_long"],
  ])("refuses %j with %s", (email, error) => {
    expect(errorOf(operatorEmailSchema, email)).toBe(error);
  });

  it("accepts an email of exactly 254 characters", () => {
    const email = `${"a".repeat(64)}@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(64)}.pl`;
    expect(email).toHaveLength(254);
    expect(operatorEmailSchema.parse(email)).toBe(email);
  });
});

describe("currencySchema", () => {
  it.each(["PLN", "pln", " Pln "])("reads %j as PLN", (text) => {
    expect(currencySchema.parse(text)).toBe("PLN");
  });

  it.each(["EUR", "", "ZŁ"])("refuses %j", (text) => {
    expect(errorOf(currencySchema, text)).toBe("currency.unsupported");
  });
});

describe("monthlyRateSchema", () => {
  const schema = monthlyRateSchema(PLN);

  it.each([
    ["10", 1_000],
    ["10,50", 1_050],
    ["10.50", 1_050],
    [" 1 234,5 ", 123_450],
  ])("reads %j as %d minor units a month, twelve times it a year", (text, monthly) => {
    expect(schema.parse(text)).toEqual({ monthlyMinor: monthly, yearlyMinor: monthly * 12 });
  });

  it.each([
    ["10,505", "amount.too_many_decimals"],
    ["0", "rate.not_positive"],
    ["0,00", "rate.not_positive"],
    ["-5", "money.negative"],
    ["dziesięć", "amount.invalid_format"],
    ["", "amount.invalid_format"],
  ])("refuses %j with %s", (text, error) => {
    expect(errorOf(schema, text)).toBe(error);
  });

  it("refuses an amount whose twelvefold exceeds MAX_MINOR_UNITS", () => {
    const largest = MAX_MINOR_UNITS / 12n;
    const asText = (minor: bigint) => `${minor / 100n},${String(minor % 100n).padStart(2, "0")}`;
    expect(schema.parse(asText(largest)).yearlyMinor).toBe(Number(largest * 12n));
    expect(errorOf(schema, asText(largest + 1n))).toBe("rate.yearly_too_large");
  });
});
