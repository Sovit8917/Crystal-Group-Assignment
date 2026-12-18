import { z } from "zod";

const dbSchema = z.object({
  provider: z.enum(["supabase"]),
  url: z.string().url(),
  publishableKey: z.string().min(1),
});

let cached: z.infer<typeof dbSchema> | undefined;

/** Database settings. The provider is chosen by DATABASE_PROVIDER (Supabase today). */
export function dbEnv() {
  if (cached) return cached;
  const parsed = dbSchema.safeParse({
    provider: process.env.DATABASE_PROVIDER || "supabase",
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      "Database is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).",
    );
  }
  cached = parsed.data;
  return cached;
}

export function serviceRoleKey() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for account management (see .env.example).");
  return key;
}

export function geminiEnv() {
  return {
    apiKey: process.env.GEMINI_API_KEY ?? "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  };
}
