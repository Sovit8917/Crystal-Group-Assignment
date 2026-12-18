import type { Metadata } from "next";
import Link from "next/link";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { BarList, Columns, TrendChart } from "@/components/charts/charts";
import { Avatar, Badge, Card, EmptyState, PageHeader, StatCard, statusTone } from "@/components/ui/primitives";
import { dateTimeLabel, currentMonth, firstName, monthLabel, today, todayLocal } from "@/core/utils/format";
import { cycleFor, distribution, latestPerEmployee, monthlyTrend, overall, toPct, trendDelta } from "@/modules/analytics/compute";
import { loadTeamData, recentActivity } from "@/modules/analytics/queries";
import { getOfficeSettings, logsForDay } from "@/modules/attendance/queries";
import { isLate } from "@/modules/attendance/rules";
import { requireRole } from "@/modules/auth/session";
import { InsightsPanel } from "@/modules/insights/insight-panel";
import { approvedLeavesOnDate } from "@/modules/leave/queries";

export const metadata: Metadata = { title: "Dashboard" };

export default async function ManagerDashboard() {
  const { db, me } = await requireRole("manager");
  const todayStr = todayLocal();
  const [{ team, reviews, goals }, activity, todayLogs, policy, todayLeaves] = await Promise.all([
    loadTeamData(db),
    recentActivity(db),
    logsForDay(db, todayStr),
    getOfficeSettings(db, me.id),
    approvedLeavesOnDate(db, todayStr),
  ]);
  const active = team.filter((t) => t.is_active);
  const month = currentMonth();
  const cycle = cycleFor(active, reviews, month);
  const trend = monthlyTrend(reviews);
  const last = trend.at(-1);
  const delta = trendDelta(trend);
  const done = cycle.counts.published + cycle.counts.acknowledged;
  const dist = distribution(active, reviews);
  const latest = latestPerEmployee(reviews);
  const names = new Map(team.map((t) => [t.id, t.full_name]));
  const inToday = new Set(todayLogs.map((l) => l.employee_id));
  const onLeaveIds = new Set(todayLeaves.map((l) => l.employee_id));
  const presentToday = active.filter((t) => inToday.has(t.id)).length;
  const onLeaveToday = active.filter((t) => !inToday.has(t.id) && onLeaveIds.has(t.id)).length;
  const lateToday = todayLogs.filter((l) => active.some((t) => t.id === l.employee_id) && isLate(l, policy)).length;
  const notIn = active.filter((t) => !inToday.has(t.id) && !onLeaveIds.has(t.id));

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
      <RealtimeRefresh tables={["attendance_logs", "leave_requests", "office_settings"]} />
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
        <StatCard label="Checked in today" value={`${presentToday}/${active.length}`} progress={active.length ? Math.round((presentToday / active.length) * 100) : 0} hint={`${lateToday} late · ${onLeaveToday} on leave · ${notIn.length} not in`} />
      </div>

      <div className="grid-main">
        <Card title="Team performance trend" description="Average monthly rating on a 1–5 scale">
          {trend.length ? <TrendChart points={trend} /> : <EmptyState title="No published reviews yet">Publish a monthly review to see the trend.</EmptyState>}
        </Card>
        <Card title="In today" description="Live check-ins" action={<Link className="link" href="/manager/attendance">Team attendance →</Link>}>
          <div className="mini-stats">
            <div><b>{presentToday}/{active.length}</b><span>Checked in</span></div>
            <div><b>{lateToday}</b><span>Late</span></div>
            <div><b>{notIn.length}</b><span>Not in yet</span></div>
          </div>
          {notIn.length > 0 && (
            <ul className="attention">
              {notIn.slice(0, 4).map((t) => (
                <li key={t.id}>
                  <Avatar name={t.full_name} size={28} />
                  <span className="small">{t.full_name}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid-3-cards">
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
        <Card title="Score distribution" description="Latest review per employee">
          <Columns
            items={[
              { label: "Needs support", value: dist.low, tone: "low" },
              { label: "On track", value: dist.normal, tone: "normal" },
              { label: "Strong", value: dist.good, tone: "good" },
            ]}
          />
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
