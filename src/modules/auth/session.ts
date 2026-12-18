import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getDb } from "@/core/db";
import type { Db, Profile, Role } from "@/core/db/types";
import { homeFor } from "./routes";

type Loaded =
  | { state: "anonymous" }
  | { state: "inactive" }
  | { state: "ready"; db: Db; me: Profile };

const load = cache(async (): Promise<Loaded> => {
  const db = await getDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { state: "anonymous" };
  const { data, error } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Could not load your profile. Check that all database migrations have been applied.");
  if (!data) throw new Error("Your profile is not set up yet. Ask your manager for help.");
  const me = data as Profile;
  if (!me.is_active) return { state: "inactive" };
  return { state: "ready", db, me };
});

/** Redirects to login when signed out, and to the forced password change when required. */
export async function requireSession(opts: { allowPasswordChange?: boolean } = {}) {
  const s = await load();
  if (s.state === "anonymous") redirect("/login");
  if (s.state === "inactive") redirect("/auth/inactive");
  if (s.me.must_change_password && !opts.allowPasswordChange) redirect("/change-password");
  return s;
}

export async function requireRole(role: Role) {
  const s = await requireSession();
  if (s.me.role !== role) redirect(homeFor(s.me.role));
  return s;
}

/** For route handlers: returns null instead of redirecting. */
export async function getApiSession() {
  const s = await load();
  if (s.state !== "ready" || s.me.must_change_password) return null;
  return s;
}

/** For the login page: where should an already signed-in user go? */
export async function signedInHome() {
  const s = await load();
  return s.state === "ready" ? homeFor(s.me.role) : null;
}
