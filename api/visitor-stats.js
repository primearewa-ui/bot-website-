const jsonHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json"
};

function getCount(response) {
  const range = response.headers.get("content-range");
  const total = range?.split("/")[1];
  return total && total !== "*" ? Number(total) : 0;
}

async function countVisitors(supabaseUrl, serviceRoleKey, filter = "") {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/visitor_sessions?select=visitor_id${filter}`,
    {
      method: "HEAD",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: "count=exact",
        Range: "0-0"
      }
    }
  );
  if (!response.ok) throw new Error("Visitor statistics query failed");
  return getCount(response);
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", jsonHeaders["Cache-Control"]);

  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return response.status(503).json({ error: "Visitor statistics are not configured" });
  }

  try {
    if (request.method === "POST") {
      const visitorId = request.body?.visitorId;
      if (typeof visitorId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitorId)) {
        return response.status(400).json({ error: "A valid visitor ID is required" });
      }

      const upsertResponse = await fetch(
        `${supabaseUrl}/rest/v1/visitor_sessions?on_conflict=visitor_id`,
        {
          method: "POST",
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal"
          },
          body: JSON.stringify({ visitor_id: visitorId, last_seen: new Date().toISOString() })
        }
      );
      if (!upsertResponse.ok) {
        return response.status(502).json({ error: "Could not record visitor activity" });
      }
    }

    const onlineSince = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const [totalVisitors, onlineNow] = await Promise.all([
      countVisitors(supabaseUrl, serviceRoleKey),
      countVisitors(supabaseUrl, serviceRoleKey, `&last_seen=gte.${encodeURIComponent(onlineSince)}`)
    ]);

    return response.status(200).json({ totalVisitors, onlineNow });
  } catch {
    return response.status(502).json({ error: "Could not load visitor statistics" });
  }
}
