export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!supabaseUrl || !serviceRoleKey || !telegramToken) {
    return response.status(500).json({ error: "Missing Vercel environment variables" });
  }

  const authorization = request.headers.authorization || "";
  const accessToken = authorization.replace(/^Bearer\s+/i, "");
  if (!accessToken) return response.status(401).json({ error: "Authentication required" });

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: serviceRoleKey, Authorization: `Bearer ${accessToken}` }
  });
  if (!authResponse.ok) return response.status(401).json({ error: "Invalid session" });
  const user = await authResponse.json();

  const profileResponse = await fetch(
    `${supabaseUrl}/rest/v1/profiles?select=is_admin&id=eq.${encodeURIComponent(user.id)}`,
    { headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` } }
  );
  const profiles = await profileResponse.json();
  if (!profileResponse.ok || !profiles?.[0]?.is_admin) {
    return response.status(403).json({ error: "Administrator access required" });
  }

  const { message, parse_mode = "HTML" } = request.body || {};
  if (!message || typeof message !== "string" || message.length > 4096) {
    return response.status(400).json({ error: "Message is required and must be 4096 characters or less" });
  }

  const subscribersResponse = await fetch(
    `${supabaseUrl}/rest/v1/subscribers?select=telegram_chat_id&active=eq.true`,
    { headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` } }
  );
  if (!subscribersResponse.ok) return response.status(502).json({ error: "Could not load subscribers" });
  const subscribers = await subscribersResponse.json();

  let sent = 0;
  let failed = 0;
  for (const subscriber of subscribers) {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: subscriber.telegram_chat_id,
        text: message,
        parse_mode: ["HTML", "Markdown"].includes(parse_mode) ? parse_mode : "HTML"
      })
    });
    if (telegramResponse.ok) sent += 1;
    else failed += 1;
  }

  await fetch(`${supabaseUrl}/rest/v1/broadcasts`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify({ message, sent_count: sent, failed_count: failed, created_by: user.id })
  });

  return response.status(200).json({ sent, failed });
}
