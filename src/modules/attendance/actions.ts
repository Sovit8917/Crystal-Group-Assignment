"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failure, invalid, success, type ActionState } from "@/core/action-state";
import { requireRole } from "@/modules/auth/session";

async function stamp(fn: "check_in" | "check_out", ok: string): Promise<ActionState> {
  const { db } = await requireRole("employee");
  const { error } = await db.rpc(fn);
  if (error) {
    return failure(
      error.message.includes("Check in first")
        ? "You have already checked out today, or haven't checked in yet."
        : "Could not record that. Try again.",
    );
  }
  revalidatePath("/employee", "layout");
  revalidatePath("/manager", "layout");
  return success(ok);
}

export async function checkIn(): Promise<ActionState> {
  return stamp("check_in", "Checked in.");
}

export async function checkOut(): Promise<ActionState> {
  return stamp("check_out", "Checked out.");
}

const settingsSchema = z.object({
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format (e.g. 09:30 or 10:00)."),
  working_hours: z.coerce.number().min(1, "Must be at least 1 hour.").max(16, "Cannot exceed 16 hours."),
  grace_minutes: z.coerce.number().int().min(0, "Cannot be negative.").max(180, "Max 180 minutes."),
  annual_casual_leave: z.coerce.number().int().min(0).max(60),
  annual_sick_leave: z.coerce.number().int().min(0).max(60),
  annual_earned_leave: z.coerce.number().int().min(0).max(60),
});

export async function saveOfficeSettings(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("manager");
  const raw = {
    start_time: String(form.get("start_time") ?? ""),
    working_hours: form.get("working_hours"),
    grace_minutes: form.get("grace_minutes"),
    annual_casual_leave: form.get("annual_casual_leave") ?? 12,
    annual_sick_leave: form.get("annual_sick_leave") ?? 8,
    annual_earned_leave: form.get("annual_earned_leave") ?? 15,
  };
  const values: Record<string, string> = {
    start_time: raw.start_time,
    working_hours: String(raw.working_hours ?? ""),
    grace_minutes: String(raw.grace_minutes ?? ""),
    annual_casual_leave: String(raw.annual_casual_leave ?? ""),
    annual_sick_leave: String(raw.annual_sick_leave ?? ""),
    annual_earned_leave: String(raw.annual_earned_leave ?? ""),
  };

  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    return invalid(parsed.error, form);
  }

  const weekly_holidays = form
    .getAll("weekly_holidays")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

  if (weekly_holidays.length >= 7) {
    return failure("At least one day of the week must be a working day.", form);
  }

  const { error } = await db.from("office_settings").upsert(
    {
      manager_id: me.id,
      start_time: parsed.data.start_time,
      working_hours: parsed.data.working_hours,
      grace_minutes: parsed.data.grace_minutes,
      weekly_holidays,
      annual_casual_leave: parsed.data.annual_casual_leave,
      annual_sick_leave: parsed.data.annual_sick_leave,
      annual_earned_leave: parsed.data.annual_earned_leave,
    },
    { onConflict: "manager_id" },
  );

  if (error) {
    return failure("Could not save office timings. Check that migration 005 has been applied.", form);
  }

  revalidatePath("/manager", "layout");
  revalidatePath("/employee", "layout");
  return success("Office timings and leave policy updated.");
}
