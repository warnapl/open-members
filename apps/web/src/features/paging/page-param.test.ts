import { describe, expect, it } from "vitest";
import { parsePage } from "./page-param";

describe("parsePage", () => {
  it.each([
    ["1", 1],
    ["2", 2],
    ["02", 2],
    ["99", 99],
    ["99999999999999999999", Number.MAX_SAFE_INTEGER],
  ])("reads %j", (page, expected) => {
    expect(parsePage(page)).toBe(expected);
  });

  it.each([
    ["no value", undefined],
    ["0", "0"],
    ["00", "00"],
    ["-1", "-1"],
    ["abc", "abc"],
    ["1.5", "1.5"],
    ["an empty value", ""],
    ["a repeated page", ["2", "3"]],
  ])("gives page 1 for %s", (_, page) => {
    expect(parsePage(page)).toBe(1);
  });
});
