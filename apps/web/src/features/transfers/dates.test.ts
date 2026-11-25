import { calendarDateFromIso, type CalendarDate } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { calendarDateFromDb, calendarDateToDb, todayInWarsaw } from "./dates";
import { formatCalendarDate } from "./format";

function date(iso: string): CalendarDate {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

describe("todayInWarsaw (E4)", () => {
  it.each([
    ["00:30 in Warsaw is still the UTC day before", "2026-11-23T23:30:00Z", "2026-11-24"],
    ["23:59 in Warsaw in winter (UTC+1)", "2026-11-24T22:59:00Z", "2026-11-24"],
    ["midnight in Warsaw in winter", "2026-11-24T23:00:00Z", "2026-11-25"],
    ["23:59 in Warsaw in summer (UTC+2)", "2026-07-01T21:59:00Z", "2026-07-01"],
    ["midnight in Warsaw in summer", "2026-07-01T22:00:00Z", "2026-07-02"],
    // DST starts 2026-03-29 at 02:00 local and ends 2026-10-25 at 03:00 local.
    ["just after midnight on the spring DST day", "2026-03-28T23:30:00Z", "2026-03-29"],
    ["late on the spring DST day", "2026-03-29T21:59:00Z", "2026-03-29"],
    ["just after midnight on the autumn DST day", "2026-10-24T22:30:00Z", "2026-10-25"],
    ["late on the autumn DST day", "2026-10-25T22:59:00Z", "2026-10-25"],
  ])("%s", (_, instant, expected) => {
    expect(todayInWarsaw(new Date(instant))).toBe(expected);
  });

  it("reads the clock when no instant is given", () => {
    expect(todayInWarsaw()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("calendarDateToDb and calendarDateFromDb (E5)", () => {
  it.each(["1900-01-01", "2024-02-29", "2026-11-20", "9999-12-31"])(
    "round-trips %s through UTC midnight",
    (iso) => {
      const stored = calendarDateToDb(date(iso));

      expect(stored.toISOString()).toBe(`${iso}T00:00:00.000Z`);
      expect(calendarDateFromDb(stored)).toBe(iso);
    },
  );

  it.each(["Pacific/Auckland", "America/Los_Angeles"])(
    "round-trips the same days with the process in %s",
    (timeZone) => {
      // Node applies a changed TZ to new Date operations at once.
      const original = process.env.TZ;
      process.env.TZ = timeZone;
      try {
        expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
        for (const iso of ["1900-01-01", "2024-02-29", "9999-12-31"]) {
          expect(calendarDateFromDb(calendarDateToDb(date(iso)))).toBe(iso);
        }
      } finally {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
      }
    },
  );
});

describe("formatCalendarDate", () => {
  it.each([
    ["2026-11-20", "20.11.2026"],
    ["1900-01-01", "01.01.1900"],
  ])("formats %s as %s", (iso, expected) => {
    expect(formatCalendarDate(date(iso))).toBe(expected);
  });
});
