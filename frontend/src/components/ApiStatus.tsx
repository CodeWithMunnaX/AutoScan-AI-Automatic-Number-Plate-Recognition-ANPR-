"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { getHealth } from "@/lib/api";

type State = "checking" | "up" | "degraded" | "down";

/** Pings /api/health on load. This also wakes a sleeping free-tier backend before the first scan. */
export default function ApiStatus() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let alive = true;
    const check = () =>
      getHealth()
        .then((h) => alive && setState(h.status === "ok" ? "up" : "degraded"))
        .catch(() => alive && setState("down"));
    check();
    const id = setInterval(check, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const label = { checking: "waking API", up: "API online", degraded: "API up, DB down", down: "API offline" }[state];
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-soft" title="Backend health">
      <span
        className={clsx(
          "h-1.5 w-1.5 rounded-full",
          state === "checking" && "animate-pulse bg-signal-deep",
          state === "up" && "bg-ok",
          state === "degraded" && "bg-signal-deep",
          state === "down" && "bg-bad",
        )}
      />
      {label}
    </span>
  );
}
