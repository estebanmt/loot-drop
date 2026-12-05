"use client";

import { useEffect, useRef, useState } from "react";

import { format, type Dictionary } from "@/i18n";

/**
 * Counts down to `endsAtMs` on the server's clock (`clockOffsetMs` = server − browser). Calls `onExpire` once
 * at 0; the server still accepts answers for a short grace after that (D14).
 */
export function Timer({
  endsAtMs,
  clockOffsetMs,
  totalSeconds,
  onExpire,
  dict,
}: {
  endsAtMs: number;
  clockOffsetMs: number;
  totalSeconds: number;
  onExpire: () => void;
  dict: Dictionary;
}) {
  const remaining = () => Math.max(0, endsAtMs - (Date.now() + clockOffsetMs));
  const [left, setLeft] = useState(remaining);
  const expired = useRef(false);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    expired.current = false;
    const tick = () => {
      const ms = Math.max(0, endsAtMs - (Date.now() + clockOffsetMs));
      setLeft(ms);
      if (ms === 0 && !expired.current) {
        expired.current = true;
        expire.current();
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [endsAtMs, clockOffsetMs]);

  const seconds = Math.ceil(left / 1000);
  const share = Math.min(1, left / (totalSeconds * 1000));
  return (
    <div className="space-y-1" data-testid="timer" aria-live="off">
      <div className={`text-center font-mono text-2xl tabular-nums ${seconds <= 5 ? "text-red-400" : ""}`}>
        {format(dict.run.seconds, { seconds })}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded bg-muted">
        <div className={`h-full ${seconds <= 5 ? "bg-red-500" : "bg-foreground/70"}`} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
