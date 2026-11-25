import { describe, expect, it } from "vitest";
import { currencyFromCode, minorUnitDigits, type CurrencyCode } from "./currency.js";

describe("currencyFromCode", () => {
  it("accepts PLN", () => {
    expect(currencyFromCode("PLN")).toEqual({ ok: true, value: "PLN" });
  });

  it.each(["pln", "PL", "PLNX", "", "EUR", "zł", "toString", "__proto__"])(
    "rejects %j as unsupported",
    (code) => {
      expect(currencyFromCode(code)).toEqual({ ok: false, error: "currency.unsupported" });
    },
  );
});

describe("minorUnitDigits", () => {
  it("gives PLN two digits", () => {
    const pln = currencyFromCode("PLN");
    if (!pln.ok) throw new Error(pln.error);

    expect(minorUnitDigits(pln.value)).toBe(2);
  });

  it.each(["XXX", "toString"])(
    "throws for %j, which did not come from currencyFromCode",
    (code) => {
      expect(() => minorUnitDigits(code as CurrencyCode)).toThrow(RangeError);
    },
  );
});
