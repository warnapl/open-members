// The import's size limits (import-csv spec, section 2), in a file of their own so the
// client component can check them without bundling the CSV reader.

/**
 * 1 000 000 bytes keeps the request under Next.js's default Server Action body limit of
 * 1 MB (1 048 576 bytes) with room for the multipart envelope, so `next.config.ts` does
 * not change.
 */
export const MAX_FILE_BYTES = 1_000_000;

/** At most this many operations, so the preview stays on one page. */
export const MAX_OPERATIONS = 1000;
