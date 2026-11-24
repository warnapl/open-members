import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { findMemberProfile, getConfiguredOrganization, type OrgContext } from "./org-context";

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

const readSession = cache(async (): Promise<SessionIdentity | null> => {
  // Validates the session cookie against the sessions table (expired or deleted → null).
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? { userId: session.user.id } : null;
});

const loadOrgContext = cache(async (userId: string): Promise<OrgContext | null> => {
  const organization = await getConfiguredOrganization();
  const profile = await findMemberProfile(organization.id, userId);
  if (!profile) return null;
  return { organizationId: organization.id, userId, memberId: profile.id, role: profile.role };
});

/** Requires a valid session; otherwise redirects to `/sign-in`. */
export async function requireSession(): Promise<SessionIdentity> {
  const identity = await readSession();
  if (!identity) redirect("/sign-in");
  return identity;
}

/** For `/sign-in`: an existing session goes to `/me` instead of seeing the form again. */
export async function redirectIfSignedIn(): Promise<void> {
  if (await readSession()) redirect("/me");
}

/**
 * Requires a session with a member profile in the configured Organization. Without a
 * session → `/sign-in`; without a profile → `/no-membership`. The profile is looked up by
 * the session's account only, so no request parameter can select another member.
 */
export async function requireMember(): Promise<OrgContext> {
  const { userId } = await requireSession();
  const context = await loadOrgContext(userId);
  if (!context) redirect("/no-membership");
  return context;
}

/** Requires the Operator role in the configured Organization; a Member goes to `/me`. */
export async function requireOperator(): Promise<OrgContext> {
  const context = await requireMember();
  if (context.role !== "operator") redirect("/me");
  return context;
}

/**
 * For `/no-membership` (session-only): requires a session whose account has no profile in
 * the configured Organization. A member is sent to `/me`.
 */
export async function requireNoMembership(): Promise<SessionIdentity> {
  const identity = await requireSession();
  if (await loadOrgContext(identity.userId)) redirect("/me");
  return identity;
}
