"use client";

import { buttonVariants } from "@/components/ui/button";
import { WorkspaceIcon } from "@/features/auth/components/workspace-brand";
import { APPEARANCE_CYCLE, APPEARANCE_LABELS, pressAppearance } from "../appearance";
import { browserHost } from "../browser-host";

/**
 * The „Wygląd” button (appearance-switch spec, UI/UX). Each press moves to the next of
 * Jasny, Ciemny and Systemowy. The markup holds every icon and value, and CSS in
 * `globals.css` shows the one that matches `data-theme` on <html>, so the server render
 * fits every choice and the sidebar and drawer instances always agree.
 *
 * It has no `title` (it would depend on stored state, unknown on the server), no
 * `aria-pressed` (three states) and no live region: `AppearanceSync` announces once per
 * page, while this button can appear twice.
 */
export function AppearanceButton({
  accountKey,
  compact = false,
}: {
  accountKey: string;
  compact?: boolean;
}) {
  const values = APPEARANCE_CYCLE.map((appearance) => (
    <span key={appearance} data-appearance-value={appearance}>
      {compact ? APPEARANCE_LABELS[appearance].toLowerCase() : APPEARANCE_LABELS[appearance]}
    </span>
  ));
  return (
    <button
      type="button"
      onClick={() => pressAppearance(browserHost(), accountKey)}
      className={buttonVariants({
        variant: "ghost",
        size: "sm",
        // The full button sits in a footer and fills it, left-aligned like the panel links.
        className: compact
          ? "appearance-button size-11 p-0"
          : "appearance-button w-full justify-start gap-2",
      })}
    >
      <span className="appearance-icons" aria-hidden="true">
        {APPEARANCE_CYCLE.map((appearance) => (
          <span key={appearance} data-appearance-icon={appearance}>
            <WorkspaceIcon name={appearance} />
          </span>
        ))}
      </span>
      {compact ? (
        <span className="sr-only">Wygląd: {values}</span>
      ) : (
        <>
          Wygląd <span className="text-muted-foreground">{values}</span>
        </>
      )}
    </button>
  );
}
