-- Crystal People 004: daily check-in / check-out.
-- Run after 001-003. Safe to run once.
--
-- One row per employee per working day. Employees can never write to the table
-- directly: they call check_in() / check_out(), which stamp the time with the
-- database clock so a browser can't back-date an entry.
-- The working day is cut at midnight in Asia/Kolkata. Change the zone in
-- work_day() below (and APP_TZ in src/core/utils/format.ts) if you move offices.

begin;

create or replace function work_day() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date $$;

create table if not exists attendance_logs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references profiles(id) on delete cascade,
  work_date date not null,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date),
  check (check_out is null or check_out > check_in)
);
create index if not exists attendance_date_idx on attendance_logs (work_date, employee_id);

alter table attendance_logs enable row level security;

drop policy if exists att_read on attendance_logs;
create policy att_read on attendance_logs for select
  using (manages(employee_id) or (employee_id = auth.uid() and active_user()));

revoke all on attendance_logs from anon, authenticated;
grant select on attendance_logs to authenticated;
grant all on attendance_logs to service_role;

create or replace function check_in() returns attendance_logs
language plpgsql security definer set search_path = public as $$
declare row attendance_logs;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'employee' and is_active) then
    raise exception 'Only active employees can check in.';
  end if;
  insert into attendance_logs (employee_id, work_date) values (auth.uid(), work_day())
    on conflict (employee_id, work_date) do nothing;
  select * into row from attendance_logs where employee_id = auth.uid() and work_date = work_day();
  return row;
end $$;

create or replace function check_out() returns attendance_logs
language plpgsql security definer set search_path = public as $$
declare row attendance_logs;
begin
  update attendance_logs set check_out = now()
    where employee_id = auth.uid() and work_date = work_day() and check_out is null
    returning * into row;
  if row.id is null then
    raise exception 'Check in first, or you have already checked out today.';
  end if;
  return row;
end $$;

revoke all on function check_in(), check_out() from public, anon;
grant execute on function check_in(), check_out() to authenticated;

commit;
