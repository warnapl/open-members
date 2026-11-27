/** The members list (members-list spec, section 3). */
export const MEMBERS_PATH = "/backoffice/members";

/** A page of the members list. */
export function membersPageHref(page: number): string {
  return `${MEMBERS_PATH}?page=${page}`;
}
