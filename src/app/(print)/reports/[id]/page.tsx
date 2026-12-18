import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrendChart } from "@/components/charts/charts";
import { Badge } from "@/components/ui/primitives";
import type { Profile } from "@/core/db/types";
import { dateLabel, monthLabel, today } from "@/core/utils/format";
import { band, bandLabel, dimensionAverages, goalStats, monthlyTrend, overall, scorePct, toPct, visible } from "@/modules/analytics/compute";
import { requireSession } from "@/modules/auth/session";
import { goalsFor } from "@/modules/goals/queries";
import { reviewsFor } from "@/modules/reviews/queries";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Performance report" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, me } = await requireSession();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || (me.role === "employee" && id !== me.id)) notFound();

  const { data } = await db.from("profiles").select("*").eq("id", id).maybeSingle(); // RLS: own profile or a managed employee
  if (!data) notFound();
  const person = data as Profile;
  const [reviewsAll, goals] = await Promise.all([reviewsFor(db, id), goalsFor(db, id)]);
  const reviews = visible(reviewsAll);
  const trend = monthlyTrend(reviews);
  const dims = dimensionAverages(reviews);
  const gs = goalStats(goals, today());
  const pct = scorePct(reviews);

  return (
    <article className="report">
      <PrintButton />
      <header className="report-head">
        <div>
          <p className="eyebrow">Crystal People · Performance report</p>
          <h1>{person.full_name}</h1>
          <p className="muted">
            {person.designation ?? "–"} · {person.department ?? "–"} · {person.email}
          </p>
        </div>
        <p className="muted small">Generated {dateLabel(today())}</p>
      </header>

      <section className="report-kpis">
        <div>
          <small>Overall average</small>
          <b>{pct === null ? "–" : `${pct}%`}</b>
          {pct !== null && <Badge tone={band(pct)}>{bandLabel(band(pct))}</Badge>}
        </div>
        <div>
          <small>Reviews</small>
          <b>{reviews.length}</b>
        </div>
        <div>
          <small>Goals completed</small>
          <b>
            {gs.done}/{gs.total}
          </b>
        </div>
        <div>
          <small>Joined</small>
          <b>{person.joined_on ? dateLabel(person.joined_on) : "–"}</b>
        </div>
      </section>

      {dims && (
        <p>
          Average ratings (1–5): output quality {dims.quality.toFixed(1)}, attendance {dims.attendance.toFixed(1)}, teamwork {dims.teamwork.toFixed(1)}.
        </p>
      )}
      {trend.length > 0 && (
        <section>
          <h2>Trend</h2>
          <TrendChart points={trend} />
        </section>
      )}

      <section>
        <h2>Reviews</h2>
        {reviews.length === 0 ? (
          <p className="muted">No published reviews.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Quality</th>
                <th>Attendance</th>
                <th>Teamwork</th>
                <th>Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id}>
                  <td>{monthLabel(r.month, true)}</td>
                  <td>{r.quality}</td>
                  <td>{r.attendance}</td>
                  <td>{r.teamwork}</td>
                  <td>{toPct(overall(r))}%</td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {reviews.map((r) => (
          <div key={`c-${r.id}`} className="report-comment">
            <b>{monthLabel(r.month, true)}</b>
            <p>{r.comment}</p>
          </div>
        ))}
      </section>

      <section>
        <h2>Goals</h2>
        {goals.length === 0 ? (
          <p className="muted">No goals set.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Goal</th>
                <th>Due</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {goals.map((g) => (
                <tr key={g.id}>
                  <td>{g.title}</td>
                  <td>{dateLabel(g.due)}</td>
                  <td>{g.progress}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <footer className="muted small">Confidential. Contains personal performance data.</footer>
    </article>
  );
}
