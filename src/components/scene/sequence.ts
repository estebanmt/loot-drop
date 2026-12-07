import { GAME_CONFIG } from "@/config/game";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { resolvePlan, roomToRoomLimitMs, type PhaseStep, type Timings } from "./transition";

/**
 * What happens in a room after an answer, as a small state machine (PLAN.md step 15, DECISIONS L3). The room screen
 * feeds it the server's replies and plays its phases in order; the chest effects run on the reveal timeline.
 *
 *   open ──retry──▶ open (the input shakes, the scene doesn't move; Normal's first wrong guess, spec §3)
 *   open ──correct / wrong / timeout──▶ playing (walk to the chest, try it, loot or failure, the way out)
 *   playing ──phase done…──▶ next (start the next room) │ finished (the last room)
 *   next ──room started──▶ open
 */

/** What the chest shows: loot of a tier, a locked chest (wrong answer) or an empty, dusty one (timeout). */
export type ChestPlay = { kind: "loot"; tier: Tier } | { kind: "locked" } | { kind: "dust" };

export type AnswerEvent = { type: "correct"; tier: Tier } | { type: "wrong"; retryAllowed: boolean } | { type: "timeout" };

type AnswerReply = { valid: true; tier: Tier } | { valid: false; retryAllowed: boolean; timedOut: boolean };

/** The server's reply as an event. A late answer is a timeout, even when it was right (D33). */
export function answerEvent(reply: AnswerReply): AnswerEvent {
  if (reply.valid) return { type: "correct", tier: reply.tier };
  if (reply.timedOut) return { type: "timeout" };
  return { type: "wrong", retryAllowed: reply.retryAllowed };
}

export const chestPlay = (event: AnswerEvent): ChestPlay =>
  event.type === "correct" ? { kind: "loot", tier: event.tier } : event.type === "timeout" ? { kind: "dust" } : { kind: "locked" };

/** Dev "force tier" (`npm run dev` only): how every resolved room looks, whatever the answer was. */
export const FORCED_REVEALS = [...TIERS, "wrong", "timeout"] as const;
export type ForcedReveal = (typeof FORCED_REVEALS)[number];

/** Replaces a resolving event by the forced one. A retry stays a retry: the room is still open on the server. */
export function forceEvent(event: AnswerEvent, forced: ForcedReveal | null): AnswerEvent {
  if (!forced || (event.type === "wrong" && event.retryAllowed)) return event;
  if (forced === "wrong") return { type: "wrong", retryAllowed: false };
  if (forced === "timeout") return { type: "timeout" };
  return { type: "correct", tier: forced };
}

/** When each part of the reveal happens, in ms from the start of the `chestOpen` phase (the adventurer at the chest). */
export interface RevealTimeline {
  /** The lid opens (a timeout's chest too; a locked chest starts rattling a little earlier). */
  openAt: number;
  /** The item has risen above the chest. */
  riseEnd: number;
  /** The outcome's label appears. */
  labelAt: number;
  /** The hold ends: the item leaves for its slot, the adventurer walks out. */
  holdEnd: number;
  /** The item is in its slot (== `holdEnd` when nothing flies). */
  flyEnd: number;
  /** The last effect has faded. */
  until: number;
}

export type RevealTimings = typeof GAME_CONFIG.reveal;

/** The reveal's timeline from the phases the room screen will play, so the effects and the phases agree. */
export function revealTimeline(play: ChestPlay, steps: readonly PhaseStep[], reduced: boolean, r: RevealTimings = GAME_CONFIG.reveal): RevealTimeline {
  const open = steps.find((s) => s.phase === "chestOpen")?.ms ?? 0;
  const hold = steps.find((s) => s.phase === "reveal" || s.phase === "miss")?.ms ?? 0;
  const holdEnd = open + hold;
  const loot = play.kind === "loot";
  const until = loot ? holdEnd + r.raysFadeMs : holdEnd + r.failLingerMs;
  if (reduced) return { openAt: 0, riseEnd: 0, labelAt: 0, holdEnd, flyEnd: holdEnd, until };
  const openAt = Math.min(r.lidOpensAtMs, open);
  if (!loot) return { openAt, riseEnd: openAt, labelAt: openAt, holdEnd, flyEnd: holdEnd, until };
  const riseEnd = openAt + r.riseMs;
  const flyEnd = holdEnd + r.flyToSlotMs;
  return { openAt, riseEnd, labelAt: Math.max(openAt, riseEnd - r.labelLeadMs), holdEnd, flyEnd, until: Math.max(until, flyEnd) };
}

export type SequenceState =
  | { status: "open"; retries: number }
  | {
      status: "playing";
      play: ChestPlay;
      steps: PhaseStep[];
      index: number;
      timeline: RevealTimeline;
      /** The room-to-room limit for this outcome (`maxRoomToRoomMs` + the tier's extra hold). */
      limitMs: number;
      last: boolean;
    }
  | { status: "next" }
  | { status: "finished" };

export const OPEN_ROOM: SequenceState = { status: "open", retries: 0 };

export interface SequenceContext {
  /** The run's last room: the sequence ends after the outcome. */
  last: boolean;
  reduced: boolean;
  timings?: Timings;
  reveal?: RevealTimings;
}

/** An answer (or the timer running out) in an open room. Anything else is ignored. */
export function onAnswer(state: SequenceState, event: AnswerEvent, ctx: SequenceContext): SequenceState {
  if (state.status !== "open") return state;
  if (event.type === "wrong" && event.retryAllowed) return { status: "open", retries: state.retries + 1 };
  const play = chestPlay(event);
  const tier = play.kind === "loot" ? play.tier : null;
  const t = ctx.timings ?? GAME_CONFIG.transitions;
  const steps = resolvePlan(tier, ctx.last, ctx.reduced, t);
  return {
    status: "playing",
    play,
    steps,
    index: 0,
    timeline: revealTimeline(play, steps, ctx.reduced, ctx.reveal),
    limitMs: roomToRoomLimitMs(tier, t),
    last: ctx.last,
  };
}

/** The current phase has played. */
export function onPhaseDone(state: SequenceState): SequenceState {
  if (state.status !== "playing") return state;
  if (state.index + 1 < state.steps.length) return { ...state, index: state.index + 1 };
  return state.last ? { status: "finished" } : { status: "next" };
}

/** The next room's input is active (its timer runs). */
export const onRoomStarted = (state: SequenceState): SequenceState => (state.status === "next" ? OPEN_ROOM : state);

export const currentStep = (state: SequenceState): PhaseStep | null => (state.status === "playing" ? state.steps[state.index] : null);
