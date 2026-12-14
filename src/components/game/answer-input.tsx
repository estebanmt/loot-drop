"use client";

import { useEffect, useId, useRef, useState } from "react";

import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { api } from "@/lib/plays/api";
import { highlightParts } from "@/lib/search/highlight";
import type { SearchResult } from "@/lib/search/search";

/**
 * The guess input: debounced autocomplete over the whole catalogue (D10, D19). Picking a result submits it.
 * Hardcore searches fuzzily from 4 characters; from 2 it only finds exact names and aliases ("FF7"). Games
 * already used in the run stay selectable (D33).
 *
 * The room screen keeps one input mounted for the whole run and makes it read-only between rooms, so a phone's
 * keyboard can stay open from room to room (step 13). `clearKey` empties it, `shakeKey` shakes it.
 */
export function AnswerInput({
  mode,
  dict,
  enabled,
  clearKey,
  shakeKey,
  drop = "down",
  maxResults = GAME_CONFIG.autocomplete.maxResults,
  onPick,
}: {
  mode: GameMode;
  dict: Dictionary;
  /** Accepts typing and picks (the room is open and no answer is in flight). */
  enabled: boolean;
  /** A new value empties the input (a new room, a retry). */
  clearKey: string | number;
  /** A new value above 0 shakes the input (Normal's first wrong guess). */
  shakeKey: number;
  /** Suggestions open below the input, or above it when it's docked at the bottom of a phone screen. */
  drop?: "up" | "down";
  maxResults?: number;
  onPick: (game: SearchResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState("");
  const [active, setActive] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [seenClear, setSeenClear] = useState(clearKey);
  const [seenShake, setSeenShake] = useState(shakeKey);
  if (clearKey !== seenClear) {
    setSeenClear(clearKey);
    setQuery("");
    setResults([]);
    setSearched("");
  }
  if (shakeKey !== seenShake) {
    setSeenShake(shakeKey);
    if (shakeKey > 0) setShaking(true);
  }
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const minChars = GAME_CONFIG.autocomplete.exactAliasMinChars;
  const q = query.trim();
  const tooShort = q.length < minChars;

  // Focus on entering each room (and after a retry), so the player can type straight away.
  useEffect(() => {
    if (enabled) input.current?.focus({ preventScroll: true });
  }, [enabled, clearKey]);

  useEffect(() => {
    if (!shaking) return;
    const id = setTimeout(() => setShaking(false), 400);
    return () => clearTimeout(id);
  }, [shaking]);

  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();
    const id = setTimeout(() => {
      api
        .search(q, mode, controller.signal)
        .then(({ results }) => {
          setResults(results);
          setSearched(q);
          setActive(0);
        })
        .catch(() => {});
    }, GAME_CONFIG.autocomplete.debounceMs);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [q, mode, tooShort]);

  const visible = tooShort || !enabled ? [] : results.slice(0, maxResults);
  const pick = (game: SearchResult | undefined) => {
    if (!game || !enabled) return;
    onPick(game);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Suggestions above the input list the best match nearest to it, so the arrows follow the screen.
    const away = drop === "up" ? "ArrowUp" : "ArrowDown";
    const toward = drop === "up" ? "ArrowDown" : "ArrowUp";
    if (e.key === away) {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === toward) {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(visible[active]);
    } else if (e.key === "Escape") {
      setQuery("");
    }
  };
  const fuzzyFrom = modeConfig(mode).autocompleteMinChars;

  return (
    <div className="relative">
      <input
        ref={input}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        readOnly={!enabled}
        aria-readonly={!enabled}
        placeholder={dict.run.placeholder}
        aria-label={dict.a11y.answerInput}
        aria-autocomplete="list"
        enterKeyHint="go"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={visible.length > 0}
        aria-controls={listId}
        aria-activedescendant={visible[active] ? `${listId}-${visible[active].id}` : undefined}
        data-testid="answer-input"
        data-enabled={enabled}
        className={`w-full rounded-md border border-white/20 bg-[#17131f] px-3 py-2.5 text-base text-white outline-none focus:ring-2 focus:ring-white/40 ${enabled ? "" : "opacity-60"} ${shaking ? "animate-shake border-red-500" : ""}`}
      />
      {enabled && q.length > 0 && q.length < fuzzyFrom && visible.length === 0 && (
        <p className={`absolute left-0 rounded bg-black/70 px-2 py-0.5 text-xs text-white/70 ${drop === "up" ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {format(dict.run.minChars, { count: fuzzyFrom })}
        </p>
      )}
      {enabled && !tooShort && searched === q && visible.length === 0 && q.length >= fuzzyFrom && (
        <p className={`absolute left-0 rounded bg-black/70 px-2 py-0.5 text-xs text-white/70 ${drop === "up" ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {dict.run.noResults}
        </p>
      )}
      {visible.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={dict.a11y.suggestions}
          className={`absolute z-20 w-full overflow-hidden rounded-md border border-white/15 bg-[#17131f] text-white shadow-xl ${drop === "up" ? "bottom-full mb-1 flex flex-col-reverse" : "top-full mt-1"}`}
        >
          {visible.map((game, i) => (
            // The input keeps the focus (the combobox pattern): the arrows move `aria-activedescendant` and Enter picks;
            // a tap or click picks directly. Options are not buttons, so nothing interactive sits inside an option.
            <li
              key={game.id}
              id={`${listId}-${game.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(game)}
              onMouseEnter={() => setActive(i)}
              data-testid="answer-option"
              data-game-id={game.id}
              className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm ${i === active ? "bg-white/10" : ""}`}
            >
                {game.coverUrl && (
                  // Plain thumbnails from IGDB's CDN; the art-style step decides how covers look.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={game.coverUrl} alt="" width={24} height={32} className="h-8 w-6 rounded-sm object-cover" loading="lazy" />
                )}
                <span className="flex-1 truncate">
                  {highlightParts(game.name, searched).map((part, k) =>
                    part.match ? (
                      <strong key={k} className="font-bold text-white">
                        {part.text}
                      </strong>
                    ) : (
                      <span key={k} className="text-white/75">
                        {part.text}
                      </span>
                    ),
                  )}
                </span>
                {game.badge && (
                  <span className="rounded border border-white/20 px-1 text-[10px] uppercase text-white/60">
                    {game.badge === "remake" ? dict.run.remake : dict.run.remaster}
                  </span>
                )}
                {game.year && <span className="text-xs text-white/60 tabular-nums">{game.year}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
