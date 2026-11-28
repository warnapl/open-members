import "server-only";
import type { OrgRole } from "./org-context";

/**
 * The panel a person lands on, by their highest role in the Organization (D41): an Operator,
 * with or without a member profile, on „Zaplecze”; a Member on their own panel. The one
 * place that maps roles to a landing; `/`, `/sign-in` and the sign-in action reach it
 * through `landingPath()` in `guards.ts`.
 * It lives in `src/server` because the guards use it and features depend on the server,
 * never the other way round (engineering standards, dependency direction).
 */
export function panelHome(roles: readonly OrgRole[]): "/me" | "/backoffice" {
  return roles.includes("operator") ? "/backoffice" : "/me";
}
