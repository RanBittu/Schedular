begin;

-- Retire the former plaintext Gemini settings store. Account deletion stays
-- available through the RPC installed by the account preferences migration.
drop table if exists public.scheduler_gemini_settings;

commit;
