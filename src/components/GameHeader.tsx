import Link from "next/link";

export function GameHeader({ dayNumber, streak }: { dayNumber: number; streak: number }) {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="nailed...ish home">nailed<span>...</span>ish</Link>
      <div className="header-meta">
        <span className="day-label">DAY {String(dayNumber).padStart(2, "0")}</span>
        {streak > 0 && <span className="streak">🔥 {streak}</span>}
      </div>
    </header>
  );
}
