import { parsePage, type SearchParams } from "@/features/paging/page-param";
import type { MemberListRequest } from "./queries";

/**
 * The members list's query string (members-list spec, section 3): `page` only, with the
 * register's rule. A positive integer is read (a page after the last one shows the last
 * page); anything else, including a repeated parameter, means 1. Every other parameter, such
 * as `q` or `export`, is ignored (N02).
 */
export function parseMembersPageParams(params: SearchParams): MemberListRequest {
  return { page: parsePage(params.page) };
}
