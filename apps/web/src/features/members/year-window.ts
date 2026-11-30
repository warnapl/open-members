import {
  duesYearFromNumber,
  duesYearOf,
  lastAllocatableYear,
  type CalendarDate,
  type DuesYear,
} from "@open-members/core";

export function memberYearWindow(raw: unknown, today: CalendarDate) {
  const current = duesYearOf(today);
  const cap = lastAllocatableYear(today);
  const latest = Math.max(current, cap - 3);
  const requested = typeof raw === "string" && /^\d{4}$/.test(raw) ? Number(raw) : current;
  const first = Math.min(requested < 1900 ? current : requested, latest);
  const years: DuesYear[] = [];
  for (let year = first; year <= Math.min(first + 3, cap); year++) {
    const parsed = duesYearFromNumber(year);
    if (!parsed.ok) throw new RangeError(parsed.error);
    years.push(parsed.value);
  }
  return {
    years,
    current,
    previous: first > 1900 ? Math.max(1900, first - 4) : null,
    next: first < latest ? Math.min(latest, first + 4) : null,
  };
}

export type MemberYearWindow = ReturnType<typeof memberYearWindow>;
