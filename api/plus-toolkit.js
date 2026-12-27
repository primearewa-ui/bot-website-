const packs = [
  {
    title: 'Community pack',
    items: [
      {
        title: 'Welcome message',
        text: 'Welcome to [group name], [first name]!\n\nWe share [topic]. Start by reading the pinned rules, then introduce yourself with your name and one thing you want to learn.\n\nNeed help? Tag [moderator] or reply to this message.'
      },
      {
        title: 'Group rules',
        text: '1. Keep messages relevant to [topic].\n2. Be kind; challenge ideas without attacking people.\n3. Ask before promoting a product or sharing large files.\n4. Never share passwords, one-time codes, or someone else’s contact details.\n5. Report a problem to [moderator] with a message link.'
      },
      {
        title: 'Moderator handover',
        text: 'Group: [name]\nShift: [date and timezone]\nOpen reports: [message link + next action]\nRecent changes: [rules, bot settings, pins]\nUpcoming posts or events: [time + owner]\nEscalate unresolved issues to: [contact]'
      }
    ]
  },
  {
    title: 'Business pack',
    items: [
      {
        title: 'Order confirmation',
        text: 'Hi [customer], thanks for your order!\nOrder: [reference]\nItems: [item × quantity]\nTotal: [amount and currency]\nPickup or delivery: [details]\nExpected update: [date/time]\n\nReply here with your order reference if anything needs changing.'
      },
      {
        title: 'Customer support reply',
        text: 'Hi [name], I can help with [issue]. Could you send the order reference and a short description of what happened? Please leave out payment details.\n\nI’ll check [next action] and update you by [time and timezone].'
      },
      {
        title: 'Custom bot project brief',
        text: 'Project: [name]\nWho uses it: [customers, staff, community]\nCurrent process: [steps and pain point]\nWhat the bot should do: [top three tasks]\nExample conversation: [input → expected result]\nWhat success looks like: [measurable outcome]\nBudget and target date: [range and deadline]'
      }
    ]
  },
  {
    title: 'Launch pack',
    items: [
      {
        title: 'Bot launch checklist',
        text: '□ Add a clear description and profile picture.\n□ Test /start, /help, and the main workflow with a fresh account.\n□ Check invalid inputs and explain how users can get help.\n□ Write a short launch post and verify every shared link.\n□ Pick a place to track feedback, issues, and fixes.'
      },
      {
        title: 'Launch announcement',
        text: '[Bot name] is live! It helps you [main result] in [number] steps.\n\nOpen [Telegram link], tap Start, and try [first example].\n\nTell us what worked and what took too long: [feedback link or contact].'
      },
      {
        title: 'Feedback prompt',
        text: 'What were you trying to do?\nWhat did you expect to happen?\nWhat happened instead?\nWhich step or message was confusing?\nMay we contact you for follow-up? [yes/no]'
      }
    ]
  }
];

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed.' });
  }
  const token = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization || '')?.[1];
  if (!token) return response.status(401).json({ error: 'Sign in required.' });

  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return response.status(503).json({ error: 'Membership service unavailable.' });
  }
  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
  try {
    const auth = await fetch(new URL('/auth/v1/user', SUPABASE_URL), { headers, signal: AbortSignal.timeout(5000) });
    if ([400, 401, 403].includes(auth.status)) {
      return response.status(401).json({ error: 'Sign in again.' });
    }
    if (!auth.ok) throw new Error('Authentication unavailable');
    const { id } = await auth.json();
    if (typeof id !== 'string' || !id) throw new Error('Missing account');
    const url = new URL('/rest/v1/profiles', SUPABASE_URL);
    url.search = new URLSearchParams({ id: `eq.${id}`, select: 'is_premium,premium_until' });
    const profiles = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
    if (!profiles.ok) throw new Error('Membership unavailable');
    const [profile] = await profiles.json();
    const active = profile?.is_premium === true &&
      (profile.premium_until === null || Date.parse(profile.premium_until) > Date.now());
    if (!active) return response.status(403).json({ error: 'Plus access required.' });
    return response.status(200).json({ packs });
  } catch {
    return response.status(503).json({ error: 'Membership service unavailable.' });
  }
}
