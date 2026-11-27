import type { CurrencyCode, Money } from "@open-members/core";
import { formatMoney } from "@/features/money/format";

/**
 * The fully paid years as the list shows them after „Opłacone:” (D34, Q2): ranges and single
 * years, oldest first, as the core summary gives them. `[]` → „brak” (P2);
 * `[{2021, 2023}, {2025, 2025}]` → „2021–2023, 2025” (en dash).
 */
export function formatPaidYears(ranges: readonly { from: number; to: number }[]): string {
  if (ranges.length === 0) return "brak";
  return ranges.map(({ from, to }) => (from === to ? String(from) : `${from}–${to}`)).join(", ");
}

/**
 * The partly paid years after „Częściowo:” (D33, P4), with what is still due for each:
 * „2025 (brakuje 60,00 zł), 2026 (brakuje 20,00 zł)”.
 */
export function formatPartialYears(
  partial: readonly { year: number; dueMinor: Money }[],
  currency: CurrencyCode,
): string {
  return partial
    .map(({ year, dueMinor }) => `${year} (brakuje ${formatMoney(dueMinor, currency)})`)
    .join(", ");
}
