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
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:ee0f5470ac436bab72240bf87f27a4d556e864635940c1534b130a834b613a54 -->

The public homepage, bot directory, Font Studio, and browser utilities work without signing in. Admin sign-in is restricted to authorized administrators. Public bot bookmarks are stored in the visitor's browser and do not require a member account.

## Marketplace, directory, and Plus Toolkit

1. Confirm the original Supabase schema and the Phase 3 account migration are installed. Run `phase5-marketplace.sql` in Supabase SQL Editor. It adds the sponsored listing flag and creates missing profiles for existing accounts without changing their roles. The sponsored flag defaults to false.
2. Deploy the updated site to Vercel with the existing Supabase settings. The Plus Toolkit checks the signed-in member and their profile on every request using the public Supabase key and the member's access token. The member's own-profile read policy from Phase 3 must be present. Keep the service role key server-side.
3. Open `/admin.html` → **Users & Plus**. Use the member's website email to identify their account. Confirm the sale through your chosen payment method before selecting **Grant Plus**. Enter a date and time for fixed-term access, or leave the expiry blank to keep access active until revoked. For existing members, you can update the expiry or revoke access. Dates shown in the form are in the admin's local timezone.
4. For sponsored listings, open **Bots** in the admin panel. Add or edit the approved listing, check **Sponsored placement**, and set its status to **Active**. Sponsored active listings appear before organic results with a public label. Switch it to Draft to remove it from the live directory or turn off the sponsorship flag to keep it as an ordinary listing.

The Plus, sponsorship, and custom bot buttons open a draft message in the established BOT STUDIO Telegram contact. Agree on price, term, and any refund or cancellation terms with the customer before collecting payment. The site does not accept payment information or activate access automatically. No new environment variables are required.

<!-- /coderabbit-ai-generated:v1 -->

## Phase 3 — member accounts, mini phone, and admin controls

1. In Supabase SQL Editor, run **phase3-account-phone.sql** once. Do not rerun the original `supabase-schema.sql` just for this update.
2. In Vercel Project Settings → Environment Variables, confirm `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are present. Keep the service role/secret key server-side only; never put it in browser code or share it publicly.
3. Redeploy the project after uploading the files.
4. Use the public **Sign in** button to create a member account. If email confirmation is enabled, confirm the email before signing in.
5. Sign in to the existing admin account at `/admin.html`. The **Users & Plus** area lists up to 200 users per load, lets admins grant/revoke the Plus flag, and sends password-reset emails. The **Studio messages** area publishes in-app announcements shown in the mini phone's Alerts tab.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:8507c8f39ac39266b6fe97d6d933768b6b8d0177d7e00c1f21c0ea13b1667c9c -->

The mini phone is a responsive workspace. Its Tools and Bots shortcuts navigate to public site sections. Notifications require a signed-in account. Phase 3 introduced the admin-managed Plus flag; the marketplace update uses that flag and its optional expiry to guard access to the Plus Toolkit. Password recovery uses Supabase's secure email flow; admins cannot view or set a user's password.

<!-- /coderabbit-ai-generated:v1 -->

Admin API routes validate the signed-in user and verify `profiles.is_admin` server-side before listing accounts, changing Plus access, or publishing notifications. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.


## Phase 4 visual update
- Bot discovery is now the first major section after the hero and is highlighted in the main navigation.
- The Open Studio Phone control now lives in the hero action area, not beside the live visitor indicator.
- The mini-phone has a refined titanium-edge, dynamic-island-inspired flagship appearance.
- No database schema or environment variable changes are required for this visual update.
