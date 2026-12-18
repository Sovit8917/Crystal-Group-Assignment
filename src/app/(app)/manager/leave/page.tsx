import type { Metadata } from "next";
import Link from "next/link";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Card, PageHeader, StatCard } from "@/components/ui/primitives";
import { currentMonth, monthLabel, shiftMonth, todayLocal } from "@/core/utils/format";
import { getOfficeSettings } from "@/modules/attendance/queries";
import { requireRole } from "@/modules/auth/session";
import { listTeam } from "@/modules/employees/queries";
import { TeamLeaveCalendar } from "@/modules/leave/leave-calendar";
import { PendingLeaveQueue, TeamLeaveTable } from "@/modules/leave/manager-leave-views";
import { approvedLeavesOnDate, leavesForTeam, leavesInRange } from "@/modules/leave/queries";

export const metadata: Metadata = { title: "Leave Management" };

type Tab = "requests" | "calendar";

export default async function ManagerLeavePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; month?: string; status?: string; emp?: string }>;
}) {
  const { db, me } = await requireRole("manager");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "calendar" ? "calendar" : "requests";
  const today = todayLocal();
  const month = sp.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : currentMonth();
  const statusFilter =
    sp.status === "pending" || sp.status === "approved" || sp.status === "rejected" || sp.status === "cancelled"
      ? sp.status
      : "";
  const empFilter = sp.emp && /^[0-9a-f-]{36}$/i.test(sp.emp) ? sp.emp : "";

  const monthFrom = `${month}-01`;
  const [y, mo] = month.split("-").map(Number) as [number, number];
  const monthTo = `${month}-${String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, "0")}`;

  const [team, allLeaves, todayLeaves, policy, calendarLeaves] = await Promise.all([
    listTeam(db),
    leavesForTeam(db),
    approvedLeavesOnDate(db, today),
    getOfficeSettings(db, me.id),
    tab === "calendar" ? leavesInRange(db, monthFrom, monthTo, ["approved", "pending"]) : Promise.resolve([]),
  ]);

  const active = team.filter((t) => t.is_active);
  const teamById = new Map(team.map((t) => [t.id, t]));
  const pending = allLeaves.filter((l) => l.status === "pending");
  const approvedThisMonth = allLeaves.filter(
    (l) => l.status === "approved" && (l.start_date.startsWith(currentMonth()) || l.end_date.startsWith(currentMonth())),
  ).length;

  const filteredHistory = allLeaves.filter((l) => {
    if (statusFilter && l.status !== statusFilter) return false;
    if (empFilter && l.employee_id !== empFilter) return false;
    return true;
  });

  const filteredCalendarLeaves = empFilter
    ? calendarLeaves.filter((l) => l.employee_id === empFilter)
    : calendarLeaves;

  return (
    <div className="stack-lg">
      <RealtimeRefresh tables={["leave_requests", "office_settings"]} />

      <PageHeader
        title="Leave management"
        description="Approve or reject team leave requests and view the team leave calendar (IST)"
        actions={
          <div className="tabs" role="tablist" aria-label="Leave views">
            <Link href="?tab=requests" className={tab === "requests" ? "active" : ""}>
              Approvals ({pending.length})
            </Link>
            <Link href={`?tab=calendar&month=${month}`} className={tab === "calendar" ? "active" : ""}>
              Team calendar
            </Link>
          </div>
        }
      />

      <div className="grid-4">
        <StatCard label="Pending approvals" value={pending.length} hint={pending.length ? "Action needed" : "All caught up"} />
        <StatCard label="On leave today" value={todayLeaves.length} hint={`Out of ${active.length} active`} />
        <StatCard label="Approved this month" value={approvedThisMonth} />
        <StatCard label="Total requests" value={allLeaves.length} />
      </div>

      {tab === "requests" && (
        <>
          <Card title="Pending leave requests" description="Review dates, reason, and approve or reject with an optional note.">
            <PendingLeaveQueue requests={pending} teamById={teamById} />
          </Card>

          <Card
            title="Leave history"
            description="All leave requests across your team"
            action={
              <form method="get" className="row small-gap">
                <input type="hidden" name="tab" value="requests" />
                <select name="status" defaultValue={statusFilter} aria-label="Filter by status">
                  <option value="">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select name="emp" defaultValue={empFilter} aria-label="Filter by employee">
                  <option value="">All employees</option>
                  {active.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-secondary">
                  Filter
                </button>
              </form>
            }
          >
            <TeamLeaveTable requests={filteredHistory} teamById={teamById} />
          </Card>
        </>
      )}

      {tab === "calendar" && (
        <Card
          title={`Team leave calendar · ${monthLabel(month, true)}`}
          description="Approved and pending leaves alongside configured weekly holidays"
          action={
            <div className="row small-gap">
              <Link className="btn btn-secondary" href={`?tab=calendar&month=${shiftMonth(month, -1)}&emp=${empFilter}`}>
                ← {monthLabel(shiftMonth(month, -1))}
              </Link>
              <Link className="btn btn-secondary" href={`?tab=calendar&month=${currentMonth()}&emp=${empFilter}`}>
                Today
              </Link>
              <Link className="btn btn-secondary" href={`?tab=calendar&month=${shiftMonth(month, 1)}&emp=${empFilter}`}>
                {monthLabel(shiftMonth(month, 1))} →
              </Link>
              <form method="get" className="row small-gap">
                <input type="hidden" name="tab" value="calendar" />
                <input type="hidden" name="month" value={month} />
                <select name="emp" defaultValue={empFilter} aria-label="Filter by employee">
                  <option value="">All employees</option>
                  {active.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-secondary">
                  Filter
                </button>
              </form>
            </div>
          }
        >
          <TeamLeaveCalendar month={month} leaves={filteredCalendarLeaves} teamById={teamById} policy={policy} />
        </Card>
      )}
    </div>
  );
}
