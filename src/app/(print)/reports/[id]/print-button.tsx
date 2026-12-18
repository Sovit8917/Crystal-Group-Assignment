"use client";
export function PrintButton() {
  return (
    <div className="row noprint">
      <button className="btn btn-primary" onClick={() => window.print()}>
        Save as PDF / Print
      </button>
      <button className="btn btn-secondary" onClick={() => window.close()}>
        Close
      </button>
      <p className="muted small">In the print dialog, choose "Save as PDF" as the destination.</p>
    </div>
  );
}
