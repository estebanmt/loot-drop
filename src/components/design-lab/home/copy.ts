import type { Locale } from "@/lib/site";

/**
 * The home lab's own words (PLAN.md step 20). The existing home words (`home.*`: tagline, puzzle number, countdown,
 * the modes' one-line explanations) come from the game's dictionary; step 21 moves the chosen home's new words from
 * here into `src/i18n`.
 */
export const COPY = {
  "es-CL": {
    fresh: "Sin jugar hoy",
    playing: "En curso · sala {room} de 7",
    done: "GS {gs} · {outcome}",
    enter: "Entrar",
    continue: "Continuar",
    seeResult: "Ver resultado",
    change: "Cambiar",
    character: "Personaje: {name}",
    todaysBoss: "Jefe de hoy",
    bossNeeds: "Normal pide {normal} GS · Hardcore {hardcore} GS",
    needs: "El jefe pide {gs} GS",
    statsSoon: "El modal de estadísticas se diseña y construye en el paso 21. Aquí solo va el botón.",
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
    campLabel: "El aventurero acampa cerca del castillo de hoy",
    campLabelRed: "El castillo de hoy brilla en rojo: Hardcore",
    modes: "Modos",
    ctaMode: "{cta}: {mode}",
    whichWay: "¿Qué camino tomamos hoy?",
    newIn: "Nuevo en {time}",
    // H · camp by the castle, G's scene with F's tabs
    signNext: "Nuevo puzzle en",
    loot: "Botín de hoy {n}/7",
    prevLook: "Personaje anterior",
    nextLook: "Siguiente personaje",
  },
  en: {
    fresh: "Not played today",
    playing: "In progress · room {room} of 7",
    done: "GS {gs} · {outcome}",
    enter: "Enter",
    continue: "Continue",
    seeResult: "See result",
    change: "Change",
    character: "Character: {name}",
    todaysBoss: "Today's boss",
    bossNeeds: "Normal needs {normal} GS · Hardcore {hardcore} GS",
    needs: "The boss needs {gs} GS",
    statsSoon: "The stats modal is designed and built in step 21. Only the button is here.",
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
    campLabel: "The adventurer camps near today's castle",
    campLabelRed: "Today's castle glows red: Hardcore",
    modes: "Modes",
    ctaMode: "{cta}: {mode}",
    whichWay: "Which way today?",
    newIn: "New in {time}",
    signNext: "New puzzle in",
    loot: "Today's loot {n}/7",
    prevLook: "Previous character",
    nextLook: "Next character",
  },
} satisfies Record<Locale, Record<string, string>>;

export type Copy = (typeof COPY)["es-CL"];
