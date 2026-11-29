begin;

create table public.scheduler_gemini_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  api_key text not null check (length(api_key) <= 3000)
);

alter table public.scheduler_gemini_settings enable row level security;
revoke all on public.scheduler_gemini_settings from public, anon, authenticated;
grant select, insert, update on public.scheduler_gemini_settings to authenticated;
create policy own_gemini_settings on public.scheduler_gemini_settings
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.delete_user_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
begin
  if account is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Also purge account-owned copies in installations with a legacy backup table.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'scheduler_workspaces'
      and column_name = 'user_id' and udt_name = 'uuid'
  ) then
    execute 'delete from public.scheduler_workspaces where user_id = $1' using account;
  end if;

  -- Profiles, planner data, focus history and AI settings all cascade from this row.
  delete from auth.users where id = account;
end;
$$;

revoke all on function public.delete_user_account() from public, anon, authenticated;
grant execute on function public.delete_user_account() to authenticated;

commit;
