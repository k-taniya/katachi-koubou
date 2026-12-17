// カタチこうぼう「ひろば」のサーバー（Cloudflare Workers + D1 の無料枠で動く）
// 置くのは「部品のリスト」だけ。STL も画像も置かない（見た目は見る人の端末で描く）。個人情報は受け取らない。
const NA = 24, NB = 24, DAY = 864e5, MAXB = 24000; // あだ名は番号2つ（ことばはアプリ側の表）／作品1つの上限（文字）
const LIM = { user: 1000, works: 400, up: 5, judge: 8, rep: 10, gift: 200 }; // 1日の上限。user・works は全体、ほかは1人ぶん
const PRICES = [0, 10, 30, 50, 100], PASS = 70;
const SHAPES = new Set('box cylinder sphere dome cone pyramid roof slope poly pill egg torus tube heart star flower moon drop bolt snow gear vase sketch lathe clay group'.split(' ')); // text（もじ）は名前を書けるので置けない
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Max-Age': '86400', 'X-Content-Type-Options': 'nosniff' };
class Err extends Error { constructor(code, status = 400) { super(code); this.status = status; } }
const json = (o, status = 200, cache) => new Response(JSON.stringify(o), { status, headers: { ...H, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache || 'no-store' } });
const b64u = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? new TextEncoder().encode(s) : s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const int = (v, a, b) => { if (!Number.isInteger(v) || v < a || v > b) throw new Err('bad'); return v; };
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
async function body(req) { const t = await req.text(); if (t.length > MAXB + 2000) throw new Err('big', 413); try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { } throw new Err('bad'); }
async function who(req, env) { // 合言葉は、ハッシュだけを持つ
  const m = /^Bearer ([\w-]{8,16})\.([\w-]{30,60})$/.exec(req.headers.get('authorization') || ''); if (!m) throw new Err('auth', 401);
  const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(m[1]).first(); if (!u || !same(u.kh, await sha(m[2]))) throw new Err('auth', 401); return u;
}
async function quota(env, k, max) { // 数えて、こえたら止める
  const r = await env.DB.prepare('INSERT INTO cnt(k,n) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 WHERE n<? RETURNING n').bind(today() + ':' + k, max).first(); if (!r) throw new Err('limit', 429);
}
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, S, max) => { const r = new Blob([u]).stream().pipeThrough(S).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => { }); throw new Err('big', 413); } out.push(value); } const u8 = new Uint8Array(n); let k = 0; for (const c of out) { u8.set(c, k); k += c.length; } return u8; };
// 作品の中身を、決まった項目だけに作り直す。部品の名前や知らない項目は、ここで全部おちる
const fin = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5 ? Math.round(v * 100) / 100 : null, vec = (a, n) => Array.isArray(a) && a.length === n && a.every(v => fin(v) != null) ? a.map(fin) : null, deep = a => Array.isArray(a) ? a.slice(0, 1200).map(deep) : fin(a) ?? 0;
function part(p, c, d = 0) {
  if (!p || typeof p !== 'object' || !SHAPES.has(p.shape)) throw new Err(p?.shape === 'text' ? 'text' : 'bad'); if (++c.n > 400 || d > 8) throw new Err('big', 413);
  const q = { shape: p.shape, at: vec(p.at, 3), size: vec(p.size, 3) }; if (!q.at || !q.size) throw new Err('bad'); if (typeof p.color === 'string' && /^(#[0-9a-f]{6}|[a-z]{2,8})$/i.test(p.color)) q.color = p.color;
  const t = vec(p.turn, 3); if (t?.some(Boolean)) q.turn = t; for (const k of ['hole', 'mirror', 'flip']) if (p[k] === true) q[k] = true;
  if (p.repeat && typeof p.repeat === 'object') { const r = { kind: ['ring', 'row', 'stair'].includes(p.repeat.kind) ? p.repeat.kind : 'row' }; for (const k of ['n', 'r', 'dx', 'dy', 'dz']) if (fin(p.repeat[k]) != null) r[k] = fin(p.repeat[k]); q.repeat = r; }
  if (p.opt && typeof p.opt === 'object') { const o = {}; for (const k of ['round', 'top', 'sides', 'points', 'inner', 'petals', 'inset', 'style', 'teeth', 'bore', 'twist', 'belly', 'wall', 'vox']) if (fin(p.opt[k]) != null) o[k] = k === 'vox' ? p.opt[k] : fin(p.opt[k]); for (const k of ['paths', 'profile', 'n', 'sz']) if (Array.isArray(p.opt[k])) o[k] = deep(p.opt[k]); if (p.opt.rule === 'NonZero') o.rule = 'NonZero'; if (p.shape === 'clay') { if (typeof p.opt.d !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(p.opt.d)) throw new Err('bad'); o.d = p.opt.d; } if (Object.keys(o).length) q.opt = o; }
  if (p.shape === 'group') { if (!Array.isArray(p.parts) || !p.parts.length) throw new Err('bad'); q.parts = p.parts.map(v => part(v, c, d + 1)); } return q;
}
async function tidy(data) {
  if (typeof data !== 'string' || !/^[\w-]+$/.test(data)) throw new Err('bad'); if (data.length > MAXB) throw new Err('big', 413); let o; try { o = JSON.parse(new TextDecoder().decode(await pipe(unb(data), new DecompressionStream('deflate-raw'), 600000))); } catch (e) { throw e instanceof Err ? e : new Err('bad'); }
  if (!Array.isArray(o) || !o.length) throw new Err('bad'); const c = { n: 0 }, ps = o.map(p => part(p, c)), u = new TextEncoder().encode(JSON.stringify(ps)), z = await pipe(u, new CompressionStream('deflate-raw'), 600000); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
  const d = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); if (d.length > MAXB) throw new Err('big', 413); return { d, hash: (await sha(u)).slice(0, 22) };
}
const NG = /[0-9０-９]{3,}|https?|www\.|[@＠#＃]|[.．](com|jp|net)|しね|死ね|ころす|殺|ばか|バカ|馬鹿|うんこ|ちんこ|まんこ|セックス|せっくす|エロ|きもい|くそ|クソ|学校|小学|幼稚園|保育園|でんわ|電話|じゅうしょ|住所|LINE|ライン|ディスコ|discord|[0-9０-９]年[0-9０-９]組/i;
const title = v => { const s = String(v || '').replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').normalize('NFC').trim(); if (!s || [...s].length > 14) throw new Err('name'); if (NG.test(s.normalize('NFKC').replace(/\s/g, ''))) throw new Err('name'); return s; };
const pub = w => ({ id: w.id, name: w.name, by: [w.na, w.nb], score: w.score, price: w.price, buys: w.buys, data: w.data, t: w.t });
const me = async (env, u) => { const [a, b, c] = await env.DB.batch([env.DB.prepare('SELECT pts FROM users WHERE id=?').bind(u.id), env.DB.prepare('SELECT wid FROM owns WHERE uid=? LIMIT 500').bind(u.id), env.DB.prepare('SELECT id,name,score,price,st,buys,data,t FROM works WHERE uid=? ORDER BY t DESC LIMIT 60').bind(u.id)]); return { id: u.id, by: [u.na, u.nb], pts: a.results[0].pts, owns: b.results.map(r => r.wid), works: c.results }; };

const R = {
  async 'POST /u'(req, env) { // はじめての人。番号2つの「あだ名」と合言葉を作る。メールも本名も聞かない
    const o = await body(req); int(o.na, 0, NA - 1); int(o.nb, 0, NB - 1); const pts = Math.min(LIM.gift, Math.max(0, Number.isInteger(o.pts) ? o.pts : 0)); await quota(env, 'user', LIM.user); const id = rnd(8), key = rnd(27); await env.DB.prepare('INSERT INTO users(id,kh,na,nb,pts,t) VALUES(?,?,?,?,?,?)').bind(id, await sha(key), o.na, o.nb, pts, Date.now()).run(); return json({ id, key, by: [o.na, o.nb], pts });
  },
  async 'GET /me'(req, env) { return json(await me(env, await who(req, env))); },
  async 'GET /w'(req, env, u) {
    const s = { new: 't', top: 'score', pop: 'buys' }[u.searchParams.get('s')] || 't', p = Math.min(40, Math.max(0, parseInt(u.searchParams.get('p')) || 0)), n = 12;
    const r = await env.DB.prepare(`SELECT w.id,w.name,w.score,w.price,w.buys,w.data,w.t,u.na,u.nb FROM works w JOIN users u ON u.id=w.uid WHERE w.st=1 ORDER BY w.${s} DESC${s === 't' ? '' : ',w.t DESC'} LIMIT ? OFFSET ?`).bind(n + 1, p * n).all(); return json({ list: r.results.slice(0, n).map(pub), more: r.results.length > n }, 200, 'public, max-age=60');
  },
  async 'POST /judge'(req, env) { // AI の採点は、使う人のブラウザの中で本人のAIがする。ここでは「同じ作品は上がった分だけ・1日の回数まで」を守る
    const u = await who(req, env), o = await body(req); int(o.score, 0, 100); const { hash } = await tidy(o.data), old = await env.DB.prepare('SELECT score FROM judged WHERE uid=? AND hash=?').bind(u.id, hash).first(), add = Math.max(0, o.score - (old?.score || 0)); if (!add) return json({ add: 0, pts: u.pts, hash });
    await quota(env, 'judge:' + u.id, LIM.judge); const r = await env.DB.batch([env.DB.prepare('INSERT INTO judged(uid,hash,score,t) VALUES(?1,?2,?3,?4) ON CONFLICT(uid,hash) DO UPDATE SET score=?3,t=?4 WHERE score<?3').bind(u.id, hash, o.score, Date.now()), env.DB.prepare('UPDATE users SET pts=pts+? WHERE id=? AND changes()>0 RETURNING pts').bind(add, u.id)]); return json({ add: r[1].results[0] ? add : 0, pts: r[1].results[0]?.pts ?? u.pts, hash });
  },
  async 'POST /gift'(req, env) { // れんしゅう・けんさ のごほうび。1人1日 80 まで
    const u = await who(req, env), o = await body(req), n = int(o.n, 1, 10); await quota(env, 'gift:' + u.id, 8); const r = await env.DB.prepare('UPDATE users SET pts=pts+? WHERE id=? RETURNING pts').bind(n, u.id).first(); return json({ add: n, pts: r.pts });
  },
  async 'POST /spend'(req, env) { const u = await who(req, env), o = await body(req), n = int(o.n, 0, 100); const r = await env.DB.prepare('UPDATE users SET pts=pts-?1 WHERE id=?2 AND pts>=?1 RETURNING pts').bind(n, u.id).first(); if (!r) throw new Err('poor', 402); return json({ pts: r.pts }); },
  async 'POST /w'(req, env) {
    const u = await who(req, env), o = await body(req), name = title(o.name), price = PRICES.includes(o.price) ? o.price : (() => { throw new Err('bad'); })(), { d, hash } = await tidy(o.data), j = await env.DB.prepare('SELECT score FROM judged WHERE uid=? AND hash=?').bind(u.id, hash).first(); if (!j || j.score < PASS) throw new Err('score', 403); if (price > j.score) throw new Err('bad');
    if (await env.DB.prepare('SELECT 1 FROM works WHERE hash=?').bind(hash).first()) throw new Err('dup', 409); await quota(env, 'up:' + u.id, LIM.up); await quota(env, 'works', LIM.works); const id = rnd(8), st = env.APPROVE === '0' ? 1 : 0;
    try { await env.DB.prepare('INSERT INTO works(id,uid,name,data,hash,score,price,st,t) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, u.id, name, d, hash, j.score, price, st, Date.now()).run(); } catch (e) { if (/UNIQUE/.test(String(e))) throw new Err('dup', 409); throw e; } return json({ id, st });
  },
  async 'POST /buy'(req, env) { // 4つの書きこみを1まとめで。足りない時・2回目・自分の作品は、どれも動かない
    const u = await who(req, env), o = await body(req), id = String(o.id || ''); const r = await env.DB.batch([
      env.DB.prepare('INSERT INTO owns(uid,wid,price,t) SELECT u.id,w.id,w.price,?3 FROM works w JOIN users u ON u.id=?1 WHERE w.id=?2 AND w.st=1 AND w.uid<>u.id AND u.pts>=w.price AND NOT EXISTS(SELECT 1 FROM owns WHERE uid=?1 AND wid=?2)').bind(u.id, id, Date.now()),
      env.DB.prepare('UPDATE users SET pts=pts-(SELECT price FROM works WHERE id=?2) WHERE id=?1 AND changes()>0').bind(u.id, id), env.DB.prepare('UPDATE users SET pts=pts+(SELECT price FROM works WHERE id=?1) WHERE id=(SELECT uid FROM works WHERE id=?1) AND changes()>0').bind(id), env.DB.prepare('UPDATE works SET buys=buys+1 WHERE id=? AND changes()>0').bind(id), env.DB.prepare('SELECT pts FROM users WHERE id=?').bind(u.id)]);
    const pts = r[4].results[0].pts; if (r[0].meta.changes) return json({ ok: true, pts }); const w = await env.DB.prepare('SELECT uid,st,price FROM works WHERE id=?').bind(id).first(); throw !w || w.st !== 1 ? new Err('gone', 404) : w.uid === u.id ? new Err('mine', 409) : pts < w.price ? new Err('poor', 402) : new Err('have', 409);
  },
  async 'POST /report'(req, env) { // こまった作品を知らせる。ちがう2人から来たら、確認するまで自動で下げる
    const u = await who(req, env), o = await body(req), id = String(o.id || ''); await quota(env, 'rep:' + u.id, LIM.rep); await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO reps(uid,wid) SELECT ?,id FROM works WHERE id=?').bind(u.id, id), env.DB.prepare('UPDATE works SET reps=reps+1, st=CASE WHEN st=1 AND reps>=1 THEN 0 ELSE st END WHERE id=? AND changes()>0').bind(id)]); return json({ ok: true });
  },
  async 'POST /drop'(req, env) { const u = await who(req, env), o = await body(req); const r = await env.DB.prepare('DELETE FROM works WHERE id=? AND uid=?').bind(String(o.id || ''), u.id).run(); if (!r.meta.changes) throw new Err('gone', 404); return json({ ok: true }); },
  async 'POST /bye'(req, env) { const u = await who(req, env); await env.DB.batch(['works', 'owns', 'judged', 'reps'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE uid=?`).bind(u.id)).concat(env.DB.prepare('DELETE FROM users WHERE id=?').bind(u.id))); return json({ ok: true }); }, // ぜんぶ消す
  async 'GET /admin'(req, env) { return new Response(ADMIN.replace('__SITE__', JSON.stringify(env.SITE || '')), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } }); },
  async 'GET /admin/list'(req, env, u) { await boss(req, env); const st = { wait: 0, open: 1, off: 2 }[u.searchParams.get('st')] ?? 0, r = await env.DB.prepare('SELECT w.*,u.na,u.nb FROM works w JOIN users u ON u.id=w.uid WHERE w.st=? ORDER BY w.reps DESC,w.t DESC LIMIT 100').bind(st).all(), n = await env.DB.prepare('SELECT (SELECT count(*) FROM users) u,(SELECT count(*) FROM works) w,(SELECT coalesce(sum(length(data)),0) FROM works) b').first(); return json({ list: r.results.map(w => ({ ...pub(w), st: w.st, reps: w.reps })), n }); },
  async 'POST /admin/set'(req, env) { await boss(req, env); const o = await body(req); int(o.st, 0, 2); const r = await env.DB.prepare('UPDATE works SET st=?, reps=CASE WHEN ?=1 THEN 0 ELSE reps END WHERE id=?').bind(o.st, o.st, String(o.id || '')).run(); if (o.st === 1) await env.DB.prepare('DELETE FROM reps WHERE wid=?').bind(String(o.id)).run(); return json({ ok: !!r.meta.changes }); },
  async 'GET /admin/export'(req, env) { await boss(req, env); const o = { v: 2, t: Date.now() }; for (const t of ['users', 'works', 'owns', 'judged', 'reps']) o[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results; return json(o); }, // サーバーを引っこしする時の まるごと控え
  async 'GET /'(req, env) { return json({ app: 'katachi-hiroba', v: 2, approve: env.APPROVE !== '0' }, 200, 'public, max-age=300'); },
};
async function boss(req, env) { const k = String(env.ADMIN_KEY || ''), m = /^Admin (.+)$/.exec(decodeURIComponent(req.headers.get('authorization') || '')); if (k.length < 16 || k.startsWith('ここを')) throw new Err('nokey', 403); if (!m || !same(await sha(m[1]), await sha(k))) { await quota(env, 'boss', 100); throw new Err('auth', 401); } }
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H }); const u = new URL(req.url), f = R[`${req.method} ${u.pathname.replace(/(.)\/$/, '$1')}`];
    try { if (!f) throw new Err('gone', 404); return await f(req, env, u); } catch (e) { if (e instanceof Err) return json({ error: e.message }, e.status); console.error(e); return json({ error: /limit|exceeded/i.test(String(e)) ? 'full' : 'server' }, 503); }
  },
};
const ADMIN = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ひろばの管理</title><style>body{font:16px/1.6 system-ui,sans-serif;margin:0 auto;max-width:820px;padding:18px;color:#1b2440}button,input,a.b{font:inherit;min-height:44px;padding:6px 14px;border-radius:10px;border:2px solid #e4e0d4;background:#fff;color:inherit}a.b{display:inline-flex;align-items:center;text-decoration:none;color:#1d6be0;font-weight:700}button.go{background:#1f8a4c;color:#fff;border:0}button.no{background:#e8402a;color:#fff;border:0}.w{border:2px solid #e4e0d4;border-radius:14px;padding:12px 14px;margin:10px 0;display:flex;gap:10px;flex-wrap:wrap;align-items:center}.w b{flex:1 1 180px}.r{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}[aria-pressed=true]{background:#1b2440;color:#fff}</style><h1>ひろばの管理</h1><form class="r" id="f"><input id="k" type="password" placeholder="管理の合言葉" autocomplete="current-password" style="flex:1 1 220px"><button>ひらく</button></form><div class="r" id="t"></div><p id="m" role="status"></p><div id="l"></div><script>
const S=__SITE__,$=q=>document.querySelector(q);let st='wait';const H=()=>({authorization:'Admin '+encodeURIComponent($('#k').value)});
const ap=async(p,o)=>{const r=await fetch(p,{method:o?'POST':'GET',headers:{...H(),'content-type':'application/json'},body:o&&JSON.stringify(o)}),j=await r.json();if(!r.ok)throw j.error;return j};
const bt=(t,f,c)=>{const b=document.createElement('button');b.textContent=t;b.className=c||'';b.type='button';b.onclick=f;return b};
async function go(){try{const j=await ap('/admin/list?st='+st);$('#t').replaceChildren(...[['wait','確認待ち'],['open','公開中'],['off','とりさげ']].map(([k,t])=>{const b=bt(t,()=>{st=k;go()});b.setAttribute('aria-pressed',k===st);return b}),bt('まるごと控えを保存',async()=>{const x=await ap('/admin/export'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(x)]));a.download='hiroba_backup.json';a.click()}));$('#m').textContent='利用者 '+j.n.u+'人・作品 '+j.n.w+'点・データ '+(j.n.b/1048576).toFixed(2)+'MB'+(j.list.length?'':'（この欄は空です）');
$('#l').replaceChildren(...j.list.map(w=>{const d=document.createElement('div');d.className='w';const b=document.createElement('b');b.textContent=w.name+'（'+w.score+'点・'+w.price+'ポイント'+(w.reps?'・通報'+w.reps+'件':'')+'）';const a=document.createElement('a');a.className='b';a.textContent='アプリで見る';a.target='_blank';a.rel='noopener';a.href=S+'#p='+w.data;const set=n=>async()=>{await ap('/admin/set',{id:w.id,st:n});go()};d.append(b,a,...(w.st!==1?[bt('公開する',set(1),'go')]:[]),...(w.st!==2?[bt('とりさげる',set(2),'no')]:[]));return d}))}catch(e){$('#m').textContent=e==='auth'?'合言葉がちがいます。':e==='nokey'?'サーバーに ADMIN_KEY（16文字以上）が入っていません。':'読み込めませんでした（'+e+'）'}}
$('#f').onsubmit=e=>{e.preventDefault();go()};<\/script></html>`;
