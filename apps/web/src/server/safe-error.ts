// Without `import "server-only"`: the setup command imports it outside Next.js, where that
// import throws (engineering standards, Dependency direction). Keep it free of I/O.

/**
 * What a handler may log about an error it caught: the error's name and, when present, a
 * Prisma (`P2002`) or PostgreSQL SQLSTATE (`23514`) code. Never its message, `meta`,
 * `detail` or `cause`: a database message can quote the failing row, and so personal
 * data such as a Transfer's Sender or title (engineering standards, Security and privacy).
 */
export interface SafeErrorLabel {
  name: string;
  code?: string;
}

const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const SAFE_CODE = /^(?:P\d{4}|[0-9A-Z]{5})$/;

export function safeErrorLabel(error: unknown): SafeErrorLabel {
  if (typeof error !== "object" || error === null) return { name: "unknown" };
  const { name, code } = error as { name?: unknown; code?: unknown };
  const label: SafeErrorLabel = {
    name: typeof name === "string" && SAFE_NAME.test(name) ? name : "unknown",
  };
  if (typeof code === "string" && SAFE_CODE.test(code)) label.code = code;
  return label;
}
