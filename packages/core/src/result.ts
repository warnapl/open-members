/**
 * Outcome of a domain operation that can fail for an expected business reason.
 * Exceptions are reserved for programming errors; business failures are values.
 */
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
