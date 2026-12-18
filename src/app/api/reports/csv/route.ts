import { todayLocal } from "@/core/utils/format";
import { getApiSession } from "@/modules/auth/session";
import { overall, toPct } from "@/modules/analytics/compute";
import { toCsv } from "@/modules/reports/csv";
import type { Profile, Review } from "@/core/db/types";

const HEADERS = ["Employee", "Email", "Department", "Designation", "Month", "Status", "Output quality", "Attendance", "Teamwork", "Overall score %", "Comment"];

/**
 * GET /api/reports/csv                → employee: own reviews · manager: whole team
 * GET /api/reports/csv?employee=<id>  → manager: one team member
 * Access is enforced by RLS, so a caller can never export rows they cannot read.
 */
export async function GET(req: Request) {
  const session = await getApiSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { db, me } = session;

  const target = new URL(req.url).searchParams.get("employee");
  if (target && !/^[0-9a-f-]{36}$/i.test(target)) return new Response("Invalid employee.", { status: 400 });

  let q = db.from("reviews").select("*").order("month", { ascending: false });
  if (me.role === "employee") q = q.eq("employee_id", me.id);
  else if (target) q = q.eq("employee_id", target);

  const [reviews, people] = await Promise.all([q, db.from("profiles").select("*")]);
  if (reviews.error || people.error) return new Response("Could not create the report.", { status: 500 });
  if (me.role === "manager" && target && !(people.data as Profile[]).some((p) => p.id === target)) return new Response("Not found.", { status: 404 });

  const byId = new Map((people.data as Profile[]).map((p) => [p.id, p]));
  const rows = (reviews.data as Review[]).map((r) => {
    const p = byId.get(r.employee_id);
    return [p?.full_name, p?.email, p?.department, p?.designation, r.month.slice(0, 7), r.status, r.quality, r.attendance, r.teamwork, toPct(overall(r)), r.comment];
  });

  const name = me.role === "employee" ? "my-performance" : target ? `performance-${byId.get(target)?.full_name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "employee"}` : "team-performance";
  return new Response(toCsv(HEADERS, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${todayLocal()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
