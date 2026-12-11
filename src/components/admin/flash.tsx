"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { ActionState } from "@/app/admin/actions";

/**
 * The outcome of the last admin action, shown at the top of the page. It lives above the page's content, so it
 * outlasts the refresh that follows an action (an approved candidate's button is gone by then).
 */
const FlashContext = createContext<(state: ActionState) => void>(() => {});

export const useFlash = () => useContext(FlashContext);

export function FlashProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ActionState>(null);
  return (
    <FlashContext.Provider value={setState}>
      {state && (
        <div
          role={"ok" in state ? "status" : "alert"}
          data-testid="flash"
          className={`sticky top-0 z-20 flex items-start justify-between gap-3 rounded-md border px-3 py-2 ${
            "ok" in state ? "border-emerald-500/50 bg-emerald-950 text-emerald-200" : "border-red-500/50 bg-red-950 text-red-200"
          }`}
        >
          <span>{"ok" in state ? state.ok : state.error}</span>
          <button type="button" className="shrink-0 text-xs underline" onClick={() => setState(null)}>
            Dismiss
          </button>
        </div>
      )}
      {children}
    </FlashContext.Provider>
  );
}
