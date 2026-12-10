import type { Dictionary } from "@/i18n";
import { IGDB_CREDIT } from "@/lib/site";

/** The IGDB credit every page carries (spec §12). The home draws it in its own colours (`className`). */
export function SiteFooter({ dict, className = "p-4 text-sm text-muted-foreground" }: { dict: Dictionary; className?: string }) {
  return (
    <footer className={`text-center ${className}`} data-testid="site-footer">
      {dict.common.dataCredit}{" "}
      <a href={IGDB_CREDIT.url} className="underline underline-offset-4 hover:text-foreground">
        {IGDB_CREDIT.label}
      </a>
    </footer>
  );
}
