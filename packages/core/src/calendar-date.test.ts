import { describe, expect, it } from "vitest";
import { calendarDateFromIso } from "./calendar-date.ts";

describe("calendarDateFromIso", () => {
  it.each([
    "1900-01-01",
    "2024-02-29",
    "2000-02-29",
    "2026-11-20",
    "2026-04-30",
    "2026-12-31",
    "9999-12-31",
  ])("accepts %s", (value) => {
    expect(calendarDateFromIso(value)).toEqual({ ok: true, value });
  });

  it.each([
    ["2026-02-29", "not a leap year"],
    ["1900-02-29", "a century that is not a leap year"],
    ["2026-04-31", "April has 30 days"],
    ["2026-13-01", "month 13"],
    ["2026-00-10", "month 0"],
    ["2026-01-00", "day 0"],
    ["2026-01-32", "day 32"],
    ["0000-01-01", "year 0"],
    ["1899-12-31", "before 1900"],
    ["10000-01-01", "a five-digit year"],
    ["24.11.2026", "a Polish date"],
    ["2026-1-5", "no zero padding"],
    ["2026-01-05T00:00", "a time"],
    [" 2026-01-05", "a leading space"],
    ["2026-01-05\n", "a trailing newline"],
    ["", "empty"],
  ])("rejects %j (%s)", (value) => {
    expect(calendarDateFromIso(value)).toEqual({ ok: false, error: "calendar_date.invalid" });
  });
});
