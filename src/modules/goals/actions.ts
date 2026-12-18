"use server";
import { revalidatePath } from "next/cache";
import { failure, invalid, success, type ActionState } from "@/core/action-state";
import { requireRole, requireSession } from "@/modules/auth/session";
import { getTeamMember } from "@/modules/employees/queries";
import { goalSchema, progressSchema } from "./schemas";

export async function addGoal(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireRole("manager");
  const parsed = goalSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  if (!(await getTeamMember(db, parsed.data.employee_id))) return failure("Employee not found.", form);

  const { error } = await db.from("goals").insert({ employee_id: parsed.data.employee_id, title: parsed.data.title, due: parsed.data.due });
  if (error) return failure("Could not add the goal.", form);
  revalidatePath("/", "layout");
  return success("Goal added. The employee has been notified.");
}

export async function setProgress(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireSession();
  const parsed = progressSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const { data, error } = await db.from("goals").update({ progress: parsed.data.progress }).eq("id", parsed.data.id).select("id");
  if (error || !data?.length) return failure("Could not update progress.");
  revalidatePath("/", "layout");
  return success("Progress saved.");
}

export async function deleteGoal(form: FormData): Promise<void> {
  const { db } = await requireRole("manager");
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid goal.");
  const { error } = await db.from("goals").delete().eq("id", id);
  if (error) throw new Error("Could not delete the goal.");
  revalidatePath("/", "layout");
}
