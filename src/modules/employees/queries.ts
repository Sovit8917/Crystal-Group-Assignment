import "server-only";
import type { Db, Profile } from "@/core/db/types";

/** Employees visible to the signed-in manager (RLS limits this to their own direct reports). */
export async function listTeam(db: Db): Promise<Profile[]> {
  const { data, error } = await db.from("profiles").select("*").eq("role", "employee").order("full_name");
  if (error) throw new Error("Could not load your team.");
  return data as Profile[];
}

export async function getTeamMember(db: Db, id: string): Promise<Profile | null> {
  const { data, error } = await db.from("profiles").select("*").eq("id", id).eq("role", "employee").maybeSingle();
  if (error) throw new Error("Could not load the employee.");
  return (data as Profile | null) ?? null;
}
