# Crystal People

Internal tool for a small team (built for 20 people): employees check in and out each day and see their monthly scores and feedback; the manager sees who is in, reviews each person monthly, and gets AI help writing fair feedback. Everything is stored in Supabase.

**Stack:** Next.js (App Router) · React · TypeScript · Supabase (Auth + Postgres + RLS) · Gemini. No separate backend: all server logic lives in Next.js server actions and route handlers.

> Typechecks cleanly (`npm run typecheck`). Run `npm run build` once in your own environment before deploying; the build downloads the Inter font from Google Fonts.

## Quick start

1. **Create a Supabase project.** In **Authentication → Providers → Email**, turn **off** public sign-ups.
2. **Run the migrations** in the SQL editor, in order:
   - `database/migrations/001_core.sql`
   - `database/migrations/002_platform.sql`
   - `database/migrations/003_enterprise.sql`
   - `database/migrations/004_attendance.sql` (check-in / check-out)
   - `database/migrations/005_attendance_leave.sql` (office timings, leave management, re-check-in & realtime)

   *Already running the previous version?* Run **005_attendance_leave.sql** in the Supabase SQL Editor. It is safe and idempotent on existing data.
3. **Configure the environment:** copy `.env.example` to `.env.local` and fill it in.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Project Settings → API.
   - `SUPABASE_SERVICE_ROLE_KEY`: the **secret / service-role** key. Server only; never prefix with `NEXT_PUBLIC_`.
   - `MANAGER_SEED_*`: the first Manager's email, name and a strong password (10+ characters with upper case, lower case and a number).
   - `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) for AI insights.
4. **Install and seed:**
   ```bash
   npm install
   npm run seed      # creates the first Manager; safe to run again
npm run seed:demo # optional: 20 sample employees with reviews and check-ins (not for production)
   npm run dev
   ```
5. Sign in at `http://localhost:3000/login` with the seeded Manager, then **Employees → Add employee**.

### Demo login accounts

After running `npm run seed` and `npm run seed:demo` (configured in `.env`), you can sign in with:

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Manager** | `manager@crystalpeople.com` | `Manager@1234` | Full team dashboard, attendance, office timings, leave approvals & reviews |
| **Employee** | `aarav.mehta@crystal.example` | `Crystal@1234` | Engineering · Developer |
| **Employee** | `diya.sharma@crystal.example` | `Crystal@1234` | Design · Designer |
| **Employee** | `rohan.iyer@crystal.example` | `Crystal@1234` | Sales · Account Executive |
| **Employee** | `ananya.reddy@crystal.example` | `Crystal@1234` | Operations · Coordinator |

> All 20 seeded demo employees use `<firstname>.<lastname>@crystal.example` with password `Crystal@1234`. Do not use these credentials in production.

**Deploying (Vercel or similar):** add the same variables to the host. Run the seed once from your machine against the production project. Never expose the service-role key to the browser.

### What the seed script does
- Verifies the migrations were applied.
- Creates the Manager through the Supabase Admin API, marks the email as confirmed, sets `app_metadata.role = manager` and fills in the profile.
- Is idempotent: if that Manager exists it only makes sure the profile is complete (it never overwrites a password); if a different Manager already exists it does nothing; it refuses to turn an existing Employee into a Manager.

## Features

| Area | What you get |
| --- | --- |
| Check in / out | Employees check in and out from their home screen with a live IST clock and running work-hours timer. Times come from the database clock, so they can't be back-dated. If someone clocks out by mistake, they can **Check in again** and resume their day with accumulated hours preserved. |
| Office timings | Managers configure office start time (9:00 AM, 10:00 AM, etc. in IST), working hours per day, grace period, weekly holidays, and annual leave quotas. |
| Attendance & Reports | Managers get a live attendance dashboard (Working, Checked out, Late, On leave, Absent) with employee/department filters, monthly attendance reports, and CSV export. |
| Leave management | Employees apply for Casual, Sick, Earned, or Unpaid leave with automatic working-day calculation and status tracking. Managers approve/reject with notes and view the Team Leave Calendar. |
| Real-time updates | Attendance logs, leave requests, and office timings sync live via Supabase Realtime. |
| Accounts | Managers create Employees (name, email, temporary password, department, designation). Role and manager link are set by the server, never from the form. Edit profiles, deactivate or reactivate (sign-in is blocked at Supabase Auth and in RLS), reset passwords. Temporary passwords force a change at first sign-in. |
| Access | Secure login and logout, role-based redirects, protected routes (proxy, server guards and RLS). Employees can only read their own published reviews, goals and notifications. |
| Reviews | Monthly review with Output Quality, Attendance and Teamwork (1–5) and a comment. Draft, published, acknowledged workflow. Acknowledged reviews are locked. Every overwritten version is kept in history. |
| Goals | Managers set goals; employees and managers update progress; overdue tracking. |
| Dashboards | Manager: KPIs, trend chart, review cycle, department comparison, score distribution, attention list, activity log. Employee: score, trend, latest review, goals. |
| Analytics | Team trend, rating areas, departments, distribution, top performers and those needing support. |
| AI (Gemini) | Employee insights, team insights (aggregated, no names sent), and a draft-review checker. Output is structured JSON, validated server-side. It advises only and never sets scores. |
| Notifications | Written by database triggers (review published, acknowledged, new goal) and by account events. |
| Reports | CSV export (own, one employee, or whole team; formula-injection safe) and a print-ready report page you save as PDF from the browser's print dialog. |

## Screens

- **Manager:** Home (team overview, who's in today, review cycle) · Directory · Reviews (monthly cycle) · Attendance (live dashboard, reports & CSV export, office timings) · Leave (approvals queue, history, team leave calendar).
- **Employee:** Home (check in/out, latest score, score history, feedback timeline) · Attendance (monthly log & stats) · Leave (balances, apply leave, request status) · My feedback · Profile.
- Goals and Analytics pages from the earlier version still exist at `/manager/goals`, `/manager/analytics` and `/employee/goals`, but are no longer in the menus. Delete those folders if you want them gone.

## Project structure

```
database/migrations/   SQL migrations (001 core, 002 platform, 003 enterprise)
scripts/               seed-manager.ts (idempotent first-Manager seed)
src/
  proxy.ts             session refresh + coarse route protection
  app/                 routes only: (auth) login, (app) manager + employee, (print) reports, api
  core/                config (env), db (provider switch + Supabase clients), shared helpers
  modules/             auth · attendance · employees · reviews · goals · notifications · analytics · insights · reports · audit
                       each owns its schemas (zod), queries, server actions and feature components
  components/          design system (ui), charts (server-rendered SVG), layout shell
```

**Database provider:** `src/core/db` is the only place that knows about Supabase. `DATABASE_PROVIDER` selects the provider (only `supabase` exists today); the rest of the code asks for `getDb()` (user-scoped, RLS applies) or `getAdminDb()` (privileged, used only after authorisation).

## Security model

- **RLS everywhere.** Managers can read and manage only employees whose `manager_id` is theirs; employees only their own non-draft reviews, goals and notifications. Inactive users lose access even if a JWT is still valid.
- **Protected columns.** A database trigger rejects any change to `role`, `manager_id`, `email`, `is_active`, `full_name`, `must_change_password` and `created_by` from browser-reachable roles. Profile inserts are blocked for them too. Only the server (service role) can change those, after checking the caller manages the target.
- **No Manager creation from the app.** Employees are always created with role `employee`. The only way to create a Manager is the seed script or the SQL editor.
- **Service-role key** is read only in server-only modules and the seed script.
- **Validation:** every action and route validates with zod; the database also has check constraints.
- Security headers are set in `next.config.ts`. Login errors are generic to avoid account enumeration.

## Known limits

- Password reset and deactivation do not revoke an already-issued access token; it expires within Supabase's JWT lifetime (default 1 hour). Deactivated users are blocked immediately by RLS and by the app's own check.
- Temporary passwords are shared by the Manager manually; there is no email delivery.
- The AI rate limiter is in memory per server instance. Use a shared store if you run many instances.
- Gemini's free tier may use submitted content to improve Google products. Use a paid tier for real staff data.
- No automated tests are included yet (RLS tests would be the first to add).
