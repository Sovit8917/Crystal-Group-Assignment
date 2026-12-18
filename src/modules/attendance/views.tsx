import type { AttendanceLog } from "@/core/db/types";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { dayLabel, durationLabel, timeLabel } from "@/core/utils/format";
import { DEFAULT_OFFICE_SETTINGS, isLate, stateOf, workedMs, type OfficePolicy } from "./rules";

export function DayBadge({
  log,
  onLeave,
  isHoliday,
  policy = DEFAULT_OFFICE_SETTINGS,
}: {
  log?: AttendanceLog;
  onLeave?: boolean;
  isHoliday?: boolean;
  policy?: OfficePolicy;
}) {
  const s = stateOf(log, { onLeave, isHoliday });
  if (s === "on_leave") return <Badge tone="info">On leave</Badge>;
  if (s === "holiday") return <Badge tone="neutral">Weekly off</Badge>;
  if (s === "absent") return <Badge tone="low">Not in</Badge>;
  if (s === "working") {
    return <Badge tone={isLate(log!, policy) ? "normal" : "info"}>{isLate(log!, policy) ? "Working · late" : "Working"}</Badge>;
  }
  return <Badge tone={isLate(log!, policy) ? "normal" : "good"}>{isLate(log!, policy) ? "Late" : "On time"}</Badge>;
}

/** A month or recent list of one employee's days, newest first. */
export function AttendanceTable({
  logs,
  policy = DEFAULT_OFFICE_SETTINGS,
}: {
  logs: AttendanceLog[];
  policy?: OfficePolicy;
}) {
  if (!logs.length) {
    return <EmptyState title="No check-ins recorded">Days appear here after you check in.</EmptyState>;
  }
  const targetMs = Number(policy.working_hours) * 3600_000;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Check in (IST)</th>
            <th>Check out (IST)</th>
            <th>Effective hours</th>
            <th>Target ({policy.working_hours}h)</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => {
            const ms = l.check_out ? workedMs(l) : null;
            const met = ms !== null && ms >= targetMs;
            return (
              <tr key={l.id}>
                <td>{dayLabel(l.work_date)}</td>
                <td>{timeLabel(l.check_in)}</td>
                <td>{l.check_out ? timeLabel(l.check_out) : <span className="muted">Still working</span>}</td>
                <td>{ms !== null ? durationLabel(ms) : "–"}</td>
                <td>
                  {ms !== null ? (
                    <span className={met ? "text-good" : "muted"}>
                      {met ? "Met" : `-${durationLabel(targetMs - ms)}`}
                    </span>
                  ) : (
                    "–"
                  )}
                </td>
                <td>
                  <DayBadge log={l} policy={policy} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
