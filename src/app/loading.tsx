export default function Loading() {
  return (
    <main className="center-screen">
      <div className="loading-card" role="status" aria-live="polite">
        <div className="loading-mark" aria-hidden>
          <span className="loading-gem" />
        </div>
        <div className="loading-copy">
          <b>Crystal People</b>
          <span className="muted small">Preparing your workspace…</span>
        </div>
        <div className="loading-bar" aria-hidden>
          <i />
        </div>
      </div>
    </main>
  );
}
