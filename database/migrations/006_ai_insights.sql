-- Crystal People 006: AI Intelligence History & Cache.
-- Run after 001-005. Idempotent.

begin;

create table if not exists ai_insights (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('manager', 'employee')),
  capability text not null,
  subject_employee_id uuid references profiles(id) on delete set null,
  cache_key text not null,
  input_summary jsonb not null default '{}'::jsonb,
  output jsonb not null,
  model text not null,
  confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);

create index if not exists ai_insights_actor_created_idx on ai_insights (actor_id, created_at desc);
create index if not exists ai_insights_cache_idx on ai_insights (actor_id, cache_key, expires_at desc);

alter table ai_insights enable row level security;

drop policy if exists ai_insights_select on ai_insights;
create policy ai_insights_select on ai_insights for select
  using (actor_id = auth.uid() and active_user());

drop policy if exists ai_insights_insert on ai_insights;
create policy ai_insights_insert on ai_insights for insert
  with check (actor_id = auth.uid() and active_user());

drop policy if exists ai_insights_delete on ai_insights;
create policy ai_insights_delete on ai_insights for delete
  using (actor_id = auth.uid() and active_user());

revoke all on ai_insights from anon, authenticated;
grant select, insert, delete on ai_insights to authenticated;
grant all on ai_insights to service_role;

commit;
