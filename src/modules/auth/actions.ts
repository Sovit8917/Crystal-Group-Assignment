"use server";
import { redirect } from "next/navigation";
import { echo, failure, invalid, type ActionState } from "@/core/action-state";
import { getAdminDb, getDb } from "@/core/db";
import { changePasswordSchema, loginSchema } from "./schemas";
import { homeFor } from "./routes";
import { requireSession } from "./session";

const DEACTIVATED = "This account has been deactivated. Contact your manager.";

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);

  const db = await getDb();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return failure(/banned/i.test(error?.message ?? "") ? DEACTIVATED : "Invalid email or password.", form);
  }

  const { data: me } = await db.from("profiles").select("role, is_active").eq("id", data.user.id).maybeSingle();
  if (!me || !me.is_active) {
    await db.auth.signOut();
    return { error: DEACTIVATED, values: { email: echo(form).email ?? "" } };
  }
  redirect(homeFor(me.role));
}

export async function logout() {
  const db = await getDb();
  await db.auth.signOut();
  redirect("/login");
}

export async function changePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const { db, me } = await requireSession({ allowPasswordChange: true });
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error, form);

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) return failure(error.message || "Could not update your password.");

  const { error: flagError } = await getAdminDb().from("profiles").update({ must_change_password: false }).eq("id", me.id);
  if (flagError) return failure("Password changed, but the account could not be updated. Try again.");
  redirect(homeFor(me.role));
}
