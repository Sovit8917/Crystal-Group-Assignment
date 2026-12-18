import type { Metadata } from "next";
import Link from "next/link";
import { TrendChart } from "@/components/charts/charts";
import { SubmitButton } from "@/components/ui/form";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { firstName, today } from "@/core/utils/format";
import { band, bandLabel, goalStats, monthlyTrend, toPct, trendDelta } from "@/modules/analytics/compute";
import { requireRole } from "@/modules/auth/session";
import { GoalList } from "@/modules/goals/goal-list";
import { goalsFor } from "@/modules/goals/queries";
import { InsightsPanel } from "@/modules/insights/insight-panel";
import { acknowledgeReview } from "@/modules/reviews/actions";
import { reviewsFor } from "@/modules/reviews/queries";
import { ReviewCard } from "@/modules/reviews/review-views";

export const metadata: Metadata = { title: "Overview" };

export default async function EmployeeOverview() {
  const { db, me } = await requireRole("employee");
  const [reviews, goals] = await Promise.all([reviewsFor(db, me.id), goalsFor(db, me.id)]);
  const trend = monthlyTrend(reviews);
  const last = trend.at(-1);
  const gs = goalStats(goals, today());
  const latest = reviews[0];
  const awaiting = reviews.filter((r) => r.status === "published").length;

  return (
    <div className="stack-lg">
      <PageHeader
        title={`Hello, ${firstName(me.full_name)}`}
        description="Your performance, goals and feedback in one place."
        actions={
          <>
            <a className="btn btn-secondary" href="/api/reports/csv">
              Download CSV
            </a>
            <a className="btn btn-secondary" href={`/reports/${me.id}`} target="_blank" rel="noreferrer">
              PDF report
            </a>
          </>
        }
      />
      <div className="grid-4">
        <StatCard label="Latest score" value={last ? `${toPct(last.overall)}%` : "–"} delta={trendDelta(trend)} hint={last ? bandLabel(band(toPct(last.overall))) : "No published review yet"} />
        <StatCard label="Reviews received" value={reviews.length} hint={awaiting ? `${awaiting} awaiting your acknowledgement` : "All acknowledged"} />
        <StatCard label="Goals completed" value={`${gs.done}/${gs.total}`} progress={gs.avgProgress ?? 0} hint={gs.overdue ? `${gs.overdue} overdue` : "On schedule"} />
        <StatCard label="Average rating" value={last ? `${last.overall.toFixed(1)} / 5` : "–"} hint="Most recent month" />
      </div>

      <div className="grid-main">
        <Card title="Your trend" description="Monthly ratings on a 1–5 scale">
          {trend.length ? <TrendChart points={trend} /> : <EmptyState title="No reviews yet">Your manager's monthly reviews will appear here.</EmptyState>}
        </Card>
        <InsightsPanel title="AI insights" description="Strengths, trends and next steps based on your own data." body={{ kind: "employee" }} cta="Get my insights" />
      </div>

      <div className="grid-2-cards">
        <Card title="Latest review" action={<Link className="link" href="/employee/reviews">All reviews →</Link>}>
          {latest ? (
            <ReviewCard review={latest}>
              {latest.status === "published" && (
                <form action={acknowledgeReview}>
                  <input type="hidden" name="id" value={latest.id} />
                  <SubmitButton pending="Acknowledging…">Acknowledge review</SubmitButton>
                </form>
              )}
            </ReviewCard>
          ) : (
            <EmptyState title="Nothing yet" />
          )}
        </Card>
        <Card title="Goals" action={<Link className="link" href="/employee/goals">Manage →</Link>}>
          <GoalList goals={goals.slice(0, 4)} />
        </Card>
      </div>
    </div>
  );
}
