"use client";

import { useActionState, type ReactNode } from "react";

import type { ActionState } from "@/app/admin/actions";

import { useFlash } from "./flash";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

/** Outcome line of an admin form: green when done, red when refused. */
export function ActionMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  return "ok" in state ? (
    <p role="status" className="text-xs text-emerald-400">
      {state.ok}
    </p>
  ) : (
    <p role="alert" className="text-xs text-red-400">
      {state.error}
    </p>
  );
}

const TONES = {
  primary: "bg-amber-400 text-zinc-950 hover:bg-amber-300",
  plain: "border border-zinc-600 text-zinc-100 hover:bg-zinc-800",
  danger: "border border-red-500/60 text-red-300 hover:bg-red-950",
} as const;

export const buttonClass = (tone: keyof typeof TONES = "plain") =>
  `inline-flex min-h-9 items-center justify-center rounded-md px-3 text-sm font-medium disabled:cursor-wait disabled:opacity-60 ${TONES[tone]}`;

/**
 * An action whose outcome also goes to the page's banner (`FlashProvider`): the form may be gone after the refresh
 * that follows the action. `onDone` runs after a success.
 */
export function useFlashedAction(action: Action, onDone?: () => void) {
  const flash = useFlash();
  return useActionState(async (prev: ActionState, form: FormData) => {
    const state = await action(prev, form);
    flash(state);
    if (state && "ok" in state) onDone?.();
    return state;
  }, null);
}

/** Inline outcome next to a form; the banner is the announced one. */
function InlineMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  return "ok" in state ? <p className="text-xs text-emerald-400">{state.ok}</p> : <p className="text-xs text-red-400">{state.error}</p>;
}

/** One button posting hidden fields to a server action, with a pending label, an optional confirm and its outcome. */
export function ActionButton({
  action,
  fields,
  children,
  pendingLabel = "Working…",
  confirm,
  tone = "plain",
  testId,
  onDone,
}: {
  action: Action;
  fields: Record<string, string | number>;
  children: ReactNode;
  pendingLabel?: string;
  confirm?: string;
  tone?: keyof typeof TONES;
  testId?: string;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useFlashedAction(action, onDone);
  return (
    <form
      action={formAction}
      className="space-y-1"
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={pending} className={buttonClass(tone)} data-testid={testId}>
        {pending ? pendingLabel : children}
      </button>
      {state && "error" in state && <InlineMessage state={state} />}
    </form>
  );
}
