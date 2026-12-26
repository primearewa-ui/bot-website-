export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const url=process.env.SUPABASE_URL, anon=process.env.SUPABASE_ANON_KEY, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!anon||!key)return res.status(500).json({error:'Supabase server configuration is incomplete.'});
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!token)return res.status(401).json({error:'Sign in required.'});
  const auth=await fetch(`${url}/auth/v1/user`,{headers:{apikey:anon,Authorization:`Bearer ${token}`}});
  if(!auth.ok)return res.status(401).json({error:'Your session has expired. Sign in again.'});
  const user=await auth.json();
  const profile=await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=is_admin`,{headers:{apikey:key}});
  const rows=await profile.json(); if(!rows?.[0]?.is_admin)return res.status(403).json({error:'Administrator access required.'});
  if(req.method==='GET'){
    const r=await fetch(`${url}/auth/v1/admin/users?page=1&per_page=200`,{headers:{apikey:key}}); const data=await r.json();
    if(!r.ok)return res.status(r.status).json({error:data.msg||data.message||'Could not load users.'});
    const users=data.users||[]; const ids=users.map(x=>x.id);
    const p=ids.length?await fetch(`${url}/rest/v1/profiles?id=in.(${ids.join(',')})&select=id,is_admin,is_premium,premium_until,created_at`,{headers:{apikey:key}}):null;
    const profiles=p?await p.json():[]; const byId=Object.fromEntries(profiles.map(x=>[x.id,x]));
    return res.status(200).json({users:users.map(x=>({id:x.id,email:x.email,created_at:x.created_at,last_sign_in_at:x.last_sign_in_at,profile:byId[x.id]||{}}))});
  }
  if(req.method==='PATCH'){
    const {userId,isPremium}=req.body||{}; if(!userId||typeof isPremium!=='boolean')return res.status(400).json({error:'userId and isPremium are required.'});
    const r=await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,{method:'PATCH',headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({is_premium:isPremium})});
    const data=await r.json(); if(!r.ok)return res.status(r.status).json({error:data.message||'Could not update premium access.'});
    return res.status(200).json({success:true,profile:data[0]||null});
  }
  return res.status(405).json({error:'Method not allowed.'});
}
