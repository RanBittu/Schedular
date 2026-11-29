begin;

create table public.scheduler_import_requests (
  user_id uuid references auth.users(id) on delete set null,
  requested_at timestamptz not null
);
alter table public.scheduler_import_requests enable row level security;
revoke all on public.scheduler_import_requests from public, anon, authenticated;

create function public.scheduler_reserve_import(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  request_time timestamptz;
begin
  if p_user_id is null then
    return false;
  end if;

  perform pg_advisory_xact_lock(753840, 1);
  request_time := clock_timestamp();
  delete from public.scheduler_import_requests r where r.requested_at < request_time - interval '24 hours';

  if (select count(*) from public.scheduler_import_requests) >= 120
    or (select count(*) from public.scheduler_import_requests r
        where r.user_id = p_user_id and r.requested_at >= request_time - interval '1 hour') >= 12 then
    return false;
  end if;

  insert into public.scheduler_import_requests (user_id, requested_at) values (p_user_id, request_time);
  return true;
end;
$$;
revoke all on function public.scheduler_reserve_import(uuid) from public, anon, authenticated;
grant execute on function public.scheduler_reserve_import(uuid) to service_role;

create index scheduler_feedback_created_at on public.scheduler_feedback (created_at);

create or replace function public.scheduler_submit_feedback(p_name text, p_email text, p_message text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  submitted_at timestamptz;
begin
  if coalesce(char_length(p_name), 0) > 100 or coalesce(char_length(p_email), 0) > 254
    or coalesce(char_length(p_message), 0) > 2000 or coalesce(p_message, '') !~ '[^[:space:]]' then
    raise exception 'Check the feedback field lengths.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(753840, 2);
  submitted_at := clock_timestamp();
  if (select count(*) from public.scheduler_feedback where created_at >= submitted_at - interval '1 hour') >= 100 then
    raise exception 'Feedback submission limit reached. Try again later.' using errcode = 'PT429';
  end if;

  insert into public.scheduler_feedback (name, email, message, created_at)
  values (nullif(btrim(p_name), ''), nullif(btrim(p_email), ''), btrim(p_message), submitted_at);
end;
$$;

-- New and legacy avatar references resolve through authenticated Storage reads.
update storage.buckets set public = false where id = 'avatars';

commit;
