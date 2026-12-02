"use client";

import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/actions/auth";

/** Phone-width replacement for the inline "name · role  Log out" header cluster. */
export default function UserMenu({ name, role }: { name: string; role: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative sm:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="user-menu-panel"
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-container font-medium text-on-primary-container"
      >
        {name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div
          id="user-menu-panel"
          className="absolute right-0 top-full z-20 mt-2 w-56 rounded-2xl border border-outline-variant bg-surface-container-high p-4 shadow-lg"
        >
          <p className="truncate font-medium">{name}</p>
          <p className="text-sm capitalize text-on-surface-variant">{role}</p>
          <form action={logout}>
            <button className="mt-3 h-11 w-full rounded-full border border-outline">Log out</button>
          </form>
        </div>
      )}
    </div>
  );
}
