import type { Metadata } from "next";
import Link from "next/link";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { ScoreRing, TrendChart } from "@/components/charts/charts";
import { SubmitButton } from "@/components/ui/form";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { currentMonth, durationLabel, firstName, monthLabel, todayLocal } from "@/core/utils/format";
import { band, bandLabel, monthlyTrend, toPct, trendDelta } from "@/modules/analytics/compute";
import { ClockCard } from "@/modules/attendance/clock-card";
import { getOfficeSettings, logsForMonth } from "@/modules/attendance/queries";
import { isWeeklyHoliday, summarise } from "@/modules/attendance/rules";
import { requireRole } from "@/modules/auth/session";
import { InsightsPanel } from "@/modules/insights/insight-panel";
import { leavesForEmployee } from "@/modules/leave/queries";
import { LEAVE_TYPE_META } from "@/modules/leave/schemas";
import { acknowledgeReview } from "@/modules/reviews/actions";
import { reviewsFor } from "@/modules/reviews/queries";
import { FeedbackTimeline } from "@/modules/reviews/review-views";

export const metadata: Metadata = { title: "Overview" };

export default async function EmployeeOverview() {
  const { db, me } = await requireRole("employee");
  const month = currentMonth();
  const todayStr = todayLocal();
  const [reviews, logs, policy, leaves] = await Promise.all([
    reviewsFor(db, me.id),
    logsForMonth(db, me.id, month),
    getOfficeSettings(db, me.manager_id),
    leavesForEmployee(db, me.id),
  ]);
  const trend = monthlyTrend(reviews);
  const last = trend.at(-1);
  const pct = last ? toPct(last.overall) : null;
  const todayLog = logs.find((l) => l.work_date === todayStr);
  const att = summarise(logs, policy);
  const awaiting = reviews.filter((r) => r.status === "published").length;
  const todayLeave = leaves.find((l) => l.status === "approved" && l.start_date <= todayStr && l.end_date >= todayStr);
  const onLeaveLabel = todayLeave ? LEAVE_TYPE_META[todayLeave.leave_type].label : null;
  const isHoliday = isWeeklyHoliday(todayStr, policy);

  return (
    <div className="stack-lg">
      <RealtimeRefresh tables={["attendance_logs", "office_settings", "leave_requests"]} />
      <PageHeader title={`Hello, ${firstName(me.full_name)}`} description={`${me.designation ?? "Employee"}${me.department ? ` · ${me.department}` : ""}`} />

      <div className="grid-hero">
        <ClockCard
          name={firstName(me.full_name)}
          checkInAt={todayLog?.check_in ?? null}
          checkOutAt={todayLog?.check_out ?? null}
          sessionStartAt={todayLog?.session_start ?? null}
          workedSeconds={todayLog?.worked_seconds ?? 0}
          serverNow={Date.now()}
          policy={policy}
          onLeaveLabel={onLeaveLabel}
          isHoliday={isHoliday}
        />
        <Card title="Latest score" description={last ? monthLabel(last.month, true) : "No published review yet"}>
          <div className="score-hero">
            <ScoreRing value={pct} />
            <div className="stack">
              {pct !== null && <Badge tone={band(pct)}>{bandLabel(band(pct))}</Badge>}
              {trendDelta(trend) !== null && (
                <p className="muted small">
                  {trendDelta(trend)! >= 0 ? "Up" : "Down"} {Math.abs(trendDelta(trend)!)} points from last month
                </p>
              )}
              <p className="muted small">{awaiting ? `${awaiting} review${awaiting > 1 ? "s" : ""} waiting for you to acknowledge` : "Nothing waiting for you"}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid-main">
        <Card title="Score history" description="Your monthly ratings on a 1–5 scale">
          {trend.length ? <TrendChart points={trend} /> : <EmptyState title="No reviews yet">Your manager's monthly reviews will appear here.</EmptyState>}
        </Card>
        <Card title={monthLabel(month, true)} description="Your attendance this month" action={<Link className="link" href="/employee/attendance">Full log →</Link>}>
          <div className="mini-stats">
            <div><b>{att.days}</b><span>Days present</span></div>
            <div><b>{att.late}</b><span>Late</span></div>
            <div><b>{att.avgMs === null ? "–" : durationLabel(att.avgMs)}</b><span>Avg day</span></div>
          </div>
        </Card>
      </div>

      <Card title="Feedback timeline" description="What your manager has said, newest first" action={<Link className="link" href="/employee/reviews">See all →</Link>}>
        <FeedbackTimeline reviews={reviews.slice(0, 3)} empty="Your manager's monthly feedback will appear here once published.">
          {(r) =>
            r.status === "published" && (
              <form action={acknowledgeReview}>
                <input type="hidden" name="id" value={r.id} />
                <SubmitButton pending="Acknowledging…">Acknowledge feedback</SubmitButton>
              </form>
            )
          }
        </FeedbackTimeline>
      </Card>

      <InsightsPanel title="AI insights" description="Strengths, trends and next steps drawn from your own reviews." body={{ kind: "employee" }} cta="Get my insights" />
    </div>
  );
}
