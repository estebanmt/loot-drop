import type { Locale } from "@/lib/site";

/**
 * The home lab's own words (PLAN.md step 20): those of homes A–G and of step 28's look controls. The home's words
 * (`home.*`: H's, moved into `src/i18n` in step 21, and the tagline, puzzle number, countdown and rules) come from
 * the game's dictionary; `useHomeView` puts both in `copy`.
 */
export const COPY = {
  "es-CL": {
    change: "Cambiar",
    character: "Personaje: {name}",
    todaysBoss: "Jefe de hoy",
    bossNeeds: "Normal pide {normal} GS · Hardcore {hardcore} GS",
    needs: "El jefe pide {gs} GS",
    // A · entrance
    chooseDoor: "Elige una puerta",
    // B · quest board
    board: "Tablón de misiones",
    newQuests: "Misiones nuevas en {time}",
    wanted: "Se busca",
    reward: "Botín",
    accept: "Aceptar misión",
    completed: "Cumplida",
    failed: "Fallida",
    underway: "En curso",
    // C · title screen
    pressStart: "Elige un modo",
    language: "Idioma",
    // D · map
    choosePath: "Elige tu camino",
    camp: "Campamento",
    // E · gatehouse
    gsSoFar: "{gs} GS hasta ahora",
    // F, G · camp by the castle
    whichWay: "¿Qué camino tomamos hoy?",
    newIn: "Nuevo en {time}",
    // H · camp by the castle, G's scene with F's tabs
    prevLook: "Personaje anterior",
    nextLook: "Siguiente personaje",
  },
  en: {
    change: "Change",
    character: "Character: {name}",
    todaysBoss: "Today's boss",
    bossNeeds: "Normal needs {normal} GS · Hardcore {hardcore} GS",
    needs: "The boss needs {gs} GS",
    chooseDoor: "Choose a door",
    board: "Quest board",
    newQuests: "New quests in {time}",
    wanted: "Wanted",
    reward: "Loot",
    accept: "Accept quest",
    completed: "Done",
    failed: "Failed",
    underway: "Underway",
    pressStart: "Choose a mode",
    language: "Language",
    choosePath: "Choose your path",
    camp: "Camp",
    gsSoFar: "{gs} GS so far",
    whichWay: "Which way today?",
    newIn: "New in {time}",
    prevLook: "Previous character",
    nextLook: "Next character",
  },
} satisfies Record<Locale, Record<string, string>>;

export type Copy = (typeof COPY)["es-CL"];
