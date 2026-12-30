# Scheduler production setup

## Apply the database migration

Use the **SQL Editor** for the intended Supabase project. On a fresh database, run the complete files below in order, each in a separate query. On an existing database, start with its first unapplied migration. If the database has `daily_tasks` and `tests`, with no `profiles.id` or `profiles.email` columns, the base schema is installed and you can start at step 2. If all November 28 migrations are already installed, start at step 4.

1. [Base workspace schema](supabase/migrations/20261128000000_scheduler.sql) creates the workspace tables and RPCs and adds profile changes to the Realtime publication when available.
2. [Account security](supabase/migrations/20261128000100_account_security.sql) adds case-insensitive email uniqueness and owner-only RLS. It renames the schedule and score tables in place. The migration rolls back if profile emails are missing or conflict. It also restricts access to any legacy shared workspace backup and strips Gemini keys from its JSON payload.
3. [Account preferences](supabase/migrations/20261128000200_account_preferences.sql) installs the authenticated `delete_user_account()` RPC. It deletes only the calling account and cascades through its workspace and credentials. It also removes that account’s rows from a legacy backup that uses a UUID `user_id` column. Shared backups without that column remain an administrator responsibility.
4. [Retire the temporary credentials table](supabase/migrations/20261129000000_browser_only_gemini.sql) drops the temporary plaintext Gemini table created by step 3. Complete both steps before publishing the build.
5. [Workspace profiles and avatars](supabase/migrations/20261129000100_workspace_profiles.sql) adds the profile workspace mode and creates the private `avatars` bucket. Category lists and avatar references use the existing owner-scoped workspace RPC. Apply this migration before deploying the new avatar upload flow.
6. [Avatar uploads](supabase/migrations/20261129000200_avatar_uploads.sql) creates or configures the `avatars` bucket and installs the owner-folder policies for upload, upsert, read, and delete. It exposes the active avatar through `profiles.avatar_url`, derived from the existing workspace RPC data.
7. [Feedback inbox](supabase/migrations/20261129000300_feedback.sql) installs public form submission and owner-only reading and status changes.
8. [Abuse limits](supabase/migrations/20261129000400_abuse_limits.sql) caps public feedback at 100 submissions per rolling hour and shared Gemini use at 12 upstream requests per account per rolling hour and 120 requests sitewide per rolling day. It also ensures avatar storage is private.
9. [Workspace credential cleanup](supabase/migrations/20261204000000_remove_legacy_workspace_keys.sql) removes legacy credential fields from workspace settings and rejects new writes containing those fields.

10. [Profile limit](supabase/migrations/20261205000000_limit_profiles_per_account.sql) caps each account at five profiles.
11. [Revision Tracker](supabase/migrations/20261205000100_revision_tracker.sql) adds owner-scoped plans and checklist rows to the workspace RPC transaction.

Use `supabase db push` for unapplied migrations if you manage migration history with the CLI. If you run SQL manually and also use the CLI, reconcile the migration history before running `db push`. Apply pending migrations before publishing the build.

In **Table Editor**, verify that RLS is enabled for `profiles`, `student_profiles`, `planners`, `schedule_items`, `attendance`, `test_scores`, `todos`, `focus_sessions`, `revision_plans`, and `revision_items`. Reads are scoped to the account. Planner writes go through the authenticated RPC so they all use the same revision lock. Direct profile inserts are limited to the caller’s `user_id`.

## Scheduler.ai and OpenRouter

1. Create a restricted-budget key at [OpenRouter Keys](https://openrouter.ai/settings/keys). Keep it out of chat, browser settings, Netlify configuration and source control.
2. For the signed-out loopback demo, add these lines to the ignored root `.env`. Restart `npm run dev`, open `/login` on localhost and choose Demo Sign-In. Use only a trusted development machine. This proxy has no account or database quota.

   ```dotenv
   SCHEDULER_ENABLE_AI=true
   OPENROUTER_API_KEY=replace-with-your-secret
   OPENROUTER_TEXT_MODEL=openrouter/free
   OPENROUTER_VISION_MODEL=openrouter/free
   OPENROUTER_FALLBACK_MODELS=
   ```

3. Signed-in requests always use the Supabase project selected by the public URL and anon key. For a local stack, apply the migrations and run `supabase functions serve scheduler-ai --env-file .env` with JWT verification enabled. Use a registered local user. For an authorized hosted installation, add the same variables under Supabase Dashboard → Edge Functions → Secrets. The project must also have the `scheduler-ai` function installed and the abuse-limits migration applied. No browser rebuild is needed for secret changes.
4. The model settings are optional. Both default to `openrouter/free`. Only this router and explicit `:free` models are accepted. Paid entries are ignored. PDF imports request the free Cloudflare AI parser. For scanned pages, upload a PNG or JPEG if PDF text is missing. Available providers vary and may rate-limit requests. HTTP 402 indicates insufficient credits. Use a comma-separated list of up to two fallback model IDs that support both text and images. Optional `OPENROUTER_HTTP_REFERER` sets the attribution URL. The server selects models. Never prefix secrets with `VITE_`.
5. In Dashboard → AI Quick Add, preview “Review notes tomorrow”, then cancel or apply and undo. Check Morning Brief or Evening Wrap, Daily Planner → Plan from notes, Timetable Studio → Import with AI, and Study → Revision Tracker → New Revision Plan → Extract with AI.

The Edge Function reserves each upstream request through `scheduler_reserve_import` (12 per registered user per rolling hour, 120 sitewide per rolling day, shared with legacy imports). A retry without strict schema can consume a second reservation. Set `SCHEDULER_ENABLE_AI=false` to disable it. Missing configuration returns 503. OpenRouter receives the submitted text and category names or the entire selected file. Remove personal information first. Briefs use counts and dates and stay in memory per account, profile, mode, date and time of day.

## Retained schedule extraction backend

The `schedule-ai` Edge Function and loopback-only Vite proxy are disabled by default. To enable the hosted backend for an authorized integration, set `SCHEDULER_ENABLE_SCHEDULE_IMPORT=true` and `GEMINI_API_KEY` in Supabase Edge Function secrets. The hosted function requires a registered user’s token and enforces the quota in the abuse-limits migration. It sends the uploaded document to Google Gemini for extraction. For local backend testing, use the same two unprefixed variables in the project’s ignored `.env` file.

For older clients using the legacy syllabus endpoint, set `SCHEDULER_ENABLE_SYLLABUS_IMPORT=true` and `GEMINI_API_KEY` in the Edge Function environment. The syllabus mode uses the same authentication, size limits and shared quota. It has its own enable flag, so it can run while timetable extraction is disabled.

## Configure sign-in

- In **Authentication → Sign In / Providers**, enable **Email** and allow new users to sign up. Turn **Confirm email** on to require verification. Turning it off gives newly registered users an immediate session. Configure **Custom SMTP** for confirmation delivery to students. Supabase’s default SMTP is limited to project team addresses. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
- For Gmail SMTP, set the host to `smtp.gmail.com`, use port `465` for SSL, and enter the full Gmail address as the SMTP username. Set the SMTP password to a Google App Password generated for that Gmail account. Keep that value in Supabase SMTP settings. [Google SMTP settings](https://support.google.com/mail/answer/7104828)
- In **Authentication → URL Configuration**, set **Site URL** to your canonical live site, such as `https://YOUR-SITE.netlify.app/`. Add that same exact URL, including the trailing slash, to **Redirect URLs**. Add `http://localhost:5173/` for local testing or use the actual Vite origin shown in your terminal. Add the exact custom-domain origin if users also sign in from there. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- To support confirmation on another browser or device, open **Authentication → Email Templates → Confirm signup** and use this link in the template. The default Supabase confirmation template also works with the initiating browser’s PKCE session. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

  ```html
  <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Verify your email</a>
  ```

- For Google login, enable **Google** in Supabase and enter the Google OAuth web client ID and secret there. In Google Cloud, add the Supabase callback URL shown by the Google provider configuration, usually `https://PROJECT-REF.supabase.co/auth/v1/callback`, as an **Authorized redirect URI**. Add your live site origin as an **Authorized JavaScript origin**. If your Google consent screen is in testing, add the people who will sign in as test users. [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## Authorize the feedback owner

First create or select the intended owner in **Authentication → Users**. Use a confirmed email/password account for the dedicated sign-in form, or sign in through the regular app first if the account uses Google. Copy the intended account's **User UID**. In the Supabase SQL Editor, replace the example ID with that UID and run:

```sql
insert into public.scheduler_feedback_owners (user_id)
values ('00000000-0000-0000-0000-000000000000'::uuid)
on conflict (user_id) do nothing;
```

Open **Owner sign-in** in the home page footer or visit `/owner`. The inbox lists submissions and lets the owner mark them as implemented or reopen them.

## Avatar storage visibility

The `avatars` bucket is private. The app uploads to the signed-in user’s folder and downloads with the current session. Existing inline avatars and links from the same project and account still render. If Storage is unavailable, the compressed avatar is saved with the account profile. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

## Deploy from GitHub to Netlify

Connect the Netlify site to the `main` branch of `RanBittu/Schedular`. Netlify runs `npm run build` and publishes `dist/` using [netlify.toml](netlify.toml). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify with the **Builds** scope and **Production** deploy context. Netlify ships both values in the browser bundle. [Netlify environment variables](https://docs.netlify.com/build/environment-variables/overview/)

The Scheduler production build falls back to the public project pair in `netlify.toml` when the dashboard values are missing. A complete dashboard pair overrides the defaults. To switch projects, set both dashboard values together. The build injects only the two public values. Keep shared Gemini and service-role keys in Supabase secrets.

## Build locally and upload to Netlify manually

1. Set these values in `.env.local` beside `package.json`. Use the HTTPS URL and browser-safe anon or publishable key from the same Supabase project. Vite embeds them during the local build. [Vite environment variables](https://vite.dev/guide/env-and-mode)

   ```dotenv
   VITE_SUPABASE_URL=https://PROJECT-REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
   ```

2. Run `npm ci` if dependencies need to be installed, then `npm run build`. Confirm that `dist/` contains `index.html`, `_redirects`, and `_headers`. The redirect serves the SPA on nested routes. The response headers suppress referrer data, prevent framing, disable content-type sniffing, and limit executable scripts.
3. In Netlify, open your existing project and select **Deploys**. Drag the updated **`dist` folder** onto the manual deploy dropzone on that page. Wait for it to publish at the existing URL. Netlify's environment variable settings affect Netlify-hosted builds. For a manual upload, change the local values and rebuild whenever the Supabase configuration changes. [Netlify manual deploys](https://docs.netlify.com/deploy/create-deploys/#drag-and-drop)
4. At the live URL, use two disposable test accounts to check signup, sign-out, and workspace isolation. Verify delivery to an address outside your Supabase team when email confirmation is enabled, and test Google if configured.
5. Refresh a nested URL and check that the security headers are returned. Add a planner session and check that it syncs. Use a disposable account to verify deletion from Settings and confirm the other account’s data remains available.

The authenticated planner and pending edits are scoped to the account. Signing out clears that account’s pending local cache. An existing device-only planner can still be imported explicitly. Apply the [profile limit migration](supabase/migrations/20261205000000_limit_profiles_per_account.sql) to enforce the five-profile limit on cloud writes. Existing profiles are retained. Local imports require room for the profiles being added.
