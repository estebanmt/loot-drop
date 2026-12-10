"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The site's shared header and footer, on every page but the home, which draws its own (DECISIONS L7). */
export function SiteChrome({ children }: { children: ReactNode }) {
  return usePathname() === "/" ? null : children;
}
