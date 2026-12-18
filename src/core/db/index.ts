import "server-only";
import { dbEnv } from "@/core/config/env";
import { createAdminClient } from "./supabase/admin";
import { createUserClient } from "./supabase/server";
import type { Db } from "./types";

/** User-scoped database client (RLS enforced). The provider is selected by DATABASE_PROVIDER. */
export async function getDb(): Promise<Db> {
  switch (dbEnv().provider) {
    case "supabase":
      return createUserClient();
  }
}

/** Privileged client for account management. Authorise the caller first. */
export function getAdminDb(): Db {
  switch (dbEnv().provider) {
    case "supabase":
      return createAdminClient();
  }
}
