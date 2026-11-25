import { calendarDateFromIso, type CalendarDate } from "@open-members/core";

// "Today" for a Transfer is the calendar day in Poland, whatever the server's time zone
// (add-transfer spec, Q3, E4). The app may read the clock; the core may not.
const WARSAW_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toCalendarDate(iso: string): CalendarDate {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new RangeError("Date outside the supported range");
  return result.value;
}

/** Today's date in Europe/Warsaw. */
export function todayInWarsaw(now: Date = new Date()): CalendarDate {
  const parts = Object.fromEntries(
    WARSAW_DAY.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return toCalendarDate(`${parts.year}-${parts.month}-${parts.day}`);
}

/**
 * The `Date` Prisma uses for a `@db.Date` column: UTC midnight of that day. Only UTC
 * methods are used both ways, so the server's time zone can never shift a date (E5).
 */
export function calendarDateToDb(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** The reverse of `calendarDateToDb`. */
export function calendarDateFromDb(date: Date): CalendarDate {
  return toCalendarDate(date.toISOString().slice(0, 10));
}
