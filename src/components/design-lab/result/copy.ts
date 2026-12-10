import type { Locale } from "@/lib/site";

/**
 * The lab's own words for the layouts not chosen (PLAN.md step 18). The chosen layout's words are in the game's
 * dictionary (`src/i18n`, `result`), which every layout uses for them.
 */
export const COPY = {
  "es-CL": {
    inventory: "Inventario",
    receipt: "Recibo de botín",
    room: "Sala {room}",
    timeout: "Tiempo agotado",
    wrong: "Incorrecta",
    showAnswers: "Ver respuestas",
    hideAnswers: "Ocultar",
    shareText: "Texto para compartir",
    total: "Total",
    bossNeeds: "El jefe pide",
    strikes: "Golpes",
    tapItem: "Toca un objeto para ver sus respuestas.",
    bossCell: "El jefe",
    fightSummary: "Cada objeto golpeó al jefe por su GS.",
    empty: "Vacío",
    thanks: "Gracias por jugar",
  },
  en: {
    inventory: "Inventory",
    receipt: "Loot receipt",
    room: "Room {room}",
    timeout: "Out of time",
    wrong: "Wrong",
    showAnswers: "Show answers",
    hideAnswers: "Hide",
    shareText: "Share text",
    total: "Total",
    bossNeeds: "Boss needs",
    strikes: "Strikes",
    tapItem: "Tap an item to see its answers.",
    bossCell: "The boss",
    fightSummary: "Each item struck the boss for its GS.",
    empty: "Empty",
    thanks: "Thanks for playing",
  },
} satisfies Record<Locale, Record<string, string>>;

export type Copy = (typeof COPY)["es-CL"];
