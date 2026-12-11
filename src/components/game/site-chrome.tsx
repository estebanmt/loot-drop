"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The site's shared header and footer, on every page but the home (DECISIONS L7) and the admin pages, which draw
 * their own.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  return path === "/" || path === "/admin" || path.startsWith("/admin/") ? null : children;
}
