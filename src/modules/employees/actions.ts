"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, invalid, success, type ActionState } from "@/core/action-state";
import { getAdminDb } from "@/core/db";
import { notify, recordAudit } from "@/modules/audit/log";
import { requireRole } from "@/modules/auth/session";
import { getTeamMember } from "./queries";
import { createEmployeeSchema, resetPasswordSchema, setActiveSchema, updateEmployeeSchema } from "./schemas";

/** Create an Employee. Role is always "employee" and is linked to the calling Manager; it is never taken from the form. */
export async function createEmployee(_: ActionState, form: FormData): Promise<ActionState> {
  const { me } = await requireRole("manager");
  const parsed = createEmployeeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const v = parsed.data;

  const admin = getAdminDb();
  const created = await admin.auth.admin.createUser({
    email: v.email,
    password: v.password,
    email_confirm: true,
    user_metadata: { full_name: v.fullName },
    app_metadata: { role: "employee", manager_id: me.id },
  });
  if (created.error || !created.data.user) {
    const msg = created.error?.message ?? "";
    return failure(/already|registered|exists/i.test(msg) ? "An account with this email already exists." : "Could not create the account. Try again.", form);
  }
  const id = created.data.user.id;

  const { error } = await admin
    .from("profiles")
    .update({
      full_name: v.fullName,
      email: v.email,
      role: "employee",
      manager_id: me.id,
      created_by: me.id,
      department: v.department,
      designation: v.designation,
      joined_on: v.joinedOn || null,
      is_active: true,
      must_change_password: true,
    })
    .eq("id", id);
  if (error) {
    await admin.auth.admin.deleteUser(id); // roll back so no half-created account remains
    return failure("Could not set up the employee profile. Nothing was created; try again.", form);
  }

  await recordAudit(me.id, id, "Account created");
  await notify(id, "Welcome to Crystal People. Please set a new password when you first sign in.");
  revalidatePath("/manager", "layout");
  redirect(`/manager/employees/${id}?created=1`);
}

export async function updateEmployee(_: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("manager");
  const parsed = updateEmployeeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const v = parsed.data;

  if (!(await getTeamMember(db, v.id))) return failure("Employee not found.");
  const { error } = await getAdminDb()
    .from("profiles")
    .update({ full_name: v.fullName, department: v.department, designation: v.designation, joined_on: v.joinedOn || null })
    .eq("id", v.id)
    .eq("manager_id", me.id)
    .eq("role", "employee");
  if (error) return failure("Could not save the profile.");

  await recordAudit(me.id, v.id, "Profile updated");
  revalidatePath("/manager", "layout");
  return success("Profile saved.");
}

export async function setEmployeeActive(_: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("manager");
  const parsed = setActiveSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return failure("Invalid request.");
  const { id } = parsed.data;
  const active = parsed.data.active === "true";

  if (!(await getTeamMember(db, id))) return failure("Employee not found.");
  const admin = getAdminDb();

  // Ban or unban the auth user so existing and new sign-ins are refused, then record it on the profile.
  const ban = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (ban.error) return failure("Could not change the sign-in status. Try again.");
  const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", id).eq("manager_id", me.id).eq("role", "employee");
  if (error) {
    await admin.auth.admin.updateUserById(id, { ban_duration: active ? "876000h" : "none" });
    return failure("Could not update the account. Try again.");
  }

  await recordAudit(me.id, id, active ? "Account reactivated" : "Account deactivated");
  revalidatePath("/manager", "layout");
  return success(active ? "Account reactivated." : "Account deactivated. The employee can no longer sign in.");
}

export async function resetEmployeePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireRole("manager");
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const { id, password } = parsed.data;

  if (!(await getTeamMember(db, id))) return failure("Employee not found.");
  const admin = getAdminDb();
  const res = await admin.auth.admin.updateUserById(id, { password });
  if (res.error) return failure("Could not reset the password. Try again.");
  const { error } = await admin.from("profiles").update({ must_change_password: true }).eq("id", id).eq("manager_id", me.id);
  if (error) return failure("Password was reset, but the forced change could not be set. Reset it again.");

  await recordAudit(me.id, id, "Password reset by manager");
  return success("Temporary password set. Share it securely; the employee must change it at next sign-in.");
}
