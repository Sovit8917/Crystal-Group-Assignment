import "server-only";
import type { AuditLog, Db, Goal, Profile, Review } from "@/core/db/types";
import { allGoals } from "@/modules/goals/queries";
import { listTeam } from "@/modules/employees/queries";
import { allReviews } from "@/modules/reviews/queries";

/** Everything a manager's dashboards need. RLS already limits rows to the manager's own team. */
export async function loadTeamData(db: Db): Promise<{ team: Profile[]; reviews: Review[]; goals: Goal[] }> {
  const [team, reviews, goals] = await Promise.all([listTeam(db), allReviews(db), allGoals(db)]);
  const ids = new Set(team.map((t) => t.id));
  return { team, reviews: reviews.filter((r) => ids.has(r.employee_id)), goals: goals.filter((g) => ids.has(g.employee_id)) };
}

export async function recentActivity(db: Db, limit = 8): Promise<AuditLog[]> {
  const { data, error } = await db.from("audit_logs").select("*").order("id", { ascending: false }).limit(limit);
  if (error) return [];
  return data as AuditLog[];
}

export async function activityFor(db: Db, employeeId: string, limit = 15): Promise<AuditLog[]> {
  const { data, error } = await db.from("audit_logs").select("*").eq("subject", employeeId).order("id", { ascending: false }).limit(limit);
  if (error) return [];
  return data as AuditLog[];
}
