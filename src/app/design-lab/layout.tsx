import type { Metadata } from "next";

import { requireDevTools } from "@/lib/dev/guard";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Every design lab (spec §10.2) is dev only: this guard renders the 404 page in any deployed build (D16). */
export default function DesignLabLayout({ children }: LayoutProps<"/design-lab">) {
  requireDevTools();
  return children;
}
