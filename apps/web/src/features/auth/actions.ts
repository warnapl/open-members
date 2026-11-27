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
import { landingPath, type LandingPath } from "@/server/guards";
import { signInInputSchema, type SignInState } from "./schemas";
import { clientIp, createSignInThrottle, type AttemptOutcome } from "./sign-in-throttle";

// In-process state, reset on restart (spec, Risks).
const throttle = createSignInThrottle();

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

  const decision = throttle.start(subject);
  if (!decision.allowed) {
    // Never log the email or IP address (spec, domain rule 7).
    console.warn("auth.throttled", decision.reason);
    return { status: "error", error: "auth.throttled", email: typedEmail };
  }

  let outcome: AttemptOutcome = "unavailable";
  let target: LandingPath;
  try {
    // Sets the session cookie through the nextCookies plugin.
    const result = await auth.api.signInEmail({ body: parsed.data, headers: requestHeaders });
    // The session exists from here on, so the throttle records a success even if the
    // landing lookup below fails; the page or `/` resolves the landing later.
    outcome = "success";
    // By the id Better Auth just signed in, never by form input (access-landing spec, D41).
    target = await landingPath(result.user.id);
  } catch (error) {
    if (
      isAPIError(error) &&
      error.body?.code === auth.$ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.code
    ) {
      outcome = "invalid_credentials";
      return { status: "error", error: "auth.invalid_credentials", email: typedEmail };
    }
    console.error("auth.unavailable", error instanceof Error ? error.name : "unknown");
    return { status: "error", error: "auth.unavailable", email: typedEmail };
  } finally {
    decision.finish(outcome);
  }

  // The panel of the person's highest role, or /no-membership; there is no return-to URL
  // (sign-in spec, Q6).
  redirect(target);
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
