"use client";

import { useEffect, useMemo, useState } from "react";

import { BossPortrait } from "@/components/scene/boss";
import { BOSS_DESIGN_IDS, BOSS_DESIGNS, DAILY_BOSSES, DEFAULT_BOSS, type BossDesignId } from "@/components/scene/bosses";
import { ItemIcon } from "@/components/scene/item-icon";
import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { slotLabel, SLOTS, tierLabel } from "@/lib/items/names";
import { latestBossRequirements } from "@/lib/scoring/boss";

import { fight, MAX_GS, presets } from "./fight";
import { ENCOUNTER_IDS, ENCOUNTERS, planOf, type EncounterId } from "./plans";
import { BossStage } from "./stage";

const ALL_ZERO = Object.fromEntries(ENCOUNTER_IDS.map((id) => [id, 0])) as Record<EncounterId, number>;

/**
 * The boss lab (PLAN.md step 16): four encounters playing the same fight side by side. The Gear Score decides
 * the loadout the adventurer wears and the outcome (`bossOutcome`); every encounter can replay on its own, and
 * the scrubber stops time to look at any frame.
 */
export function BossLab() {
  const [mode, setMode] = useState<GameMode>("normal");
  const [target, setTarget] = useState(165);
  const [pixel, setPixel] = useState(4);
  const [reduced, setReduced] = useState(false);
  const [starts, setStarts] = useState<Record<EncounterId, number>>(ALL_ZERO);
  const [now, setNow] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const [design, setDesign] = useState<BossDesignId>(DEFAULT_BOSS);

  const f = useMemo(() => fight(target, mode), [target, mode]);
  const totals = useMemo(() => Object.fromEntries(ENCOUNTER_IDS.map((id) => [id, planOf(id, f, reduced).total])) as Record<EncounterId, number>, [f, reduced]);
  const longest = Math.max(...Object.values(totals));

  const running = scrub === null && ENCOUNTER_IDS.some((id) => now - starts[id] < totals[id] + 100);
  useEffect(() => {
    if (!running) return;
    let frame = requestAnimationFrame(function tick() {
      setNow(performance.now());
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const playAll = () => {
    const at = performance.now();
    setScrub(null);
    setNow(at);
    setStarts(Object.fromEntries(ENCOUNTER_IDS.map((id) => [id, at])) as Record<EncounterId, number>);
  };
  const replay = (id: EncounterId) => {
    const at = performance.now();
    setScrub(null);
    setNow(at);
    setStarts((s) => ({ ...s, [id]: at }));
  };
  // Changing the fight replays it.
  const choose = (next: () => void) => {
    next();
    playAll();
  };

  const timeOf = (id: EncounterId) => (scrub !== null ? scrub : starts[id] === 0 ? totals[id] : now - starts[id]);
  const requirement = latestBossRequirements()[mode];

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center gap-2" aria-label="Fight">
        {GAME_MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => choose(() => setMode(m))}
            className={`rounded-md border-2 px-3 py-1.5 text-sm ${mode === m ? "bg-foreground text-background" : "hover:bg-muted"}`}
          >
            {m === "normal" ? "Normal" : "Hardcore"} (boss needs {latestBossRequirements()[m]})
          </button>
        ))}
        <span className="mx-1 text-muted-foreground">·</span>
        {presets(mode).map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => choose(() => setTarget(p.gs))}
            className={`rounded-md border-2 px-3 py-1.5 text-sm ${p.label.includes("win") ? "border-green-600" : "border-red-600"} ${f.gs === p.gs ? "bg-foreground text-background" : "hover:bg-muted"}`}
          >
            {p.label} (GS {p.gs})
          </button>
        ))}
        <button type="button" onClick={playAll} className="rounded-md border-2 border-border px-3 py-1.5 text-sm hover:bg-muted" data-testid="boss-play">
          ▶ Play all
        </button>
      </section>

      <section className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-label="Options">
        <label className="flex flex-wrap items-center gap-2">
          GS
          <input
            type="range"
            min={0}
            max={MAX_GS}
            step={5}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            onPointerUp={playAll}
            onKeyUp={playAll}
            className="w-40 sm:w-64"
            data-testid="boss-gs"
          />
          <span className="w-40 tabular-nums">
            <b>{f.gs}</b> vs {requirement}:{" "}
            <span className={f.won ? "text-green-500" : "text-red-500"}>
              {f.won ? "win" : "loss"} by {Math.abs(f.margin)}
            </span>
          </span>
        </label>
        <label className="flex items-center gap-2">
          Scale
          <select value={pixel} onChange={(e) => setPixel(Number(e.target.value))} className="rounded border bg-background px-2 py-1">
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={reduced} onChange={(e) => choose(() => setReduced(e.target.checked))} />
          Reduced motion (fades only)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={scrub !== null} onChange={(e) => setScrub(e.target.checked ? 0 : null)} />
          Stop time
        </label>
        {scrub !== null && (
          <label className="flex items-center gap-2">
            <input type="range" min={0} max={longest} step={10} value={scrub} onChange={(e) => setScrub(Number(e.target.value))} className="w-40 sm:w-64" data-testid="boss-scrub" />
            <span className="w-16 tabular-nums">{scrub} ms</span>
          </label>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-3 text-xs" aria-label="Loadout">
        <span className="text-sm text-muted-foreground">Worn (balanced loadout for this GS):</span>
        {SLOTS.map((slot) => (
          <span key={slot} className="flex items-center gap-1">
            <ItemIcon slot={slot} tier={f.loadout[slot]} pixel={2} glow={!!f.loadout[slot]} label={slotLabel(slot, "en")} />
            <span>
              {slotLabel(slot, "en")}
              <br />
              <span className="text-muted-foreground">
                {f.loadout[slot] ? `${tierLabel(f.loadout[slot], "en")} ${GAME_CONFIG.gearScore[f.loadout[slot]]}` : "empty 0"}
              </span>
            </span>
          </span>
        ))}
      </section>

      <section className="space-y-2" aria-label="Boss look" data-testid="boss-looks">
        <h2 className="text-lg font-semibold">Boss look (step 17)</h2>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Every boss, each idle, hit (white flash) and winning (eyes flare). Click one to put it in every encounter below. The game draws one a day from{" "}
          <code>DAILY_BOSSES</code> in <code>src/components/scene/bosses.ts</code> (L5), marked &ldquo;daily&rdquo;; the others appear only here.
        </p>
        <div className="flex flex-wrap gap-3">
          {BOSS_DESIGN_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={design === id}
              onClick={() => choose(() => setDesign(id))}
              className={`space-y-1 rounded-md border-2 p-2 text-left ${design === id ? "border-[#e0b04a] bg-white/5" : "border-border hover:bg-muted"}`}
              data-testid={`boss-look-${id}`}
              title={BOSS_DESIGNS[id].about}
            >
              <span className="flex items-end gap-1 rounded-sm bg-[#211b30] p-1">
                {(["idle", "hit", "laugh"] as const).map((look) => (
                  <BossPortrait key={look} design={id} look={look} pixel={2} label={`${BOSS_DESIGNS[id].name.en} (${look})`} />
                ))}
              </span>
              <span className="block text-sm font-medium">{BOSS_DESIGNS[id].name.en}</span>
              <span className="block text-xs text-muted-foreground">
                {BOSS_DESIGNS[id].name["es-CL"]}
                {(DAILY_BOSSES as readonly BossDesignId[]).includes(id) ? " · daily" : " · lab only"}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {ENCOUNTER_IDS.map((id) => (
          <article key={id} className="space-y-2" data-testid={`boss-encounter-${id}`}>
            <header className="flex items-baseline justify-between gap-2" style={{ maxWidth: 112 * pixel }}>
              <h2 className="text-lg font-semibold">
                {ENCOUNTERS[id].letter} · {ENCOUNTERS[id].name}
                {id === "strikes" && <span className="ml-2 text-sm font-normal text-[#e0b04a]">chosen (L4), the game&rsquo;s own code</span>}
              </h2>
              <span className="flex items-baseline gap-2 text-xs text-muted-foreground">
                {(totals[id] / 1000).toFixed(1)} s
                <button type="button" className="rounded border px-2 py-0.5 text-xs hover:bg-muted" onClick={() => replay(id)}>
                  ↻ Replay
                </button>
              </span>
            </header>
            <BossStage id={id} f={f} t={timeOf(id)} pixel={pixel} reduced={reduced} design={design} />
            <p className="max-w-[560px] text-sm">{ENCOUNTERS[id].summary}</p>
            <p className="max-w-[560px] text-sm text-muted-foreground">{ENCOUNTERS[id].margin}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
