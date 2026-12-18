import type { Goal, Profile, Review } from "@/core/db/types";

export type Band = "good" | "normal" | "low";

/** Mean of the three ratings on the 1–5 scale. */
export const overall = (r: Pick<Review, "quality" | "attendance" | "teamwork">) => (r.quality + r.attendance + r.teamwork) / 3;
/** A 1–5 average expressed as a 0–100 score. */
export const toPct = (avg5: number) => Math.round(avg5 * 20);
export const average = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
export const visible = (rs: Review[]) => rs.filter((r) => r.status !== "draft");

export const band = (pct: number): Band => (pct >= 80 ? "good" : pct >= 60 ? "normal" : "low");
export const bandLabel = (b: Band) => (b === "good" ? "Strong" : b === "normal" ? "On track" : "Needs support");

export function scorePct(reviews: Review[]): number | null {
  const a = average(reviews.map(overall));
  return a === null ? null : toPct(a);
}

export type TrendPoint = { month: string; quality: number; attendance: number; teamwork: number; overall: number; count: number };

export function monthlyTrend(reviews: Review[], limit = 12): TrendPoint[] {
  const by = new Map<string, Review[]>();
  for (const r of visible(reviews)) {
    const k = r.month.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-limit)
    .map(([month, rs]) => ({
      month,
      quality: average(rs.map((r) => r.quality))!,
      attendance: average(rs.map((r) => r.attendance))!,
      teamwork: average(rs.map((r) => r.teamwork))!,
      overall: average(rs.map(overall))!,
      count: rs.length,
    }));
}

/** Change in overall score (percentage points) between the last two months of a trend. */
export function trendDelta(points: TrendPoint[]): number | null {
  if (points.length < 2) return null;
  return toPct(points.at(-1)!.overall) - toPct(points.at(-2)!.overall);
}

export function dimensionAverages(reviews: Review[]) {
  const rs = visible(reviews);
  if (!rs.length) return null;
  return {
    quality: average(rs.map((r) => r.quality))!,
    attendance: average(rs.map((r) => r.attendance))!,
    teamwork: average(rs.map((r) => r.teamwork))!,
  };
}

/** Latest non-draft review per employee. */
export function latestPerEmployee(reviews: Review[]): Map<string, Review> {
  const out = new Map<string, Review>();
  for (const r of visible(reviews)) {
    const cur = out.get(r.employee_id);
    if (!cur || r.month > cur.month) out.set(r.employee_id, r);
  }
  return out;
}

export function departmentStats(team: Profile[], reviews: Review[]) {
  const dept = new Map(team.map((t) => [t.id, t.department?.trim() || "Unassigned"]));
  const groups = new Map<string, { employees: Set<string>; scores: number[] }>();
  for (const t of team) {
    const d = dept.get(t.id)!;
    if (!groups.has(d)) groups.set(d, { employees: new Set(), scores: [] });
    groups.get(d)!.employees.add(t.id);
  }
  for (const r of visible(reviews)) {
    const g = groups.get(dept.get(r.employee_id) ?? "Unassigned");
    if (g) g.scores.push(overall(r));
  }
  return [...groups.entries()]
    .map(([department, g]) => ({ department, employees: g.employees.size, reviews: g.scores.length, avg: average(g.scores) }))
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
}

export function distribution(team: Profile[], reviews: Review[]) {
  const latest = latestPerEmployee(reviews);
  const counts = { good: 0, normal: 0, low: 0 };
  for (const t of team) {
    const r = latest.get(t.id);
    if (r) counts[band(toPct(overall(r)))]++;
  }
  return counts;
}

export type CycleState = "pending" | "draft" | "published" | "acknowledged";

export function cycleFor(team: Profile[], reviews: Review[], month: string) {
  const byEmp = new Map(reviews.filter((r) => r.month.startsWith(month)).map((r) => [r.employee_id, r]));
  const state = (id: string): CycleState => byEmp.get(id)?.status ?? "pending";
  const counts: Record<CycleState, number> = { pending: 0, draft: 0, published: 0, acknowledged: 0 };
  for (const t of team) counts[state(t.id)]++;
  return { state, counts, review: (id: string) => byEmp.get(id) };
}

export function goalStats(goals: Goal[], todayIso: string) {
  const done = goals.filter((g) => g.progress >= 100).length;
  const overdue = goals.filter((g) => g.progress < 100 && g.due < todayIso).length;
  return { total: goals.length, done, open: goals.length - done, overdue, avgProgress: goals.length ? Math.round(goals.reduce((n, g) => n + g.progress, 0) / goals.length) : null };
}
