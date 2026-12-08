import "server-only";
import type { OrgRole } from "./org-context";
import type { Permission } from "./permissions";

/**
 * The named actions each role holds (named-actions spec, section 1; D56, Q3). The Operator
 * holds every named action and the Member none: Member pages and actions stay on
 * `requireMember()` and `memberAction`. An admin role (S6) is added by giving it a subset
 * here; until then `permissions.test.ts` pins that every role holds all or none, which keeps
 * the `/me` redirect of `requirePermission` from looping (E4).
 *
 * Its own module, so an integration test can replace the map with `vi.mock`.
 */
export const rolePermissions: Readonly<Record<OrgRole, readonly Permission[]>> = {
  member: [],
  operator: [
    "members.view",
    "transfers.view",
    "transfers.create",
    "transfers.edit",
    "transfers.delete",
    "transfers.import",
    "transfers.settle",
    "organization.edit",
    "rates.edit",
  ],
};
