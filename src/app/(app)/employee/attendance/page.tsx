import type { Metadata } from "next";
import Link from "next/link";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Card, PageHeader, StatCard } from "@/components/ui/primitives";
import { currentMonth, durationLabel, formatTime24to12, monthLabel, shiftMonth, todayLocal } from "@/core/utils/format";
import { getOfficeSettings, logsForMonth, recentLogsForEmployee } from "@/modules/attendance/queries";
import { isWeeklyHoliday, lateCutoffLabel, shiftEndLabel, summarise } from "@/modules/attendance/rules";
import { AttendanceTable } from "@/modules/attendance/views";
import { ClockCard } from "@/modules/attendance/clock-card";
import { requireRole } from "@/modules/auth/session";
import { leavesForEmployee } from "@/modules/leave/queries";
import { LEAVE_TYPE_META } from "@/modules/leave/schemas";

export const metadata: Metadata = { title: "Attendance" };

export default async function MyAttendance({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { db, me } = await requireRole("employee");
  const { month: m } = await searchParams;
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m <= currentMonth() ? m : currentMonth();
  const todayStr = todayLocal();

  const [logs, recentLogs, policy, leaves] = await Promise.all([
    logsForMonth(db, me.id, month),
    recentLogsForEmployee(db, me.id, 10),
    getOfficeSettings(db, me.manager_id),
    leavesForEmployee(db, me.id),
  ]);

  const s = summarise(logs, policy);
  const next = shiftMonth(month, 1);
  const todayLog = recentLogs.find((l) => l.work_date === todayStr);
  const todayLeave = leaves.find((l) => l.status === "approved" && l.start_date <= todayStr && l.end_date >= todayStr);
  const approvedDaysThisMonth = leaves
    .filter((l) => l.status === "approved" && (l.start_date.startsWith(month) || l.end_date.startsWith(month)))
    .reduce((sum, l) => sum + Number(l.days_count), 0);

  return (
    <div className="stack-lg">
      <RealtimeRefresh tables={["attendance_logs", "office_settings", "leave_requests"]} />
      <PageHeader
        title="My attendance"
        description={`Shift: ${formatTime24to12(policy.start_time)} – ${shiftEndLabel(policy)} · Late after ${lateCutoffLabel(policy)}`}
        actions={
          <div className="row small-gap">
            <Link className="btn btn-secondary" href={`?month=${shiftMonth(month, -1)}`}>
              ← {monthLabel(shiftMonth(month, -1))}
            </Link>
            {next <= currentMonth() && (
              <Link className="btn btn-secondary" href={`?month=${next}`}>
                {monthLabel(next)} →
              </Link>
            )}
            <Link className="btn btn-primary" href="/employee/leave">
              Apply leave
            </Link>
          </div>
        }
      />

      {month === currentMonth() && (
        <ClockCard
          name={me.full_name.split(" ")[0] ?? me.full_name}
          checkInAt={todayLog?.check_in ?? null}
          checkOutAt={todayLog?.check_out ?? null}
          sessionStartAt={todayLog?.session_start ?? null}
          workedSeconds={todayLog?.worked_seconds ?? 0}
          serverNow={Date.now()}
          policy={policy}
          onLeaveLabel={todayLeave ? LEAVE_TYPE_META[todayLeave.leave_type].label : null}
          isHoliday={isWeeklyHoliday(todayStr, policy)}
        />
      )}

      <div className="grid-4">
        <StatCard label="Days present" value={s.days} hint={`${s.fullDays} met ${policy.working_hours}h target`} />
        <StatCard label="Total hours" value={s.totalMs ? durationLabel(s.totalMs) : "0h 00m"} hint="Finished days this month" />
        <StatCard label="Average day" value={s.avgMs === null ? "–" : durationLabel(s.avgMs)} hint="Effective working hours" />
        <StatCard label="Late arrivals" value={s.late} hint={`${approvedDaysThisMonth} approved leave day${approvedDaysThisMonth === 1 ? "" : "s"}`} />
      </div>

      <Card title={`Daily attendance log · ${monthLabel(month, true)}`} description="All timestamps in Indian Standard Time (Asia/Kolkata)">
        <AttendanceTable logs={logs} policy={policy} />
      </Card>
    </div>
  );
}
