import type { CurrencyCode } from "@open-members/core";
import { LEFT_OUT_REASONS, type LeftOutReason } from "./map-export-row";

// The sentence that counts the rows the import left out, per reason (D30; import-csv spec,
// section 3). No server-only imports: the client component shows it.

/** A Record over every reason, so a reason without a label fails type-checking. */
const REASON_LABELS: Record<LeftOutReason, (currency: CurrencyCode) => string> = {
  unreadable: () => "nieczytelne",
  other_currency: (currency) => `w walucie innej niż ${currency}`,
  outgoing: () => "przelewy wychodzące lub zerowe",
  future_date: () => "z datą późniejszą niż dzisiaj",
  no_sender: () => "bez nadawcy",
  sender_too_long: () => "z nadawcą dłuższym niż 140 znaków",
  no_title: () => "bez tytułu",
  title_too_long: () => "z tytułem dłuższym niż 140 znaków",
};

const PLURAL = new Intl.PluralRules("pl-PL");

/** „1 operację, której”, „4 operacje, których”, „5 operacji, których”. */
function operations(count: number): string {
  const form = PLURAL.select(count);
  if (form === "one") return `${count} operację, której`;
  if (form === "few") return `${count} operacje, których`;
  return `${count} operacji, których`;
}

/**
 * „Pominięto 4 operacje, których nie można zaimportować (przelewy wychodzące lub zerowe: 2;
 * w walucie innej niż PLN: 1; bez tytułu: 1).” Only reasons with a count, in the reasons'
 * order. Null when nothing was left out.
 */
export function leftOutSummary(
  leftOut: Partial<Record<LeftOutReason, number>>,
  currency: CurrencyCode,
): string | null {
  const counted = LEFT_OUT_REASONS.flatMap((reason) => {
    const count = leftOut[reason] ?? 0;
    return count > 0 ? [{ reason, count }] : [];
  });
  if (counted.length === 0) return null;
  const total = counted.reduce((sum, { count }) => sum + count, 0);
  const parts = counted.map(({ reason, count }) => `${REASON_LABELS[reason](currency)}: ${count}`);
  return `Pominięto ${operations(total)} nie można zaimportować (${parts.join("; ")}).`;
}
