import type { OrgRole } from "@/server/org-context";

export interface PanelNavItem {
  href: "/me" | "/me/payments" | "/me/details" | "/backoffice";
  label: string;
}

/**
 * Links in the panel navigation, in order: the Member panel home, „Historia wpłat” and
 * „Moje dane” for a Member, then „Zaplecze” (the Operator panel) for an Operator. An
 * Operator who is not a Member sees only „Zaplecze” (D37, D41). Hiding a link is a
 * convenience, not the check: `/me` calls `requireMember()`, `/backoffice` `requireOperator()`.
 */
export function panelNavItems(roles: readonly OrgRole[]): PanelNavItem[] {
  const items: PanelNavItem[] = [];
  if (roles.includes("member")) {
    items.push(
      { href: "/me", label: "Mój panel" },
      { href: "/me/payments", label: "Historia wpłat" },
      { href: "/me/details", label: "Moje dane" },
    );
  }
  if (roles.includes("operator")) items.push({ href: "/backoffice", label: "Zaplecze" });
  return items;
}
