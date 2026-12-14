import type { Locale } from "@/lib/site";

/**
 * The error pages' words (`error.tsx`, `global-error.tsx`), in both languages. They live here rather than only in the
 * dictionaries because those pages are in every page's bundle: importing the dictionaries there would ship both to
 * every visitor (step 26). The dictionaries spread them into their `errors` section, so the words exist once.
 */
export const ERROR_PAGE = {
  "es-CL": {
    errorTitle: "Algo salió mal",
    errorBody: "El cofre se trabó. Intenta de nuevo; si sigue fallando, vuelve al inicio.",
    errorArt: "Un cofre trabado",
    retry: "Reintentar",
    home: "Volver al inicio",
  },
  en: {
    errorTitle: "Something went wrong",
    errorBody: "The chest got stuck. Try again; if it keeps failing, go back home.",
    errorArt: "A stuck chest",
    retry: "Try again",
    home: "Back to home",
  },
} satisfies Record<Locale, Record<string, string>>;
