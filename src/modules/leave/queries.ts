import "server-only";
import type { Db, LeaveRequest, LeaveStatus, LeaveType } from "@/core/db/types";
import type { OfficePolicy } from "@/modules/attendance/rules";
import { LEAVE_TYPE_META } from "./schemas";

export async function leavesForEmployee(db: Db, employeeId: string): Promise<LeaveRequest[]> {
  try {
    const { data, error } = await db
      .from("leave_requests")
      .select("*")
      .eq("employee_id", employeeId)
      .order("start_date", { ascending: false });
    if (error) return [];
    return data as LeaveRequest[];
  } catch {
    return [];
  }
}

export async function leavesForTeam(
  db: Db,
  opts?: { status?: LeaveStatus; employeeId?: string; from?: string; to?: string },
): Promise<LeaveRequest[]> {
  try {
    let q = db.from("leave_requests").select("*").order("created_at", { ascending: false });
    if (opts?.status) q = q.eq("status", opts.status);
    if (opts?.employeeId) q = q.eq("employee_id", opts.employeeId);
    if (opts?.from) q = q.gte("end_date", opts.from);
    if (opts?.to) q = q.lte("start_date", opts.to);
    const { data, error } = await q;
    if (error) return [];
    return data as LeaveRequest[];
  } catch {
    return [];
  }
}

export async function approvedLeavesOnDate(db: Db, date: string): Promise<LeaveRequest[]> {
  try {
    const { data, error } = await db
      .from("leave_requests")
      .select("*")
      .eq("status", "approved")
      .lte("start_date", date)
      .gte("end_date", date);
    if (error) return [];
    return data as LeaveRequest[];
  } catch {
    return [];
  }
}

export async function leavesInRange(db: Db, from: string, to: string, statuses: LeaveStatus[] = ["approved", "pending"]): Promise<LeaveRequest[]> {
  try {
    const { data, error } = await db
      .from("leave_requests")
      .select("*")
      .in("status", statuses)
      .lte("start_date", to)
      .gte("end_date", from)
      .order("start_date", { ascending: true });
    if (error) return [];
    return data as LeaveRequest[];
  } catch {
    return [];
  }
}

export type LeaveBalance = {
  type: LeaveType;
  label: string;
  short: string;
  quota: number | null;
  used: number;
  pending: number;
  available: number | null;
};

export function computeLeaveBalances(leaves: LeaveRequest[], policy: OfficePolicy, year: string): LeaveBalance[] {
  const yearLeaves = leaves.filter((l) => l.start_date.startsWith(year) || l.end_date.startsWith(year));
  const quotas: Record<LeaveType, number | null> = {
    casual: policy.annual_casual_leave,
    sick: policy.annual_sick_leave,
    earned: policy.annual_earned_leave,
    unpaid: null,
  };

  return (["casual", "sick", "earned", "unpaid"] as LeaveType[]).map((type) => {
    const used = yearLeaves
      .filter((l) => l.leave_type === type && l.status === "approved")
      .reduce((sum, l) => sum + Number(l.days_count), 0);
    const pending = yearLeaves
      .filter((l) => l.leave_type === type && l.status === "pending")
      .reduce((sum, l) => sum + Number(l.days_count), 0);
    const quota = quotas[type];
    const available = quota === null ? null : Math.max(0, quota - used - pending);
    return {
      type,
      label: LEAVE_TYPE_META[type].label,
      short: LEAVE_TYPE_META[type].short,
      quota,
      used,
      pending,
      available,
    };
  });
}
