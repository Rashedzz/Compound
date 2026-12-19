/* Encrypted cloud copy of one user's data. The browser encrypts before upload; this server cannot read it. */
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const a = await L.authenticate(req, res, req.method === 'PUT' || req.method === 'POST');
    if (!a) return;
    const path = 'u/' + a.uk + '/db.json';
    if (req.method === 'GET') {
      const cur = await L.readJson(path);
      if (!cur) return L.send(res, 200, { empty: true });
      return L.send(res, 200, { rev: cur.data.rev, updated: cur.data.updated, payload: cur.data.payload });
    }
    if (req.method === 'PUT') {
      const b = await L.body(req); const payload = b.payload;
      if (!payload || typeof payload !== 'object' || !payload.ct || !payload.iv) return L.send(res, 400, { error: 'Bad payload.' });
      if (JSON.stringify(payload).length > 4000000) return L.send(res, 413, { error: 'Your data is too large to sync (over 4 MB).' });
      const cur = await L.readJson(path); const curRev = cur ? cur.data.rev : 0;
      if (cur && Number(b.baseRev) !== curRev) return L.send(res, 409, { error: 'Another device saved newer data.', rev: curRev, updated: cur.data.updated });
      const next = { rev: curRev + 1, updated: Date.now(), payload };
      try { await L.writeJson(path, next, cur ? { ifMatch: cur.etag } : { allowOverwrite: false }); }
      catch (e) { return L.send(res, 409, { error: 'Another device saved at the same moment. Try again.' }); }
      return L.send(res, 200, { rev: next.rev, updated: next.updated });
    }
    if (req.method === 'DELETE') {
      await L.del(path, { access: 'private' }).catch(() => {}); return L.send(res, 200, { ok: true });
    }
    return L.send(res, 405, { error: 'Method not allowed.' });
  } catch (e) { console.error('sync', e); return L.send(res, 500, { error: 'Cloud storage is unavailable right now.' }); }
};
