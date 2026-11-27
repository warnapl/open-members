import { describe, expect, it } from "vitest";
import { formatMembershipNumber } from "./membership-number";

describe("formatMembershipNumber", () => {
  it.each([
    [1, "#0001"],
    [42, "#0042"],
    [9999, "#9999"],
    [10_000, "#10000"],
    [Number.MAX_SAFE_INTEGER, `#${Number.MAX_SAFE_INTEGER}`],
  ])("shows %s as %s", (membershipNumber, expected) => {
    expect(formatMembershipNumber(membershipNumber)).toBe(expected);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "throws for %s, which the database never stores",
    (membershipNumber) => {
      expect(() => formatMembershipNumber(membershipNumber)).toThrow(RangeError);
    },
  );
});
