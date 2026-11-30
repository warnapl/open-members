"use client";

import { Dialog } from "@base-ui/react/dialog";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { WorkspaceIcon } from "./workspace-brand";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function OperatorMenu({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const pathname = usePathname();
  if (!hydrated) {
    return (
      <details className="w-full border-t pt-2">
        <summary className="min-h-11 cursor-pointer content-center font-medium">
          Otwórz menu
        </summary>
        {children}
      </details>
    );
  }
  return <Drawer pathname={pathname}>{children}</Drawer>;
}

function Drawer({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  // Close on any navigation (including Back) without remounting, so the trigger keeps
  // its place and receives focus back.
  const [shownAt, setShownAt] = useState(pathname);
  if (shownAt !== pathname) {
    setShownAt(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Otwórz menu"
        className={buttonVariants({ variant: "outline", className: "size-11 p-0" })}
      >
        <WorkspaceIcon name="menu" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40" />
        <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col gap-6 overflow-y-auto border-r bg-rail p-4 text-foreground">
          <div className="flex items-center justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold">Menu Zaplecza</Dialog.Title>
            <Dialog.Close
              aria-label="Zamknij menu"
              className={buttonVariants({ variant: "ghost", className: "size-11 p-0" })}
            >
              <WorkspaceIcon name="close" />
            </Dialog.Close>
          </div>
          <div
            className="grid gap-4"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a[href]"))
                setOpen(false);
            }}
          >
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
