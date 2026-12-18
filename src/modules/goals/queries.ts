import "server-only";
import type { Db, Goal } from "@/core/db/types";

export async function goalsFor(db: Db, employeeId: string): Promise<Goal[]> {
  const { data, error } = await db.from("goals").select("*").eq("employee_id", employeeId).order("due");
  if (error) throw new Error("Could not load goals.");
  return data as Goal[];
}

export async function allGoals(db: Db): Promise<Goal[]> {
  const { data, error } = await db.from("goals").select("*").order("due");
  if (error) throw new Error("Could not load goals.");
  return data as Goal[];
}
