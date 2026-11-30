import { describe, expect, it } from "vitest";
import { formatQueueCursor, parseQueueCursor, type QueueCursor } from "./queue-cursor";

// Synthetic values only (engineering standards, principle 5).
const ID = "0195f1a0-0000-7000-8000-000000000001";
const cursor = {
  transferDate: "2026-11-02",
  createdAtMs: 1_794_096_000_123,
  id: ID,
} as QueueCursor;

describe("the settle queue cursor (#87)", () => {
  it("formats the order tuple as date~ms~id and reads it back", () => {
    const text = formatQueueCursor(cursor);

    expect(text).toBe(`2026-11-02~1794096000123~${ID}`);
    expect(parseQueueCursor(text)).toEqual(cursor);
  });

  it("lower-cases the id", () => {
    expect(parseQueueCursor(`2026-11-02~0~${ID.toUpperCase()}`)).toEqual({
      ...cursor,
      createdAtMs: 0,
    });
  });

  it.each([
    ["no value", undefined],
    ["a repeated parameter", ["a", "b"]],
    ["empty text", ""],
    ["two parts", `2026-11-02~${ID}`],
    ["a fourth part", `2026-11-02~1~${ID}~x`],
    ["a date that does not exist", `2026-02-30~1~${ID}`],
    ["month 13", `2026-13-01~1~${ID}`],
    ["a short date", `2026-1-01~1~${ID}`],
    ["a negative time", `2026-11-02~-1~${ID}`],
    ["a time with a fraction", `2026-11-02~1.5~${ID}`],
    ["a time past the last Date", `2026-11-02~8640000000000001~${ID}`],
    ["a time of 17 digits", `2026-11-02~10000000000000000~${ID}`],
    ["a bad UUID", "2026-11-02~1~not-a-uuid"],
    ["a UUID with a stray character", `2026-11-02~1~${ID}x`],
  ])("ignores %s", (_, value) => {
    expect(parseQueueCursor(value)).toBeNull();
  });

  it("accepts the latest instant a Date holds", () => {
    expect(parseQueueCursor(`2026-11-02~8640000000000000~${ID}`)?.createdAtMs).toBe(
      8_640_000_000_000_000,
    );
  });
});
