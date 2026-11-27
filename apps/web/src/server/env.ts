import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  // The one Organization this deployment serves (MVP). Never falls back to "any organization".
  OPEN_MEMBERS_ORG_SLUG: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "OPEN_MEMBERS_ORG_SLUG must be a lowercase kebab-case slug"),
  // "1" only behind a reverse proxy that overwrites x-forwarded-for. Off by default.
  // An empty value (an uncommented `OPEN_MEMBERS_TRUST_PROXY=` line) counts as unset.
  OPEN_MEMBERS_TRUST_PROXY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z
      .enum(["0", "1"], { message: 'OPEN_MEMBERS_TRUST_PROXY must be "0" or "1"' })
      .default("0")
      .transform((value) => value === "1"),
  ),
});

const nodeEnvSchema = serverEnvSchema.extend({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export type ServerEnv = z.infer<typeof serverEnvSchema> & { DATABASE_URL?: string };

export function isCloudflareRuntime(source: Record<string, string | undefined>): boolean {
  return source.OPEN_MEMBERS_RUNTIME === "cloudflare";
}

/** Parses server configuration, listing every problem by variable name (never by value). */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const schema = isCloudflareRuntime(source) ? serverEnvSchema : nodeEnvSchema;
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid server environment. See .env.example.\n${problems.join("\n")}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

/**
 * Validated server configuration. Parsed on first use, not at import time, so that
 * building the app does not require production secrets.
 */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
