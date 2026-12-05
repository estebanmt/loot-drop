"use client";

import { useState } from "react";

/** Shares the result: the Web Share API on phones, the clipboard elsewhere (spec §8). */
export function ShareButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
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
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the text is on screen to copy by hand.
    }
  };
  return (
    <button type="button" onClick={share} className="rounded-md bg-foreground px-4 py-2 text-background" data-testid="share-button">
      {copied ? copiedLabel : label}
    </button>
  );
}
