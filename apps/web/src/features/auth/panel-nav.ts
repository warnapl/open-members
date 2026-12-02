import type { OrgRole } from "@/server/org-context";

export type Workspace = "member" | "operator";

const destinations = {
  member: [
    { href: "/me", label: "Mój panel", icon: "card" },
    { href: "/me/payments", label: "Historia wpłat", icon: "history" },
    { href: "/me/details", label: "Moje dane", icon: "details" },
  ],
  operator: [
    { href: "/backoffice", label: "Zaplecze", icon: "home" },
    { href: "/backoffice/members", label: "Członkowie", icon: "users" },
    { href: "/backoffice/transfers", label: "Przelewy", icon: "transfer" },
  ],
} as const;

export type PanelNavItem = (typeof destinations)[Workspace][number];

export function panelNavItems(workspace: Workspace, roles: readonly OrgRole[]) {
  const other = workspace === "member" ? "operator" : "member";
  const allowed = roles.includes(workspace);
  return {
    items: allowed ? destinations[workspace] : [],
    switchTo: allowed && roles.includes(other) ? destinations[other][0] : null,
  };
}
