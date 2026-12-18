"use client";
export default function SectionError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card narrow">
      <h1>Something went wrong</h1>
      <p className="muted">{error.message || "An unexpected error occurred."}</p>
      <button className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
