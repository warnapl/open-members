"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { THEME_ATTRIBUTE, isWorkspacePath } from "../appearance";

function clearOutsideWorkspaces() {
  if (!isWorkspacePath(window.location.pathname)) {
    document.documentElement.removeAttribute(THEME_ATTRIBUTE);
  }
}

/**
 * Rendered once in the root layout (appearance-switch spec, Proposed Solution 3). Outside the
 * workspaces the app follows the device, so this removes the choice on every such path:
 * after sign-out, on `/no-membership`, and after a guard's server `redirect()` once the head
 * script has already applied the last account's choice. A page restored from the
 * back-forward cache keeps its old DOM, so `pageshow` checks again.
 */
export function AppearanceRouteGuard() {
  const pathname = usePathname();

  useLayoutEffect(clearOutsideWorkspaces, [pathname]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearOutsideWorkspaces();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return null;
}
