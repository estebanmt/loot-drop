"use client";

import { useActionState } from "react";

import { loginAction } from "@/app/admin/actions";

import { ActionMessage, buttonClass } from "./action-form";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block space-y-1">
        <span className="text-sm text-zinc-300">Password</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          autoFocus
          className="block w-full rounded-md border border-zinc-600 bg-zinc-900 px-3 py-2 text-base"
        />
      </label>
      <button type="submit" disabled={pending} className={`${buttonClass("primary")} w-full`}>
        {pending ? "Checking…" : "Log in"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}
