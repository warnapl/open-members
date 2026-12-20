// Replaces the role → named actions map for one test (named-actions spec, section 5). A test
// file that uses it must first replace the module with a mutable copy of the real map:
//
//   import type * as RolePermissionsModule from "@/server/role-permissions";
//   vi.mock("@/server/role-permissions", async (importOriginal) => ({
//     rolePermissions: {
//       ...(await importOriginal<typeof RolePermissionsModule>()).rolePermissions,
//     },
//   }));
//
// and call `restoreRoleMap()` in `beforeEach`.
import type { OrgRole } from "@/server/org-context";
import { PERMISSIONS, type Permission } from "@/server/permissions";
import { rolePermissions } from "@/server/role-permissions";

const roleMap = rolePermissions as Record<OrgRole, readonly Permission[]>;
const real = { ...roleMap };

/** The Operator holds every named action except the given ones; the Member is unchanged. */
export function operatorHoldsAllExcept(...missing: Permission[]): void {
  roleMap.operator = PERMISSIONS.filter((permission) => !missing.includes(permission));
}

/** Puts the real map back. */
export function restoreRoleMap(): void {
  Object.assign(roleMap, real);
}
