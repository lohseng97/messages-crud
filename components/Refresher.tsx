"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-runs server components every few seconds so the conversation list stays fresh. */
export default function Refresher({ every = 5000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, every);
    return () => clearInterval(t);
  }, [router, every]);
  return null;
}
