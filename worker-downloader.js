// Cloudflare Worker: proxy downloader. Set secret APIKEY di Settings > Variables, lalu isi DL_RELAY di HTML dengan alamat Worker ini.
const EP={tiktok:'tiktok',instagram:'instagram',spotify:'spotify',youtube:'youtube','pinterest-downloader':'pinterest-downloader'};
const H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','content-type':'application/json'};
export default{async fetch(req,env){
  if(req.method==='OPTIONS')return new Response(null,{headers:H});
  const q=new URL(req.url).searchParams,ep=EP[q.get('t')],url=q.get('url');
  if(!ep||!url)return new Response(JSON.stringify({error:'param t dan url wajib'}),{status:400,headers:H});
  const r=await fetch('https://api.jerexd.my.id/api/downloader/'+ep+'?apikey='+env.APIKEY+'&url='+encodeURIComponent(url));
  return new Response(await r.text(),{status:r.status,headers:H});
}}