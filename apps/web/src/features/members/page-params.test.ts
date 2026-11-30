import { describe, expect, it } from "vitest";
import { parseMembersPageParams } from "./page-params";
import { todayInWarsaw } from "../transfers/dates";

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

  const today = todayInWarsaw(new Date("2025-12-31T23:01:00Z"));
  const windowFor = (year?: string | string[]) =>
    parseMembersPageParams({ page: "02", view: "matrix", year }, today).window;

  it.each([undefined, "compact", "other", ["matrix", "matrix"]])(
    "falls back to compact for view %j",
    (view) => {
      expect(parseMembersPageParams({ page: "02", view, year: "2024" }, today)).toEqual({
        page: 2,
      });
    },
  );

  it.each([undefined, "", "02026", "1899", "-1", "junk", ["2024", "2025"]])(
    "uses the current Warsaw year for year %j",
    (year) => {
      expect(windowFor(year)).toEqual({
        current: 2026,
        years: [2026, 2027, 2028, 2029],
        previous: 2022,
        next: 2030,
      });
    },
  );

  it.each([
    ["1900", 1900, null, 1904],
    ["1902", 1902, 1900, 1906],
    ["2024", 2024, 2020, 2028],
    ["2030", 2030, 2026, 2033],
    ["2033", 2033, 2029, null],
    ["9999", 2033, 2029, null],
  ] as const)("clamps the window and its links for %s", (year, start, previous, next) => {
    expect(windowFor(year)).toEqual({
      current: 2026,
      years: [start, start + 1, start + 2, start + 3],
      previous,
      next,
    });
  });

  it("shortens a default window at the absolute year cap", () => {
    const lastDay = todayInWarsaw(new Date("9999-06-02T12:00:00Z"));
    expect(parseMembersPageParams({ view: "matrix" }, lastDay).window).toEqual({
      current: 9999,
      years: [9999],
      previous: 9995,
      next: null,
    });
  });
});
