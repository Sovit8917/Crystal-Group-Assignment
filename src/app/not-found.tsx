import Link from "next/link";

export default function NotFound() {
  return (
    <main className="center-screen">
      <div className="card narrow">
        <h1>Page not found</h1>
        <p className="muted">The page doesn't exist, or you don't have access to it.</p>
        <Link className="btn btn-primary" href="/">
          Go home
        </Link>
      </div>
    </main>
  );
}
