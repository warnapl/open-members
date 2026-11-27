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
    expect(parseTransfersPageParams({ settled: saved })).toEqual({ page: 1 });
  });

  it("reads a settled UUID, lower-cased, and keeps the page", () => {
    expect(parseTransfersPageParams({ settled: ID.toUpperCase(), page: "2" })).toEqual({
      page: 2,
      settledId: ID,
    });
  });

  it("drops settled when saved is also given (saved wins)", () => {
    const other = "0195f1a0-1234-7abc-8def-0123456789ac";
    expect(parseTransfersPageParams({ saved: ID, settled: other })).toEqual({
      page: 1,
      savedId: ID,
    });
  });

  it("reads a corrected UUID, lower-cased, and keeps the page", () => {
    expect(parseTransfersPageParams({ corrected: ID.toUpperCase(), page: "2" })).toEqual({
      page: 2,
      correctedId: ID,
    });
  });

  it.each([
    ["a malformed value", "not-a-uuid"],
    ["a repeated corrected", [ID, ID]],
    ["an empty value", ""],
  ])("ignores a corrected %s (E19)", (_, corrected) => {
    expect(parseTransfersPageParams({ corrected })).toEqual({ page: 1 });
  });

  it("honours one mark only: saved, then settled, then corrected", () => {
    const other = "0195f1a0-1234-7abc-8def-0123456789ac";
    expect(parseTransfersPageParams({ saved: ID, settled: other, corrected: other })).toEqual({
      page: 1,
      savedId: ID,
    });
    expect(parseTransfersPageParams({ settled: ID, corrected: other })).toEqual({
      page: 1,
      settledId: ID,
    });
    expect(parseTransfersPageParams({ saved: "x", corrected: ID })).toEqual({
      page: 1,
      correctedId: ID,
    });
  });

  it("reads deleted=1 as the deleted notice and keeps the page", () => {
    expect(parseTransfersPageParams({ deleted: "1", page: "2" })).toEqual({
      page: 2,
      deleted: true,
    });
  });

  it("drops every mark with deleted=1, so one notice shows", () => {
    expect(
      parseTransfersPageParams({ deleted: "1", saved: ID, settled: ID, corrected: ID }),
    ).toEqual({ page: 1, deleted: true });
  });

  it.each([
    ["0", "0"],
    ["true", "true"],
    ["an empty value", ""],
    ["a repeated deleted", ["1", "1"]],
  ])("ignores deleted=%s", (_, deleted) => {
    expect(parseTransfersPageParams({ deleted })).toEqual({ page: 1 });
  });

  it("keeps a valid settled id beside a malformed saved value", () => {
    expect(parseTransfersPageParams({ saved: "x", settled: ID })).toEqual({
      page: 1,
      settledId: ID,
    });
  });

  // Import-csv spec, section 6: the imported notice.
  it.each([
    ["1", 1],
    ["4", 4],
    ["22", 22],
    ["1000", 1000],
  ])("reads imported=%s", (imported, expected) => {
    expect(parseTransfersPageParams({ imported })).toEqual({ page: 1, imported: expected });
  });

  it.each([
    ["0", "0"],
    ["abc", "abc"],
    ["1001", "1001"],
    ["04", "04"],
    ["-4", "-4"],
    ["4.5", "4.5"],
    ["an empty value", ""],
    ["a repeated imported", ["4", "4"]],
  ])("ignores imported=%s", (_, imported) => {
    expect(parseTransfersPageParams({ imported })).toEqual({ page: 1 });
  });

  it.each([
    ["saved", { saved: ID }],
    ["settled", { settled: ID }],
    ["corrected", { corrected: ID }],
    ["every mark", { saved: ID, settled: ID, corrected: ID }],
  ])("drops %s with imported, so one notice shows", (_, marks) => {
    expect(parseTransfersPageParams({ imported: "4", ...marks })).toEqual({
      page: 1,
      imported: 4,
    });
  });

  it("lets deleted win over imported", () => {
    expect(parseTransfersPageParams({ imported: "4", deleted: "1" })).toEqual({
      page: 1,
      deleted: true,
    });
  });
});
