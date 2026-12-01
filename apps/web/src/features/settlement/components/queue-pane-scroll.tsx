"use client";

import { useEffect, useRef } from "react";

/**
 * The queue pane's scrolling list (#87). On load it scrolls the open Transfer, marked
 * `aria-current`, to the middle of the list, so a long queue opens where the Operator is.
 * Without JavaScript the list starts at the top and still scrolls.
 */
export function QueuePaneScroll({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ref.current;
    const current = list?.querySelector('[aria-current="page"]');
    if (!list || !current) return;
    const listBox = list.getBoundingClientRect();
    const currentBox = current.getBoundingClientRect();
    list.scrollTop += currentBox.top - listBox.top - (list.clientHeight - currentBox.height) / 2;
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
