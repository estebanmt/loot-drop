import type { Dictionary } from "@/i18n";
import { IGDB_CREDIT } from "@/lib/site";

/** The IGDB credit every page carries (spec §12). */
export function SiteFooter({ dict }: { dict: Dictionary }) {
  return (
    <footer className="p-4 text-center text-sm text-muted-foreground">
      {dict.common.dataCredit}{" "}
      <a href={IGDB_CREDIT.url} className="underline underline-offset-4 hover:text-foreground">
        {IGDB_CREDIT.label}
      </a>
    </footer>
  );
}
