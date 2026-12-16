import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { TIERS } from "@/lib/rarity/tiers";

import {
  answerEvent,
  currentStep,
  forceEvent,
  onAnswer,
  onConfirm,
  onPhaseDone,
  onRoomStarted,
  OPEN_ROOM,
  revealTimeline,
  WAITING,
  type AnswerEvent,
  type SequenceContext,
  type SequenceState,
} from "./sequence";
import { advanceLimitMs, advancePlan, outcomePlan, planMs } from "./transition";

const T = GAME_CONFIG.transitions;
const R = GAME_CONFIG.reveal;
const ROOM: SequenceContext = { last: false, reduced: false };

type Playing = Extract<SequenceState, { status: "playing" }>;

function playing(state: SequenceState): Playing {
  assert.equal(state.status, "playing");
  return state as Playing;
}

/** Plays every phase to the end; returns the phases seen and the final state. */
function runThrough(state: SequenceState) {
  const phases: string[] = [];
  for (let step = currentStep(state); step; step = currentStep(state)) {
    phases.push(step.phase);
    state = onPhaseDone(state);
  }
  return { phases, state };
}

/** Plays the outcome, goes on from the wait, plays the way into the next room. */
function throughTheWait(state: SequenceState, reduced = false) {
  const outcome = runThrough(state);
  assert.deepEqual(outcome.state, WAITING);
  const advance = runThrough(onConfirm(outcome.state, reduced));
  return { phases: [...outcome.phases, "(wait)", ...advance.phases], state: advance.state };
}

describe("answer replies as events", () => {
  it("correct, retry, wrong, timeout, late", () => {
    assert.deepEqual(answerEvent({ valid: true, tier: "epic" }), { type: "correct", tier: "epic" });
    assert.deepEqual(answerEvent({ valid: false, retryAllowed: true, timedOut: false }), { type: "wrong", retryAllowed: true });
    assert.deepEqual(answerEvent({ valid: false, retryAllowed: false, timedOut: false }), { type: "wrong", retryAllowed: false });
    // A late answer is a timeout, even when it was right (D33).
    assert.deepEqual(answerEvent({ valid: false, retryAllowed: false, timedOut: true }), { type: "timeout" });
  });
});

describe("chest sequence: correct", () => {
  for (const tier of TIERS) {
    it(`${tier}: the loot rises, holds and flies to its slot, the game waits, then the way into the next room`, () => {
      const s = playing(onAnswer(OPEN_ROOM, { type: "correct", tier }, ROOM));
      assert.deepEqual(s.play, { kind: "loot", tier });
      const { phases, state } = throughTheWait(s);
      assert.deepEqual(phases, ["walkToChest", "chestOpen", "reveal", "(wait)", "walkOut", "fadeOut", "walkIn"]);
      assert.equal(state.status, "next");
      assert.deepEqual(onRoomStarted(state), OPEN_ROOM);
      assert.ok(planMs(s.steps) <= s.limitMs, `${planMs(s.steps)} > ${s.limitMs}`);
    });
  }

  it("Epic holds 250 ms and Legendary 500 ms longer, and their limit grows by as much", () => {
    const hold = (tier: "rare" | "epic" | "legendary") => playing(onAnswer(OPEN_ROOM, { type: "correct", tier }, ROOM));
    assert.equal(hold("epic").timeline.holdEnd - hold("rare").timeline.holdEnd, 250);
    assert.equal(hold("legendary").timeline.holdEnd - hold("rare").timeline.holdEnd, 500);
    assert.equal(hold("rare").limitMs, T.maxOutcomeMs);
    assert.equal(hold("epic").limitMs, T.maxOutcomeMs + 250);
    assert.equal(hold("legendary").limitMs, T.maxOutcomeMs + 500);
  });

  it("the last room ends after the reveal: no wait, the boss follows on its own (D43)", () => {
    const { phases, state } = runThrough(onAnswer(OPEN_ROOM, { type: "correct", tier: "rare" }, { ...ROOM, last: true }));
    assert.deepEqual(phases, ["walkToChest", "chestOpen", "reveal"]);
    assert.equal(state.status, "finished");
    assert.equal(onRoomStarted(state), state, "a finished run starts no room");
  });
});

describe("chest sequence: retry (Normal's first wrong guess)", () => {
  it("the room stays open, the input shakes and the scene doesn't move; the second wrong guess locks the chest", () => {
    const retry = onAnswer(OPEN_ROOM, { type: "wrong", retryAllowed: true }, ROOM);
    assert.deepEqual(retry, { status: "open", retries: 1 });
    assert.equal(currentStep(retry), null, "no phase plays on a retry");
    assert.equal(onPhaseDone(retry), retry);
    const s = playing(onAnswer(retry, { type: "wrong", retryAllowed: false }, ROOM));
    assert.deepEqual(s.play, { kind: "locked" });
  });

  it("a correct answer after the retry plays the loot", () => {
    const retry = onAnswer(OPEN_ROOM, { type: "wrong", retryAllowed: true }, ROOM);
    assert.deepEqual(playing(onAnswer(retry, { type: "correct", tier: "uncommon" }, ROOM)).play, { kind: "loot", tier: "uncommon" });
  });

  it("the next room starts with no retry used", () => {
    const retry = onAnswer(OPEN_ROOM, { type: "wrong", retryAllowed: true }, ROOM);
    const { state } = throughTheWait(onAnswer(retry, { type: "timeout" }, ROOM));
    assert.deepEqual(onRoomStarted(state), { status: "open", retries: 0 });
  });
});

describe("chest sequence: wrong and timeout", () => {
  for (const [event, kind] of [
    [{ type: "wrong", retryAllowed: false }, "locked"],
    [{ type: "timeout" }, "dust"],
  ] as const) {
    it(`${event.type}: the adventurer tries the chest (${kind}), the game waits, then the way into the next room`, () => {
      const s = playing(onAnswer(OPEN_ROOM, event, ROOM));
      assert.deepEqual(s.play, { kind });
      const { phases, state } = throughTheWait(s);
      assert.deepEqual(phases, ["walkToChest", "chestOpen", "miss", "(wait)", "walkOut", "fadeOut", "walkIn"]);
      assert.equal(state.status, "next");
      assert.equal(s.limitMs, T.maxOutcomeMs);
      assert.ok(planMs(s.steps) <= s.limitMs);
      assert.equal(s.timeline.flyEnd, s.timeline.holdEnd, "nothing flies to the slot");
    });
  }

  it("Hardcore's first wrong guess locks the chest at once", () => {
    assert.deepEqual(playing(onAnswer(OPEN_ROOM, answerEvent({ valid: false, retryAllowed: false, timedOut: false }), ROOM)).play, { kind: "locked" });
  });
});

describe("between rooms: the wait (step 29, D88)", () => {
  it("waits after the outcome of rooms 1–6, in both modes and with reduced motion", () => {
    for (const reduced of [false, true]) {
      for (const event of [{ type: "correct", tier: "common" }, { type: "wrong", retryAllowed: false }, { type: "timeout" }] as AnswerEvent[]) {
        assert.deepEqual(runThrough(onAnswer(OPEN_ROOM, event, { last: false, reduced })).state, WAITING);
      }
    }
  });

  it("nothing plays and no room starts while waiting, however long", () => {
    assert.equal(currentStep(WAITING), null);
    assert.equal(onPhaseDone(WAITING), WAITING);
    assert.equal(onRoomStarted(WAITING), WAITING, "the next room starts only after going on");
    assert.equal(onAnswer(WAITING, { type: "correct", tier: "legendary" }, ROOM), WAITING);
  });

  it("going on plays the way into the next room, within its limit; a second tap does nothing", () => {
    for (const reduced of [false, true]) {
      const advancing = onConfirm(WAITING, reduced);
      assert.equal(advancing.status, "advancing");
      assert.equal(onConfirm(advancing, reduced), advancing, "a second tap while walking");
      const { phases, state } = runThrough(advancing);
      assert.deepEqual(phases, advancePlan(reduced).map((s) => s.phase));
      assert.equal(state.status, "next");
      assert.ok(planMs(advancePlan(reduced)) <= advanceLimitMs());
    }
  });

  it("only a wait can be gone on from", () => {
    const s = onAnswer(OPEN_ROOM, { type: "correct", tier: "rare" }, ROOM);
    assert.equal(onConfirm(OPEN_ROOM, false), OPEN_ROOM);
    assert.equal(onConfirm(s, false), s, "not while the chest sequence plays");
    const finished = runThrough(onAnswer(OPEN_ROOM, { type: "timeout" }, { ...ROOM, last: true })).state;
    assert.equal(onConfirm(finished, false), finished, "not after room 7");
  });
});

describe("chest sequence: guards", () => {
  it("ignores answers while a sequence plays, and after it", () => {
    const s = onAnswer(OPEN_ROOM, { type: "correct", tier: "rare" }, ROOM);
    assert.equal(onAnswer(s, { type: "timeout" }, ROOM), s);
    const { state } = runThrough(s);
    assert.equal(onAnswer(state, { type: "correct", tier: "legendary" }, ROOM), state);
  });

  it("a room that starts while open stays open", () => {
    assert.equal(onRoomStarted(OPEN_ROOM), OPEN_ROOM);
  });
});

describe("reveal timeline", () => {
  it("lines up with the phases: the lid opens during chestOpen, the hold ends with the reveal, then the flight", () => {
    for (const tier of TIERS) {
      const s = playing(onAnswer(OPEN_ROOM, { type: "correct", tier }, ROOM));
      const step = (phase: string) => s.steps.find((x) => x.phase === phase)!.ms;
      const t = s.timeline;
      assert.ok(t.openAt <= step("chestOpen"));
      assert.equal(t.holdEnd, step("chestOpen") + step("reveal"));
      assert.ok(t.riseEnd <= t.holdEnd && t.labelAt <= t.riseEnd);
      assert.equal(t.flyEnd - t.holdEnd, R.flyToSlotMs);
      assert.equal(t.holdEnd, planMs(s.steps) - T.walkToChestMs, "the way on shows as the item leaves for its slot");
      assert.ok(t.until <= t.holdEnd + Math.max(R.flyToSlotMs, R.raysFadeMs), "effects end soon after, while the game waits");
      // The way on would still leave after them even at once: the walk out outlasts the flight (D41 unchanged).
      assert.ok(R.flyToSlotMs <= T.walkOutMs);
    }
  });

  it("failures hold for missHoldMs and linger a moment into the wait", () => {
    for (const event of [{ type: "wrong", retryAllowed: false }, { type: "timeout" }] as AnswerEvent[]) {
      const s = playing(onAnswer(OPEN_ROOM, event, ROOM));
      assert.equal(s.timeline.holdEnd, T.chestOpenMs + T.missHoldMs);
      assert.ok(s.timeline.until <= s.timeline.holdEnd + T.walkOutMs);
    }
  });

  it("reduced motion: everything is there at once, nothing flies, and the hold keeps its length", () => {
    const s = playing(onAnswer(OPEN_ROOM, { type: "correct", tier: "legendary" }, { ...ROOM, reduced: true }));
    assert.deepEqual([s.timeline.openAt, s.timeline.riseEnd, s.timeline.labelAt], [0, 0, 0]);
    assert.equal(s.timeline.flyEnd, s.timeline.holdEnd);
    assert.equal(s.timeline.holdEnd, T.revealHoldMs + 500);
    assert.deepEqual(revealTimeline({ kind: "dust" }, outcomePlan(null, true), true).openAt, 0);
  });
});

describe("dev: force tier", () => {
  it("replaces how a resolved room looks", () => {
    const right: AnswerEvent = { type: "correct", tier: "common" };
    assert.deepEqual(forceEvent(right, "legendary"), { type: "correct", tier: "legendary" });
    assert.deepEqual(forceEvent(right, "wrong"), { type: "wrong", retryAllowed: false });
    assert.deepEqual(forceEvent({ type: "timeout" }, "epic"), { type: "correct", tier: "epic" });
    assert.deepEqual(forceEvent({ type: "wrong", retryAllowed: false }, "timeout"), { type: "timeout" });
  });

  it("leaves a retry alone (the room is still open on the server), and does nothing when off", () => {
    const retry: AnswerEvent = { type: "wrong", retryAllowed: true };
    assert.equal(forceEvent(retry, "legendary"), retry);
    const right: AnswerEvent = { type: "correct", tier: "rare" };
    assert.equal(forceEvent(right, null), right);
  });
});
