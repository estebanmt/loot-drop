/**
 * Simple player models for the tuning simulator (PLAN.md step 25). Nothing here is measured from real players yet
 * (there are only a handful of dev runs); the numbers are guesses, chosen so each model behaves as its name says and
 * so the "mixed" model roughly matches the dev runs played so far (5 finished runs: Normal GS 180–200 and one 390,
 * about 4 in 10 first guesses wrong, right answers in 5–15 s, typically 8; one Hardcore run with 1 room of 7 and 4
 * of its 5 guesses wrong). Once real players exist, the tuning panel (`/admin/tuning`) replaces them.
 *
 * How a simulated player plays a room:
 *
 * 1. **Knowing games.** The player knows each valid game with probability
 *    `1 / (1 + exp(−(popularity − knowledge) / spread))`, popularity being the game's catalogue-wide (blended)
 *    popularity, 0–1. So niche rooms, whose games are all obscure, are harder, as they are for people. `knowledge`
 *    is drawn per run around the model's value (`knowledgeSd`): players of one model differ.
 * 2. **Choosing.** Among the valid games they know, they pick one with weight `p^aim` (`p`: how well they know it):
 *    a large positive `aim` names the best-known game that comes to mind (Common), 0 any game they know, a negative
 *    `aim` hunts for the least-known one they're sure of (Legendary). Normal's retry uses `retryAim` (after a miss,
 *    players play safer). `Infinity` / `-Infinity` always take the best- / least-known game they know.
 * 3. **Mistakes.** The guess is wrong (the player is sure it fits, the catalogue disagrees) with probability
 *    `mistake[mode] + mistakeObscure · (1 − p)`: obscure picks go wrong more often, and Hardcore's two-facet
 *    categories ("JRPGs on the Saturn") catch more confident guesses than Normal's single facet.
 * 4. **Time.** Each guess takes `typingSeconds[mode]` (Hardcore's autocomplete needs 4 letters and shows no covers)
 *    plus a thinking time drawn from a log-normal with median `thinkSeconds · (1 + 1 / known)` (one game in mind
 *    takes twice as long to find as many) and spread `thinkSigma`. A guess not made within the room's timer is a
 *    timeout.
 * 5. **Blank.** A player who knows no valid game (or none left) types a wild guess with probability `blankGuess`
 *    (a wrong answer), else lets the timer run out.
 */
export interface PlayerModel {
  id: string;
  description: string;
  /** Popularity at which a game is known half the time. */
  knowledge: number;
  /** Spread of `knowledge` between players of this model (standard deviation). */
  knowledgeSd: number;
  /** Width of the knowing curve: 0.08 means a game 0.08 above `knowledge` is known 73 % of the time. */
  spread: number;
  aim: number;
  retryAim: number;
  mistake: Readonly<Record<"normal" | "hardcore", number>>;
  mistakeObscure: number;
  thinkSeconds: number;
  thinkSigma: number;
  typingSeconds: Readonly<Record<"normal" | "hardcore", number>>;
  blankGuess: number;
}

const TYPING = { normal: 3, hardcore: 4 } as const;

export const PLAYER_MODELS: readonly PlayerModel[] = [
  {
    id: "casual",
    description: "names the popular games: knows the big hits and says the first one that comes to mind",
    knowledge: 0.68,
    knowledgeSd: 0.06,
    spread: 0.07,
    aim: 4,
    retryAim: 6,
    mistake: { normal: 0.2, hardcore: 0.3 },
    mistakeObscure: 0.25,
    thinkSeconds: 5,
    thinkSigma: 0.5,
    typingSeconds: TYPING,
    blankGuess: 0.6,
  },
  {
    id: "mixed",
    description: "mixed knowledge: a fan who knows well past the hits and names any game they know",
    knowledge: 0.5,
    knowledgeSd: 0.07,
    spread: 0.08,
    aim: 0,
    retryAim: 2,
    mistake: { normal: 0.2, hardcore: 0.35 },
    mistakeObscure: 0.3,
    thinkSeconds: 6,
    thinkSigma: 0.5,
    typingSeconds: TYPING,
    blankGuess: 0.5,
  },
  {
    id: "hunter",
    description: "the expert who hunts rare loot: knows deep cuts and picks the least-known game they're sure of",
    knowledge: 0.36,
    knowledgeSd: 0.06,
    spread: 0.08,
    aim: -2,
    retryAim: 1,
    mistake: { normal: 0.15, hardcore: 0.3 },
    mistakeObscure: 0.35,
    thinkSeconds: 7,
    thinkSigma: 0.5,
    typingSeconds: TYPING,
    blankGuess: 0.4,
  },
  {
    id: "slow",
    description: "times out often: mixed knowledge, but slow to think of an answer (Hardcore's 15 s rarely suffice)",
    knowledge: 0.52,
    knowledgeSd: 0.07,
    spread: 0.08,
    aim: 0,
    retryAim: 2,
    mistake: { normal: 0.2, hardcore: 0.35 },
    mistakeObscure: 0.3,
    thinkSeconds: 12,
    thinkSigma: 0.6,
    typingSeconds: TYPING,
    blankGuess: 0.3,
  },
];

/**
 * Who "the players" are when reading the win rate: shares of each model, in percent. A daily trivia game draws fans
 * more than passers-by, so the mixed model leads.
 */
export const DEFAULT_MIX: Readonly<Record<string, number>> = { casual: 30, mixed: 40, hunter: 15, slow: 15 };

export function modelById(id: string, models: readonly PlayerModel[] = PLAYER_MODELS): PlayerModel {
  const model = models.find((m) => m.id === id);
  if (!model) throw new Error(`Unknown player model "${id}" (known: ${models.map((m) => m.id).join(", ")})`);
  return model;
}

/** Parses "casual=30,mixed=40" into shares; every model must be known and the shares positive. */
export function parseMix(text: string, models: readonly PlayerModel[] = PLAYER_MODELS): Record<string, number> {
  const mix: Record<string, number> = {};
  for (const part of text.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [id, value] = part.split("=");
    modelById(id, models);
    const share = Number(value);
    if (!Number.isFinite(share) || share < 0) throw new Error(`Bad share in "${part}"`);
    mix[id] = share;
  }
  if (!Object.values(mix).some((v) => v > 0)) throw new Error("The mix needs at least one model with a share above 0");
  return mix;
}
