import { currentMonth, durationLabel, timeLabel, todayLocal } from "@/core/utils/format";
import type { AttendanceLog, Profile } from "@/core/db/types";
import { getOfficeSettings, logsForRange } from "@/modules/attendance/queries";
import { isLate, workedMs } from "@/modules/attendance/rules";
import { getApiSession } from "@/modules/auth/session";
import { toCsv } from "@/modules/reports/csv";

const HEADERS = [
  "Employee",
  "Email",
  "Department",
  "Designation",
  "Date (IST)",
  "Check In (IST)",
  "Check Out (IST)",
  "Effective Hours",
  "Status",
];

/**
 * GET /api/reports/attendance-csv?month=YYYY-MM&employee=<uuid>
 * RLS enforced: managers export their team (or one employee); employees export their own logs.
 */
export async function GET(req: Request) {
  const session = await getApiSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { db, me } = session;

  const url = new URL(req.url);
  const m = url.searchParams.get("month");
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : currentMonth();
  const target = url.searchParams.get("employee");
  if (target && !/^[0-9a-f-]{36}$/i.test(target)) {
    return new Response("Invalid employee.", { status: 400 });
  }

  const from = `${month}-01`;
  const [y, mo] = month.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const to = `${month}-${String(lastDay).padStart(2, "0")}`;

  const managerId = me.role === "manager" ? me.id : me.manager_id;
  const employeeFilter = me.role === "employee" ? me.id : target || undefined;

  const [logs, peopleRes, policy] = await Promise.all([
    logsForRange(db, from, to, employeeFilter),
    db.from("profiles").select("*"),
    getOfficeSettings(db, managerId),
  ]);

  if (peopleRes.error) return new Response("Could not create report.", { status: 500 });
  const people = peopleRes.data as Profile[];
  const byId = new Map(people.map((p) => [p.id, p]));

  if (me.role === "manager" && target && !byId.has(target)) {
    return new Response("Not found.", { status: 404 });
  }

  const rows = (logs as AttendanceLog[]).map((l) => {
    const p = byId.get(l.employee_id);
    const status = !l.check_out
      ? isLate(l, policy)
        ? "Working (Late)"
        : "Working"
      : isLate(l, policy)
        ? "Late"
        : "On time";
    return [
      p?.full_name ?? "Unknown",
      p?.email ?? "",
      p?.department ?? "",
      p?.designation ?? "",
      l.work_date,
      timeLabel(l.check_in),
      l.check_out ? timeLabel(l.check_out) : "Still working",
      l.check_out ? durationLabel(workedMs(l)) : "-",
      status,
    ];
  });

  const slug =
    me.role === "employee"
      ? `my-attendance-${month}`
      : target
        ? `attendance-${byId.get(target)?.full_name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "employee"}-${month}`
        : `team-attendance-${month}`;

  return new Response(toCsv(HEADERS, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-${todayLocal()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
