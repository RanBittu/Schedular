begin;

create function public.scheduler_enforce_profile_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serialize additions for the account. scheduler_apply already locks this row.
  perform 1 from public.profiles where user_id = new.user_id for no key update;
  if (select count(*) from public.student_profiles where user_id = new.user_id) > 5 then
    raise exception 'You can have up to 5 profiles per account.' using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke all on function public.scheduler_enforce_profile_limit() from public, anon, authenticated;

-- Check the final count so one edit can replace a profile in a single transaction.
-- Updating an existing profile still works for accounts that already exceed the limit.
create constraint trigger scheduler_profile_limit
after insert on public.student_profiles
deferrable initially deferred
for each row execute function public.scheduler_enforce_profile_limit();

commit;
