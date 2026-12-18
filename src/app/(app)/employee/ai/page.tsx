import type { Metadata } from "next";
import { BarList, TrendChart } from "@/components/charts/charts";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import type { Goal } from "@/core/db/types";
import { currentMonth, monthLabel, today } from "@/core/utils/format";
import { dimensionAverages, goalStats, monthlyTrend, toPct } from "@/modules/analytics/compute";
import { getOfficeSettings, logsForMonth } from "@/modules/attendance/queries";
import { summarise } from "@/modules/attendance/rules";
import { requireRole } from "@/modules/auth/session";
import { AiHub } from "@/modules/insights/ai-hub";
import { listInsightHistory } from "@/modules/insights/cache";
import { leavesForEmployee } from "@/modules/leave/queries";
import { reviewsFor } from "@/modules/reviews/queries";

export const metadata: Metadata = { title: "AI Intelligence" };

function prevMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function EmployeeAiPage() {
  const { db, me } = await requireRole("employee");
  const month = currentMonth();
  const compareMonth = prevMonth(month);

  const [reviews, { data: goalsData }, logs, leaves, policy, history] = await Promise.all([
    reviewsFor(db, me.id),
    db.from("goals").select("*").eq("employee_id", me.id),
    logsForMonth(db, me.id, month).catch(() => []),
    leavesForEmployee(db, me.id),
    getOfficeSettings(db, me.manager_id),
    listInsightHistory(db, me.id, 15),
  ]);

  const goals = (goalsData ?? []) as Goal[];
  const trend = monthlyTrend(reviews, 12);
  const last = trend.at(-1);
  const dims = dimensionAverages(reviews);
  const gStats = goalStats(goals, today());
  const att = summarise(logs, policy);
  const approvedDays = leaves
    .filter((l) => l.status === "approved")
    .reduce((sum, l) => sum + Number(l.days_count), 0);

  const kpis = [
    {
      label: "Latest score",
      value: last ? `${toPct(last.overall)}%` : "–",
      hint: last ? monthLabel(last.month, true) : "No published reviews yet",
    },
    {
      label: "Goal progress",
      value: `${gStats.avgProgress}%`,
      hint: `${gStats.total} goal${gStats.total === 1 ? "" : "s"} · ${gStats.overdue} overdue`,
    },
    {
      label: "Attendance",
      value: `${att.days}d`,
      hint: `${att.late} late arrival${att.late === 1 ? "" : "s"} in ${monthLabel(month)}`,
    },
    {
      label: "Approved leave",
      value: `${approvedDays}d`,
      hint: `${leaves.filter((l) => l.status === "pending").length} pending request(s)`,
    },
  ];

  const chartsSlot = (
    <div className="grid-2-cards">
      <Card title="Your score trajectory" description="Monthly published ratings on a 1–5 scale">
        {trend.length ? (
          <TrendChart points={trend} />
        ) : (
          <EmptyState title="No review trend yet">Your published monthly reviews will appear here.</EmptyState>
        )}
      </Card>
      <Card title="Dimension strengths" description="Average rating across core dimensions">
        {dims ? (
          <BarList
            items={[
              { label: "Output quality", value: toPct(dims.quality) },
              { label: "Attendance", value: toPct(dims.attendance) },
              { label: "Teamwork", value: toPct(dims.teamwork) },
            ]}
          />
        ) : (
          <EmptyState title="No dimension averages yet">Averages appear once your first review is published.</EmptyState>
        )}
      </Card>
    </div>
  );

  return (
    <div className="stack-lg">
      <PageHeader
        title="AI Intelligence"
        description="Personal career, goal, attendance, and leave intelligence grounded in your authorized records."
      />
      <AiHub
        role="employee"
        defaultMonth={month}
        defaultCompareMonth={compareMonth}
        employees={[]}
        initialHistory={history}
        kpis={kpis}
        chartsSlot={chartsSlot}
      />
    </div>
  );
}
