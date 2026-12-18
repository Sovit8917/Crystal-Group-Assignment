export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-art" aria-hidden>
        <div className="brand light">
          <i />
          <span>Crystal People</span>
        </div>
        <div className="auth-copy">
          <h2>Check in. Get feedback. See your progress.</h2>
          <p>Daily attendance and monthly performance reviews for the Crystal Group team, in one place.</p>
          <ul className="auth-points">
            <li>One-tap check-in and check-out</li>
            <li>Monthly reviews on three clear scores</li>
            <li>AI-assisted, manager-controlled feedback</li>
          </ul>
        </div>
        <p className="auth-foot">© Crystal People</p>
      </section>
      <section className="auth-form">{children}</section>
    </main>
  );
}
