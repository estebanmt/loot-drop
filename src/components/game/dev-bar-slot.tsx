import type { ComponentProps } from "react";

import type { DevBar as DevBarType } from "./dev-bar";

/**
 * The dev bar where a page shows it (server component). It's imported only under `npm run dev`: `NODE_ENV` is fixed
 * at build time, so a production build drops the import and the bar's code never reaches the browser (step 26).
 */
export async function DevBarSlot(props: ComponentProps<typeof DevBarType>) {
  if (process.env.NODE_ENV !== "development") return null;
  const { DevBar } = await import("./dev-bar");
  return <DevBar {...props} />;
}
