import type { AttendanceLog, OfficeSettings } from "@/core/db/types";
import { dateRange, formatTime24to12, istDayOfWeek, minutesOfDay } from "@/core/utils/format";

export type OfficePolicy = Pick<
  OfficeSettings,
  "start_time" | "working_hours" | "grace_minutes" | "weekly_holidays" | "annual_casual_leave" | "annual_sick_leave" | "annual_earned_leave"
>;

export const DEFAULT_OFFICE_SETTINGS: OfficePolicy = {
  start_time: "10:00",
  working_hours: 8,
  grace_minutes: 15,
  weekly_holidays: [0, 6],
  annual_casual_leave: 12,
  annual_sick_leave: 8,
  annual_earned_leave: 15,
};

export const LATE_AFTER_MIN = 10 * 60 + 15;
export const TARGET_HOURS = 8;

export function startMinutes(settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): number {
  const [h, m] = settings.start_time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function lateAfterMinutes(settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): number {
  return startMinutes(settings) + settings.grace_minutes;
}

export function lateCutoffLabel(settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): string {
  const total = lateAfterMinutes(settings) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return formatTime24to12(`${hh}:${mm}`);
}

export function shiftEndLabel(settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): string {
  const total = Math.round(startMinutes(settings) + Number(settings.working_hours) * 60) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return formatTime24to12(`${hh}:${mm}`);
}

export function isWeeklyHoliday(dateStr: string, settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): boolean {
  return settings.weekly_holidays.includes(istDayOfWeek(dateStr));
}

export function countWorkingDays(startDate: string, endDate: string, settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS): number {
  return dateRange(startDate, endDate).filter((d) => !isWeeklyHoliday(d, settings)).length;
}

export const isLate = (l: Pick<AttendanceLog, "check_in">, settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS) =>
  minutesOfDay(l.check_in) > lateAfterMinutes(settings);

export const workedMs = (l: AttendanceLog, now = Date.now()) => {
  const baseMs = (l.worked_seconds ?? 0) * 1000;
  const start = Date.parse(l.session_start ?? l.check_in);
  const end = l.check_out ? Date.parse(l.check_out) : now;
  return baseMs + Math.max(0, end - start);
};

export type DayState = "working" | "done" | "absent" | "on_leave" | "holiday";

export const stateOf = (l?: AttendanceLog, opts?: { onLeave?: boolean; isHoliday?: boolean }): DayState => {
  if (l) return l.check_out ? "done" : "working";
  if (opts?.onLeave) return "on_leave";
  if (opts?.isHoliday) return "holiday";
  return "absent";
};

/** Totals for a set of days. Hours only count finished days, so an open day can't skew the average. */
export function summarise(logs: AttendanceLog[], settings: OfficePolicy = DEFAULT_OFFICE_SETTINGS) {
  const finished = logs.filter((l) => l.check_out);
  const totalMs = finished.reduce((n, l) => n + workedMs(l), 0);
  const avgMs = finished.length ? totalMs / finished.length : null;
  const targetMs = Number(settings.working_hours) * 3600_000;
  const fullDays = finished.filter((l) => workedMs(l) >= targetMs).length;
  return {
    days: logs.length,
    late: logs.filter((l) => isLate(l, settings)).length,
    totalMs,
    avgMs,
    fullDays,
  };
}
