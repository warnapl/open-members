"use client";

import { useEffect, useRef } from "react";

/**
 * The settle screen's heading (#87 spec, UI/UX › Focus and Enter). It takes focus on load, so
 * a screen reader hears the Transfer and then the form when the next Transfer opens. Nothing
 * auto-focuses a save button.
 */
export function SettleHeading({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
      {children}
    </h1>
  );
}
