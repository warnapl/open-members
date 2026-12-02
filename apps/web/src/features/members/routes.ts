/** The members list (members-list spec, section 3). */
export const MEMBERS_PATH = "/backoffice/members";

/** A page of the members list. */
export function membersPageHref(page: number, matrix?: { year?: number }): string {
  const params = new URLSearchParams({ page: String(page) });
  if (matrix) {
    params.set("view", "matrix");
    if (matrix.year !== undefined) params.set("year", String(matrix.year));
  }
  return `${MEMBERS_PATH}?${params}`;
}
