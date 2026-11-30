"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PanelNavItem } from "../panel-nav";
import { WorkspaceIcon } from "./workspace-brand";

export function WorkspaceLinks({
  items,
  member = false,
}: {
  items: readonly PanelNavItem[];
  member?: boolean;
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Panel"
      className={
        member
          ? "fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 gap-1 border-t bg-card px-2 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] lg:static lg:flex lg:border-0 lg:bg-transparent lg:p-0"
          : "flex flex-col gap-1"
      }
    >
      {items.map((item) => {
        const current = pathname === item.href;
        const selected =
          current ||
          (item.href === "/backoffice/transfers" && pathname?.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring ${member ? "flex-col justify-center text-center leading-tight lg:flex-row" : ""} ${selected ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
          >
            <WorkspaceIcon name={item.icon} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
