import "server-only";
import type { Db, Review, ReviewRevision } from "@/core/db/types";

export async function reviewsFor(db: Db, employeeId: string): Promise<Review[]> {
  const { data, error } = await db.from("reviews").select("*").eq("employee_id", employeeId).order("month", { ascending: false });
  if (error) throw new Error("Could not load reviews.");
  return data as Review[];
}

/** All reviews the caller may see (RLS: a manager's team, or an employee's own published reviews). */
export async function allReviews(db: Db): Promise<Review[]> {
  const { data, error } = await db.from("reviews").select("*").order("month", { ascending: false });
  if (error) throw new Error("Could not load reviews.");
  return data as Review[];
}

export async function revisionsFor(db: Db, employeeId: string): Promise<ReviewRevision[]> {
  const { data, error } = await db.from("review_revisions").select("*, reviews(month)").eq("employee_id", employeeId).order("id", { ascending: false }).limit(30);
  if (error) throw new Error("Could not load review history.");
  return data as ReviewRevision[];
}
