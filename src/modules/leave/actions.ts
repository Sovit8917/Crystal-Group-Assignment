"use server";
import { revalidatePath } from "next/cache";
import { echo, failure, invalid, success, type ActionState } from "@/core/action-state";
import { todayLocal } from "@/core/utils/format";
import { getOfficeSettings } from "@/modules/attendance/queries";
import { countWorkingDays } from "@/modules/attendance/rules";
import { requireRole } from "@/modules/auth/session";
import { computeLeaveBalances, leavesForEmployee } from "./queries";
import { applyLeaveSchema, reviewLeaveSchema } from "./schemas";

export async function applyLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("employee");
  if (!me.manager_id) {
    return failure("You do not have an assigned manager yet. Contact your administrator.");
  }

  const raw = {
    leave_type: String(form.get("leave_type") ?? ""),
    start_date: String(form.get("start_date") ?? ""),
    end_date: String(form.get("end_date") ?? ""),
    reason: String(form.get("reason") ?? ""),
  };
  const values: Record<string, string> = { ...raw };

  const parsed = applyLeaveSchema.safeParse(raw);
  if (!parsed.success) {
    return invalid(parsed.error, form);
  }

  const { leave_type, start_date, end_date, reason } = parsed.data;
  const [policy, existing] = await Promise.all([
    getOfficeSettings(db, me.manager_id),
    leavesForEmployee(db, me.id),
  ]);

  const daysCount = countWorkingDays(start_date, end_date, policy);
  if (daysCount <= 0) {
    return {
      error: "Selected dates fall only on weekly holidays.",
      fieldErrors: { end_date: "Choose at least one working day." },
      values: echo(form),
    };
  }

  const overlap = existing.find(
    (l) => (l.status === "pending" || l.status === "approved") && l.start_date <= end_date && l.end_date >= start_date,
  );
  if (overlap) {
    return {
      error: `You already have a ${overlap.status} leave request overlapping ${overlap.start_date} to ${overlap.end_date}.`,
      fieldErrors: { start_date: "Overlaps with an existing request." },
      values: echo(form),
    };
  }

  const year = start_date.slice(0, 4) || todayLocal().slice(0, 4);
  const balances = computeLeaveBalances(existing, policy, year);
  const bal = balances.find((b) => b.type === leave_type);
  if (bal && bal.available !== null && daysCount > bal.available) {
    return {
      error: `Insufficient ${bal.label} balance (${bal.available} day${bal.available === 1 ? "" : "s"} available, requested ${daysCount}).`,
      fieldErrors: { leave_type: "Exceeds available balance." },
      values: echo(form),
    };
  }

  const { error } = await db.from("leave_requests").insert({
    employee_id: me.id,
    manager_id: me.manager_id,
    leave_type,
    start_date,
    end_date,
    days_count: daysCount,
    reason,
    status: "pending",
  });

  if (error) {
    return failure("Could not submit leave request. Check that migration 005 has been applied.", form);
  }

  revalidatePath("/employee", "layout");
  revalidatePath("/manager", "layout");
  return success(`Leave request submitted for ${daysCount} working day${daysCount === 1 ? "" : "s"}.`);
}

export async function cancelLeave(form: FormData): Promise<void> {
  const { db, me } = await requireRole("employee");
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;

  await db
    .from("leave_requests")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("employee_id", me.id)
    .eq("status", "pending");

  revalidatePath("/employee", "layout");
  revalidatePath("/manager", "layout");
}

export async function reviewLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireRole("manager");
  const raw = {
    id: String(form.get("id") ?? ""),
    decision: String(form.get("decision") ?? ""),
    reviewer_note: String(form.get("reviewer_note") ?? ""),
  };

  const parsed = reviewLeaveSchema.safeParse(raw);
  if (!parsed.success) {
    return failure("Invalid review submission.");
  }

  const { id, decision, reviewer_note } = parsed.data;
  const { data: existing } = await db.from("leave_requests").select("id, status").eq("id", id).maybeSingle();
  if (!existing) return failure("Leave request not found.");
  if (existing.status !== "pending") return failure("This leave request has already been processed.");

  const { error } = await db
    .from("leave_requests")
    .update({
      status: decision,
      reviewer_note: reviewer_note || null,
    })
    .eq("id", id)
    .eq("status", "pending");

  if (error) {
    return failure("Could not update leave request.");
  }

  revalidatePath("/manager", "layout");
  revalidatePath("/employee", "layout");
  return success(decision === "approved" ? "Leave request approved." : "Leave request rejected.");
}
