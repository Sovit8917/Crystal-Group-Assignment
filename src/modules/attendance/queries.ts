import "server-only";
import type { AttendanceLog, Db, OfficeSettings } from "@/core/db/types";
import { DEFAULT_OFFICE_SETTINGS, type OfficePolicy } from "./rules";

export async function getOfficeSettings(db: Db, managerId?: string | null): Promise<OfficePolicy> {
  try {
    let q = db.from("office_settings").select("*");
    if (managerId) q = q.eq("manager_id", managerId);
    const { data, error } = await q.limit(1).maybeSingle();
    if (error || !data) return DEFAULT_OFFICE_SETTINGS;
    const row = data as OfficeSettings;
    return {
      start_time: row.start_time,
      working_hours: Number(row.working_hours),
      grace_minutes: row.grace_minutes,
      weekly_holidays: Array.isArray(row.weekly_holidays) ? row.weekly_holidays : DEFAULT_OFFICE_SETTINGS.weekly_holidays,
      annual_casual_leave: row.annual_casual_leave,
      annual_sick_leave: row.annual_sick_leave,
      annual_earned_leave: row.annual_earned_leave,
    };
  } catch {
    return DEFAULT_OFFICE_SETTINGS;
  }
}

export async function logsForMonth(db: Db, employeeId: string, month: string): Promise<AttendanceLog[]> {
  const from = `${month}-01`;
  const [y, m] = month.split("-").map(Number) as [number, number];
  const to = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const { data, error } = await db
    .from("attendance_logs")
    .select("*")
    .eq("employee_id", employeeId)
    .gte("work_date", from)
    .lt("work_date", to)
    .order("work_date", { ascending: false });
  if (error) throw new Error("Could not load attendance. Check that migration 004 has been applied.");
  return data as AttendanceLog[];
}

export async function logsForRange(db: Db, from: string, to: string, employeeId?: string): Promise<AttendanceLog[]> {
  let q = db.from("attendance_logs").select("*").gte("work_date", from).lte("work_date", to).order("work_date", { ascending: false });
  if (employeeId) q = q.eq("employee_id", employeeId);
  const { data, error } = await q;
  if (error) throw new Error("Could not load attendance logs.");
  return data as AttendanceLog[];
}

export async function logsForDay(db: Db, date: string): Promise<AttendanceLog[]> {
  const { data, error } = await db.from("attendance_logs").select("*").eq("work_date", date);
  if (error) throw new Error("Could not load attendance. Check that migration 004 has been applied.");
  return data as AttendanceLog[];
}

export async function recentLogsForEmployee(db: Db, employeeId: string, limit = 14): Promise<AttendanceLog[]> {
  const { data, error } = await db
    .from("attendance_logs")
    .select("*")
    .eq("employee_id", employeeId)
    .order("work_date", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Could not load recent attendance.");
  return data as AttendanceLog[];
}
