alter table profiles add job_title text, add department text, add joined_on date;
alter table reviews add status text not null default 'published' check(status in('draft','published','acknowledged'));
alter table reviews alter status set default 'draft';
create table goals(id uuid primary key default gen_random_uuid(), employee_id uuid not null references profiles on delete cascade,
 title text not null check(char_length(title) between 3 and 200), due date not null,
 progress int not null default 0 check(progress between 0 and 100), created_at timestamptz not null default now());
create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade,
 message text not null, read boolean not null default false, created_at timestamptz not null default now());
create table audit_logs(id bigint generated always as identity primary key, actor uuid, action text not null,
 subject uuid not null, created_at timestamptz not null default now());
alter table goals enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;

revoke update on profiles, goals, notifications from anon, authenticated;
grant update(job_title,department,joined_on) on profiles to authenticated;
grant update(progress) on goals to authenticated;
grant update(read) on notifications to authenticated;
create policy p_edit on profiles for update using(manages(id)) with check(manages(id));
create policy g_read on goals for select using(employee_id=auth.uid() or manages(employee_id));
create policy g_add on goals for insert with check(manages(employee_id));
create policy g_edit on goals for update using(employee_id=auth.uid() or manages(employee_id));
create policy n_read on notifications for select using(user_id=auth.uid());
create policy n_edit on notifications for update using(user_id=auth.uid());
create policy a_read on audit_logs for select using(manages(subject));

drop policy r_read on reviews;
create policy r_read on reviews for select using(manages(employee_id) or (employee_id=auth.uid() and status<>'draft'));
drop policy r_add on reviews;
create policy r_add on reviews for insert with check(manager_id=auth.uid() and manages(employee_id) and status<>'acknowledged');
drop policy r_edit on reviews;
create policy r_edit on reviews for update using(manages(employee_id) and status<>'acknowledged')
 with check(manager_id=auth.uid() and manages(employee_id) and status<>'acknowledged');

create function acknowledge(review uuid) returns void language sql security definer set search_path=public as $$
update reviews set status='acknowledged' where id=review and employee_id=auth.uid() and status='published' $$;

create function track() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_table_name='reviews' then
  insert into audit_logs(actor,action,subject) values(auth.uid(),'Review '||to_char(new.month,'YYYY-MM')||' '||new.status,new.employee_id);
  if new.status='published' then insert into notifications(user_id,message) values(new.employee_id,'Your '||to_char(new.month,'Mon YYYY')||' review is ready');
  elsif new.status='acknowledged' then insert into notifications(user_id,message)
   select new.manager_id,full_name||' acknowledged the '||to_char(new.month,'Mon YYYY')||' review' from profiles where id=new.employee_id;
  end if;
 else
  insert into audit_logs(actor,action,subject) values(auth.uid(),'Goal "'||new.title||'" at '||new.progress||'%',new.employee_id);
  if tg_op='INSERT' then insert into notifications(user_id,message) values(new.employee_id,'New goal: '||new.title); end if;
 end if;
 return new;
end $$;
create trigger t_reviews after insert or update on reviews for each row execute function track();
create trigger t_goals after insert or update on goals for each row execute function track();
