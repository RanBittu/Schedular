begin;

-- The existing owner-only workspace RPC persists these account preferences
-- and their linked planner updates in the same revision.
alter table public.profiles
  add column use_case text generated always as (coalesce(data ->> 'use_case', 'study')) stored,
  add constraint profiles_use_case_check check (use_case in ('study', 'work', 'personal', 'custom'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy scheduler_read_own_avatar on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scheduler_upload_own_avatar on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name)) = array[(select auth.uid())::text]);

create policy scheduler_remove_own_avatar on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
