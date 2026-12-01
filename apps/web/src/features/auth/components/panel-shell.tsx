import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { appearanceKey } from "@/features/appearance/appearance-key";
import { AppearanceButton } from "@/features/appearance/components/appearance-button";
import { AppearanceSync } from "@/features/appearance/components/appearance-sync";
import { requireOrgContext } from "@/server/guards";
import { panelNavItems, type Workspace } from "../panel-nav";
import { OperatorMenu } from "./operator-menu";
import { SignOutButton } from "./sign-out-button";
import { WorkspaceBrand, WorkspaceIcon } from "./workspace-brand";
import { WorkspaceLinks } from "./workspace-links";

export function PanelShell({
  workspace,
  children,
}: {
  workspace: Workspace;
  children: React.ReactNode;
}) {
  const member = workspace === "member";
  return (
    <div
      className={
        member
          ? "flex flex-1 flex-col"
          : "flex flex-1 flex-col lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]"
      }
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3 focus:outline-2"
      >
        Przejdź do treści
      </a>
      <Suspense fallback={null}>
        <PanelNav workspace={workspace} />
      </Suspense>
      <main
        id="main"
        tabIndex={-1}
        className={
          member
            ? "mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-6 px-4 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] max-lg:[&_:focus]:scroll-mb-28 sm:px-6 lg:pb-10 lg:pt-10"
            : "flex w-full min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:col-start-2 lg:row-start-1 lg:px-8 lg:py-10"
        }
      >
        {children}
      </main>
    </div>
  );
}

/** Only the chrome uses the shared guard. Each destination checks its own role. */
export async function PanelNav({ workspace }: { workspace: Workspace }) {
  const context = await requireOrgContext();
  const { items, switchTo } = panelNavItems(workspace, context.roles);
  const accountKey = await appearanceKey(context.userId);
  const sync = <AppearanceSync accountKey={accountKey} />;
  // In a footer (sidebar, drawer) the actions fill the width and start at the left edge,
  // like the panel links above them; in a header they stay compact and centred.
  const switchLink = (footer = false) =>
    switchTo && (
      <Link
        href={switchTo.href}
        className={buttonVariants({
          variant: "outline",
          className: `h-auto min-h-11 whitespace-normal ${footer ? "justify-start gap-2" : ""}`,
        })}
      >
        <WorkspaceIcon name="transfer" />
        {switchTo.label}
      </Link>
    );
  if (workspace === "member") {
    return (
      <header className="border-b bg-card">
        {sync}
        {/* Below 420 px the dual-role header (brand, „Zaplecze”, „Wygląd”, sign-out) gets
            tighter padding and gaps and the switch drops its icon, so it stays on one row at
            360 px (appearance-switch spec, Narrow header). */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 max-[420px]:gap-1 max-[420px]:px-2 sm:px-6">
          <WorkspaceBrand />
          <WorkspaceLinks items={items} member />
          <div className="flex flex-wrap items-center gap-2 max-[420px]:gap-0 max-[420px]:[&>a]:px-2 max-[420px]:[&>a>svg]:hidden">
            {switchLink()}
            <AppearanceButton accountKey={accountKey} compact />
            <SignOutButton compact />
          </div>
        </div>
      </header>
    );
  }
  const links = <WorkspaceLinks items={items} />;
  return (
    <>
      {sync}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto border-r bg-rail p-4 lg:flex">
        <WorkspaceBrand />
        {links}
        <div className="mt-auto flex flex-col gap-2 border-t pt-4">
          {switchLink(true)}
          <AppearanceButton accountKey={accountKey} />
          <SignOutButton />
        </div>
      </aside>
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-4 py-3 lg:hidden">
        <div className="mr-auto">
          <WorkspaceBrand />
        </div>
        {switchLink()}
        <OperatorMenu>
          {links}
          <div className="flex flex-col gap-2">
            <AppearanceButton accountKey={accountKey} />
            <SignOutButton />
          </div>
        </OperatorMenu>
      </header>
    </>
  );
}
