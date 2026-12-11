"use client";

import { useState } from "react";

import { renameAction } from "@/app/admin/actions";
import { GAME_CONFIG } from "@/config/game";

import { buttonClass, useFlashedAction } from "./action-form";

const { maxLength } = GAME_CONFIG.admin.roomName;

/** "Rename": both names of a room, checked again on the server (`validateRoomName`). */
export function RenameForm({ puzzleId, room, nameEsCl, nameEn }: { puzzleId: number; room: number; nameEsCl: string; nameEn: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFlashedAction(renameAction, () => setOpen(false));
  if (!open) {
    return (
      <div className="space-y-1">
        <button type="button" className={buttonClass()} onClick={() => setOpen(true)}>
          Rename
        </button>
      </div>
    );
  }
  const field = "block w-full rounded-md border border-zinc-600 bg-zinc-900 px-2 py-1.5 text-sm";
  return (
    <form action={action} className="w-full space-y-2 rounded-md border border-zinc-700 p-3">
      <input type="hidden" name="puzzleId" value={puzzleId} />
      <input type="hidden" name="room" value={room} />
      <label className="block space-y-1">
        <span className="text-xs text-zinc-400">Español (es-CL)</span>
        <input name="nameEsCl" defaultValue={nameEsCl} maxLength={maxLength + 20} required className={field} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-zinc-400">English</span>
        <input name="nameEn" defaultValue={nameEn} maxLength={maxLength + 20} required className={field} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : "Save names"}
        </button>
        <button type="button" className={buttonClass()} onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      {state && "error" in state && <p className="text-xs text-red-400">{state.error}</p>}
    </form>
  );
}
