import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function Loading() {
  return (
    <div className="shell">
      <aside className="sidebar" aria-hidden>
        <div className="brand">
          <i aria-hidden />
          <span>
            Crystal People
            <small>Performance platform</small>
          </span>
        </div>
        <nav className="sk-nav">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="sk-nav-item">
              <i className="sk sk-nav-icon" />
              <i className="sk sk-nav-label" />
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <i className="sk sk-chip" />
        </div>
      </aside>
      <div className="main-col">
        <header className="topbar" aria-hidden>
          <div className="topbar-left">
            <i className="sk sk-bell sk-menu-btn" />
            <i className="sk sk-brand-pill" />
          </div>
          <div className="topbar-right">
            <i className="sk sk-bell" />
            <div className="user">
              <i className="sk sk-avatar" />
              <div className="sk-user-copy">
                <i className="sk sk-user-name" />
                <i className="sk sk-user-role" />
              </div>
            </div>
          </div>
        </header>
        <main id="content">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}
