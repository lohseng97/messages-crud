"use client";

import { useSelectedLayoutSegment } from "next/navigation";

/**
 * Two panes on wide screens. On phones it is list-then-thread: the conversation
 * list fills the screen at /messages, and a conversation (or the new-message
 * page) takes over with a back link. Height is dvh minus the 3.5rem app header.
 */
export default function MessagesShell({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  const segment = useSelectedLayoutSegment();
  const inThread = segment !== null;
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0">
      <aside
        className={`${inThread ? "hidden" : "flex"} w-full shrink-0 flex-col border-r border-outline-variant bg-surface-container sm:flex sm:w-72`}
      >
        {list}
      </aside>
      <section className={`${inThread ? "flex" : "hidden"} min-w-0 flex-1 flex-col sm:flex`}>{children}</section>
    </div>
  );
}
