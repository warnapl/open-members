import type { CalendarDate } from "@open-members/core";

/** `2026-11-20` → `20.11.2026`, with string operations only (no time zone involved). */
export function formatCalendarDate(date: CalendarDate): string {
  const [year, month, day] = date.split("-");
  return `${day}.${month}.${year}`;
}
