import { z } from "zod";

/** A page's query string as Next.js passes it: a repeated parameter arrives as an array. */
export type SearchParams = Record<string, string | string[] | undefined>;

/**
 * The `?page=` rule both Operator lists share (add-transfer spec, E15; members-list spec,
 * section 3): a positive integer; anything else, including a repeated parameter (an array),
 * fails. One too large for a number becomes the largest safe one, and the query clamps it to
 * the last page.
 */
export const pageParam = z
  .string()
  .regex(/^\d+$/)
  .transform((text) => Math.min(Number(text), Number.MAX_SAFE_INTEGER))
  .refine((page) => page >= 1);

/** The requested page, or 1 for anything `pageParam` refuses. */
export function parsePage(value: unknown): number {
  const page = pageParam.safeParse(value);
  return page.success ? page.data : 1;
}
