import { z } from "zod";
import type { TransferPageRequest } from "./queries";

export type SearchParams = Record<string, string | string[] | undefined>;

// A repeated parameter arrives as an array, which neither schema accepts.
const pageParam = z
  .string()
  .regex(/^[1-9]\d{0,8}$/)
  .transform(Number);
const savedParam = z.uuid();

/**
 * The register's query string: `page` is a positive integer, anything else (including a
 * repeated parameter) means 1 (E15); `saved` is a UUID, anything else is ignored (E19).
 * A page after the last one is clamped by the query.
 */
export function parseTransfersPageParams(params: SearchParams): TransferPageRequest {
  const page = pageParam.safeParse(params.page);
  const saved = savedParam.safeParse(params.saved);
  return saved.success
    ? { page: page.success ? page.data : 1, savedId: saved.data.toLowerCase() }
    : { page: page.success ? page.data : 1 };
}
