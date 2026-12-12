begin;

-- Older clients could include personal API credentials in workspace settings.
-- Only the affected account rows are changed so revision-based sync can pick up the cleanup.
update public.profiles
set data = data #- '{settings,geminiApiKey}' #- '{settings,aiKeys}',
    revision = revision + 1
where jsonb_typeof(data -> 'settings') = 'object'
  and (data -> 'settings') ?| array['geminiApiKey', 'aiKeys'];

alter table public.profiles
  add constraint scheduler_profile_settings_no_api_keys
  check (jsonb_typeof(data -> 'settings') is distinct from 'object'
    or not ((data -> 'settings') ?| array['geminiApiKey', 'aiKeys']));

commit;
