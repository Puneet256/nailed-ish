import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page-shell">
      <div className="main-content">
        <section className="game-panel intro-panel">
          <span className="eyebrow">404</span>
          <div className="intro-mark">≈</div>
          <h1>Not quite<span>...</span></h1>
          <p className="tagline">That page doesn&apos;t exist. Today&apos;s game is still waiting.</p>
          <Link className="primary-button" href="/">Play today&apos;s game <span>→</span></Link>
        </section>
      </div>
    </main>
  );
}
