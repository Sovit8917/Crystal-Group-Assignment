create table profiles(
 id uuid primary key references auth.users on delete cascade,
 full_name text not null,
 role text not null default 'employee' check(role in('manager','employee')),
 manager_id uuid references profiles);
create table reviews(
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references profiles on delete cascade,
 manager_id uuid not null references profiles,
 month date not null check(extract(day from month)=1),
 quality int not null check(quality between 1 and 5),
 attendance int not null check(attendance between 1 and 5),
 teamwork int not null check(teamwork between 1 and 5),
 comment text not null check(char_length(comment) between 20 and 2000),
 created_at timestamptz not null default now(),
 unique(employee_id,month));

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1))); return new; end $$;
create trigger on_user_created after insert on auth.users for each row execute function new_user();

create function manages(emp uuid) returns boolean language sql stable security definer set search_path=public as $$
select exists(select 1 from profiles e join profiles m on m.id=e.manager_id where e.id=emp and m.id=auth.uid() and m.role='manager') $$;

alter table profiles enable row level security;
alter table reviews enable row level security;
create policy p_read on profiles for select using(id=auth.uid() or manages(id));
create policy r_read on reviews for select using(employee_id=auth.uid() or manages(employee_id));
create policy r_add on reviews for insert with check(manager_id=auth.uid() and manages(employee_id));
create policy r_edit on reviews for update using(manages(employee_id)) with check(manager_id=auth.uid() and manages(employee_id));
