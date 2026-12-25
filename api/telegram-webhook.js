export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && request.headers["x-telegram-bot-api-secret-token"] !== secret) {
    return response.status(401).json({ error: "Invalid webhook secret" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return response.status(500).json({ error: "Missing Supabase environment variables" });
  }

  const update = request.body || {};
  const message = update.message || update.edited_message;
  if (!message?.chat?.id) return response.status(200).json({ ok: true });

  const chatId = String(message.chat.id);
  const displayName = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ")
    || message.chat.title || message.from?.username || null;

  const subscriberResponse = await fetch(`${supabaseUrl}/rest/v1/subscribers?on_conflict=telegram_chat_id`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({ telegram_chat_id: chatId, display_name: displayName, active: true })
  });

  if (!subscriberResponse.ok) {
    return response.status(502).json({ error: "Could not save subscriber" });
  }
  return response.status(200).json({ ok: true });
}
