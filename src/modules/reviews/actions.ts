"use server";
import { revalidatePath } from "next/cache";
import { failure, invalid, success, type ActionState } from "@/core/action-state";
import { requireRole } from "@/modules/auth/session";
import { getTeamMember } from "@/modules/employees/queries";
import { reviewSchema } from "./schemas";

export async function saveReview(_: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("manager");
  const parsed = reviewSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const v = parsed.data;

  if (!(await getTeamMember(db, v.employee_id))) return failure("Employee not found.", form);

  const month = `${v.month}-01`;
  const { data: existing } = await db.from("reviews").select("status").eq("employee_id", v.employee_id).eq("month", month).maybeSingle();
  if (existing?.status === "acknowledged") return failure("This review was acknowledged by the employee and is locked.", form);

  const { error } = await db.from("reviews").upsert(
    {
      employee_id: v.employee_id,
      manager_id: me.id,
      month,
      quality: v.quality,
      attendance: v.attendance,
      teamwork: v.teamwork,
      comment: v.comment,
      status: v.status,
    },
    { onConflict: "employee_id,month" },
  );
  if (error) return failure("Could not save the review. Try again.", form);

  revalidatePath("/manager", "layout");
  return success(v.status === "draft" ? "Draft saved." : "Review published. The employee has been notified.");
}

export async function acknowledgeReview(form: FormData): Promise<void> {
  const { db } = await requireRole("employee");
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid review.");
  const { error } = await db.rpc("acknowledge", { review: id });
  if (error) throw new Error("Could not acknowledge the review.");
  revalidatePath("/employee", "layout");
}
