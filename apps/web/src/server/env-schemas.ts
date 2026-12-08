// The configuration rules shared by `env.ts` and the setup command (club-setup first-install
// spec, Architecture). The one module in src/server without `import "server-only"`: the
// setup command runs outside Next.js, where that import throws. Keep it free of secrets
// and I/O: it holds rules only, never values.
import { z } from "zod";

/** `OPEN_MEMBERS_ORG_SLUG`: the one Organization this deployment serves. */
export const orgSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "OPEN_MEMBERS_ORG_SLUG must be a lowercase kebab-case slug");

/** `DATABASE_URL`: a PostgreSQL connection URL. */
export const databaseUrlSchema = z.url({ protocol: /^postgres(ql)?$/ });
