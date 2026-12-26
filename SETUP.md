# Setup

## Supabase

1. Run `supabase-schema.sql` in the Supabase SQL editor.
2. Create an administrator account in Supabase Authentication.
3. Insert that user's UUID into `profiles` with `is_admin = true`:

```sql
insert into public.profiles (id, is_admin)
values ('AUTH_USER_UUID', true);
```

For an already configured project, run `visitor-analytics.sql` (not the full schema again) in the Supabase SQL editor to enable visitor totals and the live online bubble.

The analytics table stores a random browser ID and timestamps, not names, emails, or IP addresses. Counts are approximate unique browsers, not verified people. Hosting providers may separately keep request logs under their own policies. The public site records activity through `/api/visitor-stats`; admin-only totals are read through the protected database function.

## Vercel environment variables

Set these in the Vercel project:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (use the Supabase server-side Secret key if your project uses the new `sb_secret_...` format; keep it only in Vercel)
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`

Never expose the service role key or Telegram bot token in browser code.

## Telegram broadcasts

Set your website as the bot webhook:

```text
https://api.telegram.org/bot<TOKEN>/setWebhook
```

Send the `url` and `secret_token` parameters to the Telegram Bot API:

```text
https://your-domain/api/telegram-webhook
secret_token=<TELEGRAM_WEBHOOK_SECRET>
```

Users who start or message the Telegram bot will be added as subscribers. The `/admin.html` page can then send broadcasts to them.

## Google Search Console

The existing Google verification meta tag is preserved in `index.html`. Verify the final live domain, submit `sitemap.xml`, and create a custom domain when available. Google indexing can take time and is not controlled by a verification tag.

## Visitor analytics note

The visitor API uses the server-side Supabase key only in the `apikey` header. For the newer `sb_secret_...` key format, it deliberately does not send that value as a Bearer JWT. Redeploy after changing Vercel environment variables. The existing `visitor-analytics.sql` must already have been run for the online visitor counter and admin visitor totals.


## BOT STUDIO public access
The public homepage, bot directory, Font Studio and browser-based utilities are available without signing in. Admin sign-in remains restricted to authorized administrators. BOT STUDIO Plus is presented as a coming-soon membership; no payments are collected until a payment provider and subscription checks are configured.

## Phase 3 — member accounts, mini phone, and admin controls

1. In Supabase SQL Editor, run **phase3-account-phone.sql** once. Do not rerun the original `supabase-schema.sql` just for this update.
2. In Vercel Project Settings → Environment Variables, confirm `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are present. Keep the service role/secret key server-side only; never put it in browser code or share it publicly.
3. Redeploy the project after uploading the files.
4. Use the public **Sign in** button to create a member account. If email confirmation is enabled, confirm the email before signing in.
5. Sign in to the existing admin account at `/admin.html`. The **Users & Plus** area lists up to 200 users per load, lets admins grant/revoke the Plus flag, and sends password-reset emails. The **Studio messages** area publishes in-app announcements shown in the mini phone's Alerts tab.

The mini phone is a responsive interactive preview/workspace shell. Its Tools and Bots shortcuts navigate to public site sections. Notifications require a signed-in account. Plus is currently an admin-managed entitlement flag only; no checkout, billing, PIN login, saved favourites, notes, or full activity audit system is enabled yet. Password recovery uses Supabase's secure email recovery flow; admins cannot view or set a user's password/PIN.

Admin API routes validate the signed-in user and verify `profiles.is_admin` server-side before listing accounts, changing Plus access, or publishing notifications. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.


## Phase 4 visual update
- Bot discovery is now the first major section after the hero and is highlighted in the main navigation.
- The Open Studio Phone control now lives in the hero action area, not beside the live visitor indicator.
- The mini-phone has a refined titanium-edge, dynamic-island-inspired flagship appearance.
- No database schema or environment variable changes are required for this visual update.
