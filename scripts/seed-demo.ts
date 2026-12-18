/**
 * Optional demo data: 20 employees under the seeded Manager, with three months of
 * reviews and ten working days of check-ins, so every screen has something to show.
 *
 *   npm run seed          (creates the Manager first)
 *   npm run seed:demo
 *
 * Needs DEMO_EMPLOYEE_PASSWORD in .env.local (10+ chars, upper, lower, number).
 * Safe to run again: existing employees are skipped and reviews are upserted.
 * Do not run against a production project.
 */
import { createClient } from "@supabase/supabase-js";

const need = (n: string) => {
  const v = process.env[n]?.trim();
  if (!v) {
    console.error(`Missing ${n}. Set it in .env.local (see .env.example).`);
    process.exit(1);
  }
  return v;
};
const admin = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { autoRefreshToken: false, persistSession: false } });
const password = need("DEMO_EMPLOYEE_PASSWORD");

const PEOPLE: [string, string, string][] = [
  ["Aarav Mehta", "Developer", "Engineering"], ["Diya Sharma", "Designer", "Design"], ["Rohan Iyer", "Account Executive", "Sales"], ["Ananya Reddy", "Coordinator", "Operations"],
  ["Kabir Singh", "Analyst", "Finance"], ["Isha Nair", "Developer", "Engineering"], ["Vihaan Gupta", "Designer", "Design"], ["Meera Joshi", "Account Executive", "Sales"],
  ["Arjun Patel", "Coordinator", "Operations"], ["Saanvi Rao", "Analyst", "Finance"], ["Reyansh Kapoor", "Developer", "Engineering"], ["Tara Menon", "Designer", "Design"],
  ["Aditya Verma", "Account Executive", "Sales"], ["Kiara Das", "Coordinator", "Operations"], ["Dev Malhotra", "Analyst", "Finance"], ["Nisha Bhat", "Developer", "Engineering"],
  ["Yash Chopra", "Designer", "Design"], ["Riya Sen", "Account Executive", "Sales"], ["Karan Bose", "Coordinator", "Operations"], ["Pooja Hegde", "Analyst", "Finance"],
];
const COMMENTS = [
  "Delivered the main project ahead of schedule with very little rework. Keep writing down decisions as you did this month.",
  "A steady month. Work was accurate, but two handoffs slipped. Let's agree a short checklist before the next cycle.",
  "Worked well with the wider team and picked up extra work without being asked. Good example for others.",
  "Quality dipped on two deliverables that needed corrections. Let's pair on reviews early next month.",
];

let s = 12345;
const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
const pick = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));

async function main() {
  const mgr = await admin.from("profiles").select("id").eq("role", "manager").limit(1).maybeSingle();
  if (!mgr.data) {
    console.error("No Manager found. Run `npm run seed` first.");
    process.exit(1);
  }
  const managerId = mgr.data.id as string;
  const now = new Date();
  const istNow = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts(now);
  const istYear = Number(istNow.find((p) => p.type === "year")!.value);
  const istMonth = Number(istNow.find((p) => p.type === "month")!.value);
  const months = [3, 2, 1].map((back) => new Date(Date.UTC(istYear, istMonth - 1 - back, 1)).toISOString().slice(0, 10));
  const days: string[] = [];
  for (let d = 1; days.length < 10; d++) {
    const dt = new Date(now.getTime() - d * 86400000);
    const weekday = dt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
    if (weekday !== "Sun" && weekday !== "Sat") {
      const parts = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(dt);
      const g = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)!.value;
      days.push(`${g("year")}-${g("month")}-${g("day")}`);
    }
  }

  for (const [name, designation, department] of PEOPLE) {
    const email = `${name.toLowerCase().replace(" ", ".")}@crystal.example`;
    let id = (await admin.from("profiles").select("id").eq("email", email).maybeSingle()).data?.id as string | undefined;
    if (!id) {
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name }, app_metadata: { role: "employee", manager_id: managerId } });
      if (created.error || !created.data.user) {
        console.warn(`Skipped ${email}: ${created.error?.message}`);
        continue;
      }
      id = created.data.user.id;
      const up = await admin.from("profiles").update({ full_name: name, email, role: "employee", manager_id: managerId, created_by: managerId, designation, department, joined_on: "2025-01-15", is_active: true, must_change_password: false }).eq("id", id);
      if (up.error) throw up.error;
    }
    const reviews = months.map((month, i) => ({
      employee_id: id, manager_id: managerId, month, quality: pick(2, 5), attendance: pick(3, 5), teamwork: pick(2, 5),
      comment: COMMENTS[pick(0, COMMENTS.length - 1)]!, status: i === 2 ? "published" : "acknowledged",
    }));
    const r = await admin.from("reviews").upsert(reviews, { onConflict: "employee_id,month" });
    if (r.error) throw r.error;
    const logs = days.filter(() => rnd() > 0.08).map((work_date) => {
      const inAt = new Date(`${work_date}T${String(3 + pick(0, 1)).padStart(2, "0")}:${String(pick(10, 59)).padStart(2, "0")}:00Z`);
      return { employee_id: id, work_date, check_in: inAt.toISOString(), check_out: new Date(inAt.getTime() + (7 + rnd() * 2.5) * 3600000).toISOString() };
    });
    const a = await admin.from("attendance_logs").upsert(logs, { onConflict: "employee_id,work_date" });
    if (a.error) throw a.error;
    console.log(`Ready: ${name}`);
  }

  // Seed default office_settings and sample leave requests (if migration 005 is applied)
  await admin.from("office_settings").upsert(
    {
      manager_id: managerId,
      start_time: "10:00",
      working_hours: 8,
      grace_minutes: 15,
      weekly_holidays: [0, 6],
      annual_casual_leave: 12,
      annual_sick_leave: 8,
      annual_earned_leave: 15,
    },
    { onConflict: "manager_id" },
  );

  const existingLeaves = await admin.from("leave_requests").select("id", { count: "exact", head: true });
  if (!existingLeaves.error && (existingLeaves.count ?? 0) === 0) {
    const teamProfiles = await admin.from("profiles").select("id").eq("manager_id", managerId).eq("role", "employee").limit(4);
    const ids = (teamProfiles.data ?? []).map((p) => p.id as string);
    if (ids.length >= 3) {
      const todayIso = new Date(now.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
      const tomorrowIso = new Date(now.getTime() + (24 + 5.5) * 3600000).toISOString().slice(0, 10);
      const nextWeekIso = new Date(now.getTime() + (5 * 24 + 5.5) * 3600000).toISOString().slice(0, 10);
      await admin.from("leave_requests").insert([
        {
          employee_id: ids[0],
          manager_id: managerId,
          leave_type: "casual",
          start_date: todayIso,
          end_date: todayIso,
          days_count: 1,
          reason: "Personal family errand in the city.",
          status: "approved",
          reviewed_by: managerId,
          reviewed_at: now.toISOString(),
        },
        {
          employee_id: ids[1],
          manager_id: managerId,
          leave_type: "sick",
          start_date: tomorrowIso,
          end_date: tomorrowIso,
          days_count: 1,
          reason: "Dental appointment and recovery.",
          status: "pending",
        },
        {
          employee_id: ids[2],
          manager_id: managerId,
          leave_type: "earned",
          start_date: nextWeekIso,
          end_date: nextWeekIso,
          days_count: 1,
          reason: "Planned out-of-town trip.",
          status: "pending",
        },
      ]);
    }
  }

  console.log("Demo data ready. Employees sign in with the DEMO_EMPLOYEE_PASSWORD you set.");
}
main().catch((e) => {
  console.error("Demo seed failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
