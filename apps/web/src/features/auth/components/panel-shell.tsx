import Link from "next/link";
import { Suspense } from "react";
import { requireMember } from "@/server/guards";
import { panelNavItems } from "../panel-nav";
import { SignOutButton } from "./sign-out-button";

/**
 * Layout chrome for the Member and Operator panels. The navigation reads the session, so
 * it streams behind its own boundary (Cache Components). Layouts do not re-run on client
 * navigation, so every page still calls its own guard.
 */
export function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 px-6 py-3">
          <span className="font-semibold">Open Members</span>
          <Suspense fallback={null}>
            <PanelNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-10">
        {children}
      </main>
    </div>
  );
}

async function PanelNav() {
  const context = await requireMember();
  return (
    <nav aria-label="Panel" className="flex items-center gap-4">
      <ul className="flex items-center gap-4 text-sm">
        {panelNavItems(context.roles).map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="font-medium underline-offset-4 hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      <SignOutButton />
    </nav>
  );
}
