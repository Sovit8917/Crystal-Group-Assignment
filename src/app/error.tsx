"use client";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="center-screen">
      <div className="card narrow">
        <h1>Something went wrong</h1>
        <p className="muted">{error.message || "An unexpected error occurred."}</p>
        <div className="row">
          <button className="btn btn-primary" onClick={reset}>
            Try again
          </button>
          <a className="btn btn-secondary" href="/">
            Go home
          </a>
        </div>
      </div>
    </main>
  );
}
