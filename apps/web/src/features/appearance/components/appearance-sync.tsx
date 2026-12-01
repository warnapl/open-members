"use client";

import { useLayoutEffect, useState } from "react";
import {
  APPEARANCE_CHANGE_EVENT,
  type Appearance,
  appearanceAnnouncement,
  applyAppearance,
  choiceStorageKey,
  readAppearance,
  syncAppearance,
} from "../appearance";
import { browserHost } from "../browser-host";

/**
 * One per workspace, in the panel chrome (appearance-switch spec, Proposed Solution 3). On
 * mount it applies this account's choice before paint and records the account as the last
 * one, for the head script's next full load. It follows another tab's change through the
 * `storage` event, and it owns the page's single announcement of a press.
 *
 * It never clears `data-theme` on unmount: the next workspace's chrome streams in behind a
 * Suspense fallback, so clearing here would flash the device theme on a workspace switch.
 * `AppearanceRouteGuard` clears it outside the workspaces.
 */
export function AppearanceSync({ accountKey }: { accountKey: string }) {
  const [announcement, setAnnouncement] = useState("");

  useLayoutEffect(() => {
    const host = browserHost();
    syncAppearance(host, accountKey);

    const onStorage = (event: StorageEvent) => {
      // `key` is null when another tab clears all storage.
      if (event.key === null || event.key === choiceStorageKey(accountKey)) {
        applyAppearance(host, readAppearance(host, accountKey));
      }
    };
    const onChange = (event: Event) => {
      setAnnouncement(appearanceAnnouncement((event as CustomEvent<Appearance>).detail));
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(APPEARANCE_CHANGE_EVENT, onChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(APPEARANCE_CHANGE_EVENT, onChange);
    };
  }, [accountKey]);

  return (
    <p className="sr-only" aria-live="polite">
      {announcement}
    </p>
  );
}
