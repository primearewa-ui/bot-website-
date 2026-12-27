const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Vary','Authorization');
  if (!['GET','PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({error:'Method not allowed.'});
  }
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !anon || !key) return res.status(503).json({error:'Supabase server configuration is incomplete.'});

  const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || '')?.[1];
  if (!token) return res.status(401).json({error:'Sign in required.'});
  const serviceHeaders = {apikey:key};
  if (key.startsWith('eyJ')) serviceHeaders.Authorization = `Bearer ${key}`;
  const upstream = (path, options) => fetch(new URL(path, url), {...options, signal:AbortSignal.timeout(8000)});

  try {
    const auth = await upstream('/auth/v1/user',{headers:{apikey:anon,Authorization:`Bearer ${token}`}});
    if ([400,401,403].includes(auth.status)) return res.status(401).json({error:'Your session has expired. Sign in again.'});
    if (!auth.ok) throw new Error('Authentication unavailable');
    const user = await auth.json();
    if (!uuid.test(user.id)) throw new Error('Invalid account ID');
    const profile = await upstream(`/rest/v1/profiles?id=eq.${user.id}&select=is_admin`,{headers:serviceHeaders});
    if (!profile.ok) throw new Error('Profile service unavailable');
    const [admin] = await profile.json();
    if (admin?.is_admin !== true) return res.status(403).json({error:'Administrator access required.'});

    if (req.method === 'GET') {
      const page = Number(req.query?.page ?? 1);
      if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({error:'Invalid member page.'});
      const pageSize = 50;
      const response = await upstream(`/auth/v1/admin/users?page=${page}&per_page=${pageSize}`,{headers:serviceHeaders});
      if (!response.ok) throw new Error('Could not load users');
      const {users} = await response.json();
      const ids = users.map((member) => member.id).filter((id) => uuid.test(id));
      let profiles = [];
      if (ids.length) {
        const result = await upstream(`/rest/v1/profiles?id=in.(${ids.join(',')})&select=id,is_admin,is_premium,premium_until,created_at`,{headers:serviceHeaders});
        if (!result.ok) throw new Error('Could not load member profiles');
        profiles = await result.json();
      }
      const byId = new Map(profiles.map((item) => [item.id, item]));
      return res.status(200).json({hasMore:users.length === pageSize,users:users.map((member) => ({
        id:member.id,email:member.email,created_at:member.created_at,last_sign_in_at:member.last_sign_in_at,profile:byId.get(member.id) || {}
      }))});
    }

    const { userId, isPremium, premiumUntil } = req.body || {};
    if (typeof userId !== 'string' || !uuid.test(userId) || typeof isPremium !== 'boolean') {
      return res.status(400).json({error:'A valid account ID and Plus access value are required.'});
    }
    const payload = {is_premium:isPremium};
    if (isPremium && premiumUntil !== undefined) {
      if (premiumUntil === null) payload.premium_until = null;
      else {
        const expires = typeof premiumUntil === 'string' ? Date.parse(premiumUntil) : NaN;
        if (!Number.isFinite(expires) || expires <= Date.now()) {
          return res.status(400).json({error:'Enter a future Plus expiry time or leave it empty.'});
        }
        payload.premium_until = new Date(expires).toISOString();
      }
    }
    if (!isPremium) payload.premium_until = null;
    const result = await upstream(`/rest/v1/profiles?id=eq.${userId}&select=id,is_premium,premium_until`,{
      method:'PATCH',headers:{...serviceHeaders,'Content-Type':'application/json',Prefer:'return=representation'},
      body:JSON.stringify(payload)
    });
    if (!result.ok) throw new Error('Could not update Plus access');
    const [updated] = await result.json();
    if (!updated) return res.status(404).json({error:'This account has no profile. Apply the marketplace migration, then try again.'});
    return res.status(200).json({success:true,profile:updated});
  } catch {
    return res.status(503).json({error:'The member service is temporarily unavailable. Try again.'});
  }
}
