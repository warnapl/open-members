"use server";

// The only two hand-written Server Actions (sign-in spec, Q11). Every other action must be
// built with memberAction or operatorAction; #13's enforcement test allow-lists exactly
// these two exports. Better Auth is reached only through its server API (Q10).
import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/server/auth";
import { serverEnv } from "@/server/env";
import { signInInputSchema, type SignInState } from "./schemas";
import { clientIp, createSignInThrottle } from "./sign-in-throttle";

// In-process state, reset on restart (spec, Risks).
const throttle = createSignInThrottle();

// Better Auth answers wrong, unknown or malformed credentials with these statuses.
const CREDENTIAL_FAILURES = new Set(["UNAUTHORIZED", "BAD_REQUEST", "FORBIDDEN"]);

export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const rawEmail = formData.get("email");
  const typedEmail = typeof rawEmail === "string" ? rawEmail : "";
  const parsed = signInInputSchema.safeParse({
    email: rawEmail ?? undefined,
    password: formData.get("password") ?? undefined,
  });
  if (!parsed.success) {
    // Validation errors are not credential attempts, so the throttle ignores them.
    return {
      status: "error",
      error: "auth.invalid_input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      email: typedEmail,
    };
  }

  const requestHeaders = await headers();
  const subject = {
    email: parsed.data.email,
    ip: clientIp(requestHeaders.get("x-forwarded-for"), serverEnv().OPEN_MEMBERS_TRUST_PROXY),
  };

  const decision = throttle.check(subject);
  if (!decision.allowed) {
    // Never log the email or IP address (spec, domain rule 7).
    console.warn("auth.throttled", decision.keyType);
    return { status: "error", error: "auth.throttled", email: typedEmail };
  }

  try {
    // Sets the session cookie through the nextCookies plugin.
    await auth.api.signInEmail({ body: parsed.data, headers: requestHeaders });
  } catch (error) {
    if (isAPIError(error) && CREDENTIAL_FAILURES.has(String(error.status))) {
      throttle.recordFailure(subject);
      return { status: "error", error: "auth.invalid_credentials", email: typedEmail };
    }
    console.error("auth.unavailable", error instanceof Error ? error.name : "unknown");
    return { status: "error", error: "auth.unavailable", email: typedEmail };
  }

  throttle.recordSuccess(subject);
  // Sign-in always lands on the Member panel home; there is no return-to URL (Q6).
  redirect("/me");
}

export async function signOutAction(): Promise<void> {
  const requestHeaders = await headers();
  // Without a session there is nothing to end; the visitor still lands on /sign-in.
  if (await auth.api.getSession({ headers: requestHeaders })) {
    // Deletes the session row and clears the cookie (nextCookies plugin).
    await auth.api.signOut({ headers: requestHeaders });
  }
  redirect("/sign-in");
}
