 /**
 * Xy Downloader - Cloudflare Worker (satu Worker untuk semuanya)
 *
 *  GET  /?t=tiktok&url=LINK         downloader (tiktok|instagram|pinterest|spotify|youtube)
 *  POST /auth/login  {u,p}          login admin -> {u,token,exp} (token berlaku 7 hari)
 *  GET  /auth/me                    cek token (Authorization: Bearer ...)
 *  GET  /settings                   pengaturan publik (banner, icon, owner, bantuan, support)
 *  PUT  /admin/settings             simpan pengaturan (admin)
 *  PUT  /admin/video                upload video banner owner mp4 maks 50 MB (admin)
 *  GET  /media/owner-banner.mp4     putar video banner (publik, streaming)
 *
 *  Secret/Variables : APIKEY, ADMIN_USER, ADMIN_PASS, (opsional) SESSION_SECRET, ALLOW_ORIGIN
 *  Link API per platform (opsional, ganti kapan saja tanpa edit kode):
 *     API_TIKTOK, API_INSTAGRAM, API_PINTEREST, API_SPOTIFY, API_YOUTUBE   = alamat endpoint lengkap (https://...)
 *     KEY_TIKTOK, KEY_INSTAGRAM, ...                                       = key khusus platform itu (kalau beda dari APIKEY)
 *  Bindings         : DB  = KV namespace (wajib untuk settings)   MEDIA = R2 bucket (untuk video)
 */
const UP = 'https://api.jerexd.my.id/api/downloader/';
const EP = {
  tiktok:    { p: 'tiktok',               h: /(^|\.)tiktok\.com$/ },
  instagram: { p: 'instagram',            h: /(^|\.)(instagram\.com|instagr\.am)$/ },
  pinterest: { p: 'pinterest-downloader', h: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/ },
  spotify:   { p: 'spotify',              h: /(^|\.)(spotify\.com|spotify\.link)$/ },
  youtube:   { p: 'youtube',              h: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/ },
};
const endpoint = (env, t) => env['API_' + t.toUpperCase()] && /^https:\/\//.test(env['API_' + t.toUpperCase()]) ? env['API_' + t.toUpperCase()] : UP + EP[t].p;
const ALIAS = { 'pinterest-downloader': 'pinterest', ig: 'instagram', tt: 'tiktok', yt: 'youtube', sp: 'spotify' };
const MAX_VIDEO = 50 * 1048576, MAX_BACKGROUND = 30 * 1048576, MAX_SETTINGS = 3 * 1048576, WEEK = 7 * 864e5;
const te = new TextEncoder(), td = new TextDecoder();
// Login admin: isi secret ADMIN_USER / ADMIN_PASS di Cloudflare (disarankan). Kalau kosong, dipakai bawaan ini - GANTI.
const AU = () => 'rayy', AP = (env) => String(env.ADMIN_PASS || '1029384756');

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hmacKey = (env) => crypto.subtle.importKey('raw', te.encode((env.SESSION_SECRET || '') + '|' + AU(env) + '|' + AP(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
async function signToken(env, u) {
  const p = b64u(te.encode(JSON.stringify({ u, exp: Date.now() + WEEK })));
  return p + '.' + b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), te.encode(p)));
}
const expOf = (tok) => { try { return JSON.parse(td.decode(ub64u(tok.split('.')[0]))).exp; } catch { return 0; } };
async function readToken(env, req) {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const [p, s] = t.split('.');
  if (!p || !s) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(env), ub64u(s), te.encode(p)))) return null;
    const o = JSON.parse(td.decode(ub64u(p)));
    return o.exp > Date.now() ? o : null;
  } catch { return null; }
}
async function same(a, b) { // perbandingan waktu-konstan
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', te.encode(a)), crypto.subtle.digest('SHA-256', te.encode(b))]);
  const A = new Uint8Array(x), B = new Uint8Array(y); let d = 0;
  for (let i = 0; i < A.length; i++) d |= A[i] ^ B[i];
  return d === 0;
}

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (o, status = 200, extra = {}) =>
      new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8', ...extra } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const u = new URL(req.url);
    const path = u.pathname.replace(/\/+$/, '') || '/';
    const admin = () => readToken(env, req);

    /* ---------- login ---------- */
    if ((path === '/auth/login' || path === '/login') && req.method === 'POST') {
      const ip = req.headers.get('CF-Connecting-IP') || 'x', fk = 'fail:' + ip;
      const fails = env.DB ? +(await env.DB.get(fk)) || 0 : 0;
      if (fails >= 8) return json({ ok: false, error: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.' }, 429);
      let b = {};
      try { b = await req.json(); } catch {}
      const ok = (await same(String(b.u || '').trim().toLowerCase(), AU(env).toLowerCase())) & (await same(String(b.p || ''), AP(env)));
      if (!ok) {
        if (env.DB) await env.DB.put(fk, String(fails + 1), { expirationTtl: 600 });
        return json({ ok: false, error: 'Username atau password salah.' }, 401);
      }
      if (env.DB && fails) await env.DB.delete(fk);
      const token = await signToken(env, AU(env));
      return json({ ok: true, u: AU(env), token, exp: expOf(token) });
    }
    if (path === '/auth/me' || path === '/whoami') {
      const t = await admin();
      return t ? json({ ok: true, u: t.u }) : json({ ok: false, error: 'Sesi habis, masuk lagi.' }, 401);
    }

    /* ---------- settings ---------- */
    if (path === '/settings') {
      if (req.method === 'GET') {
        const v = env.DB ? await env.DB.get('settings') : null;
        return new Response(v || '{}', { headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=15' } });
      }
    }
    if (path === '/admin/settings' || (path === '/settings' && req.method === 'POST')) {
      if (req.method === 'PUT' || req.method === 'POST') {
        if (!(await admin())) return json({ ok: false, error: 'Sesi habis, masuk lagi.' }, 401);
        if (!env.DB) return json({ ok: false, error: 'KV "DB" belum dipasang di Worker (Settings > Bindings).' }, 500);
        const text = await req.text();
        if (text.length > MAX_SETTINGS) return json({ ok: false, error: 'Data terlalu besar.' }, 413);
        let o; try { o = JSON.parse(text); } catch { o = null; }
        if (!o || typeof o !== 'object' || Array.isArray(o)) return json({ ok: false, error: 'Format data salah.' }, 400);
        await env.DB.put('settings', text);
        return json({ ok: true });
      }
    }

    /* ---------- notifications (KV + worker admin session) ---------- */
    if (path === '/notifications' && req.method === 'GET') {
      if (!env.DB) return json({ ok: false, error: 'KV DB belum dipasang.' }, 500);
      const value = await env.DB.get('notifications');
      return new Response(value || '{"items":[]}', {
        headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      });
    }
    if (path === '/admin/notifications' && req.method === 'PUT') {
      if (!(await admin())) return json({ ok: false, error: 'Sesi admin habis. Login ulang.' }, 401);
      if (!env.DB) return json({ ok: false, error: 'KV DB belum dipasang.' }, 500);
      const raw = await req.text();
      if (raw.length > 150000) return json({ ok: false, error: 'Database notifikasi terlalu besar.' }, 413);
      let data;
      try { data = JSON.parse(raw); } catch { return json({ ok: false, error: 'JSON notifikasi tidak valid.' }, 400); }
      if (!data || !Array.isArray(data.items)) return json({ ok: false, error: 'Format harus memiliki items[].' }, 400);
      const allowed = ['all', 'developer', 'visitor'];
      const items = data.items.slice(0, 100).filter(n =>
        n && typeof n.id === 'string' && typeof n.title === 'string' &&
        typeof n.msg === 'string' && n.id.length <= 80 && n.title.trim().length > 0
      ).map(n => ({
        id: n.id, title: n.title.trim().slice(0, 60), msg: n.msg.slice(0, 500),
        type: ['pengumuman', 'update', 'sistem'].includes(n.type) ? n.type : 'pengumuman',
        to: Array.isArray(n.to) ? n.to.filter(x => allowed.includes(x)).slice(0, 7) : ['all'],
        by: String(n.by || 'developer').slice(0, 30), ts: Number(n.ts) || Date.now(),
      }));
      await env.DB.put('notifications', JSON.stringify({ items }));
      return json({ ok: true, count: items.length });
    }

    /* ---------- video banner owner ---------- */
    if (path === '/admin/video' || path === '/media/owner-banner' || path === '/media/owner-banner.mp4') {
      if (!env.MEDIA) return json({ ok: false, error: 'R2 bucket "MEDIA" belum dipasang di Worker.' }, 500);
      if (req.method === 'PUT') {
        if (!(await admin())) return json({ ok: false, error: 'Sesi habis, masuk lagi.' }, 401);
        const len = +req.headers.get('content-length') || 0;
        if (!len) return json({ ok: false, error: 'Ukuran file tidak terbaca.' }, 411);
        if (len > MAX_VIDEO) return json({ ok: false, error: 'Video maksimal 50 MB.' }, 413);
        await env.MEDIA.put('owner-banner.mp4', req.body, { httpMetadata: { contentType: 'video/mp4' } });
        return json({ ok: true });
      }
      if (req.method === 'GET') {
        const o = await env.MEDIA.get('owner-banner.mp4', { range: req.headers });
        if (!o) return json({ ok: false, error: 'Belum ada video.' }, 404);
        const h = new Headers(cors);
        o.writeHttpMetadata(h);
        h.set('etag', o.httpEtag); h.set('Accept-Ranges', 'bytes'); h.set('Cache-Control', 'public, max-age=3600');
        if (o.range) {
          h.set('Content-Range', `bytes ${o.range.offset}-${o.range.offset + o.range.length - 1}/${o.size}`);
          h.set('Content-Length', String(o.range.length));
          return new Response(o.body, { status: 206, headers: h });
        }
        h.set('Content-Length', String(o.size));
        return new Response(o.body, { headers: h });
      }
    }


    /* ---------- support banner video ---------- */
    if (path === '/admin/support-video' || path === '/media/support-banner.mp4') {
      if (!env.MEDIA) return json({ ok: false, error: 'R2 bucket "MEDIA" belum dipasang di Worker.' }, 500);
      if (req.method === 'PUT') {
        if (!(await admin())) return json({ ok: false, error: 'Hanya developer rayy yang boleh mengubah banner Support.' }, 403);
        const len = +req.headers.get('content-length') || 0;
        if (!len) return json({ ok: false, error: 'Ukuran file tidak terbaca.' }, 411);
        if (len > MAX_VIDEO) return json({ ok: false, error: 'Video maksimal 50 MB.' }, 413);
        await env.MEDIA.put('support-banner.mp4', req.body, { httpMetadata: { contentType: 'video/mp4' } });
        return json({ ok: true });
      }
      if (req.method === 'DELETE') {
        if (!(await admin())) return json({ ok: false, error: 'Hanya developer rayy yang boleh mengubah banner Support.' }, 403);
        await env.MEDIA.delete('support-banner.mp4');
        return json({ ok: true });
      }
      if (req.method === 'GET') {
        const o = await env.MEDIA.get('support-banner.mp4', { range: req.headers });
        if (!o) return json({ ok: false, error: 'Belum ada video Support.' }, 404);
        const h = new Headers(cors);
        o.writeHttpMetadata(h);
        h.set('etag', o.httpEtag); h.set('Accept-Ranges', 'bytes'); h.set('Cache-Control', 'public, max-age=3600');
        if (o.range) {
          h.set('Content-Range', `bytes ${o.range.offset}-${o.range.offset + o.range.length - 1}/${o.size}`);
          h.set('Content-Length', String(o.range.length));
          return new Response(o.body, { status: 206, headers: h });
        }
        h.set('Content-Length', String(o.size));
        return new Response(o.body, { headers: h });
      }
    }

    /* ---------- shared site background (GitHub public repository) ---------- */
    const bgMatch = path.match(/^\/(admin|media)\/background\/(light|dark)$/);
    if (bgMatch) {
      const scope = bgMatch[1], theme = bgMatch[2];
      const repo = 'rayy-creator/xysolar', branch = 'main';
      const manifestPath = 'backgrounds/manifest.json';
      const api = 'https://api.github.com/repos/' + repo + '/contents/';
      const raw = 'https://raw.githubusercontent.com/' + repo + '/' + branch + '/';
      const ghHeaders = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + (env.GITHUB_TOKEN || '') };
      const ghRead = async (p) => {
        const r = await fetch(api + p + '?ref=' + branch, { headers: ghHeaders });
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('GitHub read failed: ' + r.status);
        return r.json();
      };
      const ghWrite = async (p, content, message, sha) => {
        const r = await fetch(api + p, { method: 'PUT', headers: { ...ghHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, content, branch, ...(sha ? { sha } : {}) }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.message || ('GitHub write failed: ' + r.status));
        return j;
      };
      const ghDelete = async (p, sha) => {
        const r = await fetch(api + p, { method: 'DELETE', headers: { ...ghHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'Remove site background ' + theme, sha, branch }) });
        if (!r.ok && r.status !== 404) throw new Error('GitHub delete failed: ' + r.status);
      };
      if (scope === 'admin' && (req.method === 'PUT' || req.method === 'DELETE')) {
        const session = await admin();
        if (!session || String(session.u || '').toLowerCase() !== 'rayy') return json({ ok: false, error: 'Hanya developer rayy yang boleh mengubah background.' }, 403);
        if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'Secret GITHUB_TOKEN belum dipasang di Worker.' }, 500);
        try {
          const manifestFile = await ghRead(manifestPath);
          let manifest = {};
          if (manifestFile) {
            const decoded = atob(manifestFile.content.replace(/\n/g, ''));
            manifest = JSON.parse(decodeURIComponent(escape(decoded)));
          }
          if (req.method === 'DELETE') {
            if (manifest[theme]?.path) {
              const old = await ghRead(manifest[theme].path);
              if (old?.sha) await ghDelete(manifest[theme].path, old.sha);
            }
            delete manifest[theme];
          } else {
            const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
            const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4' })[type];
            if (!ext) return json({ ok: false, error: 'Format harus JPG, PNG, atau MP4.' }, 415);
            const data = await req.arrayBuffer();
            if (!data.byteLength) return json({ ok: false, error: 'File kosong.' }, 400);
            if (data.byteLength > MAX_BACKGROUND) return json({ ok: false, error: 'Ukuran background maksimal 30 MB.' }, 413);
            const bytes = new Uint8Array(data);
            let binary = '';
            for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
            const content = btoa(binary);
            const filePath = 'backgrounds/' + theme + '.' + ext;
            const existing = await ghRead(filePath);
            await ghWrite(filePath, content, 'Update ' + theme + ' site background', existing?.sha);
            if (manifest[theme]?.path && manifest[theme].path !== filePath) {
              const old = await ghRead(manifest[theme].path);
              if (old?.sha) await ghDelete(manifest[theme].path, old.sha);
            }
            manifest[theme] = { path: filePath, type, updatedAt: new Date().toISOString() };
          }
          const oldManifest = await ghRead(manifestPath);
          const manifestText = JSON.stringify(manifest, null, 2);
          const manifestBase64 = btoa(unescape(encodeURIComponent(manifestText)));
          await ghWrite(manifestPath, manifestBase64, 'Update public site backgrounds manifest', oldManifest?.sha);
          return json({ ok: true, theme });
        } catch (e) { return json({ ok: false, error: e.message || 'GitHub operation failed.' }, 502); }
      }
      if (scope === 'media' && (req.method === 'GET' || req.method === 'HEAD')) {
        try {
          const r = await fetch(raw + manifestPath, { cf: { cacheTtl: 30 } });
          if (!r.ok) return json({ ok: false, error: 'Background belum dipasang.' }, 404);
          const manifest = await r.json();
          const item = manifest[theme];
          if (!item?.path) return json({ ok: false, error: 'Background belum dipasang.' }, 404);
          const media = await fetch(raw + item.path, { headers: req.headers.get('Range') ? { Range: req.headers.get('Range') } : {}, cf: { cacheTtl: 60 } });
          if (!media.ok && media.status !== 206) return json({ ok: false, error: 'File background tidak ditemukan.' }, 404);
          const headers = new Headers(cors);
          headers.set('Content-Type', item.type || media.headers.get('Content-Type') || 'application/octet-stream');
          headers.set('Cache-Control', 'public, max-age=60');
          for (const k of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag']) {
            const v = media.headers.get(k); if (v) headers.set(k, v);
          }
          return new Response(req.method === 'HEAD' ? null : media.body, { status: media.status, headers });
        } catch (e) { return json({ ok: false, error: e.message || 'Gagal mengambil background GitHub.' }, 502); }
      }
      return json({ ok: false, error: 'Method tidak didukung.' }, 405);
    }

    /* ---------- downloader ---------- */
    if (req.method !== 'GET') return json({ ok: false, error: 'Method tidak didukung' }, 405);
    let t = (u.searchParams.get('t') || u.pathname.replace(/^\/+/, '').split('/')[0] || '').toLowerCase();
    t = ALIAS[t] || t;
    if (!t) return json({ ok: true, name: 'xy-downloader-worker', endpoints: Object.fromEntries(Object.keys(EP).map((k) => [k, endpoint(env, k)])) });
    const e = EP[t];
    if (!e) return json({ ok: false, error: 'Jenis tidak dikenal: ' + t, endpoints: Object.keys(EP) }, 404);
    const key = env['KEY_' + t.toUpperCase()] || env.APIKEY;
    if (!key) return json({ ok: false, error: 'APIKEY belum diset di Worker.' }, 500);
    const link = (u.searchParams.get('url') || '').trim();
    let host = '';
    try { const x = new URL(link); if (!/^https?:$/.test(x.protocol)) throw 0; host = x.hostname.toLowerCase(); }
    catch { return json({ ok: false, error: 'Parameter url wajib berupa link http/https yang valid.' }, 400); }
    if (!e.h.test(host)) return json({ ok: false, error: 'Link tidak cocok untuk ' + t + '.' }, 400);
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const base = endpoint(env, t);
      const r = await fetch(base + (base.includes('?') ? '&' : '?') + 'apikey=' + encodeURIComponent(key) + '&url=' + encodeURIComponent(link), {
        signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'xy-downloader-worker' }, cf: { cacheTtl: 60, cacheEverything: true },
      });
      const body = (await r.text()).split(key).join('***');
      try { JSON.parse(body); } catch { return json({ ok: false, error: 'Respons API bukan JSON', status: r.status }, 502); }
      return new Response(body, { status: r.status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
    } catch (err) {
      return json({ ok: false, error: err && err.name === 'AbortError' ? 'API terlalu lama merespons (timeout).' : 'Gagal menghubungi API.' }, 504);
    } finally { clearTimeout(timer); }
  },
};
