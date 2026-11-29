begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  revision bigint not null default 0,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  student_name text generated always as (data ->> 'studentName') stored,
  grade text generated always as (data ->> 'grade') stored,
  target_exam text generated always as (data ->> 'targetExam') stored,
  school text generated always as (data ->> 'school') stored,
  theme text generated always as (data ->> 'theme') stored,
  planner_modes jsonb generated always as (data -> 'plannerModes') stored,
  ai_provider text generated always as (data #>> '{settings,ai,provider}') stored,
  ai_model text generated always as (data #>> '{settings,ai,model}') stored
);

create table public.student_profiles (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  primary key (user_id, id)
);

create table public.planners (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  student_id text generated always as (data ->> 'studentId') stored,
  title text generated always as (data ->> 'name') stored,
  term text generated always as (data ->> 'term') stored,
  status text generated always as (data ->> 'status') stored check (status in ('active','archived')),
  primary key (user_id, id)
);

create table public.daily_tasks (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  planner_id text generated always as (data ->> 'plannerId') stored,
  date text generated always as (data ->> 'date') stored,
  subject text generated always as (data ->> 'subject') stored,
  chapter text generated always as (data ->> 'topic') stored,
  status text generated always as (data ->> 'status') stored check (status in ('pending','completed','incomplete','holiday')),
  holiday boolean generated always as ((data ->> 'status') = 'holiday') stored,
  primary key (user_id, id),
  foreign key (user_id, planner_id) references public.planners(user_id, id) deferrable initially deferred
);

create table public.todos (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  title text generated always as (data ->> 'title') stored,
  subject text generated always as (data ->> 'subject') stored,
  priority text generated always as (data ->> 'priority') stored check (priority in ('High','Medium','Low')),
  due_date text generated always as (data ->> 'dueDate') stored,
  current_date_iso text generated always as (data ->> 'date') stored,
  rolled_over boolean generated always as ((data ->> 'date') > (data ->> 'dueDate')) stored,
  completed boolean generated always as ((data ->> 'completed')::boolean) stored,
  primary key (user_id, id)
);

create table public.attendance (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  planner_id text generated always as (data ->> 'plannerId') stored,
  date text generated always as (data ->> 'date') stored,
  status text generated always as (data ->> 'status') stored check (status in ('present','absent','holiday')),
  primary key (user_id, id),
  foreign key (user_id, planner_id) references public.planners(user_id, id) deferrable initially deferred
);

create table public.tests (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  planner_id text generated always as (data ->> 'plannerId') stored,
  date text generated always as (data ->> 'date') stored,
  subject text generated always as (data ->> 'subject') stored,
  title text generated always as (data ->> 'title') stored,
  scored_marks numeric generated always as ((data ->> 'marksObtained')::numeric) stored,
  total_marks numeric generated always as ((data ->> 'maxMarks')::numeric) stored,
  status text generated always as (data ->> 'status') stored check (status in ('pending','graded','not_conducted','missed','holiday')),
  primary key (user_id, id),
  foreign key (user_id, planner_id) references public.planners(user_id, id) deferrable initially deferred
);

create table public.focus_sessions (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  primary key (user_id, id)
);

create table public.scheduler_ai_credentials (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gemini','openai','anthropic','openrouter','custom')),
  endpoint text,
  iv text not null,
  ciphertext text not null,
  primary key (user_id, provider)
);
alter table public.scheduler_ai_credentials enable row level security;
revoke all on public.scheduler_ai_credentials from public, anon, authenticated;
grant select, insert, update, delete on public.scheduler_ai_credentials to service_role;

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','student_profiles','planners','daily_tasks','todos','attendance','tests','focus_sessions']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy own_rows on public.%I for select to authenticated using (user_id = (select auth.uid()))', table_name);
  end loop;
end $$;

create function public.scheduler_read() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'revision', coalesce(p.revision, 0),
    'profile', coalesce(p.data, '{}'::jsonb),
    'student_profiles', coalesce((select jsonb_object_agg(id, data) from public.student_profiles where user_id = auth.uid()), '{}'::jsonb),
    'planners', coalesce((select jsonb_object_agg(id, data) from public.planners where user_id = auth.uid()), '{}'::jsonb),
    'daily_tasks', coalesce((select jsonb_object_agg(id, data) from public.daily_tasks where user_id = auth.uid()), '{}'::jsonb),
    'todos', coalesce((select jsonb_object_agg(id, data) from public.todos where user_id = auth.uid()), '{}'::jsonb),
    'attendance', coalesce((select jsonb_object_agg(id, data) from public.attendance where user_id = auth.uid()), '{}'::jsonb),
    'tests', coalesce((select jsonb_object_agg(id, data) from public.tests where user_id = auth.uid()), '{}'::jsonb),
    'focus_sessions', coalesce((select jsonb_object_agg(id, data) from public.focus_sessions where user_id = auth.uid()), '{}'::jsonb)
  )
  from (select auth.uid() as user_id) u left join public.profiles p on p.user_id = u.user_id;
$$;

create function public.scheduler_apply(p_revision bigint, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  current_revision bigint;
  table_name text;
  entry record;
begin
  if account is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' or pg_column_size(p_patch) > 8000000 then
    raise exception 'Invalid workspace update' using errcode = '22023';
  end if;
  insert into public.profiles (user_id) values (account) on conflict do nothing;
  select revision into current_revision from public.profiles where user_id = account for update;
  if current_revision <> p_revision then
    return jsonb_build_object('conflict', true, 'workspace', public.scheduler_read());
  end if;

  foreach table_name in array array['student_profiles','planners','daily_tasks','todos','attendance','tests','focus_sessions']
  loop
    for entry in select key, value from jsonb_each(coalesce(p_patch -> table_name, '{}'::jsonb))
    loop
      if entry.value = 'null'::jsonb then
        execute format('delete from public.%I where user_id = $1 and id = $2', table_name)
          using account, entry.key;
      else
        execute format('insert into public.%I (user_id, id, data) values ($1, $2, $3)
          on conflict (user_id, id) do update set data = excluded.data', table_name)
          using account, entry.key, entry.value;
      end if;
    end loop;
  end loop;

  update public.profiles
  set revision = revision + 1, data = data || coalesce(p_patch -> 'profile', '{}'::jsonb)
  where user_id = account;
  return jsonb_build_object('conflict', false, 'workspace', public.scheduler_read());
end $$;

revoke all on function public.scheduler_read() from public, anon;
revoke all on function public.scheduler_apply(bigint, jsonb) from public, anon;
grant execute on function public.scheduler_read() to authenticated;
grant execute on function public.scheduler_apply(bigint, jsonb) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;

commit;
