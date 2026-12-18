import "server-only";
import { createClient } from "@supabase/supabase-js";
import { dbEnv, serviceRoleKey } from "@/core/config/env";

/**
 * Privileged client that bypasses RLS. Use only after the caller has been
 * authorised on the server (for example, a Manager acting on their own team).
 */
export function createAdminClient() {
  return createClient(dbEnv().url, serviceRoleKey(), { auth: { autoRefreshToken: false, persistSession: false } });
}
