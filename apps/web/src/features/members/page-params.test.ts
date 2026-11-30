import { describe, expect, it } from "vitest";
import { parseMembersPageParams } from "./page-params";

describe("parseMembersPageParams", () => {
  it("defaults to page 1", () => {
    expect(parseMembersPageParams({})).toEqual({ page: 1 });
  });

  it.each([
    ["2", 2],
    ["99", 99],
    ["99999999999999999999", Number.MAX_SAFE_INTEGER],
  ])("reads page %j (a page too high is clamped by the query)", (page, expected) => {
    expect(parseMembersPageParams({ page })).toEqual({ page: expected });
  });

  it.each([
    ["abc", "abc"],
    ["0", "0"],
    ["-1", "-1"],
    ["an empty value", ""],
    ["a repeated page", ["2", "3"]],
  ])("shows page 1 for %s", (_, page) => {
    expect(parseMembersPageParams({ page })).toEqual({ page: 1 });
  });

  it("ignores every other parameter: no search, filter or export (N02)", () => {
    expect(parseMembersPageParams({ q: "Nowak", export: "csv", sort: "name", page: "2" })).toEqual({
      page: 2,
    });
  });

  it("ignores the proposed view and year parameters on an existing page bookmark", () => {
    expect(parseMembersPageParams({ page: "02", view: "matrix", year: "2024" })).toEqual({
      page: 2,
    });
  });
});
