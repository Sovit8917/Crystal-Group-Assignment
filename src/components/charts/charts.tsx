import type { TrendPoint } from "@/modules/analytics/compute";
import { monthLabel } from "@/core/utils/format";

const SERIES = [
  { key: "overall", label: "Overall", color: "var(--c-brand)" },
  { key: "quality", label: "Output quality", color: "var(--c-teal)" },
  { key: "attendance", label: "Attendance", color: "var(--c-amber)" },
  { key: "teamwork", label: "Teamwork", color: "var(--c-violet)" },
] as const;

/** Monthly rating trend on a 1–5 scale. Pure SVG, rendered on the server. */
export function TrendChart({ points, detailed = true }: { points: TrendPoint[]; detailed?: boolean }) {
  if (points.length === 0) return null;
  const W = 640, H = 260, L = 34, R = 16, T = 14, B = 34;
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + ((5 - v) * (H - T - B)) / 4;
  const shown = detailed ? SERIES : SERIES.slice(0, 1);
  const summary = `Trend of ratings across ${points.length} months. Latest overall ${points.at(-1)!.overall.toFixed(1)} out of 5.`;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} preserveAspectRatio="xMidYMid meet">
        {[1, 2, 3, 4, 5].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} className="grid" />
            <text x={L - 8} y={y(g) + 4} textAnchor="end" className="axis">
              {g}
            </text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={p.month} x={x(i)} y={H - 10} textAnchor="middle" className="axis">
            {monthLabel(p.month)}
          </text>
        ))}
        {shown.map((s) => (
          <g key={s.key}>
            <polyline fill="none" stroke={s.color} strokeWidth={s.key === "overall" ? 3 : 1.75} strokeLinejoin="round" strokeLinecap="round" points={points.map((p, i) => `${x(i)},${y(p[s.key])}`).join(" ")} />
            {points.map((p, i) => (
              <circle key={p.month} cx={x(i)} cy={y(p[s.key])} r={s.key === "overall" ? 4 : 3} fill="var(--c-surface)" stroke={s.color} strokeWidth={2}>
                <title>{`${s.label}, ${monthLabel(p.month, true)}: ${p[s.key].toFixed(1)} / 5 (${p.count} review${p.count === 1 ? "" : "s"})`}</title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      {detailed && (
        <figcaption className="legend">
          {SERIES.map((s) => (
            <span key={s.key}>
              <i style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/** Horizontal bars for comparisons such as departments or rating areas (value on a 0–max scale). */
export function BarList({ items, max = 100, suffix = "%" }: { items: { label: string; value: number; note?: string }[]; max?: number; suffix?: string }) {
  return (
    <ul className="barlist">
      {items.map((it) => (
        <li key={it.label}>
          <div className="barlist-head">
            <span>{it.label}</span>
            <b>
              {it.value}
              {suffix}
            </b>
          </div>
          <div className="meter">
            <i style={{ width: `${Math.min(100, (it.value / max) * 100)}%` }} />
          </div>
          {it.note && <small className="muted">{it.note}</small>}
        </li>
      ))}
    </ul>
  );
}

/** Column chart for counts per category. */
export function Columns({ items }: { items: { label: string; value: number; tone: "good" | "normal" | "low" }[] }) {
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="columns" role="img" aria-label={items.map((i) => `${i.label}: ${i.value}`).join(", ")}>
      {items.map((i) => (
        <div key={i.label} className="column">
          <b>{i.value}</b>
          <div className="column-track">
            <i className={`tone-${i.tone}`} style={{ height: `${(i.value / top) * 100}%` }} />
          </div>
          <span>{i.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Circular score indicator (0–100). */
export function ScoreRing({ value, label }: { value: number | null; label?: string }) {
  const r = 38, c = 2 * Math.PI * r;
  const v = value ?? 0;
  const tone = value === null ? "var(--c-line)" : v >= 80 ? "var(--c-good)" : v >= 60 ? "var(--c-brand)" : "var(--c-low)";
  return (
    <div className="ring" role="img" aria-label={value === null ? "No score yet" : `${v} percent`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="ring-bg" />
        <circle cx="50" cy="50" r={r} className="ring-fg" stroke={tone} strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
      </svg>
      <span>
        <b>{value === null ? "–" : `${v}%`}</b>
        {label && <small>{label}</small>}
      </span>
    </div>
  );
}
