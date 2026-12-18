-- Crystal People 005: Office Timings, Leave Management & Realtime.
-- Run after 001-004. Safe to run once (idempotent guards included).

begin;

-- 1. Office timings & leave policy per manager/team -------------------------
create table if not exists office_settings (
  manager_id uuid primary key references profiles(id) on delete cascade,
  start_time text not null default '10:00' check (start_time ~ '^\d{2}:\d{2}$'),
  working_hours numeric(4,2) not null default 8.00 check (working_hours > 0 and working_hours <= 24),
  grace_minutes int not null default 15 check (grace_minutes >= 0 and grace_minutes <= 180),
  weekly_holidays int[] not null default '{0,6}',
  annual_casual_leave int not null default 12 check (annual_casual_leave >= 0 and annual_casual_leave <= 60),
  annual_sick_leave int not null default 8 check (annual_sick_leave >= 0 and annual_sick_leave <= 60),
  annual_earned_leave int not null default 15 check (annual_earned_leave >= 0 and annual_earned_leave <= 60),
  updated_at timestamptz not null default now()
);

alter table office_settings enable row level security;

drop policy if exists os_read on office_settings;
create policy os_read on office_settings for select
  using (manager_id = auth.uid() or (active_user() and manager_id = my_manager()));

drop policy if exists os_insert on office_settings;
create policy os_insert on office_settings for insert
  with check (
    manager_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and role = 'manager' and is_active)
  );

drop policy if exists os_update on office_settings;
create policy os_update on office_settings for update
  using (
    manager_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and role = 'manager' and is_active)
  )
  with check (manager_id = auth.uid());

revoke all on office_settings from anon, authenticated;
grant select, insert, update on office_settings to authenticated;
grant all on office_settings to service_role;

-- 2. Leave requests -------------------------------------------------------
create table if not exists leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references profiles(id) on delete cascade,
  manager_id uuid not null references profiles(id) on delete cascade,
  leave_type text not null check (leave_type in ('casual', 'sick', 'earned', 'unpaid')),
  start_date date not null,
  end_date date not null,
  days_count numeric(4,1) not null check (days_count > 0),
  reason text not null check (char_length(reason) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewer_note text,
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists leave_employee_idx on leave_requests (employee_id, start_date desc);
create index if not exists leave_manager_idx on leave_requests (manager_id, status, start_date desc);

alter table leave_requests enable row level security;

drop policy if exists lr_read on leave_requests;
create policy lr_read on leave_requests for select
  using (manages(employee_id) or (employee_id = auth.uid() and active_user()));

drop policy if exists lr_insert on leave_requests;
create policy lr_insert on leave_requests for insert
  with check (
    employee_id = auth.uid()
    and active_user()
    and manager_id = my_manager()
    and status = 'pending'
  );

drop policy if exists lr_emp_cancel on leave_requests;
create policy lr_emp_cancel on leave_requests for update
  using (employee_id = auth.uid() and active_user() and status = 'pending')
  with check (employee_id = auth.uid() and status = 'cancelled');

drop policy if exists lr_mgr_review on leave_requests;
create policy lr_mgr_review on leave_requests for update
  using (manages(employee_id) and status = 'pending')
  with check (manages(employee_id) and status in ('approved', 'rejected'));

revoke all on leave_requests from anon, authenticated;
grant select, insert on leave_requests to authenticated;
grant update (status, reviewer_note, reviewed_by, reviewed_at) on leave_requests to authenticated;
grant all on leave_requests to service_role;

-- Guard leave_requests updates against tampering
create or replace function guard_leave_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt()->>'role', '') in ('authenticated', 'anon') then
    if new.employee_id is distinct from old.employee_id
       or new.manager_id is distinct from old.manager_id
       or new.leave_type is distinct from old.leave_type
       or new.start_date is distinct from old.start_date
       or new.end_date is distinct from old.end_date
       or new.days_count is distinct from old.days_count
       or new.reason is distinct from old.reason then
      raise exception 'Leave request details cannot be modified after submission.';
    end if;
    if new.status in ('approved', 'rejected') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists t_leave_guard on leave_requests;
create trigger t_leave_guard before update on leave_requests for each row execute function guard_leave_update();

-- 3. Notifications & Audit triggers ---------------------------------------
create or replace function track_leave() returns trigger language plpgsql security definer set search_path = public as $$
declare emp_name text;
begin
  select full_name into emp_name from profiles where id = new.employee_id;
  if tg_op = 'INSERT' then
    insert into audit_logs(actor, action, subject)
    values (auth.uid(), 'Leave requested (' || new.leave_type || ' ' || new.start_date || ' to ' || new.end_date || ')', new.employee_id);
    insert into notifications(user_id, message)
    values (new.manager_id, coalesce(emp_name, 'An employee') || ' requested ' || new.leave_type || ' leave (' || to_char(new.start_date, 'DD Mon') || ' – ' || to_char(new.end_date, 'DD Mon') || ')');
  elsif old.status is distinct from new.status then
    insert into audit_logs(actor, action, subject)
    values (auth.uid(), 'Leave ' || new.status || ' (' || new.leave_type || ' ' || new.start_date || ' to ' || new.end_date || ')', new.employee_id);
    if new.status in ('approved', 'rejected') then
      insert into notifications(user_id, message)
      values (new.employee_id, 'Your ' || new.leave_type || ' leave (' || to_char(new.start_date, 'DD Mon') || ' – ' || to_char(new.end_date, 'DD Mon') || ') was ' || new.status);
    elsif new.status = 'cancelled' then
      insert into notifications(user_id, message)
      values (new.manager_id, coalesce(emp_name, 'An employee') || ' cancelled their ' || new.leave_type || ' leave request');
    end if;
  end if;
  return new;
end $$;

drop trigger if exists t_leave_track on leave_requests;
create trigger t_leave_track after insert or update on leave_requests for each row execute function track_leave();

create or replace function track_office_settings() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  insert into audit_logs(actor, action, subject)
  values (auth.uid(), 'Updated office timings (' || new.start_time || ' IST, ' || new.working_hours || 'h, ' || new.grace_minutes || 'm grace)', new.manager_id);
  return new;
end $$;

drop trigger if exists t_office_settings_track on office_settings;
create trigger t_office_settings_track before insert or update on office_settings for each row execute function track_office_settings();

-- 4. Multi-session / resume check-in support ----------------------------
alter table attendance_logs
  add column if not exists session_start timestamptz,
  add column if not exists worked_seconds int not null default 0;

create or replace function check_in() returns attendance_logs
language plpgsql security definer set search_path = public as $$
declare row attendance_logs;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'employee' and is_active) then
    raise exception 'Only active employees can check in.';
  end if;

  select * into row from attendance_logs where employee_id = auth.uid() and work_date = work_day();

  if row.id is null then
    insert into attendance_logs (employee_id, work_date, session_start, worked_seconds)
    values (auth.uid(), work_day(), now(), 0)
    returning * into row;
  elsif row.check_out is not null then
    update attendance_logs
    set
      worked_seconds = worked_seconds + greatest(0, extract(epoch from (check_out - coalesce(session_start, check_in)))::int),
      session_start = now(),
      check_out = null
    where id = row.id
    returning * into row;
  end if;

  return row;
end $$;

-- 5. Supabase Realtime publication ----------------------------------------
do $$ begin
  alter publication supabase_realtime add table attendance_logs;
exception when duplicate_object or undefined_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table leave_requests;
exception when duplicate_object or undefined_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table office_settings;
exception when duplicate_object or undefined_object then null;
end $$;

commit;
