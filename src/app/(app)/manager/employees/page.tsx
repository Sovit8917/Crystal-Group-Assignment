import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Badge, Card, EmptyState, PageHeader, statusTone } from "@/components/ui/primitives";
import { currentMonth, todayLocal } from "@/core/utils/format";
import { logsForDay } from "@/modules/attendance/queries";
import { DayBadge } from "@/modules/attendance/views";
import { band, bandLabel, cycleFor, latestPerEmployee, overall, toPct } from "@/modules/analytics/compute";
import { loadTeamData } from "@/modules/analytics/queries";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Employees" };
const PAGE = 15;

type Search = { q?: string; department?: string; status?: string; account?: string; page?: string };

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { db } = await requireRole("manager");
  const { q = "", department = "", status = "", account = "", page = "1" } = await searchParams;
  const [{ team, reviews }, todayLogs] = await Promise.all([loadTeamData(db), logsForDay(db, todayLocal())]);
  const inToday = new Map(todayLogs.map((l) => [l.employee_id, l]));
  const cycle = cycleFor(team, reviews, currentMonth());
  const latest = latestPerEmployee(reviews);
  const departments = [...new Set(team.map((t) => t.department).filter((d): d is string => Boolean(d)))].sort();

  const needle = q.trim().toLowerCase();
  const rows = team.filter(
    (t) =>
      (!needle || `${t.full_name} ${t.email ?? ""} ${t.designation ?? ""} ${t.department ?? ""}`.toLowerCase().includes(needle)) &&
      (!department || t.department === department) &&
      (!status || cycle.state(t.id) === status) &&
      (!account || (account === "active") === t.is_active),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(pages, Math.max(1, Number(page) || 1));
  const slice = rows.slice((current - 1) * PAGE, current * PAGE);
  const qs = (p: number) => {
    const u = new URLSearchParams({ q, department, status, account, page: String(p) });
    [...u.keys()].forEach((k) => !u.get(k) && u.delete(k));
    return `?${u}`;
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="Employee directory"
        description={`${team.length} team member${team.length === 1 ? "" : "s"}`}
        actions={
          <Link className="btn btn-primary" href="/manager/employees/new">
            Add employee
          </Link>
        }
      />
      <Card>
        <form className="filters" action="/manager/employees">
          <label className="field">
            <span className="sr-only">Search</span>
            <input name="q" defaultValue={q} placeholder="Search name, email, designation or department" />
          </label>
          <select name="department" defaultValue={department} aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select name="status" defaultValue={status} aria-label="This month's review">
            <option value="">Any review status</option>
            {["pending", "draft", "published", "acknowledged"].map((s) => (
              <option key={s} value={s}>
                {s[0]!.toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <select name="account" defaultValue={account} aria-label="Account">
            <option value="">All accounts</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
          <button className="btn btn-secondary">Filter</button>
          {(q || department || status || account) && (
            <Link href="/manager/employees" className="btn btn-ghost">
              Clear
            </Link>
          )}
        </form>

        {!rows.length ? (
          <EmptyState
            title={team.length ? "No employees match your filters" : "No employees yet"}
            action={!team.length && <Link className="btn btn-primary" href="/manager/employees/new">Create the first employee account</Link>}
          >
            {team.length ? "Clear the search or filters to see everyone." : "Employees you create appear here."}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Today</th>
                    <th>Latest score</th>
                    <th>This month</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {slice.map((t) => {
                    const r = latest.get(t.id);
                    const pct = r ? toPct(overall(r)) : null;
                    return (
                      <tr key={t.id}>
                        <td>
                          <Link href={`/manager/employees/${t.id}`} className="person">
                            <Avatar name={t.full_name} />
                            <span>
                              <b>{t.full_name}</b>
                              <small>{t.designation ?? t.email}</small>{!t.is_active && <Badge tone="neutral">Deactivated</Badge>}
                            </span>
                          </Link>
                        </td>
                        <td>{t.department ?? "–"}</td>
                        <td>{t.is_active ? <DayBadge log={inToday.get(t.id)} /> : "–"}</td>
                        <td>{pct === null ? <span className="muted">No score</span> : <Badge tone={band(pct)}>{pct}% · {bandLabel(band(pct))}</Badge>}</td>
                        <td>
                          <Badge tone={statusTone(cycle.state(t.id))}>{cycle.state(t.id)}</Badge>
                        </td>
                                                <td className="right">{t.is_active && <Link className="btn btn-secondary" href={`/manager/employees/${t.id}#review`}>Review</Link>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <nav className="pager" aria-label="Pagination">
                {current > 1 ? <Link href={qs(current - 1)}>← Previous</Link> : <span />}
                <span className="muted small">
                  Page {current} of {pages}
                </span>
                {current < pages ? <Link href={qs(current + 1)}>Next →</Link> : <span />}
              </nav>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
