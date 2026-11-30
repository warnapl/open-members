import { parsePage, type SearchParams } from "@/features/paging/page-param";
import type { MemberListRequest } from "./queries";
import { todayInWarsaw } from "@/features/transfers/dates";
import { memberYearWindow } from "./year-window";

/**
 * A matrix bookmark adds a bounded window. Both views retain the register's page rule.
 */
export function parseMembersPageParams(
  params: SearchParams,
  today = todayInWarsaw(),
): MemberListRequest {
  const page = parsePage(params.page);
  return params.view === "matrix"
    ? { page, window: memberYearWindow(params.year, today) }
    : { page };
}
