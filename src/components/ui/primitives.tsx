import Link from "next/link";
import type { ReactNode } from "react";
import { initials } from "@/core/utils/format";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="page-header">
      <div>
        {back && (
          <Link href={back.href} className="back-link">
            ← {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, action, children, className = "", id }: { title?: string; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || action) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p className="muted small">{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, delta, progress }: { label: string; value: ReactNode; hint?: ReactNode; delta?: number | null; progress?: number }) {
  return (
    <section className="card stat">
      <p className="stat-label">{label}</p>
      <p className="stat-value">
        {value}
        {delta !== undefined && delta !== null && (
          <span className={`delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}`}>
            {delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} {Math.abs(delta)} pts
          </span>
        )}
      </p>
      {progress !== undefined && (
        <div className="meter" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      )}
      {hint && <p className="muted small">{hint}</p>}
    </section>
  );
}

type Tone = "good" | "normal" | "low" | "neutral" | "info";
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export const statusTone = (s: string): Tone =>
  s === "acknowledged" ? "good" : s === "published" ? "info" : s === "draft" ? "normal" : s === "pending" ? "low" : "neutral";

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <p className="muted small">{children}</p>}
      {action}
    </div>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "success" | "error"; children: ReactNode }) {
  return (
    <p className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

export function RatingBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="rating">
      <span>{label}</span>
      <div className="meter">
        <i style={{ width: `${value * 20}%` }} />
      </div>
      <b>{Number.isInteger(value) ? value : value.toFixed(1)}/5</b>
    </div>
  );
}
