import type { OrgRole } from "@/server/org-context";

export interface PanelNavItem {
  href: "/me" | "/me/payments" | "/me/details" | "/backoffice";
  label: string;
}

/**
 * Links in the panel navigation, in order: the Member panel home, „Historia wpłat”,
 * „Moje dane”, then the Operator panel. The Operator panel link is shown only to Operators;
 * hiding it is a convenience, not the check — `/backoffice` calls `requireOperator()`.
 */
export function panelNavItems(role: OrgRole): PanelNavItem[] {
  const items: PanelNavItem[] = [
    { href: "/me", label: "Mój panel" },
    { href: "/me/payments", label: "Historia wpłat" },
    { href: "/me/details", label: "Moje dane" },
  ];
  if (role === "operator") items.push({ href: "/backoffice", label: "Panel zarządu" });
  return items;
}
