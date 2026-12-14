"use client";

import { useState, type ReactNode } from "react";

import { GAME_CONFIG } from "@/config/game";

/** Shares the result: the Web Share API on phones, the clipboard elsewhere (spec §8). */
export function ShareButton({
  text,
  label,
  copiedLabel,
  className = "rounded-md bg-foreground px-4 py-2 text-background",
  children,
}: {
  text: string;
  label: string;
  copiedLabel: string;
  className?: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const touch = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (touch) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // Cancelled or refused: fall back to the clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), GAME_CONFIG.result.copiedMs);
    } catch {
      // Clipboard blocked: the text is on screen to copy by hand.
    }
  };
  return (
    <>
      <button type="button" onClick={share} className={className} data-testid="share-button" data-copied={copied}>
        {children}
        {copied ? copiedLabel : label}
      </button>
      {/* "Copiado" for screen readers too (the button's own words change while it has the focus). */}
      <span className="sr-only" role="status">
        {copied ? copiedLabel : ""}
      </span>
    </>
  );
}
