import type { Metadata } from "next";

/** The admin pages (PLAN.md step 23). Each page checks the session itself; this layout only sets the metadata. */
export const metadata: Metadata = {
  title: "Admin · Loot Drop",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <main className="flex-1">{children}</main>;
}
