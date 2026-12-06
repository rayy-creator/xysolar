/**
 * Xy Downloader - Cloudflare Worker (proxy ke API downloader).
 * APIKEY disimpan sebagai Worker Secret, bukan di HTML/repository.
 * Hanya menerima URL dari domain layanan yang didukung.
 */
const UP = 'https://api.jerexd.my.id/api/downloader/';
const EP = {
  tiktok: { p: 'tiktok', h: /(^|\.)tiktok\.com$/ },
  instagram: { p: 'instagram', h: /(^|\.)(instagram\.com|instagr\.am)$/ },
  pinterest: { p: 'pinterest-downloader', h: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/ },
  spotify: { p: 'spotify', h: /(^|\.)(spotify\.com|spotify\.link)$/ },
  youtube: { p: 'youtube', h: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/ },
};
const ALIAS = { 'pinterest-downloader': 'pinterest', ig: 'instagram', tt: 'tiktok', yt: 'youtube', sp: 'spotify' };
const json = (o, status, cors) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
export default {
 async fetch(req, env) {
  const cors = { 'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'GET') return json({ok:false,error:'Method tidak didukung'},405,cors);
  const u = new URL(req.url);
  let t = (u.searchParams.get('t') || u.pathname.replace(/^\/+/, '').split('/')[0] || '').toLowerCase();
  t = ALIAS[t] || t;
  if (!t) return json({ok:true,name:'xy-downloader-worker',endpoints:Object.keys(EP)},200,cors);
  const e = EP[t];
  if (!e) return json({ok:false,error:'Jenis tidak dikenal',endpoints:Object.keys(EP)},404,cors);
  if (!env.APIKEY) return json({ok:false,error:'APIKEY belum diset sebagai Worker Secret'},500,cors);
  const link=(u.searchParams.get('url')||'').trim(); let host='';
  try { const x=new URL(link); if(!/^https?:$/.test(x.protocol)) throw 0; host=x.hostname.toLowerCase(); }
  catch { return json({ok:false,error:'URL http/https tidak valid'},400,cors); }
  if(!e.h.test(host)) return json({ok:false,error:'Domain link tidak cocok'},400,cors);
  const ctrl=new AbortController(); const timer=setTimeout(()=>ctrl.abort(),25000);
  try {
   const r=await fetch(UP+e.p+'?apikey='+encodeURIComponent(env.APIKEY)+'&url='+encodeURIComponent(link),{signal:ctrl.signal,headers:{Accept:'application/json','User-Agent':'xy-downloader-worker'},cf:{cacheTtl:60,cacheEverything:true}});
   const body=(await r.text()).split(env.APIKEY).join('***');
   try { JSON.parse(body); } catch { return json({ok:false,error:'Respons API bukan JSON',status:r.status},502,cors); }
   return new Response(body,{status:r.status,headers:{...cors,'content-type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60'}});
  } catch(err) { return json({ok:false,error:err?.name==='AbortError'?'API timeout':'Gagal menghubungi API'},504,cors); }
  finally { clearTimeout(timer); }
 }
};
