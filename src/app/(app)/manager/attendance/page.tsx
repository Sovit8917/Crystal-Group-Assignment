import type { Metadata } from "next";
import Link from "next/link";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Alert, Avatar, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import {
  currentMonth,
  dateRange,
  dayLabel,
  daysInMonth,
  durationLabel,
  formatTime24to12,
  isIsoDate,
  monthLabel,
  shiftIsoDate,
  shiftMonth,
  timeLabel,
  todayLocal,
} from "@/core/utils/format";
import { getOfficeSettings, logsForDay, logsForRange } from "@/modules/attendance/queries";
import { OfficeSettingsForm } from "@/modules/attendance/office-settings-form";
import { isLate, isWeeklyHoliday, lateCutoffLabel, shiftEndLabel, stateOf, summarise, workedMs } from "@/modules/attendance/rules";
import { DayBadge } from "@/modules/attendance/views";
import { requireRole } from "@/modules/auth/session";
import { listTeam } from "@/modules/employees/queries";
import { approvedLeavesOnDate, leavesInRange } from "@/modules/leave/queries";

export const metadata: Metadata = { title: "Attendance" };

type Tab = "live" | "reports" | "settings";
type StatusFilter = "all" | "working" | "done" | "late" | "on_leave" | "absent";

export default async function TeamAttendance({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; date?: string; month?: string; status?: string; emp?: string; dept?: string }>;
}) {
  const { db, me } = await requireRole("manager");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "reports" || sp.tab === "settings" ? sp.tab : "live";
  const today = todayLocal();
  const date = sp.date && isIsoDate(sp.date) && sp.date <= today ? sp.date : today;
  const month = sp.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) && sp.month <= currentMonth() ? sp.month : currentMonth();
  const statusFilter: StatusFilter =
    sp.status === "working" || sp.status === "done" || sp.status === "late" || sp.status === "on_leave" || sp.status === "absent"
      ? sp.status
      : "all";
  const empFilter = sp.emp && /^[0-9a-f-]{36}$/i.test(sp.emp) ? sp.emp : "";
  const deptFilter = sp.dept ?? "";

  const [team, policy] = await Promise.all([listTeam(db), getOfficeSettings(db, me.id)]);
  const active = team.filter((t) => t.is_active);
  const departments = Array.from(new Set(active.map((t) => t.department).filter(Boolean) as string[])).sort();

  const teamFiltered = active.filter((t) => {
    if (empFilter && t.id !== empFilter) return false;
    if (deptFilter && t.department !== deptFilter) return false;
    return true;
  });

  // Load tab-specific data
  const monthDays = daysInMonth(month);
  const monthFrom = monthDays[0]!;
  const monthTo = monthDays[monthDays.length - 1]!;

  const [dayLogs, dayLeaves, rangeLogs, rangeLeaves] = await Promise.all([
    tab === "live" ? logsForDay(db, date) : Promise.resolve([]),
    tab === "live" ? approvedLeavesOnDate(db, date) : Promise.resolve([]),
    tab === "reports" ? logsForRange(db, monthFrom, monthTo, empFilter || undefined) : Promise.resolve([]),
    tab === "reports" ? leavesInRange(db, monthFrom, monthTo, ["approved"]) : Promise.resolve([]),
  ]);

  const byLog = new Map(dayLogs.map((l) => [l.employee_id, l]));
  const onLeaveSet = new Set(dayLeaves.map((l) => l.employee_id));
  const holiday = isWeeklyHoliday(date, policy);

  const workingCount = teamFiltered.filter((t) => stateOf(byLog.get(t.id)) === "working").length;
  const doneCount = teamFiltered.filter((t) => stateOf(byLog.get(t.id)) === "done").length;
  const lateCount = teamFiltered.filter((t) => {
    const l = byLog.get(t.id);
    return l ? isLate(l, policy) : false;
  }).length;
  const leaveCount = teamFiltered.filter((t) => !byLog.has(t.id) && onLeaveSet.has(t.id)).length;
  const absentCount = holiday ? 0 : teamFiltered.filter((t) => !byLog.has(t.id) && !onLeaveSet.has(t.id)).length;

  const visibleRows = teamFiltered.filter((t) => {
    const l = byLog.get(t.id);
    const onLeave = !l && onLeaveSet.has(t.id);
    const st = stateOf(l, { onLeave, isHoliday: holiday });
    if (statusFilter === "working") return st === "working";
    if (statusFilter === "done") return st === "done";
    if (statusFilter === "late") return Boolean(l && isLate(l, policy));
    if (statusFilter === "on_leave") return st === "on_leave";
    if (statusFilter === "absent") return st === "absent";
    return true;
  });

  // Reports calculations
  const elapsedMonthDays = month === currentMonth() ? monthDays.filter((d) => d <= today) : monthDays;
  const workingDaysInPeriod = elapsedMonthDays.filter((d) => !isWeeklyHoliday(d, policy)).length;
  const nextMonth = shiftMonth(month, 1);

  return (
    <div className="stack-lg">
      <RealtimeRefresh tables={["attendance_logs", "office_settings", "leave_requests"]} />

      <PageHeader
        title="Attendance & timings"
        description={`Shift: ${formatTime24to12(policy.start_time)} – ${shiftEndLabel(policy)} · Late after ${lateCutoffLabel(policy)}`}
        actions={
          <div className="tabs" role="tablist" aria-label="Attendance views">
            <Link href="?tab=live" className={tab === "live" ? "active" : ""}>
              Live dashboard
            </Link>
            <Link href={`?tab=reports&month=${month}`} className={tab === "reports" ? "active" : ""}>
              Reports
            </Link>
            <Link href="?tab=settings" className={tab === "settings" ? "active" : ""}>
              Office timings
            </Link>
          </div>
        }
      />

      {tab === "live" && (
        <>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="row small-gap">
              <Link className="btn btn-secondary" href={`?tab=live&date=${shiftIsoDate(date, -1)}&emp=${empFilter}&dept=${encodeURIComponent(deptFilter)}`}>
                ← Previous day
              </Link>
              {date < today && (
                <>
                  <Link className="btn btn-secondary" href={`?tab=live&date=${shiftIsoDate(date, 1)}&emp=${empFilter}&dept=${encodeURIComponent(deptFilter)}`}>
                    Next day →
                  </Link>
                  <Link className="btn btn-ghost" href="?tab=live">
                    Today
                  </Link>
                </>
              )}
              <span className="muted small" style={{ marginLeft: 4 }}>
                {date === today ? `Today · ${dayLabel(date)}` : dayLabel(date)}
              </span>
            </div>

            <form method="get" className="row small-gap">
              <input type="hidden" name="tab" value="live" />
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="status" value={statusFilter} />
              <select name="dept" defaultValue={deptFilter} aria-label="Filter by department">
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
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
          </div>

          {holiday && (
            <Alert tone="info">
              {dayLabel(date)} is configured as a weekly holiday. Employees who checked in anyway are shown below.
            </Alert>
          )}

          <div className="grid-5">
            <StatCard label="Working now" value={workingCount} progress={teamFiltered.length ? Math.round((workingCount / teamFiltered.length) * 100) : 0} />
            <StatCard label="Checked out" value={doneCount} />
            <StatCard label="Late arrivals" value={lateCount} hint={`After ${lateCutoffLabel(policy)}`} />
            <StatCard label="On leave" value={leaveCount} />
            <StatCard label="Absent / Not in" value={absentCount} />
          </div>

          <Card
            title="Team status"
            description="Real-time attendance status in IST"
            action={
              <div className="tabs">
                {(
                  [
                    ["all", "All"],
                    ["working", "Working"],
                    ["done", "Checked out"],
                    ["late", "Late"],
                    ["on_leave", "On leave"],
                    ["absent", "Absent"],
                  ] as const
                ).map(([k, label]) => (
                  <Link
                    key={k}
                    href={`?tab=live&date=${date}&status=${k}&emp=${empFilter}&dept=${encodeURIComponent(deptFilter)}`}
                    className={statusFilter === k ? "active" : ""}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            }
          >
            {!visibleRows.length ? (
              <EmptyState title="No employees match this filter" />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Department</th>
                      <th>Check in (IST)</th>
                      <th>Check out (IST)</th>
                      <th>Effective hours</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((t) => {
                      const l = byLog.get(t.id);
                      const onLeave = !l && onLeaveSet.has(t.id);
                      return (
                        <tr key={t.id}>
                          <td>
                            <Link href={`/manager/employees/${t.id}`} className="person">
                              <Avatar name={t.full_name} />
                              <span>
                                <b>{t.full_name}</b>
                                <small>{t.designation ?? ""}</small>
                              </span>
                            </Link>
                          </td>
                          <td>{t.department ?? <span className="muted">–</span>}</td>
                          <td>{l ? timeLabel(l.check_in) : "–"}</td>
                          <td>{l?.check_out ? timeLabel(l.check_out) : l ? <span className="muted">Working</span> : "–"}</td>
                          <td>{l?.check_out ? durationLabel(workedMs(l)) : "–"}</td>
                          <td>
                            <DayBadge log={l} onLeave={onLeave} isHoliday={holiday} policy={policy} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {tab === "reports" && (
        <>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="row small-gap">
              <Link className="btn btn-secondary" href={`?tab=reports&month=${shiftMonth(month, -1)}&emp=${empFilter}&dept=${encodeURIComponent(deptFilter)}`}>
                ← {monthLabel(shiftMonth(month, -1))}
              </Link>
              {nextMonth <= currentMonth() && (
                <Link className="btn btn-secondary" href={`?tab=reports&month=${nextMonth}&emp=${empFilter}&dept=${encodeURIComponent(deptFilter)}`}>
                  {monthLabel(nextMonth)} →
                </Link>
              )}
              <a
                className="btn btn-primary"
                href={`/api/reports/attendance-csv?month=${month}${empFilter ? `&employee=${empFilter}` : ""}`}
              >
                Export attendance CSV
              </a>
            </div>

            <form method="get" className="row small-gap">
              <input type="hidden" name="tab" value="reports" />
              <input type="hidden" name="month" value={month} />
              <select name="dept" defaultValue={deptFilter} aria-label="Filter by department">
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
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
          </div>

          <Card
            title={`Monthly attendance report · ${monthLabel(month, true)}`}
            description={`${workingDaysInPeriod} working day${workingDaysInPeriod === 1 ? "" : "s"} in period · Target ${policy.working_hours}h/day`}
          >
            {!teamFiltered.length ? (
              <EmptyState title="No employees found" />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Present</th>
                      <th>Late</th>
                      <th>Leave days</th>
                      <th>Absent</th>
                      <th>Total hours</th>
                      <th>Avg day</th>
                      <th>Attendance %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamFiltered.map((t) => {
                      const empLogs = rangeLogs.filter((l) => l.employee_id === t.id);
                      const sum = summarise(empLogs, policy);
                      const empLeaves = rangeLeaves.filter((l) => l.employee_id === t.id);
                      const leaveDays = empLeaves.reduce((acc, l) => {
                        const overlapDays = dateRange(
                          l.start_date < monthFrom ? monthFrom : l.start_date,
                          l.end_date > (month === currentMonth() ? today : monthTo)
                            ? month === currentMonth()
                              ? today
                              : monthTo
                            : l.end_date,
                        ).filter((d) => !isWeeklyHoliday(d, policy)).length;
                        return acc + overlapDays;
                      }, 0);
                      const absentDays = Math.max(0, workingDaysInPeriod - sum.days - leaveDays);
                      const attPct = workingDaysInPeriod > 0 ? Math.min(100, Math.round((sum.days / Math.max(1, workingDaysInPeriod - leaveDays)) * 100)) : 100;

                      return (
                        <tr key={t.id}>
                          <td>
                            <Link href={`/manager/employees/${t.id}`} className="person">
                              <Avatar name={t.full_name} size={30} />
                              <span>
                                <b>{t.full_name}</b>
                                <small>{t.department ?? t.designation ?? ""}</small>
                              </span>
                            </Link>
                          </td>
                          <td>{sum.days}</td>
                          <td>{sum.late}</td>
                          <td>{leaveDays}</td>
                          <td>{absentDays}</td>
                          <td>{sum.totalMs ? durationLabel(sum.totalMs) : "0h 00m"}</td>
                          <td>{sum.avgMs === null ? "–" : durationLabel(sum.avgMs)}</td>
                          <td>
                            <b>{attPct}%</b>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {tab === "settings" && (
        <Card
          title="Office timings & leave policy"
          description="Configure shift start time (IST), daily working hours, grace period, weekly holidays, and annual leave quotas."
        >
          <OfficeSettingsForm policy={policy} />
        </Card>
      )}
    </div>
  );
}
