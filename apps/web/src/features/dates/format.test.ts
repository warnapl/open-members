import { calendarDateFromIso, type CalendarDate } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { formatCalendarDate } from "./format";

function date(iso: string): CalendarDate {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

describe("formatCalendarDate", () => {
  it.each([
    ["2026-11-20", "20.11.2026"],
    ["2026-12-31", "31.12.2026"],
    ["1900-01-01", "01.01.1900"],
  ])("formats %s as %s", (iso, expected) => {
    expect(formatCalendarDate(date(iso))).toBe(expected);
  });
});
