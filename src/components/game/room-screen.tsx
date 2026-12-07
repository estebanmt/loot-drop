"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CategoryBanner, HudInventory, RoomCounter, TimerBar, TimerRing, useCountdown } from "@/components/scene/hud";
import { CHEST, IDLE_SCENE, RoomScene, SCENE_X, type SceneState } from "@/components/scene/room-scene";
import { TIER_COLORS } from "@/components/scene/colors";
import { enterPlan, resolvePlan, type PhaseStep } from "@/components/scene/transition";
import { GAME_CONFIG, modeConfig } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { slotLabel, slotForRoom, tierLabel } from "@/lib/items/names";
import { api, ApiError } from "@/lib/plays/api";
import type { Tier } from "@/lib/rarity/tiers";
import type { PublicPuzzle, RunView } from "@/lib/runs/views";
import type { SearchResult } from "@/lib/search/search";
import type { Locale } from "@/lib/site";
import { keyboardOpen } from "@/lib/viewport/geometry";
import { useReducedMotion } from "@/lib/viewport/use-reduced-motion";
import { useLayoutHeight, useViewportBox } from "@/lib/viewport/use-viewport-box";

import { AnswerInput } from "./answer-input";

/**
 * The room screen (PLAN.md step 13, DECISIONS L2): layout A on phones, C on desktop, fixed to the visible area
 * above the keyboard. Each room: walk in, the input becomes active and the server starts the timer, answer, see the
 * chest open (or rattle), walk out through the door into the next room. The sequence between rooms stays within
 * `GAME_CONFIG.transitions.maxRoomToRoomMs`, not counting the server's replies.
 */

type Stage = "walking" | "starting" | "open" | "answering" | "resolving" | "done";

type Outcome = { kind: "correct"; tier: Tier; itemName: string; gs: number } | { kind: "wrong" | "timeout" | "late" };

/** The clock, read only in event handlers and the sequence (never while rendering). */
const now = () => Date.now();
/** Desktop: room kept clear above the dialogue box; the banner's bottom edge and width, in scene pixels. */
const DIALOGUE_RESERVE_PX = 150;
const BANNER_BOTTOM_Y = 24;
const BANNER_WIDTH = 64;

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
}) {
  const box = useViewportBox();
  const layoutHeight = useLayoutHeight();
  const reduced = useReducedMotion();
  const wide = box.width >= GAME_CONFIG.ui.wideLayoutFromPx;
  const keyboard = keyboardOpen(box, layoutHeight);
  const t = GAME_CONFIG.transitions;

  const startsOpen = run.currentRoom !== null && run.rooms[run.currentRoom - 1].status === "open";
  const [shown, setShown] = useState(run.currentRoom ?? GAME_CONFIG.rooms);
  const [stage, setStage] = useState<Stage>(startsOpen ? "open" : "walking");
  const [scene, setScene] = useState<SceneState>(startsOpen ? IDLE_SCENE : { ...IDLE_SCENE, adventurerX: SCENE_X.entry, pose: "walk" });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [notice, setNotice] = useState("");
  const [clearKey, setClearKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [transitionMs, setTransitionMs] = useState<number | null>(null);

  // The latest run and callbacks for the async sequence, which outlives renders.
  const latest = useRef({ run, accept, resync, playerId });
  useEffect(() => {
    latest.current = { run, accept, resync, playerId };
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
    const root = document.documentElement;
    root.classList.add("overflow-hidden");
    return () => root.classList.remove("overflow-hidden");
  }, []);

  const scenePatch = (patch: Partial<SceneState>) => setScene((s) => ({ ...s, ...patch }));

  /** Plays one phase: sets where everything goes and waits for it. */
  const play = useCallback(
    async (step: PhaseStep, nextRoom: number | null) => {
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
          scenePatch({ chest: "open", itemUp: false, moveMs: step.ms });
          await nextFrame();
          scenePatch({ itemUp: true });
          await wait(step.ms);
          break;
        case "reveal":
        case "miss":
          await wait(step.ms);
          break;
        case "walkOut":
          scenePatch({ item: null, itemUp: false, doorOpen: true, adventurerX: SCENE_X.door, pose: step.ms ? "walk" : "idle", moveMs: step.ms });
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
          }
          break;
      }
    },
    [t.fadeMs],
  );

  /** Starts `room` on the server: from here its timer runs and the input is active. */
  const start = useCallback(
    async (room: number, sequenceStartedAt: number | null) => {
      setStage("starting");
      const netStart = now();
      try {
        const { run: current, accept: take, playerId: player } = latest.current;
        const sentAt = now();
        take(await api.startRoom(current.runId, player, room), sentAt);
      } catch {
        const fresh = await latest.current.resync().catch(() => null);
        if (!fresh || fresh.currentRoom !== room || fresh.rooms[room - 1].status !== "open") return;
      }
      if (!alive.current) return;
      // The sequence's own time: from the answer's reply to asking for the next room (network excluded).
      if (sequenceStartedAt !== null) setTransitionMs(netStart - sequenceStartedAt);
      setStage("open");
    },
    [],
  );

  // Entering from the lobby: walk into the current room, then start it.
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current || startsOpen || run.currentRoom === null) return;
    entered.current = true;
    const room = run.currentRoom;
    void (async () => {
      for (const step of enterPlan(reduced)) {
        await play(step, null);
        if (!alive.current) return;
      }
      await start(room, null);
    })();
  }, [startsOpen, run.currentRoom, reduced, play, start]);

  /** After the server resolved the shown room: the outcome, then the way into the next room. */
  const resolve = useCallback(
    async (kind: "correct" | "miss", resolvedAt: number) => {
      setStage("resolving");
      const room = shown;
      const last = room >= GAME_CONFIG.rooms;
      if (kind === "miss") scenePatch({ chest: "rattle", pose: "idle" });
      for (const step of resolvePlan(kind, last, reduced)) {
        await play(step, last ? null : room + 1);
        if (!alive.current) return;
      }
      if (last) {
        setStage("done");
        return;
      }
      await start(room + 1, resolvedAt);
    },
    [shown, reduced, play, start],
  );

  const answer = async (game: SearchResult) => {
    const view = run.rooms[shown - 1];
    if (stage !== "open" || view.status !== "open") return;
    setStage("answering");
    setNotice("");
    const attempt = puzzle.attemptsPerRoom - (view.attemptsLeft ?? puzzle.attemptsPerRoom) + 1;
    const elapsedMs = Math.max(0, now() + clockOffset - new Date(view.startedAt!).getTime());
    try {
      const sentAt = now();
      const res = await api.answer({ runId: run.runId, playerId, room: shown, gameId: game.id, attempt, elapsedMs: Math.round(elapsedMs) });
      accept(res.run, sentAt);
      const resolvedAt = now();
      if (res.valid) {
        setOutcome({ kind: "correct", tier: res.tier, itemName: res.itemName[locale], gs: res.gs });
        scenePatch({ item: { slot: slotForRoom(shown), tier: res.tier } });
        void resolve("correct", resolvedAt);
      } else if (res.retryAllowed) {
        setNotice(dict.run.retry);
        setShakeKey((k) => k + 1);
        setClearKey((k) => k + 1);
        setStage("open");
      } else {
        setOutcome({ kind: res.timedOut ? "late" : "wrong" });
        void resolve("miss", resolvedAt);
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "game_already_guessed") {
        setNotice(dict.run.alreadyGuessed);
        setStage("open");
      } else {
        await recover();
      }
    }
  };

  const expire = async () => {
    if (stage !== "open") return;
    setStage("answering");
    try {
      const sentAt = now();
      accept(await api.timeoutRoom(run.runId, playerId, shown), sentAt);
      setOutcome({ kind: "timeout" });
      void resolve("miss", now());
    } catch {
      await recover();
    }
  };

  /** After an unexpected refusal (another tab, a stale request): re-read the run and carry on from it. */
  const recover = async () => {
    const fresh = await resync().catch(() => null);
    if (!fresh) return;
    const view = fresh.rooms[shown - 1];
    if (view.status === "open") setStage("open");
    else if (view.status === "correct") {
      setOutcome({ kind: "correct", tier: view.tier!, itemName: view.itemName?.[locale] ?? "", gs: view.gs });
      scenePatch({ item: { slot: view.slot, tier: view.tier! } });
      void resolve("correct", now());
    } else if (view.status !== "pending") {
      setOutcome({ kind: view.status === "timeout" ? "timeout" : "wrong" });
      void resolve("miss", now());
    }
  };

  const expireRef = useRef(expire);
  useEffect(() => {
    expireRef.current = expire;
  });
  const onExpire = useCallback(() => void expireRef.current(), []);

  const view = run.rooms[shown - 1];
  const timing = stage === "open" || stage === "answering";
  const leftMs = useCountdown(timing && view.endsAt ? new Date(view.endsAt).getTime() : null, clockOffset, onExpire);
  const seconds = leftMs === null ? puzzle.timerSeconds : Math.ceil(leftMs / 1000);
  const timerLabel = format(dict.run.timerLabel, { seconds });
  const name = view.name?.[locale] ?? null;
  const slot = slotLabel(view.slot, locale);
  const counter = format(dict.run.roomShort, { room: shown, total: GAME_CONFIG.rooms });
  const enabled = stage === "open";

  const bossNeeds = modeConfig(puzzle.mode).bossRequirement;

  const input =
    stage === "done" ? (
      <button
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
          {tierLabel(outcome.tier, locale)} · +{outcome.gs} GS
        </p>
      </>
    ) : (
      <p className="text-sm text-white/85">{outcome.kind === "wrong" ? dict.run.wrong : outcome.kind === "late" ? dict.run.lateAnswer : dict.run.timeout}</p>
    ));
  const outcomeProps = outcome && {
    "data-testid": "outcome",
    "data-kind": outcome.kind,
    "data-tier": outcome.kind === "correct" ? outcome.tier : undefined,
    "aria-live": "polite" as const,
  };

  const exit = (
    <a href={homeHref} className="text-xs text-white/60 hover:text-white" aria-label={dict.run.backHome}>
      ✕ {dict.run.exit}
    </a>
  );

  return (
    <div
      className="fixed inset-x-0 z-40 flex bg-[#120e19] text-white"
      style={{ top: box.offsetTop, height: box.height }}
      data-testid="run"
      data-room={shown}
      data-stage={stage}
      data-transition-ms={transitionMs ?? ""}
    >
      {wide ? (
        <div className="mx-auto flex h-full w-full" style={{ maxWidth: GAME_CONFIG.ui.maxScreenWidthPx }}>
          <RoomScene
            className="flex-1"
            scene={scene}
            fit="contain"
            reserveBottom={DIALOGUE_RESERVE_PX}
            overlay={(g) => (
              <>
                <CategoryBanner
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
                />
                {/* RPG-style dialogue box: the outcome or the notice, the input, the timer. */}
                <div
                  className="absolute bottom-4 left-1/2 w-[min(640px,calc(100%-2rem))] -translate-x-1/2 space-y-2 rounded-sm border-[3px] border-[#e8dcc0] bg-[#14101f]/95 p-3 shadow-[inset_0_0_0_3px_#3a3150,0_8px_24px_rgba(0,0,0,0.5)]"
                  data-testid="dialogue"
                >
                  {outcome ? <div {...outcomeProps}>{outcomeText}</div> : status}
                  {input}
                  {stage !== "done" && <TimerBar leftMs={leftMs} totalSeconds={puzzle.timerSeconds} label={timerLabel} />}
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
                {run.totalGs}
                <span className="ml-2 text-sm text-white/70">GS</span>
              </p>
              <div className="h-1.5 overflow-hidden rounded-sm bg-white/10">
                <div className="h-full bg-[#e0b04a]" style={{ width: `${Math.min(100, (run.totalGs / bossNeeds) * 100)}%` }} />
              </div>
              <p className="text-xs text-white/70">{format(dict.run.bossNeeds, { gs: bossNeeds })}</p>
            </section>
            <section className="space-y-2">
              <h3 className="font-pixel-art text-[10px] text-[#e0b04a]">{dict.run.inventory}</h3>
              <HudInventory rooms={run.rooms} current={shown} locale={locale} layout="column" emptyLabel={dict.run.empty} />
            </section>
          </aside>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="space-y-0.5">
              <RoomCounter text={counter} slot={slot} />
              <p className="flex items-center gap-2">
                {exit}
                <span className="font-pixel-art text-[8px] text-[#e0b04a]" data-testid="score">
                  {run.totalGs} GS
                </span>
              </p>
            </div>
            <HudInventory rooms={run.rooms} current={shown} locale={locale} layout="row" emptyLabel={dict.run.empty} />
          </div>
          <RoomScene
            className="flex-1"
            scene={scene}
            fit="contain"
            overlay={
              <>
                <CategoryBanner name={name} prompt={dict.run.prompt} placeholder={dict.run.walking} className="absolute top-2 right-0 left-0 w-[88%]" />
                {outcome && (
                  <div className="pointer-events-none absolute inset-x-2 bottom-2 mx-auto max-w-md rounded-md bg-black/80 px-3 py-1.5 text-center" {...outcomeProps}>
                    {outcomeText}
                  </div>
                )}
              </>
            }
          />
          <div className={`space-y-1 px-3 ${keyboard ? "py-2" : "pt-2 pb-4"}`}>
            {status}
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">{input}</div>
              {stage !== "done" && <TimerRing leftMs={leftMs} totalSeconds={puzzle.timerSeconds} label={timerLabel} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
