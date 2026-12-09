import type { Palette } from "./sprite";

/**
 * The boss designs (PLAN.md step 17): sprites drawn in code like the rest of the kit (DECISIONS L1), original
 * characters. Every design stands on the boss room's dais facing the adventurer; `e` and `E` are its eyes (they
 * flare when it wins). The game draws one a day from `DAILY_BOSSES` (`bossOfPuzzle`); the boss lab shows them all.
 */

export interface BossDesign {
  name: { "es-CL": string; en: string };
  /** What it is, for the lab and for screen readers. */
  about: string;
  rows: readonly string[];
  palette: Palette;
}

export const BOSS_DESIGNS = {
  skeleton: {
    name: { "es-CL": "Caballero esqueleto", en: "Skeleton knight" },
    about: "An armoured skeleton in steel plate with a red-plumed helm, a planted greatsword and cold blue eyes.",
    rows: [
      "............oooo......",
      "...........orrrro.....",
      "..........orrRRRro....",
      ".........omMmdoRRrro..",
      "........omMmmmdoooo...",
      ".......omMmMMmmdo.....",
      ".......omMmMmmmdo.....",
      "........oBBBBddmo.....",
      "........oEebEedmo.....",
      "........obobbdmmo.....",
      "........odbbodmooo....",
      "..oo...oMoMMboooMmo...",
      ".oyyo.oMmooooodmmMmo..",
      "..oo..omodmddmdmmmMmo.",
      ".oMmo..oomMmMmmoMMoo..",
      ".oBomooBomMmMmmdooBo..",
      ".oBodmdBodmdmddmo.obo.",
      "oooooodo.oboobBo..odMo",
      "oyyyyoo...ooBoo...oMmo",
      ".oMmo....odobodo..odmo",
      ".oMmo...oMddddMmooMmdo",
      ".oMmo...omommdoMmombmo",
      ".oMmo....oBoooBoo.obbo",
      ".oMmo...obo...obo.ooo.",
      ".oMmo..oMmo...omMo....",
      ".oMmo..omdo...odmo....",
      ".oMmo...omdo..omdmo...",
      ".oMmo...omdo...ommo...",
      ".oMmo..oddmo...omdo...",
      ".oMmo.oMmmdo...odMmo..",
      "..oo..oooooo...ooooo..",
    ],
    palette: { o: "#0b0812", b: "#ece4cd", B: "#a89375", m: "#6e7585", M: "#d0d3da", d: "#343a46", r: "#ce283c", R: "#801424", e: "#019cdc", E: "#82f2fe", y: "#de9b29" },
  },
  slime: {
    name: { "es-CL": "Rey limo", en: "Slime king" },
    about: "A squat, grinning green slime wearing a jewelled gold crown.",
    rows: [
      ".............oo.............",
      "........o...orro...o........",
      ".......oro.o.ro.o.oro.......",
      "........oyoNoynoNono........",
      "........oywowyynonNo........",
      "........onywyrrynNno........",
      ".........oywyrNynNo.........",
      ".......ooooyyyynnooo........",
      "......oGgggooooooddgoo......",
      ".....oGgwGggggggddddggo.....",
      "....oGgwGGggggggggddddgo....",
      "...oGgGGGggggggggggdddgo....",
      "...odegGgggegdgggggddddgo...",
      "..oGdEwdggdEwdggggggdddgo...",
      "..oGgddggggddgdoggggdddddo..",
      "..ogooggggggooooggggdddddo..",
      "..ogowoooooowoodggggdddddo..",
      ".oggdoowowwoowoggggddddDDdo.",
      "odgggowoooowooggggdddddDDDdo",
      "oddgggdooooodggggdddddDDDDdo",
      "oDdddgggggggggdddddddDDDDDdo",
      ".oDdddddddddddddddDDDDDDDdo.",
      "..oooooooooooooooooooooooo..",
    ],
    palette: { o: "#0b0812", g: "#57d124", d: "#299714", D: "#145408", G: "#d1fd50", y: "#ffe038", n: "#cc8c0d", N: "#724502", r: "#da1e1d", w: "#ffffff", e: "#2ec3fd", E: "#4cf8fc" },
  },
  golem: {
    name: { "es-CL": "Gólem de piedra", en: "Stone golem" },
    about: "A hunched giant of grey stone with one great fist forward, embers glowing through its cracks.",
    rows: [
      "..........ooooo...............",
      ".........oSSssso..............",
      "........oSssSsddoooo..........",
      "........odssdCddodsdooooo.....",
      "........oEedEesdokssksSsso....",
      ".......oossssskokksdoCcSsdo...",
      "......oSsossskdokkCoSSscCdo...",
      ".....oSssoSssdokkCdosSSsddo...",
      ".....ossksooookkCsskssdskko...",
      ".....odsoSsdkkksSSsdodkkCddo..",
      "......okoSSssCSScsssoodsSCdo..",
      "......osodssscssscskkodsscdko.",
      "......osdodsskdsssCkkkoddkksdo",
      "....ookddCokkdkkkkdCko.ooCSsdo",
      "..ooSSskCkoodsssdkdko..oscSCdo",
      ".oSSkssskoo.odkddCkko..osScsCo",
      "oSkSsksCdo..okdsskkddo.osScsdo",
      "oSsskkCddo..oskkkcdkko.oddsddo",
      "oddkkdkdo..osksssdkddkoSSskko.",
      "odsskdoo..oSSCkddkCsdoSsSssdo.",
      ".odddo...odscdkookscsoskSssdo.",
      "..ooo...oSSkddo..odCdoosskddo.",
      "........osskko....odSsoskdko..",
      "........oddCdo....oksskoooo...",
      "........osscddo...odkkddo.....",
      "........osssCdo...odsdddo.....",
      "........oddsCo.....oskkko.....",
      ".......oSsskddo....okssdo.....",
      "......osssddddo....osSssdo....",
      "......ooooooooo....ooooooo....",
    ],
    palette: { o: "#0b0812", s: "#6b727a", S: "#b1b8c1", d: "#3d4248", k: "#24272c", c: "#fe7200", C: "#bc3400", e: "#ff9a2e", E: "#ffe66c" },
  },
  wyvern: {
    name: { "es-CL": "Guiverno", en: "Wyvern" },
    about: "A red wyvern rearing up with jaws open, wings spread, a golden belly and a spiked tail.",
    rows: [
      "ooo........oo...oo.......ooooo",
      "oRRo......oTo.ooto.....oohRRRo",
      ".orRo.o..oTo.otTo...o.ohRrrro.",
      ".oRrRoT..oTootTo...otohrrRRo..",
      "..oRrRo.ohRRRrooo..oTRrrRRRo..",
      "..oRRRrohRhrrRRro...oRRRRRRo..",
      ".oRRrrooEerEeRoro...oRrrrRRRo.",
      ".oRrRohrRRRRRrroro..oRrRRrrRo.",
      "oRrRRoRRRRooRrorro..oRrRRRRrRo",
      "oooRRrtotooRroBrrTooRrrrRRRooo",
      "...oRrrrooRooBBRro.oRrRrRRo...",
      "...orRRorRo.odbRrooRrrRrRo....",
      "...orRRroorobdRRohRorRRRro....",
      "...oooorrrobdbRrRRorrRRRro....",
      "...o...orrobbdRRRorrooooro....",
      "........oobddbRRrrro....o..oo.",
      ".........odbbdRRroo.......oTo.",
      ".........obddbRRro.......oRo..",
      ".........oBbbdBRrroo....oTRo..",
      "..........oddbbrRRro.....oRo..",
      ".........orBbbBohRRroT....oRo.",
      "........ohRoBBBohRRoro.o.toRo.",
      "........oRRroBBoRRRorroTooRro.",
      "........oRrrroBoRRroBrrRRRrro.",
      ".........orro.ooorrroBrrrrBo..",
      "..........oro....oorooBBBBo...",
      ".........oro......oRo.oooo....",
      "......oRrRroo....oRRro........",
      "......totoooo...ototoo........",
    ],
    palette: { o: "#0b0812", R: "#c72d2f", r: "#8c1629", h: "#f54c45", b: "#ebb02e", B: "#b9731a", d: "#d59525", t: "#efddab", T: "#c8ae7c", e: "#f0a020", E: "#fef08a" },
  },
  lich: {
    name: { "es-CL": "Liche", en: "Lich" },
    about: "A hooded skull-faced sorcerer in violet robes with burning green eyes, rising from violet wisps and holding a staff topped with a green flame.",
    rows: [
      "..g........oooo..........",
      ".g.......ooLLppo.........",
      ".gg.....oLLpppppo........",
      ".gg....oLooLpppPpo.......",
      "gGgg..oLoBBoLppPPo.......",
      "gGGg..ooBbbboLppo........",
      "gGGg..ooeebeeoLpo........",
      ".tTt..ooEebEeBLpPo.......",
      ".tTt..oobbobbBLPPo.......",
      ".tTt..opobbboopPo........",
      ".tTt...opoooopPoPo.......",
      "..Tt....opoopPoppPo......",
      "..Tt...oLPPpPPppLpPo.....",
      "..ttoooLpppPpppoLppo.....",
      ".obtbLLppoppppPopppPo....",
      ".oboBoLpPoppoooooopPo....",
      ".oBBooLPPopoboLppppPo....",
      "..otoopPoooBbboLppPPo....",
      "..otoopo.oPoBooLpPPo.....",
      "..oTopo.oPppooopPPo......",
      "..oToo..oPpPpoopPoo...v..",
      "...Tt...oppPpoPpoPo..v...",
      "...Tt..opppPppooPPo..vv..",
      "...Tt..oppLPpppPPPPo..vV.",
      "...Tt..opPLpPpppPpPo..vV.",
      "...tTt.opPLpPpLpPPpPovvV.",
      ".v..Tt..oPPLpPpLpPPpvvV..",
      "v...Tt.oppPpppPpLpPPPo...",
      "vvv.TtopLPPPpppPpppPPPo.V",
      ".VvvvvvpPPPPPppPPPppvvVV.",
    ],
    palette: { o: "#0b0812", p: "#572b78", P: "#381c4c", L: "#9257b5", b: "#e8dcc4", B: "#9c876c", t: "#3f2212", T: "#6d3e20", g: "#219016", G: "#56fc25", e: "#219016", E: "#56fc25", v: "#a78bfa", V: "#7c3aed" },
  },
  mimic: {
    name: { "es-CL": "Mímico", en: "Mimic" },
    about: "The last chest bites back: a gold-banded treasure chest gaping open, with rows of teeth, a lolling red tongue and yellow eyes in the dark.",
    rows: [
      ".....oooooooooooooooooooooooooooo....",
      "....oygwLLLLLLLLLLLLLLLLLLWggGGGGo...",
      "...oygwLLLLLLLLLLLLLLLLLLWyyGGwwGGo..",
      "..oygwLLLLLLLLLLLLLLLLLLWggGGwWWwGGo.",
      "..oggWLLLLLLLLLLLLLLLLLLWggGwWWWWwGo.",
      ".oygwWWWWWWWWWWWWWWWWWWWggGGwWWWWwGo.",
      ".oygggggggggggggggggggggggGwWWWWWWwGo",
      ".owwwwwwwwwwwwwwwwwwwwwwwwGGwWWWWWwGo",
      "..ottoottoottoottoottootttwGGwWWWWwGo",
      "..oTTooTToooTooToooTTooTTtowGGwWWWwGo",
      "..oTToooTooooooooooToooTTootwGGwWWwGo",
      "...oToowoooooooooooooooTooottwGGwwGGo",
      "....o..owooooeooooooeooooootoowGGwGo.",
      "........owoooEeooooeEoooooooooowGGwo.",
      "........owoooooooooooooooooooooowGwo.",
      "...o...oooorrrrrrrooooooooooooooowo..",
      "..oTo.otooRRrRRRrrrooooToootooowwGo..",
      "..oTtooooRRrRRrorrrroooTtoottwwwGGo..",
      ".ooTToTorRrRRroTorrToooTtoowwwGGGGo..",
      "ooWwwTToRRrRRoTTtoTTtoTTtwwwGGGwwGo..",
      "oyyyWWWoRRRRroWWWWWWWWWWWWGGGwwWwGo..",
      "oygggggoRRRRoyygGgggggggggGwwWWWwGo..",
      "oygWWWWoRRRrooggWWWWWWWWggGwWWWWwGo..",
      "oygWLooRRRrogoggWLLLLLLWggGwWWWWwGo..",
      "oygWoRRRRroWggggWLLLLLLWggGwWWWWwGo..",
      "oygWLoooooLLWWWWLLLLLLLWggGwWWWWwGo..",
      "oygWLLLLLLLLLLLLLLLLLLLWggGwWWWWwGo..",
      "oygWLLLLLLLLLLLLLLLLLLLWggGwWWwwGGo..",
      "oygWLLLLLLLLLLLLLLLLLLLWggGwwwGGoo...",
      "oygWWWWWWWWWWWWWWWWWWWWWggGwGGoo.....",
      "ogggggggggggggggggggggggggGGoo.......",
      "oooooooooooooooooooooooooooo.........",
    ],
    palette: { o: "#0b0812", w: "#402015", W: "#693118", L: "#914720", y: "#feca5c", g: "#dc9b27", G: "#a86919", T: "#ffffff", t: "#e2dcd0", R: "#e21e2e", r: "#b00c25", e: "#efa41d", E: "#ffe011" },
  },
  minotaur: {
    name: { "es-CL": "Minotauro", en: "Minotaur" },
    about: "A bull-headed brute with long pale horns, a gold nose ring and red eyes, holding a double-bladed great axe.",
    rows: [
      "...........................oo.",
      "............oo........o..o.oo.",
      "oo........oooho......oaooooaAo",
      "oho.....ooFFfhHo.....oaaddaaAo",
      ".ohhoooooooohhHfoo...oaaddaaao",
      ".oHHHfFFFFoHHHofffoo.oaoadaaao",
      "..oooFFFFFfoooffFfFFooo.oooaAo",
      "...ofkFfFffffFoffFFFFo..oo.oo.",
      "....oEkkEeFfooffFFFFFfo.oo.o..",
      "....oeFFFFffofkCfFFFFfo.oo....",
      "...oFFFFFffoffccCfFffffooo....",
      "...ofhhhHfffCccccCofFFFfoo....",
      "...oyHyHHfkCcccccCoofFFoooo...",
      "...oFyyoCCcCccccCkfoofoFFFo...",
      "..ofFffoCCcCfccCffko.ooofFo...",
      ".oFFfko.oofCCCCCffo...oofFo...",
      ".oFFffo...oCcCCCfffo...oFFo...",
      ".oFFfo.....oCfCCoLLo...ooo....",
      ".oFFo....ooLoooolLffo..oo.....",
      ".oFFo...oFfoLoooLoffo..oo.....",
      ".oFfFo.oFFFFLlLLlkFFfo.oo.....",
      ".oFFfo.oFFFfollllfFFFo........",
      "..ooo..offffoLlLlfFFFo........",
      ".......offfo.olooofFFfo.......",
      "........offo..o...ookfo.......",
      ".........offo.......ofo.......",
      "........oFfo........offo......",
      ".......oLLo.........olFo......",
      "......ooooo.........ooooo.....",
    ],
    palette: { o: "#0b0812", f: "#5b361b", F: "#7d4b28", k: "#3b200f", c: "#b88454", C: "#956537", l: "#412f2b", L: "#2d1f1c", a: "#8b9ead", A: "#c8d3d9", d: "#435360", h: "#d9ceb3", H: "#988c76", y: "#d59e25", e: "#b01414", E: "#ff8a8a" },
  },
  shade: {
    name: { "es-CL": "Sombra cornuda", en: "Horned shade" },
    about: "A hunched, horned shadow with long clawed arms, glowing red eyes and a white grin, dissolving into smoke below the waist.",
    rows: [
      ".........oo...ooo..........",
      "........oho..ohho..........",
      ".......oho.oohHo...........",
      "......ohHoohHoo............",
      ".....ohHkohHo..oo..........",
      ".....oLBBHkkoobboo.........",
      ".....oBBBbbkbbBBbboo.......",
      "....oLBLBbbkkbbbBBBbo......",
      ".....oEbEekkbbkBBBBBko.....",
      ".....oBbtkkbkkBkbbBbbBo....",
      ".....otttBkkkbbbkkkBBbBoo..",
      ".....ottBkkkbbbbbkkkBbbBo..",
      "......ookkbbkbbbkbkkkkkBo..",
      "........obkbkkkbbkkboobBbo.",
      ".......obbkoookkbkko..oBbo.",
      "......oBbko...okkkko..oBo..",
      ".....oBbboo...obbkkko.oBo..",
      "....oBooo....okbkkkko.oBo..",
      "...oBo......obkkkkko.oBBo..",
      ".ooBoBo....obbkkbkkkoBBBbo.",
      "ooko.oo...obbkkbbkboookBko.",
      "o.oo.o...okkbkbkkbo...ookko",
      "o.oo....o.obkbkkbko...o.oo.",
      "..o.o..obokbkbkbkkoo....o..",
      "........okkbkkkbko.oo......",
      ".........okbbkkkbo.........",
      "......o..obkbbbkkboo..oo...",
      "......ooobkkkbbbkkbbooo....",
      "....ooooooooooooooooooooooo",
    ],
    palette: { o: "#0b0812", k: "#1a1026", b: "#291a39", B: "#492d60", L: "#875cab", t: "#ffffff", h: "#eddbb7", H: "#bca883", e: "#ff1b41", E: "#ff9aa8" },
  },
} as const satisfies Record<string, BossDesign>;

export type BossDesignId = keyof typeof BOSS_DESIGNS;
export const BOSS_DESIGN_IDS = Object.keys(BOSS_DESIGNS) as BossDesignId[];

/**
 * The bosses a day can draw (DECISIONS L5). The mimic and the horned shade stay in the lab only. Order matters only
 * as the seed of the shuffle: changing the list reshuffles every day.
 */
export const DAILY_BOSSES = ["skeleton", "slime", "golem", "wyvern", "lich", "minotaur"] as const satisfies readonly BossDesignId[];

/** The boss shown where no day applies (the lab and the art-style kit's previews). */
export const DEFAULT_BOSS: BossDesignId = DAILY_BOSSES[0];

/** A small seeded random number generator (mulberry32), so every browser and server draws the same days. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Scrambles an integer's bits (a 32-bit hash), so neighbouring cycles get unrelated seeds. */
function mix(x: number) {
  let h = x | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The pool shuffled for cycle `cycle` (each cycle is `DAILY_BOSSES.length` days). */
function cycleOrder(cycle: number): BossDesignId[] {
  const order: BossDesignId[] = [...DAILY_BOSSES];
  const random = seeded(mix(cycle ^ 0x10ad5));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** A cycle's order, its first boss swapped away if it would repeat the previous cycle's last. */
function cycleDays(cycle: number): BossDesignId[] {
  const order = cycleOrder(cycle);
  const before = cycleOrder(cycle - 1);
  if (order.length > 1 && order[0] === before[before.length - 1]) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

/**
 * The boss of puzzle number `puzzleNumber` (both modes share it): each run of `DAILY_BOSSES.length` days shows every
 * boss once in a shuffled order, and no boss appears two days running. Works for numbers ≤ 0 too (the E2E date).
 */
export function bossOfPuzzle(puzzleNumber: number): BossDesignId {
  const n = DAILY_BOSSES.length;
  const day = puzzleNumber - 1;
  const cycle = Math.floor(day / n);
  return cycleDays(cycle)[day - cycle * n];
}

export const bossSize = (id: BossDesignId) => ({ width: BOSS_DESIGNS[id].rows[0].length, height: BOSS_DESIGNS[id].rows.length });
