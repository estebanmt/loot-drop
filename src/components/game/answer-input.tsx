"use client";

import { useEffect, useId, useRef, useState } from "react";

import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { api } from "@/lib/plays/api";
import type { SearchResult } from "@/lib/search/search";

/**
 * The guess input: debounced autocomplete over the whole catalogue (D10, D19). Picking a result submits it.
 * Hardcore searches fuzzily from 4 characters; from 2 it only finds exact names and aliases ("FF7"). Games
 * already used in the run stay selectable (D33).
 */
export function AnswerInput({
  mode,
  dict,
  disabled,
  shake,
  onPick,
}: {
  mode: GameMode;
  dict: Dictionary;
  disabled: boolean;
  /** Shake on mount: the parent remounts the input (clearing it) after Normal's first wrong guess. */
  shake: boolean;
  onPick: (game: SearchResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState("");
  const [active, setActive] = useState(0);
  const [shaking, setShaking] = useState(shake);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const minChars = GAME_CONFIG.autocomplete.exactAliasMinChars;
  const q = query.trim();
  const tooShort = q.length < minChars;

  useEffect(() => {
    input.current?.focus();
  }, []);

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

  const visible = tooShort ? [] : results;
  const pick = (game: SearchResult | undefined) => {
    if (!game || disabled) return;
    onPick(game);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === "ArrowUp") {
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
    <div className="relative space-y-1">
      <input
        ref={input}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        placeholder={dict.run.placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={visible.length > 0}
        aria-controls={listId}
        aria-activedescendant={visible[active] ? `${listId}-${visible[active].id}` : undefined}
        data-testid="answer-input"
        className={`w-full rounded-md border bg-transparent px-3 py-2 text-base outline-none focus:ring-2 focus:ring-foreground/40 ${shaking ? "animate-shake border-red-500" : ""}`}
      />
      {q.length > 0 && q.length < fuzzyFrom && visible.length === 0 && (
        <p className="text-xs text-muted-foreground">{format(dict.run.minChars, { count: fuzzyFrom })}</p>
      )}
      {!tooShort && searched === q && visible.length === 0 && q.length >= fuzzyFrom && (
        <p className="text-xs text-muted-foreground">{dict.run.noResults}</p>
      )}
      {visible.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-10 w-full overflow-hidden rounded-md border bg-background shadow-lg">
          {visible.map((game, i) => (
            <li key={game.id} id={`${listId}-${game.id}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(game)}
                onMouseEnter={() => setActive(i)}
                data-testid="answer-option"
                data-game-id={game.id}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm ${i === active ? "bg-muted" : ""}`}
              >
                {game.coverUrl && (
                  // Plain thumbnails from IGDB's CDN; the art-style step decides how covers look.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={game.coverUrl} alt="" width={24} height={32} className="h-8 w-6 rounded-sm object-cover" loading="lazy" />
                )}
                <span className="flex-1">{game.name}</span>
                {game.badge && (
                  <span className="rounded border px-1 text-[10px] uppercase text-muted-foreground">
                    {game.badge === "remake" ? dict.run.remake : dict.run.remaster}
                  </span>
                )}
                {game.year && <span className="text-xs text-muted-foreground tabular-nums">{game.year}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
