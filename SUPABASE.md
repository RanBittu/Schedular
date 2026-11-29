# Scheduler production setup

## Apply the database migration

Use the **SQL Editor** for the intended Supabase project. On a fresh database, run the complete files below in order, each in a separate query. On an existing database, start with its first unapplied migration. If the database has `daily_tasks` and `tests`, with no `profiles.id` or `profiles.email` columns, the base schema is installed and you can start at step 2. If all November 28 migrations are already installed, start at step 4.

1. [Base workspace schema](supabase/migrations/20261128000000_scheduler.sql) creates the workspace tables and RPCs and adds profile changes to the Realtime publication when available.
2. [Account security](supabase/migrations/20261128000100_account_security.sql) adds case-insensitive email uniqueness and owner-only RLS. It renames the schedule and score tables in place. The migration rolls back if profile emails are missing or conflict. It also restricts access to any legacy shared workspace backup and strips Gemini keys from its JSON payload.
3. [Account preferences](supabase/migrations/20261128000200_account_preferences.sql) installs the authenticated `delete_user_account()` RPC. It deletes only the calling account and cascades through its workspace and credentials. It also removes that account’s rows from a legacy backup that uses a UUID `user_id` column. Shared backups without that column remain an administrator responsibility.
4. [Browser-only Gemini](supabase/migrations/20261129000000_browser_only_gemini.sql) drops the temporary plaintext Gemini table created by step 3. Complete both steps before publishing the build. Existing keys cached in their original browser keep working. If the only copy was in Supabase, enter a replacement key in Settings. Rotate any Gemini key that was previously synced to Supabase because older database backups may still contain it.

5. [Workspace profiles and avatars](supabase/migrations/20261129000100_workspace_profiles.sql) adds the profile workspace mode and creates the private `avatars` bucket. Category lists and avatar references use the existing owner-scoped workspace RPC. Apply this migration before deploying the new avatar upload flow.

Use `supabase db push` for unapplied migrations if you manage migration history with the CLI. If you run SQL manually and also use the CLI, reconcile the migration history before running `db push`.

In **Table Editor**, verify that RLS is enabled for `profiles`, `student_profiles`, `planners`, `schedule_items`, `attendance`, `test_scores`, `todos`, and `focus_sessions`. Reads are scoped to the account. Planner writes go through the authenticated RPC so they all use the same revision lock. Direct profile inserts are limited to the caller’s `user_id`.

### Optional Edge Function

If you use cloud AI providers other than Gemini, run `supabase functions deploy schedule-ai` for the linked project. Keep JWT verification enabled and set `SCHEDULER_AI_ENCRYPTION_KEY` in Supabase Edge Function secrets to 32 random bytes encoded as base64. Use `SCHEDULER_CUSTOM_AI_ENDPOINTS` there if you have approved custom endpoints. Gemini saves its key in the browser and sends it only to Google. [Supabase Edge Function authentication](https://supabase.com/docs/guides/functions/auth)

## Configure sign-in

- In **Authentication → Sign In / Providers**, enable **Email** and allow new users to sign up. Turn **Confirm email** on to require verification. Turning it off gives newly registered users an immediate session. Configure **Custom SMTP** for confirmation delivery to students. Supabase’s default SMTP is limited to project team addresses. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
- In **Authentication → URL Configuration**, set **Site URL** to your canonical live site, such as `https://YOUR-SITE.netlify.app/`. Add that same exact URL, including the trailing slash, to **Redirect URLs**. Add `http://localhost:5173/` for local testing or use the actual Vite origin shown in your terminal. Add the exact custom-domain origin if users also sign in from there. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- To support confirmation on another browser or device, open **Authentication → Email Templates → Confirm signup** and use this link in the template. The default Supabase confirmation template also works with the initiating browser’s PKCE session. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

  ```html
  <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Verify your email</a>
  ```

- For Google login, enable **Google** in Supabase and enter the Google OAuth web client ID and secret there. In Google Cloud, add the Supabase callback URL shown by the Google provider configuration, usually `https://PROJECT-REF.supabase.co/auth/v1/callback`, as an **Authorized redirect URI**. Add your live site origin as an **Authorized JavaScript origin**. If your Google consent screen is in testing, add the people who will sign in as test users. [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## Deploy from GitHub to Netlify

The live Scheduler site builds from the `main` branch of `RanBittu/Schedular`. Netlify runs `npm run build` and publishes `dist/` using [netlify.toml](netlify.toml). Its production context sets the public Supabase project URL and browser publishable key, so a push to `main` builds with sign-in enabled. Update those two values in `netlify.toml` if the production project changes.

Hosted production builds stop if either value is missing. To deploy a copy with a different Supabase project, update the production values for that site. Keep service-role keys and other server credentials in Supabase secrets.

## Build locally and upload to Netlify manually

1. Set these values in `.env.local` beside `package.json`. Use the HTTPS URL and browser-safe anon or publishable key from the same Supabase project. Vite embeds them during the local build. [Vite environment variables](https://vite.dev/guide/env-and-mode)

   ```dotenv
   VITE_SUPABASE_URL=https://PROJECT-REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
   ```

2. Run `npm ci` if dependencies need to be installed, then `npm run build`. Confirm that `dist/` contains `index.html`, `_redirects`, and `_headers`. The redirect serves the SPA on nested routes. The response headers suppress referrer data, prevent framing, disable content-type sniffing, and limit executable scripts. If you update Tesseract, update the pinned CDN paths in `public/_headers` and retest OCR.
3. In Netlify, open your existing project and select **Deploys**. Drag the updated **`dist` folder** onto the manual deploy dropzone on that page. Wait for it to publish at the existing URL. Netlify's environment variable settings affect Netlify-hosted builds. For a manual upload, change the local values and rebuild whenever the Supabase configuration changes. [Netlify manual deploys](https://docs.netlify.com/deploy/create-deploys/#drag-and-drop)
4. At the live URL, use two disposable test accounts to check signup, sign-out, and workspace isolation. Verify delivery to an address outside your Supabase team when email confirmation is enabled, and test Google if configured.
5. Refresh a nested URL and check that the security headers are returned. Import a selectable-text timetable with an empty Gemini key, review the rows, and check that they sync. If you use Gemini, save a test key and confirm it survives reload in the same browser. Click the key field or press Alt+Enter to toggle its blur in Settings and PDF Import. Use a disposable account to verify deletion from Settings and confirm the other account’s data remains available.

The authenticated planner and pending edits are scoped to the account. Signing out clears that account’s pending local cache. An existing device-only planner can still be imported explicitly. Selectable-text PDFs parse within the browser. With a Gemini key saved, the preview offers **Improve Text with AI** and **Read Original with AI** so you can choose when to send the timetable to Google. Browser OCR may fetch its worker and language assets on first use.
