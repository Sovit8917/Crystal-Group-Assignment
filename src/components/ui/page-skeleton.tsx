export function PageSkeleton() {
  return (
    <div className="stack-lg skeleton-page" role="status" aria-label="Loading page">
      <span className="sr-only">Loading…</span>

      <div className="page-header">
        <div className="sk-head-copy">
          <i className="sk sk-title" />
          <i className="sk sk-subtitle" />
        </div>
        <div className="page-actions">
          <i className="sk sk-btn" />
        </div>
      </div>

      <div className="grid-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card stat sk-card">
            <i className="sk sk-label" />
            <i className="sk sk-value" />
            <i className="sk sk-hint" />
          </div>
        ))}
      </div>

      <div className="card sk-panel">
        <div className="card-head">
          <i className="sk sk-card-title" />
          <i className="sk sk-pill" />
        </div>
        <div className="sk-table">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="sk-row">
              <i className="sk sk-avatar" />
              <div className="sk-row-copy">
                <i className="sk sk-row-name" />
                <i className="sk sk-row-sub" />
              </div>
              <i className="sk sk-pill" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
