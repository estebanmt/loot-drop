import type { ComponentType } from "react";

import { BoardHome } from "./board";
import { CampDialogueHome } from "./camp-dialogue";
import { CampMixHome } from "./camp-mix";
import { CampTabsHome } from "./camp-tabs";
import { EntranceHome } from "./entrance";
import { GatehouseHome } from "./gatehouse";
import { MapHome } from "./map";
import type { HomeProps } from "./shared";
import { TitleHome } from "./title";

/** The home-screen lab's eight homes (PLAN.md step 20), with what each does well and badly. F and G follow your sketch (docs/screenshots/reference_main_menu.png); H combines G's top and F's bottom. */

export const HOME_IDS = ["entrance", "board", "title", "map", "gatehouse", "camp-tabs", "camp-dialogue", "camp-mix"] as const;
export type HomeId = (typeof HOME_IDS)[number];
export const isHomeId = (v: unknown): v is HomeId => HOME_IDS.includes(v as HomeId);

export const HOMES: { id: HomeId; letter: string; title: string; Component: ComponentType<HomeProps>; summary: string; good: string[]; bad: string[] }[] = [
  {
    id: "entrance",
    letter: "A",
    title: "Dungeon entrance, two doors",
    Component: EntranceHome,
    summary:
      "The day's dungeon from outside: Normal's wooden door and Hardcore's iron one, with the skull. An open door is still to play; a finished mode's door is shut with a gold seal (win) or a red cross (loss). The adventurer waits between them. A plaque under each door has the rules and today's state.",
    good: ["The choice is literally two doors: reads at a glance", "Door state (open / sealed) shows the day without reading", "Room for the adventurer and \"change\""],
    bad: ["The plaques are narrow on phones (rules wrap to 2–3 lines)", "No sight of the loot or the boss before playing"],
  },
  {
    id: "board",
    letter: "B",
    title: "Quest board",
    Component: BoardHome,
    summary:
      "A tavern notice board: one quest per mode pinned to it, with the rules as fine print and its loot row filling as the run goes, and a wanted poster of today's boss. A finished quest gets a stamp, \"Cumplida\" in gold ink or \"Fallida\" in red.",
    good: ["Teases today's boss (the wanted poster)", "The stamp makes a finished day feel done", "Most text room: rules are easy to read"],
    bad: ["Light paper, like the receipt in the result lab, breaks from the dark dungeon", "No adventurer: the picker would need its own spot", "Busiest on phones"],
  },
  {
    id: "title",
    letter: "C",
    title: "Title screen with a menu",
    Component: TitleHome,
    summary:
      "An old console game's start screen: the logo, the adventurer by a glowing chest, and a menu (Normal, Hardcore, stats, language) with a blinking cursor; the arrow keys move it. Each mode's entry has its rules and today's state. The countdown sits where \"PRESS START\" would.",
    good: ["Most compact: everything fits on the smallest phone with room to spare", "Keyboard-friendly, feels like a game", "Language and stats are just menu entries"],
    bad: ["The modes are list rows, not big targets", "Nothing shows the loot found; the state is text only", "The menu metaphor is less obvious on touch"],
  },
  {
    id: "map",
    letter: "D",
    title: "Map with two paths",
    Component: MapHome,
    summary:
      "An overworld from above: from the camp (the adventurer) one path climbs to Normal's cave, the other to Hardcore's tower, each with seven stones, one per room. Resolved rooms take their item's tier colour (a cross for an empty slot), the room being played glows, and a finished dungeon flies a gold or red flag.",
    good: ["Shows the shape of a run: seven rooms, then the dungeon", "Progress and loot are visible on the map itself", "The camp is a natural home for the adventurer and \"change\""],
    bad: ["The stones are small on phones (5 px squares at 3×)", "The cards sit below the map, apart from their paths", "The most new art to maintain"],
  },
  {
    id: "gatehouse",
    letter: "E",
    title: "Gatehouse (recommended)",
    Component: GatehouseHome,
    summary:
      "My pick. The game's own first room as a hero, the adventurer inside (with \"change\") and today's boss as a shadow in the lit doorway, its eyes showing. Below, a card per mode on the result screen's stone: name, rules, the seven slots filling as the run goes (the share row, with the inventory's icons) and the state, the button on the right.",
    good: ["Matches the room and the result screen: same stone, gold and red, same slot icons", "Big, readable cards with one clear button each", "Teases the boss and hosts the adventurer without crowding the choice"],
    bad: ["Less of a \"place\" than the doors or the map", "The boss shadow is cropped by the doorway for the tallest bosses"],
  },
  {
    id: "camp-tabs",
    letter: "F",
    title: "Camp by the castle, mode tabs (your sketch)",
    Component: CampTabsHome,
    summary:
      "The adventurer camps by a fire; a road winds from their feet to today's castle, far back on the right. Two tabs under the scene give each mode's name and today's state; choosing Hardcore lights the castle red (halo, windows, sky). Below: the chosen mode's rules, its seven slots and one big button. The castle's flag turns gold once the chosen mode is won, black once lost.",
    good: ["Calm scene with one clear call to action", "The red castle makes Hardcore feel dangerous before you start", "Select, then enter: works the same on touch and with a mouse"],
    bad: ["Only one mode's rules and slots show at a time", "Two taps to start Hardcore (select, then enter)"],
  },
  {
    id: "camp-dialogue",
    letter: "G",
    title: "Camp by the castle, interface in the world (your sketch)",
    Component: CampDialogueHome,
    summary:
      "The same camp with the interface placed in it: the title in the sky, the puzzle number and countdown on a signpost by the road, the stats in the journal by the bedroll, the language among the stars. The adventurer asks \"Which way today?\" in an RPG dialogue box, one line per mode with its rules and state; pointing at Hardcore (hover, focus, arrow keys) lights the castle red, and choosing a line enters it.",
    good: ["The most game-like: the menu is the adventurer talking", "Both modes' rules and states visible at once", "One tap to start either mode"],
    bad: ["On touch there's no hover, so the red castle only flashes as you tap", "The signpost shows the countdown as \"⏳ 05:12:09\" (the words are for screen readers)", "Text over the scene needs care as sizes change"],
  },
  {
    id: "camp-mix",
    letter: "H",
    title: "Camp by the castle, G's scene with F's tabs (chosen: the game's home since step 21)",
    Component: CampMixHome,
    summary:
      "One rule: inside the scene is pixel art, outside it is clean modern UI. Inside: the logo in the sky on the scene's own grid (Jersey 10's letters, outline, highlight and drop); a signpost beside the road, snapped to the grid, with nails and a thick post, in a pixel font, centred: the puzzle number at the top, then \"Nuevo puzzle en\" and the countdown with a pixel hourglass; ◀ ▶ by the adventurer (tapping the adventurer changes the look too). Outside: Estadísticas and ES/EN in a header, the tagline, the tabs and the chosen mode's panel with stepped corners and \"Botín de hoy n/7\". Choosing Hardcore lights the castle red. Since step 21 this frame draws the game's own home (HomeScreen) with the sample; the look arrows are the lab's until step 28.",
    good: [
      "Everything in the scene shares one pixel grid; the controls outside look like controls",
      "The sign says what the countdown counts",
      "Every control in the scene is at least 44 px to tap",
    ],
    bad: [
      "Two taps to start Hardcore (select, then enter)",
      "On a 1× screen the sign's smallest words are a touch soft (Windows draws Jersey 10 at its native size with some smoothing); 2× and 3× phones are sharp",
      "A second font to load (Jersey 10)",
    ],
  },
];
