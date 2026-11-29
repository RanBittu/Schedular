begin;

-- The workspace RPC writes the active student's avatar in the same revision
-- as the student profile. Keep the existing JSON field for older clients.
alter table public.profiles
  add column if not exists avatar_url text generated always as (data ->> 'avatar_path') stored;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists scheduler_read_own_avatar on storage.objects;
create policy scheduler_read_own_avatar on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists scheduler_upload_own_avatar on storage.objects;
create policy scheduler_upload_own_avatar on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name)) = array[(select auth.uid())::text]);

drop policy if exists scheduler_update_own_avatar on storage.objects;
create policy scheduler_update_own_avatar on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name)) = array[(select auth.uid())::text])
  with check (bucket_id = 'avatars' and (storage.foldername(name)) = array[(select auth.uid())::text]);

drop policy if exists scheduler_remove_own_avatar on storage.objects;
create policy scheduler_remove_own_avatar on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
