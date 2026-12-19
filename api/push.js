/* Stores a device's push subscription and the opaque reminder schedule (ids and times only, no titles or amounts). */
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') return L.send(res, 200, { publicKey: process.env.VAPID_PUBLIC_KEY || '' });
    const a = await L.authenticate(req, res, true); if (!a) return;
    const path = 'u/' + a.uk + '/push.json';
    if (req.method === 'POST') {
      const b = await L.body(req);
      if (!b.sub || !b.sub.endpoint || !/^https:\/\//.test(b.sub.endpoint)) return L.send(res, 400, { error: 'Bad subscription.' });
      const cur = await L.readJson(path); const sent = cur && cur.data.sent ? cur.data.sent : {};
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map((i) => ({ id: String(i.id).slice(0, 120), fireAt: Number(i.fireAt), expire: Number(i.expire) })).filter((i) => i.id && i.fireAt && i.expire);
      await L.writeJson(path, { sub: b.sub, items, sent, updated: Date.now() }); return L.send(res, 200, { ok: true, count: items.length });
    }
    if (req.method === 'DELETE') { await L.del(path, { access: 'private' }).catch(() => {}); return L.send(res, 200, { ok: true }); }
    return L.send(res, 405, { error: 'Method not allowed.' });
  } catch (e) { console.error('push', e); return L.send(res, 500, { error: 'Push storage is unavailable right now.' }); }
};
