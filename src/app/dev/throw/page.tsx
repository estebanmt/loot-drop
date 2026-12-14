import { requireDevTools } from "@/lib/dev/guard";

/** Dev only (404 in production): a page that fails while rendering, so the error page can be seen and tested (step 26). */
export default function ThrowPage() {
  requireDevTools();
  throw new Error("dev: this page always fails, to show the error page");
}
