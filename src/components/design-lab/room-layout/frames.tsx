"use client";

import type { ReactNode } from "react";

import { ViewportOverride } from "@/lib/viewport/use-viewport-box";

/**
 * Device frames for the room-layout lab: the frame provides the visible box (screen minus the simulated keyboard)
 * through `ViewportOverride`, the same box `useViewportBox` reads from `window.visualViewport` on a real phone.
 */

export interface PhoneSize {
  id: string;
  label: string;
  width: number;
  height: number;
  keyboard: number;
}

/** Browser viewports (not whole screens: the browser's own bars are already taken off) and typical keyboards. */
export const PHONES: PhoneSize[] = [
  { id: "large", label: "Large phone · 390 × 740", width: 390, height: 740, keyboard: 336 },
  { id: "small", label: "Small Android · 360 × 640", width: 360, height: 640, keyboard: 290 },
  { id: "se", label: "iPhone SE · 375 × 553", width: 375, height: 553, keyboard: 260 },
];

export const DESKTOP = { width: 1200, height: 680 };

const KEY_ROWS = ["qwertyuiop", "asdfghjklñ", "zxcvbnm"];

function FakeKeyboard({ height }: { height: number }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-[#2b2b30] p-1.5 pt-1" style={{ height }} aria-hidden>
      <div className="flex h-8 items-center justify-around text-xs text-white/60">
        <span>zelda</span>
        <span>zelda ii</span>
        <span>zeldas</span>
      </div>
      {KEY_ROWS.map((row) => (
        <div key={row} className="flex flex-1 justify-center gap-1">
          {[...row].map((k) => (
            <span key={k} className="flex max-w-9 flex-1 items-center justify-center rounded bg-[#5a5a60] text-sm text-white">
              {k}
            </span>
          ))}
        </div>
      ))}
      <div className="flex flex-1 gap-1">
        <span className="w-20 rounded bg-[#45454a]" />
        <span className="flex-1 rounded bg-[#5a5a60]" />
        <span className="flex w-20 items-center justify-center rounded bg-[#3b82f6] text-xs text-white">ir</span>
      </div>
    </div>
  );
}

export function PhoneFrame({ phone, keyboard, children }: { phone: PhoneSize; keyboard: boolean; children: ReactNode }) {
  const kb = keyboard ? phone.keyboard : 0;
  const box = { width: phone.width, height: phone.height - kb, offsetTop: 0, keyboard: kb };
  return (
    <div className="rounded-[28px] border-[10px] border-zinc-800 bg-zinc-800 shadow-xl">
      <div className="relative overflow-hidden rounded-[18px] bg-black text-white" style={{ width: phone.width, height: phone.height }}>
        <ViewportOverride box={box}>
          <div className="absolute inset-x-0 top-0" style={{ height: box.height }}>
            {children}
          </div>
        </ViewportOverride>
        {keyboard && <FakeKeyboard height={kb} />}
      </div>
    </div>
  );
}

export function DesktopFrame({ children }: { children: ReactNode }) {
  const box = { width: DESKTOP.width, height: DESKTOP.height, offsetTop: 0, keyboard: 0 };
  return (
    <div className="overflow-x-auto">
      <div className="rounded-lg border-[8px] border-t-[22px] border-zinc-800 bg-black text-white" style={{ width: DESKTOP.width + 16 }}>
        <div className="relative overflow-hidden" style={{ width: DESKTOP.width, height: DESKTOP.height }}>
          <ViewportOverride box={box}>{children}</ViewportOverride>
        </div>
      </div>
    </div>
  );
}

/**
 * A layout on the real device, sized to the real visual viewport (`?live=`): open it on a phone and tap the input
 * to see the real keyboard. Fixed to the visual viewport, as the game's room screen will be.
 */
export function LiveRoot({ top, height, children }: { top: number; height: number; children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 z-50 overflow-hidden bg-black text-white" style={{ top, height }}>
      {children}
    </div>
  );
}
