"use client";

import { useState } from "react";
import { trackShareClicked } from "@/lib/analytics";

export function ShareButton({ dayNumber, score, tiers, averageAccuracy }: {
  dayNumber: number; score: number; tiers: string; averageAccuracy: number;
}) {
  const [copied, setCopied] = useState(false);
  const averageLabel = averageAccuracy.toFixed(2);
  const shareText = `nailed...ish #${dayNumber}\n${tiers}\n${score}/500 · Avg accuracy ${averageLabel}%\nHow close can you get?`;

  async function share() {
    trackShareClicked(dayNumber, score);

    // Kick off both actions in the same tick. Awaiting the clipboard first
    // spends the click's user activation, which makes navigator.share reject
    // with NotAllowedError and the native sheet never opens.
    const nativeShare =
      typeof navigator !== "undefined" && typeof navigator.share === "function"
        ? navigator.share({ title: "nailed...ish", text: shareText })
        : Promise.resolve();

    const copy = copyText(shareText);

    const [, copyResult] = await Promise.allSettled([nativeShare, copy]);

    if (copyResult.status === "fulfilled") {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  return <button className="primary-button share-button" onClick={share}>{copied ? "Copied!" : "Share your result"} <span>↗</span></button>;
}

async function copyText(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback for browsers/contexts without the async clipboard API.
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  try {
    if (!document.execCommand("copy")) throw new Error("copy failed");
  } finally {
    document.body.removeChild(textarea);
  }
}
