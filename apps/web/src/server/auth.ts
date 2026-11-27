import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { serverEnv } from "./env";

const env = serverEnv();

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Accounts are created by an Operator or the demo seed, never by public sign-up.
    disableSignUp: true,
  },
  // No data leaves the deployment (engineering standards: security and privacy).
  telemetry: { enabled: false },
  // nextCookies must be the last plugin.
  plugins: [nextCookies()],
});
