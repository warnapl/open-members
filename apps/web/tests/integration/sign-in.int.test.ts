// signInAction and signOutAction against a real database (sign-in spec, Verification plan).
// This closes ADR-0001's verification debt for database-backed sign-in.
import { APIError } from "better-auth/api";
import { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";
import { signInAction, signOutAction } from "@/features/auth/actions";
import { MAX_SIGN_IN_PASSWORD_LENGTH } from "@/features/auth/password-policy";
import { initialSignInState } from "@/features/auth/schemas";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { redirectIfSignedIn, requireMember, requirePermission } from "@/server/guards";
import { buildConfiguredOrganization, buildMember, buildOperator } from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";

const SESSION_COOKIE = "better-auth.session_token";

let orgId: string;

beforeAll(async () => {
  orgId = (await buildConfiguredOrganization()).id;
});

beforeEach(() => {
  testRequest.reset();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const signIn = (email: string, password: string) =>
  signInAction(initialSignInState, form({ email, password }));

describe("signInAction", () => {
  it("signs a Member in, sets the session cookie and lands on /me (AC1)", async () => {
    const member = await buildMember(orgId);
    const before = await db.session.count({ where: { userId: member.user.id } });

    await expect(redirectTarget(signIn(member.user.email, member.password))).resolves.toBe("/me");

    expect(await db.session.count({ where: { userId: member.user.id } })).toBe(before + 1);
    expect(testRequest.cookieNames()).toContain(SESSION_COOKIE);
    await expect(requireMember()).resolves.toMatchObject({ memberId: member.profile.id });
  });

  it("signs an Operator in to „Zaplecze” at /backoffice (AC2; access-landing spec, D41)", async () => {
    const operator = await buildMember(orgId, { role: "operator" });

    await expect(redirectTarget(signIn(operator.user.email, operator.password))).resolves.toBe(
      "/backoffice",
    );
    await expect(requirePermission("transfers.view")).resolves.toMatchObject({
      roles: ["member", "operator"],
    });
  });

  it("signs an Operator without a profile in to /backoffice (operator-without-membership spec)", async () => {
    const operator = await buildOperator(orgId);

    await expect(redirectTarget(signIn(operator.user.email, operator.password))).resolves.toBe(
      "/backoffice",
    );
    await expect(requirePermission("transfers.view")).resolves.toMatchObject({
      roles: ["operator"],
      memberId: null,
    });
  });

  it("signs an account without a profile in straight to /no-membership (Q4; access-landing spec, E5)", async () => {
    const { user, password } = await buildUserWithPassword();

    await expect(redirectTarget(signIn(user.email, password))).resolves.toBe("/no-membership");
    expect(testRequest.cookieNames()).toContain(SESSION_COOKIE);
    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
  });

  it("keeps the session and records a success when the landing lookup fails after sign-in (access-landing spec, E2)", async () => {
    const operator = await buildMember(orgId, { role: "operator" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    // Four failures: one more would throttle the email if the next attempt did not clear them.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(signIn(operator.user.email, "wrong-password")).resolves.toMatchObject({
        error: "auth.invalid_credentials",
      });
    }
    // Better Auth never reads member profiles, so only the landing lookup fails.
    vi.spyOn(db.memberProfile, "findUnique").mockRejectedValueOnce(new Error("down"));

    await expect(signIn(operator.user.email, operator.password)).resolves.toEqual({
      status: "error",
      error: "auth.unavailable",
      email: operator.user.email,
    });
    expect(log).toHaveBeenCalledExactlyOnceWith("auth.unavailable", "Error");
    expect(testRequest.cookieNames()).toContain(SESSION_COOKIE);
    expect(await db.session.count({ where: { userId: operator.user.id } })).toBe(1);

    // The same session resolves its landing once the lookup works again, without a new sign-in.
    await expect(redirectTarget(redirectIfSignedIn())).resolves.toBe("/backoffice");

    // The attempt cleared the failure counter: four more failures still leave sign-in open.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(signIn(operator.user.email, "wrong-password")).resolves.toMatchObject({
        error: "auth.invalid_credentials",
      });
    }
    await expect(redirectTarget(signIn(operator.user.email, operator.password))).resolves.toBe(
      "/backoffice",
    );
  });

  it("accepts the email with surrounding spaces and in another case (E8)", async () => {
    const member = await buildMember(orgId, { email: "ewa.e8@example.test" });

    await expect(redirectTarget(signIn("  EWA.E8@Example.TEST ", member.password))).resolves.toBe(
      "/me",
    );
  });

  it("refuses a wrong password and an unknown email identically, creating no session (AC3, E1)", async () => {
    const member = await buildMember(orgId);
    const sessionsBefore = await db.session.count();

    const wrongPassword = await signIn(member.user.email, "not-the-password");
    const unknownEmail = await signIn("nobody@example.test", member.password);

    expect(wrongPassword).toEqual({
      status: "error",
      error: "auth.invalid_credentials",
      email: member.user.email,
    });
    expect({ ...unknownEmail, email: member.user.email }).toEqual(wrongPassword);
    expect(await db.session.count()).toBe(sessionsBefore);
    expect(testRequest.cookieNames()).not.toContain(SESSION_COOKIE);
  });

  it("returns field errors for empty or malformed input without counting an attempt", async () => {
    const member = await buildMember(orgId);

    const empty = await signInAction(initialSignInState, form({ email: "", password: "" }));
    expect(empty).toMatchObject({
      status: "error",
      error: "auth.invalid_input",
      fieldErrors: { email: ["Podaj adres e-mail."], password: ["Podaj hasło."] },
    });
    await expect(
      signIn(member.user.email, "x".repeat(MAX_SIGN_IN_PASSWORD_LENGTH + 1)),
    ).resolves.toMatchObject({
      error: "auth.invalid_input",
      fieldErrors: { password: ["Hasło jest za długie."] },
    });
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await expect(signIn("not-an-email", member.password)).resolves.toMatchObject({
        error: "auth.invalid_input",
        fieldErrors: { email: ["Podaj poprawny adres e-mail."] },
      });
    }

    await expect(redirectTarget(signIn(member.user.email, member.password))).resolves.toBe("/me");
  });

  it("reports session creation failures without charging the credential throttle", async () => {
    const member = await buildMember(orgId);
    const signInEmail = vi.spyOn(auth.api, "signInEmail");
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (let attempt = 0; attempt < 5; attempt += 1) {
      signInEmail.mockRejectedValueOnce(
        APIError.from("UNAUTHORIZED", auth.$ERROR_CODES.FAILED_TO_CREATE_SESSION),
      );
      await expect(signIn(member.user.email, member.password)).resolves.toMatchObject({
        error: "auth.unavailable",
      });
    }
    signInEmail.mockRestore();

    await expect(redirectTarget(signIn(member.user.email, member.password))).resolves.toBe("/me");
  });

  it("throttles the sixth attempt after five failures, even with the right password", async () => {
    const member = await buildMember(orgId);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(signIn(member.user.email, "wrong-password")).resolves.toMatchObject({
        error: "auth.invalid_credentials",
      });
    }

    await expect(signIn(member.user.email, member.password)).resolves.toMatchObject({
      error: "auth.throttled",
    });
    expect(await db.session.count({ where: { userId: member.user.id } })).toBe(0);
    expect(warn).toHaveBeenCalledWith("auth.throttled", "email");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(member.user.email);
  });
});

describe("signOutAction", () => {
  it("ends the session, clears the cookie and refuses the old cookie afterwards (Q6)", async () => {
    const member = await buildMember(orgId);
    await redirectTarget(signIn(member.user.email, member.password));
    const signedInCookie = testRequest.cookieHeader();

    await expect(redirectTarget(signOutAction())).resolves.toBe("/sign-in");

    expect(await db.session.count({ where: { userId: member.user.id } })).toBe(0);
    expect(testRequest.cookieNames()).not.toContain(SESSION_COOKIE);
    testRequest.setCookieHeader(signedInCookie);
    await expect(redirectTarget(requireMember())).resolves.toBe("/sign-in");
  });

  it("sends a visitor without a session to /sign-in without failing", async () => {
    await expect(redirectTarget(signOutAction())).resolves.toBe("/sign-in");
  });
});

describe("when the database is unavailable", () => {
  // Runs last: it takes this file's database offline, then restores it.
  it("answers with auth.unavailable and logs only the error name (E11)", async () => {
    const member = await buildMember(orgId);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
    const admin = new Client({ connectionString: inject("integrationDatabase").adminUrl });
    await admin.connect();
    try {
      await admin.query(
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1",
        [database],
      );
      await admin.query(`ALTER DATABASE "${database}" RENAME TO "${database}_offline"`);

      await expect(signIn(member.user.email, member.password)).resolves.toMatchObject({
        status: "error",
        error: "auth.unavailable",
      });
      expect(log).toHaveBeenCalledWith("auth.unavailable", expect.any(String));
      expect(JSON.stringify(log.mock.calls)).not.toContain(member.user.email);
    } finally {
      await admin.query(`ALTER DATABASE "${database}_offline" RENAME TO "${database}"`);
      await admin.end();
    }
  });
});
