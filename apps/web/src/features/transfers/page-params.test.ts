import { describe, expect, it } from "vitest";
import { parseTransfersPageParams } from "./page-params";

const ID = "0195f1a0-1234-7abc-8def-0123456789ab";

describe("parseTransfersPageParams", () => {
  it("defaults to page 1 with no saved id", () => {
    expect(parseTransfersPageParams({})).toEqual({ page: 1 });
  });

  it.each([
    ["2", 2],
    ["99", 99],
    ["02", 2],
    ["99999999999999999999", Number.MAX_SAFE_INTEGER],
  ])("reads page %j", (page, expected) => {
    expect(parseTransfersPageParams({ page })).toEqual({ page: expected });
  });

  it.each([
    ["0", "0"],
    ["-1", "-1"],
    ["abc", "abc"],
    ["1.5", "1.5"],
    ["00", "00"],
    ["a repeated page", ["2", "3"]],
    ["an empty page", ""],
  ])("shows page 1 for %s (E15)", (_, page) => {
    expect(parseTransfersPageParams({ page })).toEqual({ page: 1 });
  });

  it("reads a saved UUID and keeps the page", () => {
    expect(parseTransfersPageParams({ saved: ID, page: "3" })).toEqual({ page: 3, savedId: ID });
  });

  it("lower-cases a saved UUID", () => {
    expect(parseTransfersPageParams({ saved: ID.toUpperCase() })).toEqual({
      page: 1,
      savedId: ID,
    });
  });

  it.each([
    ["a malformed value", "not-a-uuid"],
    ["a repeated saved", [ID, ID]],
    ["an empty value", ""],
    ["SQL", "' OR 1=1 --"],
  ])("ignores %s (E19)", (_, saved) => {
    expect(parseTransfersPageParams({ saved })).toEqual({ page: 1 });
  });
});
