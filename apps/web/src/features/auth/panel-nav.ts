import type { OrgRole } from "@/server/org-context";

export interface PanelNavItem {
  href: "/me" | "/operator";
  label: string;
}

/**
 * Links in the panel navigation. The Operator panel link is shown only to Operators;
 * hiding it is a convenience, not the check — `/operator` calls `requireOperator()`.
 */
export function panelNavItems(role: OrgRole): PanelNavItem[] {
  const items: PanelNavItem[] = [{ href: "/me", label: "Mój panel" }];
  if (role === "operator") items.push({ href: "/operator", label: "Panel zarządu" });
  return items;
}
