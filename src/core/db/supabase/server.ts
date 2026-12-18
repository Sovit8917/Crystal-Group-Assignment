import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { dbEnv } from "@/core/config/env";

/** Client that acts as the signed-in user. Row Level Security applies. */
export async function createUserClient() {
  const jar = await cookies();
  const env = dbEnv();
  return createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach((c) => jar.set(c.name, c.value, c.options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
