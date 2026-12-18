import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { dateLabel, today } from "@/core/utils/format";
import { goalStats } from "@/modules/analytics/compute";
import { loadTeamData } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";
import { goalLabel, goalTone } from "@/modules/goals/goal-list";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { db } = await requireRole("manager");
  const { filter = "" } = await searchParams;
  const { team, goals } = await loadTeamData(db);
  const gs = goalStats(goals, today());
  const names = new Map(team.map((t) => [t.id, t.full_name]));
  const shown = goals.filter((g) => (filter === "overdue" ? g.progress < 100 && g.due < today() : filter === "open" ? g.progress < 100 : filter === "done" ? g.progress >= 100 : true));
  const tabs = [["", "All"], ["open", "Open"], ["overdue", "Overdue"], ["done", "Completed"]] as const;

  return (
    <div className="stack-lg">
      <PageHeader title="Goals" description="Progress across your team. Set new goals from an employee's profile." />
      <div className="grid-4">
        <StatCard label="Total goals" value={gs.total} />
        <StatCard label="Average progress" value={gs.avgProgress === null ? "–" : `${gs.avgProgress}%`} progress={gs.avgProgress ?? 0} />
        <StatCard label="Completed" value={gs.done} />
        <StatCard label="Overdue" value={gs.overdue} hint={gs.overdue ? "Follow up with owners" : "On schedule"} />
      </div>
      <Card
        action={
          <div className="tabs" role="tablist">
            {tabs.map(([v, l]) => (
              <Link key={v} href={v ? `?filter=${v}` : "?"} className={filter === v ? "active" : ""}>
                {l}
              </Link>
            ))}
          </div>
        }
      >
        {!shown.length ? (
          <EmptyState title="No goals to show">Open an employee profile to add a goal.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Goal</th>
                  <th>Due</th>
                  <th>Progress</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <Link href={`/manager/employees/${g.employee_id}`} className="person">
                        <Avatar name={names.get(g.employee_id) ?? "?"} size={28} />
                        <b>{names.get(g.employee_id) ?? "Employee"}</b>
                      </Link>
                    </td>
                    <td className="wrap">{g.title}</td>
                    <td>{dateLabel(g.due)}</td>
                    <td className="progress-cell">
                      <div className="meter">
                        <i style={{ width: `${g.progress}%` }} />
                      </div>
                      <small>{g.progress}%</small>
                    </td>
                    <td>
                      <Badge tone={goalTone(g)}>{goalLabel(g)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
