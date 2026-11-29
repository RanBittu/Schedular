begin;

create table public.scheduler_feedback_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.scheduler_feedback_owners enable row level security;
revoke all on public.scheduler_feedback_owners from public, anon, authenticated;

create function public.scheduler_is_feedback_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.scheduler_feedback_owners where user_id = (select auth.uid()));
$$;
revoke all on function public.scheduler_is_feedback_owner() from public, anon, authenticated;
grant execute on function public.scheduler_is_feedback_owner() to authenticated;

create table public.scheduler_feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text check (char_length(name) between 1 and 100),
  email text check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  message text not null check (char_length(message) between 1 and 2000),
  implemented_at timestamptz
);
alter table public.scheduler_feedback enable row level security;
revoke all on public.scheduler_feedback from public, anon, authenticated;
grant select on public.scheduler_feedback to authenticated;

create policy scheduler_read_feedback_as_owner on public.scheduler_feedback
  for select to authenticated using ((select public.scheduler_is_feedback_owner()));

create function public.scheduler_submit_feedback(p_name text, p_email text, p_message text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(char_length(p_name), 0) > 100 or coalesce(char_length(p_email), 0) > 254
    or coalesce(char_length(p_message), 0) > 2000 or coalesce(p_message, '') !~ '[^[:space:]]' then
    raise exception 'Check the feedback field lengths.' using errcode = '22023';
  end if;
  insert into public.scheduler_feedback (name, email, message)
  values (nullif(btrim(p_name), ''), nullif(btrim(p_email), ''), btrim(p_message));
end;
$$;
revoke all on function public.scheduler_submit_feedback(text, text, text) from public, anon, authenticated;
grant execute on function public.scheduler_submit_feedback(text, text, text) to anon, authenticated;

create function public.scheduler_set_feedback_implemented(p_id bigint, p_implemented boolean)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  saved_at timestamptz;
begin
  if not public.scheduler_is_feedback_owner() then
    raise exception 'Feedback owner access is required.' using errcode = '42501';
  end if;
  if p_implemented is null then
    raise exception 'Choose a feedback status.' using errcode = '22023';
  end if;
  update public.scheduler_feedback
    set implemented_at = case when p_implemented then coalesce(implemented_at, now()) else null end
    where id = p_id returning implemented_at into saved_at;
  if not found then
    raise exception 'Feedback was not found.' using errcode = 'P0002';
  end if;
  return saved_at;
end;
$$;
revoke all on function public.scheduler_set_feedback_implemented(bigint, boolean) from public, anon, authenticated;
grant execute on function public.scheduler_set_feedback_implemented(bigint, boolean) to authenticated;

commit;
