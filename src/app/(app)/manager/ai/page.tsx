import type { Metadata } from "next";
import { BarList, Columns, TrendChart } from "@/components/charts/charts";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { currentMonth, monthLabel, today } from "@/core/utils/format";
import {
  departmentStats,
  distribution,
  goalStats,
  monthlyTrend,
  toPct,
} from "@/modules/analytics/compute";
import { loadTeamData } from "@/modules/analytics/queries";
import { getOfficeSettings, logsForRange } from "@/modules/attendance/queries";
import { isLate } from "@/modules/attendance/rules";
import { requireRole } from "@/modules/auth/session";
import { AiHub } from "@/modules/insights/ai-hub";
import { listInsightHistory } from "@/modules/insights/cache";
import { leavesForTeam } from "@/modules/leave/queries";

export const metadata: Metadata = { title: "AI Intelligence" };

function prevMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function ManagerAiPage() {
  const { db, me } = await requireRole("manager");
  const month = currentMonth();
  const compareMonth = prevMonth(month);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const from = `${month}-01`;
  const to = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;

  const [{ team, reviews, goals }, monthLogs, leaves, policy, history] = await Promise.all([
    loadTeamData(db),
    logsForRange(db, from, to).catch(() => []),
    leavesForTeam(db),
    getOfficeSettings(db, me.id),
    listInsightHistory(db, me.id, 15),
  ]);

  const active = team.filter((t) => t.is_active);
  const trend = monthlyTrend(reviews, 12);
  const last = trend.at(-1);
  const depts = departmentStats(active, reviews);
  const dist = distribution(active, reviews);
  const gStats = goalStats(goals, today());
  const lateCount = monthLogs.filter((l) => isLate(l, policy)).length;
  const punctuality = monthLogs.length
    ? `${Math.round(((monthLogs.length - lateCount) / monthLogs.length) * 100)}%`
    : "–";
  const pendingLeaves = leaves.filter((l) => l.status === "pending").length;

  const kpis = [
    {
      label: "Active team",
      value: String(active.length),
      hint: `${depts.length} department${depts.length === 1 ? "" : "s"}`,
    },
    {
      label: "Team score",
      value: last ? `${toPct(last.overall)}%` : "–",
      hint: last ? monthLabel(last.month, true) : "No published reviews yet",
    },
    {
      label: "Punctuality",
      value: punctuality,
      hint: `${monthLogs.length} check-in${monthLogs.length === 1 ? "" : "s"} in ${monthLabel(month)}`,
    },
    {
      label: "Goals & leave",
      value: `${gStats.avgProgress}%`,
      hint: `${gStats.overdue} overdue · ${pendingLeaves} pending leave`,
    },
  ];

  const chartsSlot = (
    <div className="grid-2-cards">
      <Card title="Team performance trend" description="Monthly ratings on a 1–5 scale">
        {trend.length ? (
          <TrendChart points={trend} />
        ) : (
          <EmptyState title="No review trend yet">Publish reviews to visualize team trends.</EmptyState>
        )}
      </Card>
      <Card title="Department & score breakdown" description="Average rating by department and score band">
        {depts.length ? (
          <div className="stack">
            <BarList
              items={depts.slice(0, 5).map((d) => ({
                label: d.department,
                value: d.avg !== null ? toPct(d.avg) : 0,
                note: `${d.employees} employee${d.employees === 1 ? "" : "s"}`,
              }))}
            />
            <Columns
              items={[
                { label: "Strong (80%+)", value: dist.good, tone: "good" },
                { label: "On track (60–79%)", value: dist.normal, tone: "normal" },
                { label: "Needs focus (<60%)", value: dist.low, tone: "low" },
              ]}
            />
          </div>
        ) : (
          <EmptyState title="No department data yet">Add employees and reviews to compare departments.</EmptyState>
        )}
      </Card>
    </div>
  );

  return (
    <div className="stack-lg">
      <PageHeader
        title="AI Intelligence"
        description="Enterprise HR intelligence powered by Google Gemini and your live Supabase records. AI assists human decisions and never sets ratings."
      />
      <AiHub
        role="manager"
        defaultMonth={month}
        defaultCompareMonth={compareMonth}
        employees={active.map((e) => ({
          id: e.id,
          full_name: e.full_name,
          department: e.department,
          designation: e.designation,
        }))}
        initialHistory={history}
        kpis={kpis}
        chartsSlot={chartsSlot}
      />
    </div>
  );
}
