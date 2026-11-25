/** The Transfer register. */
export const TRANSFERS_PATH = "/operator/transfers";
/** The add form. */
export const NEW_TRANSFER_PATH = "/operator/transfers/new";

/** Where a successful save lands: the register page that holds the new Transfer (Q14). */
export function transferSavedHref(id: string): string {
  return `${TRANSFERS_PATH}?saved=${encodeURIComponent(id)}`;
}

/** A register page. Page links never carry `saved`, so the notice does not follow. */
export function transfersPageHref(page: number): string {
  return page <= 1 ? TRANSFERS_PATH : `${TRANSFERS_PATH}?page=${page}`;
}
