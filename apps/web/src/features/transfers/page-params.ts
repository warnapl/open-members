import { z } from "zod";
import { parsePage, type SearchParams } from "@/features/paging/page-param";
import type { TransferPageRequest } from "./queries";

export type { SearchParams };

// The `page` rule is shared with the members list (`pageParam`, E15). A repeated parameter
// arrives as an array, which the id schema does not accept either.
const idParam = z.uuid().transform((id) => id.toLowerCase());
// 1 to 1000, the most one import saves; no leading zero.
const importedParam = z
  .string()
  .regex(/^[1-9]\d{0,3}$/)
  .transform(Number)
  .refine((count) => count <= 1000);

/**
 * The register's query string: `page` is a positive integer (a page after the last one
 * shows the last page); anything else, including a repeated parameter, means 1 (E15);
 * `saved`, `settled` and `corrected` are UUIDs, anything else is ignored (E19). Only one mark
 * is honoured: `saved`, then `settled`, then `corrected` (edit-transfer spec, section 5).
 * `deleted` counts only as the literal `1`; it adds the deleted notice and drops every mark,
 * so one notice shows (a deletion's redirect never carries one). `imported` is a count from
 * 1 to 1000 (import-csv spec, section 6): like `deleted` it carries no id, so it drops every
 * mark too, and `deleted` wins over it.
 * A page after the last one is clamped by the query.
 */
export function parseTransfersPageParams(params: SearchParams): TransferPageRequest {
  const saved = idParam.safeParse(params.saved);
  const settled = idParam.safeParse(params.settled);
  const corrected = idParam.safeParse(params.corrected);
  const imported = importedParam.safeParse(params.imported);
  const request: TransferPageRequest = { page: parsePage(params.page) };
  if (params.deleted === "1") request.deleted = true;
  else if (imported.success) request.imported = imported.data;
  else if (saved.success) request.savedId = saved.data;
  else if (settled.success) request.settledId = settled.data;
  else if (corrected.success) request.correctedId = corrected.data;
  return request;
}
