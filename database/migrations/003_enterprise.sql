-- Crystal People 003: enterprise account management, hardening and history.
-- Safe to run once after 001 and 002 (fresh installs run all three in order).

begin;

-- 1. Profile fields -------------------------------------------------------
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'job_title') then
    alter table profiles rename column job_title to designation;
  end if;
end $$;

alter table profiles
  add column if not exists email text,
  add column if not exists is_active boolean not null default true,
  add column if not exists must_change_password boolean not null default false,
  add column if not exists created_by uuid references profiles(id) on delete set null,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;
create unique index if not exists profiles_email_key on profiles (lower(email));
create index if not exists profiles_manager_idx on profiles (manager_id);
create index if not exists reviews_employee_month_idx on reviews (employee_id, month);
create index if not exists goals_employee_idx on goals (employee_id);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create index if not exists audit_subject_idx on audit_logs (subject, id desc);

-- New auth users always start as plain employees with their email stored.
create or replace function new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

-- 2. Helper functions -----------------------------------------------------
create or replace function manages(emp uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles e join profiles m on m.id = e.manager_id
    where e.id = emp and m.id = auth.uid() and m.role = 'manager' and m.is_active
  ) $$;

create or replace function active_user() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_active from profiles where id = auth.uid()), false) $$;

create or replace function my_manager() returns uuid language sql stable security definer set search_path = public as $$
  select manager_id from profiles where id = auth.uid() and is_active $$;

-- 3. Protect role, ownership and account state ----------------------------
-- Signed-in users (anon/authenticated JWTs) can never change these columns.
-- Only the service role (server-side admin API) or the SQL editor can.
create or replace function guard_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt()->>'role', '') in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.manager_id is distinct from old.manager_id
       or new.email is distinct from old.email
       or new.is_active is distinct from old.is_active
       or new.must_change_password is distinct from old.must_change_password
       or new.created_by is distinct from old.created_by
       or new.full_name is distinct from old.full_name then
      raise exception 'Protected profile fields cannot be changed.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists t_profiles_guard on profiles;
create trigger t_profiles_guard before update on profiles for each row execute function guard_profile();

create or replace function guard_profile_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt()->>'role', '') in ('authenticated', 'anon') then
    raise exception 'Profiles are created by the system only.';
  end if;
  return new;
end $$;
drop trigger if exists t_profiles_guard_insert on profiles;
create trigger t_profiles_guard_insert before insert on profiles for each row execute function guard_profile_insert();

-- 4. Privileges: least privilege for browser-reachable roles ---------------
revoke all on all tables in schema public from anon;
revoke insert, delete on profiles, notifications, audit_logs from authenticated;
revoke update on profiles from authenticated;
grant update (designation, department, joined_on) on profiles to authenticated;
grant delete on goals to authenticated;

-- 5. Row Level Security ---------------------------------------------------
alter table profiles enable row level security;

drop policy if exists p_read on profiles;
create policy p_read on profiles for select
  using (id = auth.uid() or (active_user() and (manages(id) or id = my_manager())));

drop policy if exists r_read on reviews;
create policy r_read on reviews for select
  using (manages(employee_id) or (employee_id = auth.uid() and active_user() and status <> 'draft'));

drop policy if exists g_read on goals;
create policy g_read on goals for select
  using (manages(employee_id) or (employee_id = auth.uid() and active_user()));

drop policy if exists g_edit on goals;
create policy g_edit on goals for update
  using (manages(employee_id) or (employee_id = auth.uid() and active_user()));

drop policy if exists g_del on goals;
create policy g_del on goals for delete using (manages(employee_id));

drop policy if exists n_read on notifications;
create policy n_read on notifications for select using (user_id = auth.uid() and active_user());

drop policy if exists n_edit on notifications;
create policy n_edit on notifications for update using (user_id = auth.uid() and active_user());

create or replace function acknowledge(review uuid) returns void language sql security definer set search_path = public as $$
  update reviews set status = 'acknowledged'
  where id = review and employee_id = auth.uid() and status = 'published' and active_user() $$;

-- 6. Review history -------------------------------------------------------
create table if not exists review_revisions (
  id bigint generated always as identity primary key,
  review_id uuid not null references reviews(id) on delete cascade,
  employee_id uuid not null references profiles(id) on delete cascade,
  changed_by uuid,
  quality int not null,
  attendance int not null,
  teamwork int not null,
  comment text not null,
  status text not null,
  revised_at timestamptz not null default now()
);
create index if not exists revisions_review_idx on review_revisions (review_id, id desc);
alter table review_revisions enable row level security;
drop policy if exists rv_read on review_revisions;
create policy rv_read on review_revisions for select using (manages(employee_id));
revoke all on review_revisions from anon;
revoke insert, update, delete on review_revisions from authenticated;

create or replace function snapshot_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into review_revisions (review_id, employee_id, changed_by, quality, attendance, teamwork, comment, status)
  values (old.id, old.employee_id, auth.uid(), old.quality, old.attendance, old.teamwork, old.comment, old.status);
  return new;
end $$;
drop trigger if exists t_review_snapshot on reviews;
create trigger t_review_snapshot before update on reviews for each row
  when (old.quality is distinct from new.quality or old.attendance is distinct from new.attendance
        or old.teamwork is distinct from new.teamwork or old.comment is distinct from new.comment
        or old.status is distinct from new.status)
  execute function snapshot_review();

commit;
