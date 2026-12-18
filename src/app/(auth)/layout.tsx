export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-art" aria-hidden>
        <div className="brand light">
          <i />
          <span>Crystal People</span>
        </div>
        <div className="auth-copy">
          <h2>Performance conversations that people trust.</h2>
          <p>Monthly reviews, clear goals and honest insight in one secure workspace.</p>
          <ul className="auth-points">
            <li>Structured monthly reviews</li>
            <li>Goals with visible progress</li>
            <li>Role-based, audited access</li>
          </ul>
        </div>
        <p className="auth-foot">© Crystal People</p>
      </section>
      <section className="auth-form">{children}</section>
    </main>
  );
}
