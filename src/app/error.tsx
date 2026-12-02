"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page-shell">
      <div className="main-content">
        <section className="game-panel intro-panel">
          <span className="eyebrow">SOMETHING WENT WRONG</span>
          <div className="intro-mark">≈</div>
          <h1>Well<span>...</span>ish</h1>
          <p className="tagline">The game hit an unexpected snag. Your progress is still saved.</p>
          <button className="primary-button" onClick={reset}>Try again <span>→</span></button>
          <p className="intro-footnote"><Link href="/">Back to today&apos;s game</Link></p>
        </section>
      </div>
    </main>
  );
}
