import type { Metadata } from "next";
import Link from "next/link";
import { BarList, Columns, TrendChart } from "@/components/charts/charts";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { monthLabel } from "@/core/utils/format";
import { band, bandLabel, departmentStats, dimensionAverages, distribution, latestPerEmployee, monthlyTrend, overall, toPct, trendDelta, visible } from "@/modules/analytics/compute";
import { loadTeamData } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";
import { InsightsPanel } from "@/modules/insights/insight-panel";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  const { db } = await requireRole("manager");
  const { team, reviews } = await loadTeamData(db);
  const active = team.filter((t) => t.is_active);
  const rs = visible(reviews);
  const trend = monthlyTrend(reviews);
  const dims = dimensionAverages(reviews);
  const depts = departmentStats(active, reviews).filter((d) => d.avg !== null);
  const dist = distribution(active, reviews);
  const latest = latestPerEmployee(reviews);
  const ranked = active
    .map((t) => ({ t, pct: latest.get(t.id) ? toPct(overall(latest.get(t.id)!)) : null }))
    .filter((x): x is { t: (typeof active)[number]; pct: number } => x.pct !== null)
    .sort((a, b) => b.pct - a.pct);
  const last = trend.at(-1);

  if (!rs.length) {
    return (
      <div className="stack-lg">
        <PageHeader title="Analytics" description="Performance trends across your team" />
        <Card>
          <EmptyState title="No published reviews yet">Analytics appear once you publish monthly reviews.</EmptyState>
        </Card>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <PageHeader title="Analytics" description="Performance trends across your team" actions={<a className="btn btn-secondary" href="/api/reports/csv">Export CSV</a>} />
      <div className="grid-4">
        <StatCard label="Team score" value={last ? `${toPct(last.overall)}%` : "–"} delta={trendDelta(trend)} hint={last ? monthLabel(last.month, true) : undefined} />
        <StatCard label="Published reviews" value={rs.length} hint={`${trend.length} month${trend.length === 1 ? "" : "s"} of history`} />
        <StatCard label="Strongest area" value={dims ? Object.entries(dims).sort((a, b) => b[1] - a[1])[0]![0].replace(/^./, (c) => c.toUpperCase()) : "–"} hint={dims ? `${Math.max(...Object.values(dims)).toFixed(1)} / 5 average` : undefined} />
        <StatCard label="Weakest area" value={dims ? Object.entries(dims).sort((a, b) => a[1] - b[1])[0]![0].replace(/^./, (c) => c.toUpperCase()) : "–"} hint={dims ? `${Math.min(...Object.values(dims)).toFixed(1)} / 5 average` : undefined} />
      </div>

      <Card title="Monthly trend" description="Average rating per month, by area (1–5)">
        <TrendChart points={trend} />
      </Card>

      <div className="grid-3-cards">
        <Card title="Rating areas" description="All published reviews, out of 100">
          {dims && (
            <BarList
              items={[
                { label: "Output quality", value: toPct(dims.quality) },
                { label: "Attendance", value: toPct(dims.attendance) },
                { label: "Teamwork", value: toPct(dims.teamwork) },
              ]}
            />
          )}
        </Card>
        <Card title="Departments" description="Average score">
          <BarList items={depts.map((d) => ({ label: d.department, value: toPct(d.avg!), note: `${d.employees} people · ${d.reviews} reviews` }))} />
        </Card>
        <Card title="Distribution" description="Latest review per employee">
          <Columns
            items={[
              { label: "Needs support", value: dist.low, tone: "low" },
              { label: "On track", value: dist.normal, tone: "normal" },
              { label: "Strong", value: dist.good, tone: "good" },
            ]}
          />
        </Card>
      </div>

      <div className="grid-2-cards">
        <Card title="Top performers" description="By latest review">
          <RankList rows={ranked.slice(0, 5)} />
        </Card>
        <Card title="Needs support" description="Lowest latest scores">
          <RankList rows={[...ranked].reverse().slice(0, 5)} />
        </Card>
      </div>

      <InsightsPanel title="AI team insights" description="Aggregated patterns only. No individual names are sent." body={{ kind: "team" }} />
    </div>
  );
}

function RankList({ rows }: { rows: { t: { id: string; full_name: string; department: string | null }; pct: number }[] }) {
  if (!rows.length) return <EmptyState title="No data yet" />;
  return (
    <ol className="ranklist">
      {rows.map(({ t, pct }) => (
        <li key={t.id}>
          <Link href={`/manager/employees/${t.id}`}>{t.full_name}</Link>
          <span className="muted small">{t.department ?? ""}</span>
          <Badge tone={band(pct)}>
            {pct}% · {bandLabel(band(pct))}
          </Badge>
        </li>
      ))}
    </ol>
  );
}
