import type { LeaveRequest, Profile } from "@/core/db/types";
import { WEEKDAYS, daysInMonth, firstName, istDayOfWeek, todayLocal } from "@/core/utils/format";
import { isWeeklyHoliday, type OfficePolicy } from "@/modules/attendance/rules";
import { LEAVE_TYPE_META } from "./schemas";

export function TeamLeaveCalendar({
  month,
  leaves,
  teamById,
  policy,
}: {
  month: string;
  leaves: LeaveRequest[];
  teamById: Map<string, Profile>;
  policy: OfficePolicy;
}) {
  const days = daysInMonth(month);
  const firstDow = istDayOfWeek(days[0]!);
  const today = todayLocal();
  const leadingBlanks = Array.from({ length: firstDow }, (_, i) => i);

  return (
    <div className="cal-wrap">
      <div className="cal-grid cal-head">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-dow">
            {w}
          </div>
        ))}
      </div>

      <div className="cal-grid cal-body">
        {leadingBlanks.map((i) => (
          <div key={`blank-${i}`} className="cal-cell cal-blank" aria-hidden />
        ))}

        {days.map((d) => {
          const dayNum = Number(d.slice(8, 10));
          const holiday = isWeeklyHoliday(d, policy);
          const isToday = d === today;
          const dayLeaves = leaves.filter((l) => l.start_date <= d && l.end_date >= d);

          return (
            <div
              key={d}
              className={`cal-cell${holiday ? " cal-holiday" : ""}${isToday ? " cal-today" : ""}`}
            >
              <div className="cal-cell-top">
                <span className="cal-day">{dayNum}</span>
                {holiday && <span className="cal-tag">Off</span>}
              </div>

              <div className="cal-events">
                {dayLeaves.slice(0, 3).map((l) => {
                  const emp = teamById.get(l.employee_id);
                  const meta = LEAVE_TYPE_META[l.leave_type];
                  return (
                    <div
                      key={`${d}-${l.id}`}
                      className={`cal-pill cal-pill-${l.status}`}
                      title={`${emp?.full_name ?? "Employee"} · ${meta.label} (${l.status})`}
                    >
                      <span>{firstName(emp?.full_name ?? "Emp")}</span>
                      <small>{meta.short}</small>
                    </div>
                  );
                })}
                {dayLeaves.length > 3 && (
                  <span className="cal-more">+{dayLeaves.length - 3} more</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="legend">
        <span><i style={{ background: "var(--c-brand)" }} />Approved leave</span>
        <span><i style={{ background: "var(--c-warn)" }} />Pending approval</span>
        <span><i style={{ background: "var(--c-line-2)" }} />Weekly holiday</span>
      </div>
    </div>
  );
}
