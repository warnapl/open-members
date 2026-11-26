/** The Transfer register. */
export const TRANSFERS_PATH = "/operator/transfers";
/** The add form. */
export const NEW_TRANSFER_PATH = "/operator/transfers/new";

/** Where a successful save lands: the register page that holds the new Transfer (Q14). */
export function transferSavedHref(id: string): string {
  return `${TRANSFERS_PATH}?saved=${encodeURIComponent(id)}`;
}

/** Where a saved Settlement lands: the register page that holds the Transfer (Q5). */
export function transferSettledHref(id: string): string {
  return `${TRANSFERS_PATH}?settled=${encodeURIComponent(id)}`;
}

/**
 * A Transfer's settle screen. `from: "new"` marks the arrival from „Zapisz i rozlicz”, which
 * shows the arrival notice (P11).
 */
export function settleHref(id: string, from?: "new"): string {
  const path = `${TRANSFERS_PATH}/${encodeURIComponent(id)}/settle`;
  return from ? `${path}?from=${from}` : path;
}

/** A register page. Page links never carry `saved`, so the notice does not follow. */
export function transfersPageHref(page: number): string {
  return `${TRANSFERS_PATH}?page=${page}`;
}
