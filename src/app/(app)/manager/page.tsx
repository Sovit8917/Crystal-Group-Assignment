import type { Metadata } from "next";
import Link from "next/link";
import { BarList, Columns, TrendChart } from "@/components/charts/charts";
import { Avatar, Badge, Card, EmptyState, PageHeader, StatCard, statusTone } from "@/components/ui/primitives";
import { dateTimeLabel, currentMonth, firstName, monthLabel, today } from "@/core/utils/format";
import { cycleFor, departmentStats, distribution, goalStats, latestPerEmployee, monthlyTrend, overall, toPct, trendDelta } from "@/modules/analytics/compute";
import { loadTeamData, recentActivity } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";
import { InsightsPanel } from "@/modules/insights/insight-panel";

export const metadata: Metadata = { title: "Dashboard" };

export default async function ManagerDashboard() {
  const { db, me } = await requireRole("manager");
  const [{ team, reviews, goals }, activity] = await Promise.all([loadTeamData(db), recentActivity(db)]);
  const active = team.filter((t) => t.is_active);
  const month = currentMonth();
  const cycle = cycleFor(active, reviews, month);
  const trend = monthlyTrend(reviews);
  const last = trend.at(-1);
  const delta = trendDelta(trend);
  const gs = goalStats(goals, today());
  const done = cycle.counts.published + cycle.counts.acknowledged;
  const dist = distribution(active, reviews);
  const latest = latestPerEmployee(reviews);
  const names = new Map(team.map((t) => [t.id, t.full_name]));

  const attention = active
    .map((t) => {
      const reasons: string[] = [];
      const r = latest.get(t.id);
      if (r && toPct(overall(r)) < 60) reasons.push(`Latest score ${toPct(overall(r))}%`);
      const overdue = goals.filter((g) => g.employee_id === t.id && g.progress < 100 && g.due < today()).length;
      if (overdue) reasons.push(`${overdue} overdue goal${overdue > 1 ? "s" : ""}`);
      if (cycle.state(t.id) === "draft") reasons.push("Draft review not published");
      return { t, reasons };
    })
    .filter((x) => x.reasons.length)
    .slice(0, 6);

  return (
    <div className="stack-lg">
      <PageHeader
        title={`Welcome back, ${firstName(me.full_name)}`}
        description={`Team overview for ${monthLabel(month, true)}`}
        actions={
          <>
            <a className="btn btn-secondary" href="/api/reports/csv">
              Export team CSV
            </a>
            <Link className="btn btn-primary" href="/manager/employees/new">
              Add employee
            </Link>
          </>
        }
      />

      <div className="grid-4">
        <StatCard label="Active employees" value={active.length} hint={team.length - active.length ? `${team.length - active.length} deactivated` : "All accounts active"} />
        <StatCard label={`Reviews for ${monthLabel(month)}`} value={`${done}/${active.length}`} progress={active.length ? Math.round((done / active.length) * 100) : 0} hint={`${cycle.counts.pending} not started · ${cycle.counts.draft} draft`} />
        <StatCard label="Team score" value={last ? `${toPct(last.overall)}%` : "–"} delta={delta} hint={last ? `${monthLabel(last.month, true)} · ${last.count} review${last.count === 1 ? "" : "s"}` : "Publish a review to start tracking"} />
        <StatCard label="Goal progress" value={gs.avgProgress === null ? "–" : `${gs.avgProgress}%`} progress={gs.avgProgress ?? 0} hint={`${gs.done} completed · ${gs.overdue} overdue`} />
      </div>

      <div className="grid-main">
        <Card title="Team performance trend" description="Average monthly rating on a 1–5 scale">
          {trend.length ? <TrendChart points={trend} /> : <EmptyState title="No published reviews yet">Publish a monthly review to see the trend.</EmptyState>}
        </Card>
        <Card title="Review cycle" description={monthLabel(month, true)}>
          <ul className="cycle">
            {(["pending", "draft", "published", "acknowledged"] as const).map((s) => (
              <li key={s}>
                <Badge tone={statusTone(s)}>{s}</Badge>
                <b>{cycle.counts[s]}</b>
              </li>
            ))}
          </ul>
          <Link href={`/manager/reviews?month=${month}`} className="link">
            Open review cycle →
          </Link>
        </Card>
      </div>

      <div className="grid-3-cards">
        <Card title="Departments" description="Average score of published reviews">
          {departmentStats(active, reviews).filter((d) => d.avg !== null).length ? (
            <BarList items={departmentStats(active, reviews).filter((d) => d.avg !== null).map((d) => ({ label: d.department, value: toPct(d.avg!), note: `${d.employees} people · ${d.reviews} reviews` }))} />
          ) : (
            <EmptyState title="No data yet" />
          )}
        </Card>
        <Card title="Score distribution" description="Latest review per employee">
          <Columns
            items={[
              { label: "Needs support", value: dist.low, tone: "low" },
              { label: "On track", value: dist.normal, tone: "normal" },
              { label: "Strong", value: dist.good, tone: "good" },
            ]}
          />
        </Card>
        <Card title="Needs attention" description="Based on scores, goals and drafts">
          {attention.length ? (
            <ul className="attention">
              {attention.map(({ t, reasons }) => (
                <li key={t.id}>
                  <Avatar name={t.full_name} size={32} />
                  <div>
                    <Link href={`/manager/employees/${t.id}`}>{t.full_name}</Link>
                    <p className="muted small">{reasons.join(" · ")}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing needs attention">No low scores, overdue goals or unpublished drafts.</EmptyState>
          )}
        </Card>
      </div>

      <InsightsPanel title="AI team insights" description="Patterns across the team from aggregated scores. No individual names are sent." body={{ kind: "team" }} />

      <Card title="Recent activity">
        {activity.length ? (
          <ul className="activity">
            {activity.map((a) => (
              <li key={a.id}>
                <span>
                  <b>{names.get(a.subject) ?? "Employee"}</b>: {a.action}
                </span>
                <small>{dateTimeLabel(a.created_at)}</small>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No activity yet" />
        )}
      </Card>
    </div>
  );
}
