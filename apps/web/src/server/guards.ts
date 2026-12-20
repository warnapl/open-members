import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import {
  findMemberProfile,
  findStoredRoles,
  getConfiguredOrganization,
  isMemberContext,
  orgRoles,
  type MemberContext,
  type OrgContext,
} from "./org-context";
import { panelHome } from "./panel-home";
import { permit, type Exact, type PermissionList, type PermittedContext } from "./permissions";

/**
 * Authorization guards: the Data Access Layer boundary (engineering standards,
 * "Server-side role and ownership checks"). Every page calls one of them itself, because
 * layouts do not re-run on client navigation. Results are memoized for one request only,
 * so a role change or a deleted session applies on the next request.
 */

/** The signed-in account. It says nothing about membership in any Organization. */
export interface SessionIdentity {
  userId: string;
}

const readSession = cache(async (requestHeaders: Headers): Promise<SessionIdentity | null> => {
  // Validates the session cookie against the sessions table (expired or deleted → null).
  const session = await auth.api.getSession({ headers: requestHeaders });
  return session ? { userId: session.user.id } : null;
});

/**
 * The account's roles in the configured Organization (operator-without-membership spec,
 * Proposed Solution 3): `member` from its member profile, then its stored roles. Null when
 * it has neither, which is an account without membership.
 */
const loadOrgContext = cache(async (userId: string): Promise<OrgContext | null> => {
  const organization = await getConfiguredOrganization();
  const [profile, stored] = await Promise.all([
    findMemberProfile(organization.id, userId),
    findStoredRoles(organization.id, userId),
  ]);
  const roles = orgRoles(profile !== null, stored);
  if (roles.length === 0) return null;
  return { organizationId: organization.id, userId, roles, memberId: profile?.id ?? null };
});

/** Where a signed-in account lands. */
export type LandingPath = "/no-membership" | "/me" | "/backoffice";

/**
 * The landing for a signed-in account (access-landing spec, D41): `/no-membership` without a
 * role in the configured Organization, otherwise the panel of its highest role. Callers
 * pass the session's own user id (or the one Better Auth just signed in), never input from
 * the request. A missing Organization or an unreachable database throws.
 */
export async function landingPath(userId: string): Promise<LandingPath> {
  const ctx = await loadOrgContext(userId);
  return ctx ? panelHome(ctx.roles) : "/no-membership";
}

/** The request's signed-in account, or null. Never redirects. */
async function currentSession(): Promise<SessionIdentity | null> {
  return readSession(await headers());
}

/** Requires a valid session; otherwise redirects to `/sign-in`. */
export async function requireSession(): Promise<SessionIdentity> {
  const identity = await currentSession();
  if (!identity) redirect("/sign-in");
  return identity;
}

/**
 * The caller's context without redirecting, for the action wrappers (operator-only spec,
 * section 1). `userId` on `no_role` is internal: it names the account in the refusal
 * log and never reaches an action's result. A missing configured Organization or an
 * unreachable database throws; those are not refusals.
 */
export type OrgContextResult =
  | { ok: true; ctx: OrgContext }
  | { ok: false; reason: "no_session" }
  | { ok: false; reason: "no_role"; userId: string };

export async function resolveOrgContext(): Promise<OrgContextResult> {
  const identity = await currentSession();
  if (!identity) return { ok: false, reason: "no_session" };
  const ctx = await loadOrgContext(identity.userId);
  if (!ctx) return { ok: false, reason: "no_role", userId: identity.userId };
  return { ok: true, ctx };
}

/**
 * For `/sign-in`: an existing session goes to its landing (`landingPath`) instead of seeing
 * the form again. If the session or the roles cannot be checked (database down), the form
 * is shown: that fails safe, and submitting it answers `auth.unavailable` (sign-in spec,
 * E11; access-landing spec, E2b).
 */
export async function redirectIfSignedIn(): Promise<void> {
  // Read before the `try`, so Next's dynamic-usage signal is never caught.
  const requestHeaders = await headers();
  let target: LandingPath | null = null;
  try {
    const identity = await readSession(requestHeaders);
    if (identity) target = await landingPath(identity.userId);
  } catch (error) {
    console.error("auth.unavailable", error instanceof Error ? error.name : "unknown");
  }
  // After the `try`, so Next's redirect signal is never caught.
  if (target) redirect(target);
}

/**
 * For `/` (access-landing spec, D40): no content of its own, only a redirect. Without a
 * session → `/sign-in`; otherwise the account's `landingPath`. If the session or the roles
 * cannot be checked (database down), the visitor goes to `/sign-in`, which shows the form
 * and fails safe; only the error name is logged.
 */
export async function redirectToLanding(): Promise<never> {
  // Read before the `try`: it makes `/` dynamic under Cache Components, and Next's
  // dynamic-usage signal must never be caught, or `/` could be prerendered as one fixed
  // redirect for everyone.
  const requestHeaders = await headers();
  let target: LandingPath | "/sign-in" = "/sign-in";
  try {
    const identity = await readSession(requestHeaders);
    if (identity) target = await landingPath(identity.userId);
  } catch (error) {
    console.error("auth.unavailable", error instanceof Error ? error.name : "unknown");
  }
  // After the `try`, so Next's redirect signal is never caught.
  redirect(target);
}

/**
 * Requires a session with at least one role in the configured Organization: without a
 * session → `/sign-in`; without a role → `/no-membership`. The roles are looked up by the
 * session's account only, so no request parameter can select another account. Only the
 * shared panel chrome, `requireMember` and `requirePermission` call it; pages call their
 * group's guard.
 */
export async function requireOrgContext(): Promise<OrgContext> {
  const result = await resolveOrgContext();
  if (!result.ok) redirect(result.reason === "no_session" ? "/sign-in" : "/no-membership");
  return result.ctx;
}

/**
 * Requires a Member: a session with a member profile in the configured Organization. An
 * Operator who is not a Member goes to `/backoffice` (D41), before any Member query runs.
 */
export async function requireMember(): Promise<MemberContext> {
  const context = await requireOrgContext();
  if (!isMemberContext(context)) redirect("/backoffice");
  return context;
}

/**
 * For a Backoffice page (named-actions spec, section 2): requires a role in the configured
 * Organization whose named actions include every listed one, with or without a member
 * profile (D37). Anyone else with a role goes to `/me`, which today is exactly a Member who
 * is not an Operator; `/me` sends an Operator without a profile on to `/backoffice` (D41).
 * Each page's list is pinned by `backofficeRoutePermissions` in `enforcement.ts`.
 */
export async function requirePermission<const P extends PermissionList>(
  ...permissions: P & Exact<P>
): Promise<PermittedContext<P[number]>> {
  const context = await requireOrgContext();
  const permitted = permit<P>(context, permissions);
  if (!permitted) redirect("/me");
  return permitted;
}

/**
 * For `/no-membership` (session-only): requires a session whose account has no role in the
 * configured Organization. Anyone with a role is sent to `/me`, which sends an Operator
 * without a profile on to `/backoffice` (operator-without-membership spec, Q6).
 */
export async function requireNoMembership(): Promise<SessionIdentity> {
  const identity = await requireSession();
  if (await loadOrgContext(identity.userId)) redirect("/me");
  return identity;
}
