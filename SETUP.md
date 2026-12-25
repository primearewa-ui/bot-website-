# Setup

## Supabase

1. Run `supabase-schema.sql` in the Supabase SQL editor.
2. Create an administrator account in Supabase Authentication.
3. Insert that user's UUID into `profiles` with `is_admin = true`:

```sql
insert into public.profiles (id, is_admin)
values ('AUTH_USER_UUID', true);
```

## Vercel environment variables

Set these in the Vercel project:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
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
