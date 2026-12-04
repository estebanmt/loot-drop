import { notFound } from "next/navigation";

/**
 * Dev tools (inspection pages, design labs, date override) only exist under `npm run dev` (D16).
 * Every deployed build — Vercel production included — runs with NODE_ENV=production and gets a 404.
 */
export function devToolsEnabled(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv === "development";
}

/** Call first in a dev-only page or route: renders the 404 page outside development. */
export function requireDevTools(): void {
  if (!devToolsEnabled()) notFound();
}
