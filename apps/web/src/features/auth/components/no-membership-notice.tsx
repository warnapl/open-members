import { SignOutButton } from "./sign-out-button";

/**
 * Shown to a signed-in account without a member profile in the configured Organization
 * (spec, Q4). No data, only sign-out. The page calls `requireNoMembership()` first, so a
 * visitor without a session goes to `/sign-in` and a Member to `/me`.
 */
export function NoMembershipNotice() {
  return (
    <section aria-labelledby="no-membership-heading" className="flex flex-col gap-6">
      <h1 id="no-membership-heading" className="text-2xl font-semibold tracking-tight">
        Brak członkostwa
      </h1>
      <p>
        Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.
      </p>
      <SignOutButton />
    </section>
  );
}
