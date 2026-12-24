/* Short-lived hand-over of an encrypted account bundle from a phone to a laptop that showed a QR code.
   The key is only in the QR code, so this server holds ciphertext it cannot open. Each bundle is read once and expires. */
const L = require('./_lib');
const SID = /^[A-Za-z0-9_-]{22,32}$/;
module.exports = async (req, res) => {
  try {
    const sid = new URL(req.url, 'http://x').searchParams.get('sid') || '';
    if (!SID.test(sid)) return L.send(res, 400, { error: 'Bad code.' });
    const path = 'link/' + L.sha('compound-link:' + sid).slice(0, 40) + '.json';
    if (req.method === 'GET') {
      const cur = await L.readJson(path); if (!cur) return L.send(res, 200, { ready: false });
      await L.del(path, { access: 'private' }).catch(() => {});
      if (Date.now() - cur.data.t > 10 * 60 * 1000) return L.send(res, 200, { ready: false, expired: true });
      return L.send(res, 200, { ready: true, payload: cur.data.payload });
    }
    if (req.method === 'POST') {
      const b = await L.body(req), p = b.payload;
      if (!p || typeof p !== 'object' || !p.ct || !p.iv) return L.send(res, 400, { error: 'Bad payload.' });
      if (JSON.stringify(p).length > 4000000) return L.send(res, 413, { error: 'Your data is too large to send this way. Use a backup file instead.' });
      try { await L.writeJson(path, { t: Date.now(), payload: p }, { allowOverwrite: false }); } catch (e) { return L.send(res, 409, { error: 'This code was already used. Show a new code on the laptop.' }); }
      return L.send(res, 200, { ok: true });
    }
    return L.send(res, 405, { error: 'Method not allowed.' });
  } catch (e) { console.error('link', e); return L.send(res, 500, { error: 'The link service is unavailable right now.' }); }
};
