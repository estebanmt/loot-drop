"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from "react";

import { bossEnterPlan, bossFightPlan, loadoutFromRooms } from "@/components/scene/boss-fight";
import { STAND_X } from "@/components/scene/boss-fight-frame";
import { bossOfPuzzle } from "@/components/scene/bosses";
import { TIER_COLORS } from "@/components/scene/colors";
import { FlyToSlot, measureFlight, type Flight } from "@/components/scene/fly-to-slot";
import { CategoryBanner, HudInventory, RoomCounter, TimerBar, TimerRing, useCountdown, type SlotEffect } from "@/components/scene/hud";
import { REVEAL_REST } from "@/components/scene/reveal";
import { DOOR_SIZE } from "@/components/scene/door";
import { CHEST, IDLE_SCENE, RoomScene, SCENE_X, type SceneState, type StageGeometry } from "@/components/scene/room-scene";
import { DOOR } from "@/components/scene/room-layout";
import {
  answerEvent,
  currentStep,
  forceEvent,
  OPEN_ROOM,
  onAnswer,
  onConfirm,
  revealTimeline,
  WAITING,
  type ChestPlay,
  onPhaseDone,
  onRoomStarted,
  type AnswerEvent,
  type SequenceState,
} from "@/components/scene/sequence";
import { advanceLimitMs, enterPlan, outcomePlan, type PhaseStep } from "@/components/scene/transition";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { useForcedBoss, useForcedReveal } from "@/lib/dev/forced-reveal";
import { itemName, slotLabel, slotForRoom, tierLabel } from "@/lib/items/names";
import { api, ApiError } from "@/lib/plays/api";
import { persist, type ConnectionIssue } from "@/lib/plays/retry";
import type { Tier } from "@/lib/rarity/tiers";
import { gsForTier } from "@/lib/scoring/gs";
import { waitingAfter } from "@/lib/runs/between-rooms";
import type { PublicPuzzle, RoomView, RunView } from "@/lib/runs/views";
import { bossOutcome, bossRequirement } from "@/lib/scoring/boss";
import type { SearchResult } from "@/lib/search/search";
import type { Locale } from "@/lib/site";
import { keyboardOpen } from "@/lib/viewport/geometry";
import { useReducedMotion } from "@/lib/viewport/use-reduced-motion";
import { useLayoutHeight, useViewportBox } from "@/lib/viewport/use-viewport-box";

import { AnswerInput } from "./answer-input";
import { DevForceReveal } from "./dev-force-reveal";

/**
 * The room screen (PLAN.md step 13, DECISIONS L2): layout A on phones, C on desktop, fixed to the visible area
 * above the keyboard. Each room: walk in, the input becomes active and the server starts the timer, answer, see the
 * chest sequence (step 15, DECISIONS L3: the loot with its tier's effects flying to its slot, or the locked or
 * empty chest). Then the game waits (step 29, D88, L11): "Entrar a la sala N" takes the input's place, the door
 * glows open, and only Enter, the button or the door take the adventurer out through it into the next room, which
 * the server starts then. The sequence (`src/components/scene/sequence.ts`) stays within `maxOutcomeMs` (plus the
 * tier's extra hold) up to the wait and `maxAdvanceMs` after the tap, not counting the server's replies. After room 7
 * nothing waits: the adventurer walks on into the boss room and the fight plays on its own (step 17, DECISIONS L4:
 * strike exchange, D43), then the button to the result.
 */

type Stage = "walking" | "starting" | "open" | "answering" | "resolving" | "waiting" | "advancing" | "boss" | "done";

/** The server calls the room screen makes; the design lab passes a pretend server. */
export type PlayClient = Pick<typeof api, "startRoom" | "answer" | "timeoutRoom">;

/** For the design lab: answer, let the timer run out or go on, as a player would. */
export interface RoomControls {
  answer: (game: SearchResult) => void;
  expire: () => void;
  confirm: () => void;
}

/** The boss fight's outcome label; `forced` marks the dev "force boss" preview. */
interface BossLabel {
  won: boolean;
  gs: number;
  requirement: number;
  forced: boolean;
  /** When it appears, in ms after the fight starts. */
  at: number;
  fightMs: number;
}

/** What the outcome label says; `forced` marks the dev "force tier" preview. */
type Outcome = ({ kind: "correct"; tier: Tier; itemName: string; gs: number } | { kind: "wrong" | "timeout" | "late" }) & { forced?: boolean };

type Playing = Extract<SequenceState, { status: "playing" }>;

/** What a phase of the resolve sequence needs to know about the room it resolves. */
interface Resolving {
  room: number;
  seq: Playing;
  outcome: Outcome;
  reduced: boolean;
}

/** The clock, read only in event handlers and the sequence (never while rendering). */
const now = () => Date.now();
/** Desktop: room kept clear above the dialogue box; the banner's bottom edge and width, in scene pixels. */
const DIALOGUE_RESERVE_PX = 150;
const BANNER_BOTTOM_Y = 24;
const BANNER_WIDTH = 64;
/** Phone: the outcome's bottom edge sits this many scene pixels above the risen item. */
const OUTCOME_GAP_PX = 3;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** Two frames: lets the browser paint a starting position before a CSS transition to the target. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

export function RoomScreen({
  puzzle,
  run,
  playerId,
  clockOffset,
  locale,
  dict,
  homeHref,
  accept,
  resync,
  onFinished,
  onDayOver,
  client = api,
  embedded = false,
  controls,
}: {
  puzzle: PublicPuzzle;
  run: RunView;
  playerId: string;
  clockOffset: number;
  locale: Locale;
  dict: Dictionary;
  homeHref: string;
  accept: (next: RunView, sentAt: number) => void;
  resync: () => Promise<RunView | null>;
  onFinished: () => void;
  /** The day ended while the run was open (the server refuses to start its next room). */
  onDayOver: () => void;
  client?: PlayClient;
  /** Inside a design lab's frame: the page keeps its scroll and the dev controls stay out. */
  embedded?: boolean;
  controls?: React.Ref<RoomControls>;
}) {
  const box = useViewportBox();
  const layoutHeight = useLayoutHeight();
  const reduced = useReducedMotion();
  const wide = box.width >= GAME_CONFIG.ui.wideLayoutFromPx;
  const keyboard = keyboardOpen(box, layoutHeight);
  const t = GAME_CONFIG.transitions;

  // Decided once, when the screen mounts: a reload inside an open room goes straight back into it. (Computed on each
  // render it turned false once that room was answered, and the lobby's entrance then started the next room itself.)
  const [startsOpen] = useState(() => run.currentRoom !== null && run.rooms[run.currentRoom - 1].status === "open");
  // A reload between rooms comes back to the same wait (D88): the room just played, its chest as it was left.
  const [resumedAfter] = useState(() => waitingAfter(run));
  const resumedView = resumedAfter === null ? null : run.rooms[resumedAfter - 1];
  const [shown, setShown] = useState(resumedAfter ?? run.currentRoom ?? GAME_CONFIG.rooms);
  const [stage, setStage] = useState<Stage>(startsOpen ? "open" : resumedView ? "waiting" : "walking");
  const [scene, setScene] = useState<SceneState>(() =>
    startsOpen ? IDLE_SCENE : resumedView ? waitingScene(resumedView) : { ...IDLE_SCENE, adventurerX: SCENE_X.entry, pose: "walk" },
  );
  const [outcome, setOutcome] = useState<Outcome | null>(() => (resumedView ? outcomeOf(resumedView, locale) : null));
  const [notice, setNotice] = useState("");
  const [clearKey, setClearKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [transitionMs, setTransitionMs] = useState<number | null>(null);
  const [transitionLimitMs, setTransitionLimitMs] = useState<number | null>(null);
  /** When the outcome's label appears, in ms after the chest sequence starts. */
  const [outcomeAt, setOutcomeAt] = useState(0);
  /** The room whose result the HUD holds back until its item lands (or its failure shows). */
  const [pending, setPending] = useState<number | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [slotEffect, setSlotEffect] = useState<SlotEffect | null>(null);
  const forced = useForcedReveal();
  const forcedBoss = useForcedBoss();
  const [bossLabel, setBossLabel] = useState<BossLabel | null>(null);
  const seq = useRef<SequenceState>(resumedView ? WAITING : OPEN_ROOM);
  const screen = useRef<HTMLDivElement>(null);
  const toResult = useRef<HTMLButtonElement>(null);
  /** A request that can't get through (step 26): the banner says so while it keeps trying. */
  const [issue, setIssue] = useState<ConnectionIssue | null>(null);
  /** For screen readers: the room whose outcome label is showing, and whether the boss's is (on the animation's time). */
  const [outcomeSaid, setOutcomeSaid] = useState<number | null>(resumedAfter);
  const [bossSaid, setBossSaid] = useState(false);
  /** Between rooms (step 29): ms from the answer's reply to the way on showing, and its limit, for the browser tests. */
  const [waitMs, setWaitMs] = useState<number | null>(null);
  const [waitLimitMs, setWaitLimitMs] = useState<number | null>(null);

  // The latest run and callbacks for the async sequence, which outlives renders.
  const latest = useRef({ run, accept, resync, playerId, forcedBoss, onDayOver, client });
  useEffect(() => {
    latest.current = { run, accept, resync, playerId, forcedBoss, onDayOver, client };
  });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // While playing, the page under the fixed screen must not scroll (iOS pans it when the keyboard opens).
  useEffect(() => {
    if (embedded) return;
    const root = document.documentElement;
    root.classList.add("overflow-hidden");
    return () => root.classList.remove("overflow-hidden");
  }, [embedded]);

  const scenePatch = (patch: Partial<SceneState>) => setScene((s) => ({ ...s, ...patch }));

  /**
   * Sends a request until it gets an answer (step 26, D78): offline, a failing server or the rate limit show the
   * banner and retry with backoff; the server's timer keeps running meanwhile. Returns the reply and when the try
   * that got it was sent (for the clock offset). Refusals throw as before.
   */
  const keepTrying = useCallback(<T,>(call: () => Promise<T>) => {
    let tries = 0;
    const promise = persist(
      async () => {
        tries++;
        const sentAt = now();
        return { value: await call(), sentAt };
      },
      { onIssue: setIssue, alive: () => alive.current },
    );
    return Object.assign(promise, { retried: () => tries > 1 });
  }, []);

  // "Ver resultado" replaces the input after the fight: keyboard and screen-reader users land on it.
  useEffect(() => {
    if (stage === "done") toResult.current?.focus();
  }, [stage]);

  // Back at the wait after a reload (D88): no keyboard is open to keep, so the way on takes the focus once it's
  // there (on desktop it sits in the scene's overlay, drawn once the scene has measured its box).
  const focusGoOn = useRef(resumedAfter !== null);
  const goOnButton = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !focusGoOn.current) return;
    focusGoOn.current = false;
    button.focus({ preventScroll: true });
  }, []);

  /** The hold is over: the item leaves the room for its slot (or, with reduced motion, the slot fades in). */
  const launch = useCallback(({ room, seq: s, reduced: still }: Resolving) => {
    if (s.play.kind !== "loot") return;
    const tier = s.play.tier;
    const land = (kind: SlotEffect["kind"]) => {
      setFlight(null);
      setPending(null);
      setSlotEffect({ room, tier, kind, ms: GAME_CONFIG.reveal.slotFlashMs });
    };
    const path = !still && screen.current ? measureFlight(screen.current, room) : null;
    setScene((sc) => (sc.reveal ? { ...sc, reveal: { ...sc.reveal, flown: true } } : sc));
    if (!path) {
      land(still ? "fade" : "flash");
      return;
    }
    setFlight({ key: room, slot: slotForRoom(room), tier, ...path, ms: GAME_CONFIG.reveal.flyToSlotMs });
    setTimeout(() => {
      if (alive.current) land("flash");
    }, GAME_CONFIG.reveal.flyToSlotMs);
  }, []);

  /** Plays one phase: sets where everything goes and waits for it. */
  const play = useCallback(
    async (step: PhaseStep, nextRoom: number | null, resolving?: Resolving) => {
      switch (step.phase) {
        case "walkIn":
          setScene({ ...IDLE_SCENE, adventurerX: SCENE_X.entry, pose: "walk", dark: true });
          await nextFrame();
          scenePatch({ adventurerX: SCENE_X.idle, moveMs: step.ms, dark: false, fadeMs: t.fadeMs });
          await wait(step.ms);
          scenePatch({ pose: "idle", moveMs: 0 });
          break;
        case "fadeIn":
          setScene({ ...IDLE_SCENE, dark: true });
          await nextFrame();
          scenePatch({ dark: false, fadeMs: step.ms });
          await wait(step.ms);
          break;
        case "walkToChest":
          scenePatch({ adventurerX: SCENE_X.chest, pose: step.ms ? "walk" : "reach", moveMs: step.ms });
          await wait(step.ms);
          scenePatch({ pose: "reach", moveMs: 0 });
          break;
        case "chestOpen":
          // The chest sequence starts: its effects run on their own timeline from here (DECISIONS L3).
          if (resolving) {
            const { room, seq: s, outcome, reduced: still } = resolving;
            scenePatch({ pose: "reach", moveMs: 0, reveal: { play: s.play, slot: slotForRoom(room), timeline: s.timeline, reduced: still, flown: false, key: room } });
            setOutcome(outcome);
            setOutcomeAt(s.timeline.labelAt);
            setTimeout(() => {
              if (alive.current) setOutcomeSaid(room);
            }, s.timeline.labelAt);
          }
          await wait(step.ms);
          break;
        case "reveal":
          await wait(step.ms);
          if (resolving) launch(resolving);
          break;
        case "miss":
          await wait(step.ms);
          setPending(null);
          break;
        case "walkOut":
          scenePatch({ doorOpen: true, adventurerX: SCENE_X.door, pose: step.ms ? "walk" : "idle", moveMs: step.ms });
          await wait(step.ms);
          break;
        case "fadeOut":
          scenePatch({ dark: true, fadeMs: step.ms });
          await wait(step.ms);
          if (nextRoom !== null) {
            setShown(nextRoom);
            setOutcome(null);
            setNotice("");
            setClearKey((k) => k + 1);
            setShakeKey(0);
            setPending(null);
          }
          break;
      }
    },
    [t.fadeMs, launch],
  );

  /** Starts `room` on the server: from here its timer runs and the input is active. */
  const start = useCallback(
    async (room: number, sequenceStartedAt: number | null, limitMs: number | null = null) => {
      setStage("starting");
      const netStart = now();
      try {
        const { run: current, accept: take, playerId: player, client: server } = latest.current;
        const { value, sentAt } = await keepTrying(() => server.startRoom(current.runId, player, room));
        take(value, sentAt);
      } catch (e) {
        if (!alive.current) return;
        if (e instanceof ApiError && e.code === "puzzle_over") {
          latest.current.onDayOver();
          return;
        }
        const fresh = await keepTrying(() => latest.current.resync()).then((r) => r.value).catch(() => null);
        if (!fresh || fresh.currentRoom !== room || fresh.rooms[room - 1].status !== "open") return;
      }
      if (!alive.current) return;
      // The sequence's own time: from the answer's reply to asking for the next room (network excluded).
      if (sequenceStartedAt !== null) {
        setTransitionMs(netStart - sequenceStartedAt);
        setTransitionLimitMs(limitMs);
      }
      seq.current = onRoomStarted(seq.current);
      setStage("open");
    },
    [keepTrying],
  );

  // Entering from the lobby: walk into the current room, then start it.
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current || startsOpen || resumedAfter !== null || run.currentRoom === null) return;
    entered.current = true;
    const room = run.currentRoom;
    void (async () => {
      for (const step of enterPlan(reduced)) {
        await play(step, null);
        if (!alive.current) return;
      }
      await start(room, null);
    })();
  }, [startsOpen, resumedAfter, run.currentRoom, reduced, play, start]);

  /**
   * After room 7: out through the door into the boss room, where the adventurer, wearing the loot found, fights the
   * boss (DECISIONS L4). The fight ends as the server decided (`run.boss`), or as the dev "force boss" says.
   */
  const fightBoss = useCallback(async () => {
    const { run: current, forcedBoss: forcedEnd } = latest.current;
    const outcome = current.boss ?? bossOutcome(current.totalGs, puzzle.mode, current.date);
    const won = forcedEnd ? forcedEnd === "win" : outcome.won;
    const loadout = loadoutFromRooms(current.rooms);
    const plan = bossFightPlan({ loadout, health: outcome.requirement, won, reduced });
    setStage("boss");
    for (const step of bossEnterPlan(reduced, plan.total)) {
      switch (step.phase) {
        case "walkOut":
          scenePatch({ doorOpen: true, adventurerX: SCENE_X.door, pose: "walk", moveMs: step.ms });
          await wait(step.ms);
          break;
        case "fadeOut":
          scenePatch({ dark: true, fadeMs: step.ms });
          await wait(step.ms);
          setOutcome(null);
          setPending(null);
          setNotice("");
          setClearKey((k) => k + 1);
          setScene({ ...IDLE_SCENE, adventurerX: reduced ? STAND_X : SCENE_X.entry, pose: reduced ? "idle" : "walk", dark: true, boss: { design: bossOfPuzzle(current.puzzleNumber), loadout, plan: null } });
          await nextFrame();
          break;
        case "walkIn":
          scenePatch({ adventurerX: STAND_X, moveMs: step.ms, dark: false, fadeMs: t.fadeMs });
          await wait(step.ms);
          scenePatch({ pose: "idle", moveMs: 0 });
          break;
        case "fadeIn":
          scenePatch({ dark: false, fadeMs: step.ms });
          await wait(step.ms);
          break;
        case "standoff":
          await wait(step.ms);
          break;
        case "fight":
          setScene((sc) => (sc.boss ? { ...sc, boss: { ...sc.boss, plan } } : sc));
          setBossLabel({ won, gs: outcome.gs, requirement: outcome.requirement, forced: forcedEnd !== null, at: plan.labelAt, fightMs: plan.total });
          setTimeout(() => {
            if (alive.current) setBossSaid(true);
          }, plan.labelAt);
          await wait(step.ms);
          break;
      }
      if (!alive.current) return;
    }
  }, [puzzle.mode, reduced, t.fadeMs]);

  /** After the server resolved the shown room: the chest sequence, then the way into the next room. */
  const resolve = useCallback(
    async (first: Playing, outcome: Outcome, resolvedAt: number) => {
      setStage("resolving");
      const room = shown;
      const resolving: Resolving = { room, seq: first, outcome, reduced };
      let state: SequenceState = first;
      for (let step = currentStep(state); step; step = currentStep(state)) {
        await play(step, first.last ? null : room + 1, resolving);
        if (!alive.current) return;
        state = onPhaseDone(state);
        seq.current = state;
      }
      if (state.status === "finished") {
        await fightBoss();
        if (alive.current) setStage("done");
        return;
      }
      // The outcome has shown: he stands up by the open chest, the door glows open, and the game waits for the
      // player (D88). Nothing is asked of the server until they go on.
      scenePatch({ pose: "idle", moveMs: 0, doorOpen: true });
      setWaitMs(now() - resolvedAt);
      setWaitLimitMs(first.limitMs);
      setStage("waiting");
    },
    [shown, reduced, play, fightBoss],
  );

  /** The player goes on from the wait: out through the door into the next room, which only then starts. */
  const confirming = useRef(false);
  const confirm = useCallback(async () => {
    if (confirming.current || seq.current.status !== "waiting") return;
    confirming.current = true;
    const room = shown;
    const tappedAt = now();
    setStage("advancing");
    let state = onConfirm(seq.current, reduced);
    seq.current = state;
    for (let step = currentStep(state); step; step = currentStep(state)) {
      await play(step, room + 1);
      if (!alive.current) return;
      state = onPhaseDone(state);
      seq.current = state;
    }
    confirming.current = false;
    await start(room + 1, tappedAt, advanceLimitMs());
  }, [shown, reduced, play, start]);

  /** The label for a forced reveal (dev): the forced tier on the real game's item, or the forced failure. */
  const forcedOutcome = (event: AnswerEvent, gameName: string | undefined): Outcome => {
    if (event.type !== "correct") return { kind: event.type, forced: true };
    const slot = slotForRoom(shown);
    const name = gameName ? itemName(event.tier, slot, gameName, locale) : `${tierLabel(event.tier, locale)} · ${slotLabel(slot, locale)}`;
    return { kind: "correct", tier: event.tier, itemName: name, gs: gsForTier(event.tier), forced: true };
  };

  /**
   * The server resolved an answer (or the timer): Normal's retry shakes the input and leaves the scene alone (spec
   * §3); anything else plays the chest sequence. The HUD holds the room's result back until the item lands.
   */
  const settle = (real: AnswerEvent, outcome: Outcome, resolvedAt: number, gameName?: string) => {
    const event = forceEvent(real, forced);
    const next = onAnswer(seq.current, event, { last: shown >= GAME_CONFIG.rooms, reduced });
    seq.current = next;
    if (next.status === "open") {
      setNotice(dict.run.retry);
      setShakeKey(next.retries);
      setClearKey((k) => k + 1);
      setStage("open");
      return;
    }
    if (next.status !== "playing") return;
    setPending(shown);
    void resolve(next, event === real ? outcome : forcedOutcome(event, gameName), resolvedAt);
  };

  const answer = async (game: SearchResult) => {
    const view = run.rooms[shown - 1];
    if (stage !== "open" || view.status !== "open") return;
    setStage("answering");
    setNotice("");
    const attemptsLeft = view.attemptsLeft ?? puzzle.attemptsPerRoom;
    const attempt = puzzle.attemptsPerRoom - attemptsLeft + 1;
    const elapsedMs = Math.max(0, now() + clockOffset - new Date(view.startedAt!).getTime());
    const sending = keepTrying(() => client.answer({ runId: run.runId, playerId, room: shown, gameId: game.id, attempt, elapsedMs: Math.round(elapsedMs) }));
    try {
      const { value: res, sentAt } = await sending;
      accept(res.run, sentAt);
      const outcome: Outcome = res.valid
        ? { kind: "correct", tier: res.tier, itemName: res.itemName[locale], gs: res.gs }
        : { kind: res.timedOut ? "late" : "wrong" };
      settle(answerEvent(res), outcome, now(), res.valid ? res.gameName : game.name);
    } catch (e) {
      if (!alive.current) return;
      // After a retry, a refusal usually means the first try did reach the server: the run says what happened.
      if (e instanceof ApiError && e.code === "game_already_guessed" && !sending.retried()) {
        setNotice(dict.run.alreadyGuessed);
        setStage("open");
      } else {
        await recover(attemptsLeft);
      }
    }
  };

  const expire = async () => {
    if (stage !== "open") return;
    setStage("answering");
    try {
      const { value, sentAt } = await keepTrying(() => client.timeoutRoom(run.runId, playerId, shown));
      accept(value, sentAt);
      settle({ type: "timeout" }, { kind: "timeout" }, now());
    } catch {
      if (alive.current) await recover();
    }
  };

  /**
   * After an unexpected refusal (another tab, a stale request, an answer that got through before the connection
   * dropped): re-read the run and carry on from it. `attemptsLeft` is what the room had before the answer was sent,
   * so a first wrong guess that reached the server still plays as Normal's retry.
   */
  const recover = async (attemptsLeft?: number) => {
    const fresh = await keepTrying(() => resync()).then((r) => r.value).catch(() => null);
    if (!fresh) return;
    const view = fresh.rooms[shown - 1];
    if (view.status === "open" && attemptsLeft !== undefined && (view.attemptsLeft ?? attemptsLeft) < attemptsLeft) {
      settle({ type: "wrong", retryAllowed: true }, { kind: "wrong" }, now());
    } else if (view.status === "open") setStage("open");
    else if (view.status === "correct") {
      settle({ type: "correct", tier: view.tier! }, { kind: "correct", tier: view.tier!, itemName: view.itemName?.[locale] ?? "", gs: view.gs }, now(), view.gameName);
    } else if (view.status !== "pending") {
      const timedOut = view.status === "timeout";
      settle(timedOut ? { type: "timeout" } : { type: "wrong", retryAllowed: false }, { kind: timedOut ? "timeout" : "wrong" }, now());
    }
  };

  const expireRef = useRef(expire);
  useEffect(() => {
    expireRef.current = expire;
  });
  const onExpire = useCallback(() => void expireRef.current(), []);

  useImperativeHandle(controls, () => ({ answer: (game) => void answer(game), expire: () => void expire(), confirm: () => void confirm() }));

  // Enter goes on from anywhere on the screen (focus stays in the read-only input, so a phone keyboard stays open
  // and its Go key works too); a held key doesn't skip the wait.
  const waiting = stage === "waiting";
  useEffect(() => {
    if (!waiting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.isComposing) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button")) return;
      e.preventDefault();
      void confirm();
    };
    // In a design lab's frame only keys inside the frame count (the lab shows several room screens at once).
    const target: HTMLElement | Window | null = embedded ? screen.current : window;
    target?.addEventListener("keydown", onKey as EventListener);
    return () => target?.removeEventListener("keydown", onKey as EventListener);
  }, [waiting, confirm, embedded]);

  const view = run.rooms[shown - 1];
  const timing = stage === "open" || stage === "answering";
  const leftMs = useCountdown(timing && view.endsAt ? new Date(view.endsAt).getTime() : null, clockOffset, onExpire);
  const seconds = leftMs === null ? puzzle.timerSeconds : Math.ceil(leftMs / 1000);
  const timerLabel = format(dict.run.timerLabel, { seconds });
  const name = view.name?.[locale] ?? null;
  const slot = scene.boss ? format(dict.run.bossNeedsShort, { gs: bossRequirement(puzzle.mode, puzzle.date) }) : slotLabel(view.slot, locale);
  const inBossRoom = scene.boss !== null;
  const counter = inBossRoom ? dict.run.bossRoom : format(dict.run.roomShort, { room: shown, total: GAME_CONFIG.rooms });
  const enabled = stage === "open";

  const bossNeeds = bossRequirement(puzzle.mode, puzzle.date);
  // The HUD shows a resolving room as it was until its item lands (or its failure shows), and the score with it.
  const hudRooms = pending === null ? run.rooms : run.rooms.map((r) => (r.room === pending ? { ...r, status: "open" as const, tier: undefined, itemName: undefined, gs: 0 } : r));
  const shownGs = run.totalGs - (pending === null ? 0 : run.rooms[pending - 1].gs);
  // Written out (not `devToolsEnabled()`) so a production build folds it to false and drops the dev controls.
  const devTools = process.env.NODE_ENV === "development" && !embedded;


  const input =
    stage === "done" ? (
      <button
        ref={toResult}
        type="button"
        onClick={onFinished}
        className="w-full rounded-md bg-[#e0b04a] px-4 py-2.5 font-pixel-art text-[11px] text-[#1a1426]"
        data-testid="to-result"
      >
        {dict.run.toResult}
      </button>
    ) : (
      <AnswerInput
        mode={puzzle.mode}
        dict={dict}
        enabled={enabled}
        clearKey={`${shown}-${clearKey}`}
        shakeKey={shakeKey}
        drop="up"
        maxResults={!wide && keyboard ? GAME_CONFIG.ui.suggestionsWithKeyboard : GAME_CONFIG.ui.suggestions}
        onPick={answer}
      />
    );

  // Between rooms (step 29, L11): the way on, until the player takes it. The input stays mounted (and focused) under it.
  const nextRoom = shown + 1;
  const goOn = (
    <button
      ref={goOnButton}
      type="button"
      onClick={() => void confirm()}
      // Keeps focus in the input, so a phone's open keyboard stays open into the next room.
      onMouseDown={(e) => e.preventDefault()}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#e0b04a] px-4 font-pixel-art text-[11px] leading-none text-[#1a1426] hover:bg-[#ecc062]"
      data-testid="next-room"
    >
      {format(dict.run.enterRoom, { room: nextRoom })}
      <PixelArrow />
      {wide && (
        <kbd className="ml-1 rounded-sm border border-[#1a1426]/40 px-1.5 py-1 font-sans text-[10px]" aria-hidden>
          Enter ↵
        </kbd>
      )}
    </button>
  );
  /** The input's place: the way on laid in it while waiting, the input itself kept underneath. */
  const inputSlot = (
    <div className="relative min-w-0 flex-1">
      {waiting && goOn}
      <div className={waiting ? "pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 opacity-0" : ""}>{input}</div>
    </div>
  );

  const status = (
    <div className="flex min-h-4 justify-between gap-2 text-xs">
      <span data-testid="notice" className="text-red-400" aria-live="polite">
        {notice}
      </span>
      {puzzle.attemptsPerRoom > 1 && view.status === "open" && <span className="text-white/60">{format(dict.run.attemptsLeft, { count: view.attemptsLeft ?? 0 })}</span>}
    </div>
  );

  const outcomeText =
    outcome &&
    (outcome.kind === "correct" ? (
      <>
        <p className="text-sm leading-snug font-semibold" style={{ color: TIER_COLORS[outcome.tier].light }}>
          {outcome.itemName}
        </p>
        <p className="text-xs text-white/75">
          {tierLabel(outcome.tier, locale)} · {format(dict.run.itemAura, { gs: outcome.gs })}
          {outcome.forced && <ForcedTag />}
        </p>
      </>
    ) : (
      <p className="text-sm text-white/85">
        {outcome.kind === "wrong" ? dict.run.wrong : outcome.kind === "late" ? dict.run.lateAnswer : dict.run.timeout}
        {outcome.forced && <ForcedTag />}
      </p>
    ));
  // The label appears with the item (or the failure), on the reveal's timeline.
  const outcomeProps = outcome && {
    "data-testid": "outcome",
    "data-kind": outcome.kind,
    "data-tier": outcome.kind === "correct" ? outcome.tier : undefined,
    "data-forced": outcome.forced ? "true" : undefined,
    style: { "--at": `${outcomeAt}ms` } as React.CSSProperties,
  };

  const bossText = bossLabel && (
    <>
      <p className={`font-pixel-art text-[11px] leading-[1.6] ${bossLabel.won ? "text-[#e0b04a]" : "text-red-400"}`}>
        {bossLabel.won ? `${dict.result.won} ⚔️` : `${dict.result.lost} 💀`}
      </p>
      <p className="text-xs text-white/75">
        {format(dict.run.bossScore, { gs: bossLabel.gs, requirement: bossLabel.requirement })}
        {bossLabel.forced && <ForcedTag />}
      </p>
    </>
  );
  const bossProps = bossLabel && {
    "data-testid": "boss-outcome",
    "data-won": bossLabel.won ? "true" : "false",
    "data-forced": bossLabel.forced ? "true" : undefined,
    style: { "--at": `${bossLabel.at}ms` } as React.CSSProperties,
  };

  // What a screen reader hears without a click (step 26): the room and its category as it opens, the timer at the
  // amber and red marks, the outcome and the boss's result when their labels show, and a connection problem.
  const ui = GAME_CONFIG.ui;
  const lowMark = seconds <= ui.timerDangerSeconds ? ui.timerDangerSeconds : seconds <= ui.timerWarnSeconds ? ui.timerWarnSeconds : null;
  const issueText = issue === "offline" ? dict.errors.offline : issue === "server" ? dict.errors.serverBusy : issue === "limited" ? dict.errors.rateLimited : "";
  let announcement = "";
  if (issue) announcement = `${issueText} ${dict.errors.offlineHint}`;
  else if (bossLabel && bossSaid) announcement = format(dict.a11y.boss, { outcome: bossLabel.won ? dict.result.won : dict.result.lost, gs: bossLabel.gs, requirement: bossLabel.requirement });
  else if (outcome && outcomeSaid === shown) {
    const said =
      outcome.kind === "correct"
        ? format(dict.a11y.found, { item: outcome.itemName, tier: tierLabel(outcome.tier, locale), gs: outcome.gs })
        : outcome.kind === "wrong"
          ? dict.run.wrong
          : outcome.kind === "late"
            ? dict.run.lateAnswer
            : dict.run.timeout;
    // Said once, with the way on (rooms 1–6): the label and the wait are one announcement (D88).
    announcement = shown < GAME_CONFIG.rooms ? `${said} ${format(dict.a11y.goOn, { room: shown + 1 })}` : said;
  } else if ((stage === "open" || stage === "answering") && name) {
    announcement =
      leftMs !== null && lowMark !== null
        ? format(dict.a11y.timeLeft, { seconds: lowMark })
        : format(dict.a11y.roomStarted, { room: shown, total: GAME_CONFIG.rooms, prompt: dict.run.prompt, category: name, seconds: puzzle.timerSeconds });
  }

  // Desktop: at most 1440 × 900 (config), centred on whole pixels so the pixel font stays sharp.
  const frameHeight = Math.min(box.height, GAME_CONFIG.ui.maxScreenHeightPx);
  const wideFrame: CSSProperties = {
    maxWidth: GAME_CONFIG.ui.maxScreenWidthPx,
    height: frameHeight,
    marginTop: Math.floor((box.height - frameHeight) / 2),
    // Not `mx-auto`: on an odd free width it lands half a pixel off.
    marginLeft: `round(down, calc((100% - min(100%, ${GAME_CONFIG.ui.maxScreenWidthPx}px)) / 2), 1px)`,
  };

  /** The glowing open door is a way on too: a tap target over it, at least 44 px (pointer only; the button has the name). */
  const doorTarget = (g: StageGeometry) => {
    const w = Math.max(44, DOOR_SIZE.width * g.scale);
    const h = Math.max(44, DOOR_SIZE.height * g.scale);
    return (
      <div
        className="absolute cursor-pointer"
        style={{
          left: g.left + DOOR.x * g.scale + (DOOR_SIZE.width * g.scale - w) / 2,
          top: g.top + DOOR.y * g.scale + (DOOR_SIZE.height * g.scale - h) / 2,
          width: w,
          height: h,
        }}
        onClick={() => void confirm()}
        onMouseDown={(e) => e.preventDefault()}
        data-testid="door-target"
        aria-hidden
      />
    );
  };

  const exit = (
    <a href={homeHref} className="text-xs text-white/70 hover:text-white" title={dict.a11y.exit}>
      <span aria-hidden>✕ </span>
      {dict.run.exit}
    </a>
  );

  return (
    <div
      ref={screen}
      className="fixed inset-x-0 z-40 flex bg-[#120e19] text-white"
      style={{ top: box.offsetTop, height: box.height }}
      data-testid="run"
      data-room={shown}
      data-stage={stage}
      data-transition-ms={transitionMs ?? ""}
      data-transition-limit-ms={transitionLimitMs ?? ""}
      data-wait-ms={waitMs ?? ""}
      data-wait-limit-ms={waitLimitMs ?? ""}
      data-boss-ms={bossLabel?.fightMs ?? ""}
    >
      <FlyToSlot flight={flight} />
      <p className="sr-only" aria-live="polite" data-testid="announcer">
        {announcement}
      </p>
      {issue && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex justify-center p-2" data-testid="connection-banner" data-issue={issue}>
          <p className="max-w-sm rounded-md border border-amber-400/70 bg-[#2a1d0a]/95 px-3 py-1.5 text-center text-xs leading-snug text-amber-100 shadow-lg">
            <b className="block">{issueText}</b>
            {dict.errors.offlineHint}
          </p>
        </div>
      )}
      {wide ? (
        <div className="flex w-full" style={wideFrame}>
          <RoomScene
            className="flex-1"
            scene={scene}
            doorGlow={waiting}
            fit="contain"
            reserveBottom={DIALOGUE_RESERVE_PX}
            overlay={(g) => (
              <>
                {!inBossRoom && <CategoryBanner
                  large
                  name={name}
                  prompt={dict.run.prompt}
                  placeholder={dict.run.walking}
                  className="absolute"
                  style={{
                    left: g.left + (CHEST.x + CHEST.width / 2) * g.scale,
                    bottom: g.height - (g.top + BANNER_BOTTOM_Y * g.scale),
                    width: Math.min(g.width - 32, BANNER_WIDTH * g.scale),
                    transform: "translateX(-50%)",
                  }}
                />}
                {waiting && doorTarget(g)}
                {/* RPG-style dialogue box: the outcome or the notice, the input, the timer. */}
                <div
                  className="absolute bottom-4 left-1/2 w-[min(640px,calc(100%-2rem))] -translate-x-1/2 space-y-2 rounded-sm border-[3px] border-[#e8dcc0] bg-[#14101f]/95 p-3 shadow-[inset_0_0_0_3px_#3a3150,0_8px_24px_rgba(0,0,0,0.5)]"
                  data-testid="dialogue"
                >
                  {inBossRoom ? (
                    // What the fight is about, until its outcome takes its place.
                    <div className="grid">
                      <p className={`text-sm text-white/85 [grid-area:1/1] ${bossLabel ? "reveal-hide" : ""}`} style={bossProps?.style} data-testid="boss-stakes">
                        {format(dict.run.bossFight, { requirement: bossRequirement(puzzle.mode, puzzle.date), gs: run.totalGs })}
                      </p>
                      {bossLabel && (
                        <div className="reveal-label [grid-area:1/1]" {...bossProps}>
                          {bossText}
                        </div>
                      )}
                    </div>
                  ) : outcome ? (
                    <div className="reveal-label" {...outcomeProps}>
                      {outcomeText}
                    </div>
                  ) : (
                    status
                  )}
                  {inputSlot}
                  {stage !== "done" && !inBossRoom && <TimerBar leftMs={leftMs} totalSeconds={puzzle.timerSeconds} label={timerLabel} />}
                </div>
              </>
            )}
          />
          <aside className="flex w-[300px] shrink-0 flex-col gap-5 overflow-y-auto border-l border-white/10 bg-[#17131f] p-5">
            <div className="flex items-center justify-between">
              <p className="font-pixel-art text-[11px] leading-[1.6] text-white">{counter}</p>
              {exit}
            </div>
            <section className="space-y-1.5" data-testid="score">
              <h3 className="font-pixel-art text-[10px] text-[#e0b04a]">{dict.run.score}</h3>
              <p className="font-pixel-art text-2xl text-white">
                {shownGs}
                <span className="ml-2 text-sm text-white/70">{dict.run.aura}</span>
              </p>
              <div className="h-1.5 overflow-hidden rounded-sm bg-white/10">
                <div className="h-full bg-[#e0b04a]" style={{ width: `${Math.min(100, (shownGs / bossNeeds) * 100)}%` }} />
              </div>
              <p className="text-xs text-white/70">{format(dict.run.bossNeeds, { gs: bossNeeds })}</p>
            </section>
            <section className="space-y-2">
              <h3 className="font-pixel-art text-[10px] text-[#e0b04a]">{dict.run.inventory}</h3>
              <HudInventory rooms={hudRooms} current={shown} locale={locale} layout="column" emptyLabel={dict.run.empty} effect={slotEffect} />
            </section>
            {devTools && (
              <div className="mt-auto rounded border border-dashed border-amber-600/60 p-2 text-xs text-amber-300">
                <DevForceReveal dict={dict} locale={locale} />
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="space-y-0.5">
              <RoomCounter text={counter} slot={slot} />
              <p className="flex items-center gap-2">
                {exit}
                <span className="font-pixel-art text-[8px] text-[#e0b04a]" data-testid="score">
                  {format(dict.run.auraAmount, { gs: shownGs })}
                </span>
              </p>
            </div>
            <HudInventory rooms={hudRooms} current={shown} locale={locale} layout="row" emptyLabel={dict.run.empty} effect={slotEffect} />
          </div>
          <RoomScene
            className="flex-1"
            scene={scene}
            doorGlow={waiting}
            fit="contain"
            overlay={(g) => (
              <>
                {!inBossRoom && <CategoryBanner name={name} prompt={dict.run.prompt} placeholder={dict.run.walking} className="absolute top-2 right-0 left-0 w-[88%]" />}
                {/* The boss's outcome sits over the wall, above the fight. */}
                {bossLabel && (
                  <div
                    className="reveal-label pointer-events-none absolute rounded-md bg-black/80 px-3 py-1.5 text-center"
                    {...bossProps}
                    style={{ ...bossProps?.style, left: "50%", top: g.top + 3 * g.scale, width: "max-content", maxWidth: g.width - 16, translate: "-50% 0" }}
                  >
                    {bossText}
                  </div>
                )}
                {/* The outcome sits just above the item, so the chest, the loot and the adventurer stay in view. */}
                {waiting && doorTarget(g)}
                {outcome && (
                  <div
                    className="reveal-label pointer-events-none absolute rounded-md bg-black/80 px-3 py-1.5 text-center"
                    {...outcomeProps}
                    style={{
                      ...outcomeProps?.style,
                      left: g.left + (CHEST.x + CHEST.width / 2) * g.scale,
                      bottom: g.height - (g.top + (REVEAL_REST.y - OUTCOME_GAP_PX) * g.scale),
                      width: "max-content",
                      maxWidth: Math.min(g.width - 16, 448),
                      translate: "-50% 0",
                    }}
                  >
                    {outcomeText}
                  </div>
                )}
                {devTools && (
                  <div className="absolute top-1/2 left-1 -translate-y-1/2 rounded border border-dashed border-amber-600/60 bg-black/70 p-1">
                    <DevForceReveal dict={dict} locale={locale} compact />
                  </div>
                )}
              </>
            )}
          />
          <div className={`space-y-1 px-3 ${keyboard ? "py-2" : "pt-2 pb-4"}`}>
            {status}
            <div className="flex items-center gap-2">
              {inputSlot}
              {stage !== "done" && !inBossRoom && <TimerRing leftMs={leftMs} totalSeconds={puzzle.timerSeconds} label={timerLabel} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Marks an outcome label shown by the dev "force tier" preview. */
function ForcedTag() {
  return <span className="ml-1.5 rounded-sm border border-amber-500/70 px-1 text-[10px] text-amber-300">dev</span>;
}

/** A small pixel arrow for the way on (the pixel font has no arrow). */
function PixelArrow() {
  return (
    <svg viewBox="0 0 6 7" width={9} height={10.5} shapeRendering="crispEdges" aria-hidden className="shrink-0">
      <path d="M0 3h4v1H0zM2 1h1v1H2zM3 2h1v1H3zM2 5h1v1H2zM3 4h1v1H3zM4 3h1v1H4z" fill="currentColor" />
    </svg>
  );
}

/** What the outcome label says for a room that has resolved (a reload between rooms, D88). */
function outcomeOf(view: RoomView, locale: Locale): Outcome {
  if (view.status === "correct" && view.tier) return { kind: "correct", tier: view.tier, itemName: view.itemName?.[locale] ?? "", gs: view.gs };
  return { kind: view.status === "timeout" ? "timeout" : "wrong" };
}

/** The room as the wait left it, after a reload: the adventurer by the chest (open, locked or dusty), the door open. */
function waitingScene(view: RoomView): SceneState {
  const play: ChestPlay = view.status === "correct" && view.tier ? { kind: "loot", tier: view.tier } : view.status === "timeout" ? { kind: "dust" } : { kind: "locked" };
  const timeline = revealTimeline(play, outcomePlan(play.kind === "loot" ? play.tier : null, true), true);
  return {
    ...IDLE_SCENE,
    adventurerX: SCENE_X.chest,
    doorOpen: true,
    // Its end state, without replaying it: the reduced-motion timeline, the item already in its slot.
    reveal: { play, slot: view.slot, timeline, reduced: true, flown: true, key: `resumed-${view.room}` },
  };
}
