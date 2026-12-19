/* Shared helpers for Compound's server functions. The server only ever stores ciphertext and hashes. */
const crypto = require('crypto');
const { get, put, del, list } = require('@vercel/blob');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const userKey = (u) => sha('compound-user:' + String(u || '').trim().toLowerCase()).slice(0, 40);
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const OPT = { access: 'private' };

async function readJson(pathname) {
  try {
    const r = await get(pathname, Object.assign({ useCache: false }, OPT));
    if (!r || r.statusCode !== 200) return null;
    const text = await new Response(r.stream).text();
    return { data: JSON.parse(text), etag: r.blob.etag };
  } catch (e) { if (e && /not.?found/i.test(e.name + e.message)) return null; throw e; }
}
async function writeJson(pathname, obj, o) {
  const opts = Object.assign({ contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true }, OPT, o || {});
  return put(pathname, JSON.stringify(obj), opts);
}

function send(res, code, body) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); }

/* Checks the user's auth key. create=true registers the user on first use (first claim of a User ID wins). */
async function authenticate(req, res, create) {
  const user = req.headers['x-cu'], ak = req.headers['x-ca'];
  if (!user || !ak || !/^[a-f0-9]{64}$/.test(ak) || String(user).length > 40) { send(res, 400, { error: 'Missing credentials.' }); return null; }
  const uk = userKey(user); const hash = sha('compound-auth:' + ak);
  const path = 'u/' + uk + '/auth.json'; let cur = await readJson(path);
  if (!cur) {
    if (!create) { send(res, 404, { error: 'No cloud account for this User ID yet.' }); return null; }
    try { await writeJson(path, { h: hash, created: Date.now() }, { allowOverwrite: false }); return { uk }; }
    catch (e) { cur = await readJson(path); if (!cur) throw e; }
  }
  if (!safeEq(cur.data.h, hash)) { send(res, 401, { error: 'Wrong User ID or password for the cloud copy.' }); return null; }
  return { uk };
}

async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) return JSON.parse(req.body);
  const chunks = []; for await (const c of req) chunks.push(c); const t = Buffer.concat(chunks).toString('utf8'); return t ? JSON.parse(t) : {};
}

module.exports = { sha, userKey, safeEq, readJson, writeJson, send, authenticate, body, del, list };
