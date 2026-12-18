import type { Metadata } from "next";
import Link from "next/link";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
  statusTone,
} from "@/components/ui/primitives";
import { currentMonth, monthLabel, shiftMonth } from "@/core/utils/format";
import {
  band,
  bandLabel,
  cycleFor,
  overall,
  toPct,
} from "@/modules/analytics/compute";
import { loadTeamData } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewCyclePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { db } = await requireRole("manager");
  const { month: m } = await searchParams;
  const month =
    m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m <= currentMonth()
      ? m
      : currentMonth();
  const { team, reviews } = await loadTeamData(db);
  const active = team.filter((t) => t.is_active);
  const cycle = cycleFor(active, reviews, month);
  const next = shiftMonth(month, 1);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Review cycle"
        description={`Monthly performance reviews for ${monthLabel(month, true)}`}
        actions={
          <a className="btn btn-secondary" href="/api/reports/csv">
            Export all reviews (CSV)
          </a>
        }
      />
      <div className="grid-4">
        {(["pending", "draft", "published", "acknowledged"] as const).map(
          (s) => (
            <StatCard
              key={s}
              label={s[0]!.toUpperCase() + s.slice(1)}
              value={cycle.counts[s]}
              hint={
                s === "pending"
                  ? "No review started"
                  : s === "draft"
                    ? "Saved, not visible to employee"
                    : s === "published"
                      ? "Awaiting acknowledgement"
                      : "Locked by employee"
              }
            />
          ),
        )}
      </div>
      <Card
        title="Team reviews"
        description={`${active.length} active employee${active.length === 1 ? "" : "s"}`}
        action={
          <div className="row small-gap">
            <Link
              className="btn btn-secondary"
              href={`?month=${shiftMonth(month, -1)}`}
            >
              ← {monthLabel(shiftMonth(month, -1))}
            </Link>
            <form action="/manager/reviews" className="row small-gap">
              <input
                type="month"
                name="month"
                defaultValue={month}
                max={currentMonth()}
                aria-label="Month"
              />
              <button className="btn btn-secondary">Go</button>
            </form>
            {next <= currentMonth() && (
              <Link className="btn btn-secondary" href={`?month=${next}`}>
                {monthLabel(next)} →
              </Link>
            )}
          </div>
        }
      >
        {!active.length ? (
          <EmptyState title="No active employees" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Quality</th>
                  <th>Attendance</th>
                  <th>Teamwork</th>
                  <th>Overall</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {active.map((t) => {
                  const r = cycle.review(t.id);
                  const pct = r ? toPct(overall(r)) : null;
                  return (
                    <tr key={t.id}>
                      <td>
                        <Link
                          href={`/manager/employees/${t.id}`}
                          className="person"
                        >
                          <Avatar name={t.full_name} />
                          <span>
                            <b>{t.full_name}</b>
                            <small>{t.designation ?? t.department ?? ""}</small>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <Badge tone={statusTone(cycle.state(t.id))}>
                          {cycle.state(t.id)}
                        </Badge>
                      </td>
                      <td>{r?.quality ?? "–"}</td>
                      <td>{r?.attendance ?? "–"}</td>
                      <td>{r?.teamwork ?? "–"}</td>
                      <td>
                        {pct === null ? (
                          "–"
                        ) : (
                          <Badge tone={band(pct)}>
                            {pct}% · {bandLabel(band(pct))}
                          </Badge>
                        )}
                      </td>
                      <td className="right">
                        <Link
                          className="btn btn-secondary"
                          href={`/manager/employees/${t.id}#review`}
                        >
                          {r
                            ? r.status === "acknowledged"
                              ? "View"
                              : "Edit"
                            : "Start review"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
