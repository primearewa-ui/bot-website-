export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
  const url=process.env.SUPABASE_URL,anon=process.env.SUPABASE_ANON_KEY,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!url||!anon||!key)return res.status(500).json({error:'Supabase server configuration is incomplete.'});
  const a=await fetch(`${url}/auth/v1/user`,{headers:{apikey:anon,Authorization:`Bearer ${token}`}});if(!a.ok)return res.status(401).json({error:'Sign in required.'});const u=await a.json();
  const p=await fetch(`${url}/rest/v1/profiles?id=eq.${u.id}&select=is_admin`,{headers:{apikey:key}});const rows=await p.json();if(!rows?.[0]?.is_admin)return res.status(403).json({error:'Administrator access required.'});
  const {title,message}=req.body||{};if(!title?.trim()||!message?.trim())return res.status(400).json({error:'Enter a title and message.'});
  const r=await fetch(`${url}/rest/v1/user_notifications`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({title:title.trim().slice(0,100),message:message.trim().slice(0,2000),created_by:u.id})});const d=await r.json();if(!r.ok)return res.status(r.status).json({error:d.message||'Message could not be published.'});return res.status(200).json({success:true});
}
