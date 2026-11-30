/** The Transfer register. */
export const TRANSFERS_PATH = "/backoffice/transfers";
/** The add form. */
export const NEW_TRANSFER_PATH = "/backoffice/transfers/new";
/** The bank CSV import (import-csv spec). */
export const TRANSFER_IMPORT_PATH = "/backoffice/transfers/import";

/** Where a successful save lands: the register page that holds the new Transfer (Q14). */
export function transferSavedHref(id: string): string {
  return `${TRANSFERS_PATH}?saved=${encodeURIComponent(id)}`;
}

/** Where a saved Settlement lands: the register page that holds the Transfer (Q5). */
export function transferSettledHref(id: string): string {
  return `${TRANSFERS_PATH}?settled=${encodeURIComponent(id)}`;
}

/** Where a saved correction lands: the register page that holds the Transfer (P5). */
export function transferCorrectedHref(id: string): string {
  return `${TRANSFERS_PATH}?corrected=${encodeURIComponent(id)}`;
}

/** Where a deletion lands: the register page the Transfer was on, with the notice (P5). */
export function transferDeletedHref(page: number): string {
  return `${TRANSFERS_PATH}?deleted=1&page=${page}`;
}

/** Where an import lands: the register's first page with the number imported (Q5). */
export function transfersImportedHref(count: number): string {
  return `${TRANSFERS_PATH}?imported=${count}`;
}

/** A Transfer's edit page. */
export function transferEditHref(id: string): string {
  return `${TRANSFERS_PATH}/${encodeURIComponent(id)}/edit`;
}

/** A Transfer's deletion confirmation (Q4). */
export function transferDeleteHref(id: string): string {
  return `${TRANSFERS_PATH}/${encodeURIComponent(id)}/delete`;
}

/**
 * A Transfer's settle screen. `from: "new"` marks the arrival from „Zapisz i rozlicz”, which
 * shows the arrival notice (P11).
 */
export function settleHref(id: string, from?: "new"): string {
  const path = `${TRANSFERS_PATH}/${encodeURIComponent(id)}/settle`;
  return from ? `${path}?from=${from}` : path;
}

/** The settle queue's resolver (#87): opens the next unsettled Transfer or the completion state. */
export const SETTLE_QUEUE_PATH = "/backoffice/transfers/settle";

/**
 * The next unsettled Transfer after `after`, a queue cursor, or the oldest one without it.
 * `settled` carries „Poprzedni przelew został rozliczony.” to the Transfer it opens.
 *
 * Link to it with a plain `<a>`, never `next/link`, and never redirect a Server Action to it.
 * The resolver answers with a redirect, and the client router can replay an earlier answer
 * for the same route (Cache Components keep visited pages, hidden), which opened a Transfer
 * already passed. A full load asks the server every time.
 */
export function settleQueueHref(after?: string | null, settled = false): string {
  // `encodeURIComponent` keeps the cursor's `~` readable, where URLSearchParams escapes it.
  const params = [
    ...(after ? [`after=${encodeURIComponent(after)}`] : []),
    ...(settled ? ["settled=1"] : []),
  ];
  return params.length > 0 ? `${SETTLE_QUEUE_PATH}?${params.join("&")}` : SETTLE_QUEUE_PATH;
}

/** The end of the settle queue: no unsettled Transfer after the cursor (#87). */
export const SETTLE_QUEUE_DONE_PATH = "/backoffice/transfers/settle/done";

/** The completion state; `settled` carries the notice about the Transfer saved last. */
export function settleQueueDoneHref(settled = false): string {
  return settled ? `${SETTLE_QUEUE_DONE_PATH}?settled=1` : SETTLE_QUEUE_DONE_PATH;
}

/** A Transfer's settle screen opened after the previous one was settled (#87). */
export function settleAfterSettledHref(id: string): string {
  return `${settleHref(id)}?settled=1`;
}

/** A register page. Page links never carry `saved`, so the notice does not follow. */
export function transfersPageHref(page: number): string {
  return `${TRANSFERS_PATH}?page=${page}`;
}
