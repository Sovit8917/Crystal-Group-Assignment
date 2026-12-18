/**
 * Idempotent initial Manager seed.
 *
 *   npm run seed
 *
 * Reads MANAGER_SEED_* and Supabase variables from .env.local, creates the first
 * Manager through the Supabase Admin API and fills in the profile. Running it
 * again never creates duplicates or overwrites an existing password.
 */
import { createClient } from "@supabase/supabase-js";

function need(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    console.error(`Missing ${name}. Set it in .env.local (see .env.example).`);
    process.exit(1);
  }
  return v;
}

const url = need("NEXT_PUBLIC_SUPABASE_URL");
const serviceKey = need("SUPABASE_SERVICE_ROLE_KEY");
const email = need("MANAGER_SEED_EMAIL").toLowerCase();
const password = need("MANAGER_SEED_PASSWORD");
const fullName = need("MANAGER_SEED_NAME");
const department = process.env.MANAGER_SEED_DEPARTMENT?.trim() || "Management";
const designation = process.env.MANAGER_SEED_DESIGNATION?.trim() || "Manager";

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("MANAGER_SEED_EMAIL is not a valid email address.");
  process.exit(1);
}
if (password.length < 10 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
  console.error("MANAGER_SEED_PASSWORD must be 10-72 characters with upper case, lower case and a number.");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

async function findAuthUserId(target: string): Promise<string | null> {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function main() {
  // Make sure migrations ran before touching auth.
  const probe = await admin.from("profiles").select("id, designation, is_active").limit(1);
  if (probe.error) {
    console.error(`Database is not ready: ${probe.error.message}\nRun database/migrations/001, 002 and 003 first.`);
    process.exit(1);
  }

  const existing = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (existing.error) throw existing.error;

  let id = existing.data?.id as string | undefined;

  if (!id) {
    const anyManager = await admin.from("profiles").select("id, email").eq("role", "manager").limit(1);
    if (anyManager.error) throw anyManager.error;
    if (anyManager.data?.length) {
      console.log(`A Manager already exists (${anyManager.data[0]!.email}). Nothing to do.`);
      return;
    }

    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role: "manager" },
    });

    if (created.error) {
      if (!/already|registered|exists/i.test(created.error.message)) throw created.error;
      id = (await findAuthUserId(email)) ?? undefined; // auth user exists without a profile row
      if (!id) throw created.error;
    } else {
      id = created.data.user.id;
    }
    console.log(`Created Manager account for ${email}.`);
  } else if (existing.data?.role === "manager") {
    console.log(`Manager ${email} already exists. Making sure the profile is complete.`);
  } else {
    console.error(`${email} already exists as an Employee. Choose a different MANAGER_SEED_EMAIL.`);
    process.exit(1);
  }

  await admin.auth.admin.updateUserById(id, { app_metadata: { role: "manager" } });

  const { error } = await admin
    .from("profiles")
    .upsert(
      { id, full_name: fullName, email, role: "manager", manager_id: null, department, designation, is_active: true, must_change_password: false },
      { onConflict: "id" },
    );
  if (error) throw error;

  console.log("Seed complete. Sign in at /login with the configured email and password.");
}

main().catch((e) => {
  console.error("Seed failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
