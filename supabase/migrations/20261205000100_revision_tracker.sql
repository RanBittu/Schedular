begin;

create table public.revision_plans (
  user_id uuid not null,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ->> 'id' is not distinct from id),
  student_id text generated always as (data ->> 'studentId') stored not null,
  primary key (user_id, id),
  foreign key (user_id, student_id) references public.student_profiles(user_id, id)
    on delete cascade deferrable initially deferred
);
create index revision_plans_student_idx on public.revision_plans (user_id, student_id);

create table public.revision_items (
  user_id uuid not null,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ->> 'id' is not distinct from id),
  plan_id text generated always as (data ->> 'planId') stored not null,
  parent_id text generated always as (data ->> 'parentId') stored,
  primary key (user_id, id),
  unique (user_id, plan_id, id),
  foreign key (user_id, plan_id) references public.revision_plans(user_id, id)
    on delete cascade deferrable initially deferred,
  foreign key (user_id, plan_id, parent_id) references public.revision_items(user_id, plan_id, id)
    on delete cascade deferrable initially deferred
);

do $$
declare table_name text;
begin
  foreach table_name in array array['revision_plans', 'revision_items']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy own_rows on public.%I for select to authenticated using (user_id = (select auth.uid()))', table_name);
  end loop;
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
    'revision_plans', coalesce((select jsonb_object_agg(id, data) from public.revision_plans where user_id = auth.uid()), '{}'::jsonb),
    'revision_items', coalesce((select jsonb_object_agg(id, data) from public.revision_items where user_id = auth.uid()), '{}'::jsonb),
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

  foreach table_name in array array['student_profiles','planners','daily_tasks','todos','attendance','tests','focus_sessions','revision_plans','revision_items']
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
