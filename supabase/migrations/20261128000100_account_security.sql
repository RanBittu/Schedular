begin;

-- Keep all existing records and foreign keys while adopting the public table names.
alter table public.daily_tasks rename to schedule_items;
alter table public.tests rename to test_scores;

-- user_id is already the primary key. The generated id is the upsert target.
alter table public.profiles
  add column id uuid generated always as (user_id) stored unique,
  add column email text;

update public.profiles as profile
set email = lower(btrim(account.email))
from auth.users as account
where profile.user_id = account.id;

-- If legacy data contains a missing or duplicate email, stop and roll back.
alter table public.profiles
  alter column email set not null,
  add constraint profiles_email_key unique (email),
  add constraint profiles_email_normalized check (email <> '' and email = lower(btrim(email)));

create function public.scheduler_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select lower(btrim(email)) into new.email from auth.users where id = new.user_id;
  return new;
end $$;

create trigger scheduler_profile_email
before insert or update of email, user_id on public.profiles
for each row execute function public.scheduler_profile_email();

create function public.scheduler_auth_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where user_id = new.id;
  return new;
end $$;

create trigger scheduler_auth_email_changed
after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.scheduler_auth_email_changed();

revoke all on function public.scheduler_profile_email() from public, anon, authenticated;
revoke all on function public.scheduler_auth_email_changed() from public, anon, authenticated;

do $$
declare
  table_name text;
  existing_policy record;
begin
  foreach table_name in array array[
    'profiles', 'student_profiles', 'planners', 'schedule_items',
    'attendance', 'test_scores', 'todos', 'focus_sessions'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    for existing_policy in
      select policyname from pg_policies where schemaname = 'public' and tablename = table_name
    loop
      execute format('drop policy %I on public.%I', existing_policy.policyname, table_name);
    end loop;
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
    execute format('create policy own_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy own_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy own_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', table_name);
  end loop;
end $$;

-- Permit only the account-profile bootstrap via PostgREST. Planner mutations
-- continue through scheduler_apply so every change takes the revision lock.
grant insert (user_id) on public.profiles to authenticated;

-- Remove previously uploaded Gemini credentials and prevent future cloud storage.
delete from public.scheduler_ai_credentials where provider = 'gemini';
alter table public.scheduler_ai_credentials
  add constraint scheduler_ai_credentials_browser_gemini check (provider <> 'gemini');

-- Earlier versions optionally uploaded a shared backup. Keep its planner data
-- for administrator recovery and remove access through the client API.
do $$
begin
  if to_regclass('public.scheduler_workspaces') is not null then
    alter table public.scheduler_workspaces enable row level security;
    revoke all on public.scheduler_workspaces from public, anon, authenticated;
    if exists (select from information_schema.columns
      where table_schema = 'public' and table_name = 'scheduler_workspaces'
        and column_name = 'payload' and data_type = 'jsonb') then
      update public.scheduler_workspaces
      set payload = payload #- '{settings,geminiApiKey}' #- '{settings,aiKeys,gemini}';
    end if;
  end if;
end $$;

create or replace function public.scheduler_read() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'revision', coalesce(p.revision, 0),
    'profile', coalesce(p.data, '{}'::jsonb),
    'student_profiles', coalesce((select jsonb_object_agg(id, data) from public.student_profiles where user_id = auth.uid()), '{}'::jsonb),
    'planners', coalesce((select jsonb_object_agg(id, data) from public.planners where user_id = auth.uid()), '{}'::jsonb),
    'daily_tasks', coalesce((select jsonb_object_agg(id, data) from public.schedule_items where user_id = auth.uid()), '{}'::jsonb),
    'todos', coalesce((select jsonb_object_agg(id, data) from public.todos where user_id = auth.uid()), '{}'::jsonb),
    'attendance', coalesce((select jsonb_object_agg(id, data) from public.attendance where user_id = auth.uid()), '{}'::jsonb),
    'tests', coalesce((select jsonb_object_agg(id, data) from public.test_scores where user_id = auth.uid()), '{}'::jsonb),
    'focus_sessions', coalesce((select jsonb_object_agg(id, data) from public.focus_sessions where user_id = auth.uid()), '{}'::jsonb)
  )
  from (select auth.uid() as user_id) u left join public.profiles p on p.user_id = u.user_id;
$$;

create or replace function public.scheduler_apply(p_revision bigint, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target_table text;
  account uuid := auth.uid();
  current_revision bigint;
  table_name text;
  entry record;
begin
  if account is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' or pg_column_size(p_patch) > 8000000 then
    raise exception 'Invalid workspace update' using errcode = '22023';
  end if;
  insert into public.profiles (user_id) values (account) on conflict (id) do nothing;
  select revision into current_revision from public.profiles where user_id = account for update;
  if current_revision <> p_revision then
    return jsonb_build_object('conflict', true, 'workspace', public.scheduler_read());
  end if;

  foreach table_name in array array['student_profiles','planners','daily_tasks','todos','attendance','tests','focus_sessions']
  loop
    target_table := case table_name when 'daily_tasks' then 'schedule_items'
      when 'tests' then 'test_scores' else table_name end;
    for entry in select key, value from jsonb_each(coalesce(p_patch -> table_name, '{}'::jsonb))
    loop
      if entry.value = 'null'::jsonb then
        execute format('delete from public.%I where user_id = $1 and id = $2', target_table)
          using account, entry.key;
      else
        execute format('insert into public.%I (user_id, id, data) values ($1, $2, $3)
          on conflict (user_id, id) do update set data = excluded.data', target_table)
          using account, entry.key, entry.value;
      end if;
    end loop;
  end loop;

  update public.profiles
  set revision = revision + 1, data = data || coalesce(p_patch -> 'profile', '{}'::jsonb)
  where user_id = account;
  return jsonb_build_object('conflict', false, 'workspace', public.scheduler_read());
end $$;

commit;
