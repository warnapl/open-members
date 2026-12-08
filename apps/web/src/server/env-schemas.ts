// The configuration rules shared by `env.ts` and the setup command (club-setup first-install
// spec, Architecture). Without `import "server-only"`, like `safe-error.ts`: the setup
// command runs outside Next.js, where that import throws (`entry.test.ts` in
// src/features/setup proves it). Keep it free of secrets and I/O: it holds rules only.
import { z } from "zod";

/** `OPEN_MEMBERS_ORG_SLUG`: the one Organization this deployment serves. */
export const orgSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "OPEN_MEMBERS_ORG_SLUG must be a lowercase kebab-case slug");

/** `DATABASE_URL`: a PostgreSQL connection URL. */
export const databaseUrlSchema = z.url({ protocol: /^postgres(ql)?$/ });

/** `BETTER_AUTH_URL`: the app's public URL, where setup's success message points. */
export const authUrlSchema = z.url();
