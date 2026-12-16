"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { RoomScreen, type RoomControls } from "@/components/game/room-screen";
import { advanceLimitMs, advancePlan, outcomeLimitMs, outcomePlan, planMs } from "@/components/scene/transition";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { dictionary } from "@/i18n";
import type { RunView } from "@/lib/runs/views";
import { LOCALES, type Locale } from "@/lib/site";
import { ReducedMotionOverride } from "@/lib/viewport/use-reduced-motion";

import { DesktopFrame, PHONES, PhoneFrame } from "../room-layout/frames";
import { LabServer, type LabOutcome } from "./lab-server";

/**
 * Design lab: a confirmation between rooms (step 29, DECISIONS L11), on the game's own room screen against a
 * pretend server. The lab compared three designs; the game uses A with B's door (your call, 2026-12-15): the way on
 * takes the input's place, and the door glows open and can be tapped too. The others are recorded in L11.
 */

const CHOSEN = {
  title: "Chosen: A · in the input's place, with B's glowing door (L11)",
  summary:
    "When the outcome has shown, a gold button \u201cEntrar a la sala 3\u201d takes the answer input's place, where the thumb already is (on desktop, in the dialogue box, with an Enter hint); the timer beside it shows the next room's full time, dimmed. In the scene the adventurer stands up by the open chest, the label stays over it, and the door opens and glows; tapping the door goes on too. Set aside: B's scroll over the door (the outcome label covered it) and C's summary card (it hid the room with the keyboard open).",
};

const OUTCOMES: { id: LabOutcome; label: string }[] = [
  { id: "legendary", label: "Legendary" },
  { id: "epic", label: "Epic" },
  { id: "common", label: "Common" },
  { id: "wrong", label: "Wrong answer" },
  { id: "timeout", label: "Timeout" },
];

/** What a frame can be told to do from the lab's bar. */
interface FrameHandle {
  play: (outcome: LabOutcome) => void;
  confirm: () => void;
  reset: (room: number) => void;
}

const sampleGame = { id: 1, name: "Lab game" };

/** One room screen with design `option`, playing against its own pretend server. */
function AdvanceRun({
  id,
  locale,
  reduced,
  mode,
  startRoom,
  register,
  liveBar = false,
}: {
  id: string;
  locale: Locale;
  reduced: boolean;
  mode: GameMode;
  startRoom: number;
  register?: (id: string, handle: FrameHandle | null) => void;
  liveBar?: boolean;
}) {
  const dict = dictionary(locale);
  const [server, setServer] = useState(() => new LabServer(mode, startRoom));
  const [run, setRun] = useState<RunView>(() => server.view());
  const [clockOffset, setClockOffset] = useState(0);
  const [generation, setGeneration] = useState(0);
  const controls = useRef<RoomControls>(null);
  const [nextPick, setNextPick] = useState<LabOutcome>("legendary");

  const reset = useCallback(
    (room: number) => {
      const fresh = new LabServer(mode, room);
      setServer(fresh);
      setRun(fresh.view());
      setGeneration((g) => g + 1);
    },
    [mode],
  );
  const play = useCallback(
    (outcome: LabOutcome) => {
      server.setNext(outcome);
      if (outcome === "timeout") controls.current?.expire();
      else controls.current?.answer(sampleGame);
    },
    [server],
  );
  useEffect(() => {
    register?.(id, { play, confirm: () => controls.current?.confirm(), reset });
    return () => register?.(id, null);
  }, [register, id, play, reset]);

  const accept = useCallback((next: RunView, sentAt: number) => {
    setClockOffset(new Date(next.serverNow).getTime() - (sentAt + Date.now()) / 2);
    setRun(next);
  }, []);
  const resync = useCallback(async () => {
    const fresh = await server.getRun();
    setRun(fresh);
    return fresh;
  }, [server]);

  return (
    <ReducedMotionOverride reduced={reduced}>
      <RoomScreen
        key={`${generation}-${locale}-${reduced}`}
        puzzle={server.puzzle}
        run={run}
        playerId="lab"
        clockOffset={clockOffset}
        locale={locale}
        dict={dict}
        homeHref="/design-lab/room-advance"
        accept={accept}
        resync={resync}
        onFinished={() => reset(startRoom)}
        onDayOver={() => reset(startRoom)}
        client={server.client}
        embedded={!liveBar}
        controls={controls}
      />
      {liveBar && (
        <div className="fixed top-0 right-0 z-[60] flex max-w-[60%] flex-wrap justify-end gap-1 p-1 text-[10px]">
          <select
            value={nextPick}
            onChange={(e) => {
              const pick = e.target.value as LabOutcome;
              setNextPick(pick);
              server.setNext(pick);
            }}
            className="rounded bg-black/80 px-1 py-0.5 text-white/80"
            title="What the next typed answer gives"
          >
            {OUTCOMES.filter((o) => o.id !== "timeout").map((o) => (
              <option key={o.id} value={o.id}>
                next: {o.label}
              </option>
            ))}
          </select>
          {OUTCOMES.map((o) => (
            <button key={o.id} type="button" onClick={() => play(o.id)} className="rounded bg-black/80 px-1.5 py-0.5 text-white/80">
              {o.label}
            </button>
          ))}
          <button type="button" onClick={() => reset(7)} className="rounded bg-black/80 px-1.5 py-0.5 text-white/80">
            Room 7
          </button>
          <button type="button" onClick={() => reset(2)} className="rounded bg-black/80 px-1.5 py-0.5 text-white/80">
            Reset
          </button>
          <Link href="?" className="rounded bg-black/80 px-1.5 py-0.5 text-white/80">
            exit lab view
          </Link>
        </div>
      )}
    </ReducedMotionOverride>
  );
}

/** A frame's room screen is `position: fixed`: the transform makes the frame its containing block. */
function Contained({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ transform: "translateZ(0)" }}>
      {children}
    </div>
  );
}

export interface LiveOptions {
  locale: Locale;
  reduced: boolean;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2).replace(/0$/, "")} s`;

/** The sequence's own times, from the plans the room screen plays, and their limits (D88). */
function Timings() {
  const t = GAME_CONFIG.transitions;
  const out = (tier: Parameters<typeof outcomePlan>[0], reduced = false) => planMs(outcomePlan(tier, reduced));
  return (
    <div className="max-w-4xl space-y-1 text-xs text-muted-foreground">
      <p>
        <b className="text-foreground">Timings (from the real plans):</b> reply → the way on shows: Legendary {seconds(out("legendary"))}, Epic {seconds(out("epic"))}, other
        loot {seconds(out("common"))}, a miss {seconds(out(null))} (reduced motion: {seconds(out("common", true))} / {seconds(out(null, true))}); limit{" "}
        {seconds(outcomeLimitMs(null))} plus the tier&rsquo;s extra hold. The item&rsquo;s flight to its slot ({GAME_CONFIG.reveal.flyToSlotMs} ms) starts as the button
        shows. Tap → the next room is asked for: {seconds(planMs(advancePlan(false)))} (walk out {t.walkOutMs} ms, fade {t.fadeMs} ms, walk in {t.walkInMs} ms;
        reduced motion {seconds(planMs(advancePlan(true)))}); limit {seconds(advanceLimitMs())}.
      </p>
      <p>
        <b className="text-foreground">While waiting:</b> nothing runs on the server (the next room isn&rsquo;t started, so its category stays unknown, D36). The timer
        shows the next room&rsquo;s full time, dimmed and still. The banner keeps the room just played. Enter goes on from anywhere in the frame; focus stays in the
        read-only input so a phone&rsquo;s keyboard stays open, and tapping the button or the door doesn&rsquo;t take it. After room 7 nothing waits: the boss fight
        flows on its own (D43); try &ldquo;Start in room 7&rdquo;.
      </p>
    </div>
  );
}

/** The phone frames shown side by side: the keyboard open and closed on the smallest iPhone, and a small Android. */
const PHONE_VIEWS = [
  { id: "se-kb", phone: "se", keyboard: true, label: "iPhone SE · keyboard open" },
  { id: "se", phone: "se", keyboard: false, label: "iPhone SE · keyboard closed" },
  { id: "small-kb", phone: "small", keyboard: true, label: "Small Android · keyboard open" },
] as const;

export function RoomAdvanceLab({ live }: { live: LiveOptions | null }) {
  const [locale, setLocale] = useState<Locale>(live?.locale ?? "es-CL");
  const [reduced, setReduced] = useState(live?.reduced ?? false);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [mode, setMode] = useState<GameMode>("normal");
  const [startRoom, setStartRoom] = useState(2);
  const handles = useRef(new Map<string, FrameHandle>());
  const register = useCallback((id: string, h: FrameHandle | null) => {
    if (h) handles.current.set(id, h);
    else handles.current.delete(id);
  }, []);

  if (live) {
    return (
      <div data-testid="advance-live">
        <AdvanceRun id="live" locale={live.locale} reduced={live.reduced} mode="normal" startRoom={2} liveBar />
      </div>
    );
  }

  const all = (f: (h: FrameHandle) => void) => handles.current.forEach(f);
  const liveHref = `?live=1&lang=${locale}${reduced ? "&reduced=1" : ""}`;
  const frameKey = `${device}-${mode}-${startRoom}`;
  const run = (id: string) => (
    <Contained>
      <AdvanceRun key={frameKey} id={id} locale={locale} reduced={reduced} mode={mode} startRoom={startRoom} register={register} />
    </Contained>
  );
  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-40 space-y-2 rounded-md border bg-background/95 p-3 text-sm backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className="rounded-md border bg-transparent px-2 py-1">
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {l === "en" ? "English" : "Español"}
              </option>
            ))}
          </select>
          <select value={device} onChange={(e) => setDevice(e.target.value as "phone" | "desktop")} className="rounded-md border bg-transparent px-2 py-1">
            <option value="phone">Phones</option>
            <option value="desktop">Desktop</option>
          </select>
          <select value={mode} onChange={(e) => setMode(e.target.value as GameMode)} className="rounded-md border bg-transparent px-2 py-1">
            <option value="normal">Normal (30 s)</option>
            <option value="hardcore">Hardcore (15 s)</option>
          </select>
          <select value={startRoom} onChange={(e) => setStartRoom(Number(e.target.value))} className="rounded-md border bg-transparent px-2 py-1">
            <option value={2}>Start in room 2</option>
            <option value={7}>Start in room 7 (boss follows)</option>
          </select>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced motion
          </label>
          <Link href={liveHref} className="underline underline-offset-4">
            Open full page on this device
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="advance-bar">
          <span className="text-xs text-muted-foreground">On every frame:</span>
          {OUTCOMES.map((o) => (
            <button key={o.id} type="button" onClick={() => all((h) => h.play(o.id))} className="rounded-md border px-2 py-1 text-xs" data-testid={`play-${o.id}`}>
              {o.label}
            </button>
          ))}
          <button type="button" onClick={() => all((h) => h.confirm())} className="rounded-md border border-amber-500/60 px-2 py-1 text-xs" data-testid="play-confirm">
            Go on (tap)
          </button>
          <button type="button" onClick={() => all((h) => h.reset(startRoom))} className="rounded-md border px-2 py-1 text-xs" data-testid="play-reset">
            Reset
          </button>
          <span className="text-xs text-muted-foreground">or answer, tap the button or the door, or press Enter inside a frame.</span>
        </div>
      </div>

      <section className="max-w-4xl space-y-1 text-sm">
        <h2 className="font-semibold">{CHOSEN.title}</h2>
        <p className="text-xs">{CHOSEN.summary}</p>
      </section>
      <Timings />

      {device === "desktop" ? (
        <section data-testid="advance-desktop">
          <DesktopFrame>{run("desktop")}</DesktopFrame>
        </section>
      ) : (
        <div className="flex flex-wrap gap-8">
          {PHONE_VIEWS.map((v) => (
            <section key={v.id} className="space-y-2" data-testid={`advance-${v.id}`}>
              <h3 className="text-sm">{v.label}</h3>
              <PhoneFrame phone={PHONES.find((p) => p.id === v.phone) ?? PHONES[0]} keyboard={v.keyboard}>
                {run(v.id)}
              </PhoneFrame>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
