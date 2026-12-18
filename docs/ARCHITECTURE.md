# Architecture notes

**Request flow:** `proxy.ts` refreshes the Supabase cookie and redirects anonymous users → route layout calls `requireRole()` (server) → pages load data through a user-scoped client, so RLS is the final gate.

**Mutations:** server actions in `src/modules/*/actions.ts`. Each one: authorise (`requireRole`) → validate (zod) → verify the target belongs to the caller (RLS read) → write. Account operations use the admin client only after that check, then write an audit entry.

**Forms:** `ActionForm` + `TextField`/`SelectField`/... (`src/components/ui/form.tsx`) wire server actions to pending state, banner messages and per-field errors. Failed submits echo values back (never passwords).

**AI:** `modules/insights/service.ts` builds a compact fact sheet (computed trends, deltas, goal stats and a few recent comments), `gemini.ts` calls the REST API with a JSON response schema, and the result is validated again with zod before it reaches the browser.

**Adding another database provider:** implement the user and admin client factories under `src/core/db/<provider>/`, add the provider to `DATABASE_PROVIDER` in `core/config/env.ts` and to the two switches in `core/db/index.ts`. Query modules use the Supabase query builder today, so a non-Supabase provider would also need those modules ported.
