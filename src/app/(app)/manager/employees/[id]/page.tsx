import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrendChart } from "@/components/charts/charts";
import { Alert, Avatar, Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { currentMonth, dateLabel, dateTimeLabel, durationLabel, monthLabel, today } from "@/core/utils/format";
import { logsForMonth } from "@/modules/attendance/queries";
import { summarise } from "@/modules/attendance/rules";
import { band, bandLabel, dimensionAverages, goalStats, monthlyTrend, scorePct, trendDelta, visible } from "@/modules/analytics/compute";
import { activityFor } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";
import { AccountControls, EditEmployeeForm } from "@/modules/employees/employee-forms";
import { getTeamMember } from "@/modules/employees/queries";
import { AddGoalForm } from "@/modules/goals/goal-forms";
import { GoalList } from "@/modules/goals/goal-list";
import { goalsFor } from "@/modules/goals/queries";
import { InsightsPanel } from "@/modules/insights/insight-panel";
import { ReviewForm } from "@/modules/reviews/review-form";
import { reviewsFor, revisionsFor } from "@/modules/reviews/queries";
import { ReviewList, RevisionHistory } from "@/modules/reviews/review-views";

export const metadata: Metadata = { title: "Employee profile" };

export default async function EmployeeProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { db } = await requireRole("manager");
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const person = await getTeamMember(db, id);
  if (!person) notFound();

  const [reviews, goals, revisions, activity, logs] = await Promise.all([reviewsFor(db, id), goalsFor(db, id), revisionsFor(db, id), activityFor(db, id), logsForMonth(db, id, currentMonth())]);
  const att = summarise(logs);
  const trend = monthlyTrend(reviews);
  const dims = dimensionAverages(reviews);
  const gs = goalStats(goals, today());
  const latestPct = trend.length ? scorePct(visible(reviews).filter((r) => r.month.startsWith(trend.at(-1)!.month))) : null;

  return (
    <div className="stack-lg">
      <PageHeader
        back={{ href: "/manager/employees", label: "Directory" }}
        title={person.full_name}
        description={
          <>
            {person.designation ?? "No designation"} · {person.department ?? "No department"} · {person.email}
          </>
        }
        actions={
          <>
            <a className="btn btn-secondary" href={`/api/reports/csv?employee=${person.id}`}>
              Download CSV
            </a>
            <a className="btn btn-secondary" href={`/reports/${person.id}`} target="_blank" rel="noreferrer">
              PDF report
            </a>
          </>
        }
      />
      {created && <Alert tone="success">Account created. Share the temporary password securely; {person.full_name} must change it at first sign-in.</Alert>}
      {!person.is_active && <Alert tone="error">This account is deactivated. {person.full_name} cannot sign in.</Alert>}

      <div className="grid-4">
        <StatCard label="Latest score" value={latestPct === null ? "–" : `${latestPct}%`} delta={trendDelta(trend)} hint={latestPct === null ? "No published review" : bandLabel(band(latestPct))} />
        <StatCard label="Reviews" value={visible(reviews).length} hint={`${reviews.length - visible(reviews).length} draft`} />
        <StatCard label="Goals" value={`${gs.done}/${gs.total}`} progress={gs.avgProgress ?? 0} hint={gs.overdue ? `${gs.overdue} overdue` : "Nothing overdue"} />
        <StatCard label="Joined" value={person.joined_on ? dateLabel(person.joined_on) : "–"} hint={person.is_active ? "Active account" : "Deactivated"} />
      </div>

      <div className="grid-main">
        <Card title="Performance trend" description="Monthly ratings on a 1–5 scale">
          {trend.length ? <TrendChart points={trend} /> : <EmptyState title="No published reviews">Publish a review to see the trend.</EmptyState>}
          {dims && (
            <p className="muted small">
              Averages: quality {dims.quality.toFixed(1)} · attendance {dims.attendance.toFixed(1)} · teamwork {dims.teamwork.toFixed(1)}
            </p>
          )}
        </Card>
        <InsightsPanel title="AI insights" description="Trends and one-to-one questions from this employee's history." body={{ kind: "employee", employeeId: person.id }} />
      </div>

      <div className="grid-2-cards" id="review">
        <Card title="Monthly review" description="Rate output quality, attendance and teamwork from 1 to 5.">
          <p className="alert alert-info">
            Attendance in {monthLabel(currentMonth(), true)}: {att.days} day{att.days === 1 ? "" : "s"} present, {att.late} late, average day {att.avgMs === null ? "n/a" : durationLabel(att.avgMs)}.
          </p>
          <ReviewForm employeeId={person.id} defaultMonth={currentMonth()} />
        </Card>
        <Card title="Goals" description="Set clear goals and track progress.">
          <GoalList goals={goals} canDelete />
          <hr />
          <h3>New goal</h3>
          <AddGoalForm employeeId={person.id} />
        </Card>
      </div>

      <Card title="Review history" description="Published reviews are visible to the employee; drafts are private to you.">
        <ReviewList reviews={reviews} empty="Saved reviews appear here." />
        <details className="disclosure">
          <summary>Earlier versions ({revisions.length})</summary>
          <RevisionHistory revisions={revisions} />
        </details>
      </Card>

      <div className="grid-2-cards">
        <Card title="Edit profile">
          <EditEmployeeForm person={person} />
        </Card>
        <Card title="Account access" description={person.must_change_password ? "A temporary password is pending: the employee has not set a new one yet." : "Reset the password or control sign-in."}>
          <div className="row small-gap">
            <Badge tone={person.is_active ? "good" : "neutral"}>{person.is_active ? "Active" : "Deactivated"}</Badge>
            {person.must_change_password && <Badge tone="normal">Password change pending</Badge>}
          </div>
          <AccountControls person={person} />
        </Card>
      </div>

      <Card title="Activity log">
        {activity.length ? (
          <ul className="activity">
            {activity.map((a) => (
              <li key={a.id}>
                <span>{a.action}</span>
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
