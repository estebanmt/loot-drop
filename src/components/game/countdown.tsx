"use client";

import { useEffect, useState } from "react";

import { format } from "@/i18n/format";
import { nextResetAt } from "@/lib/puzzles/day";

const pad = (n: number) => String(n).padStart(2, "0");

/** "Next puzzle in 05:12:09", ticking every second (spec §8). */
export function Countdown({ template }: { template: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return <span className="invisible">{format(template, { time: "00:00:00" })}</span>;
  const s = Math.max(0, Math.floor((nextResetAt(new Date(now)).getTime() - now) / 1000));
  return <span>{format(template, { time: `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` })}</span>;
}
