/* Daily 08:00 Dhaka run: sends a silent-content push listing which reminder ids are due; the phone shows the titles it already has. */
const webpush = require('web-push'); const L = require('./_lib'); const { list } = require('@vercel/blob');
module.exports = async (req, res) => {
  if (!process.env.CRON_SECRET || !L.safeEq(req.headers.authorization || '', 'Bearer ' + process.env.CRON_SECRET)) return L.send(res, 401, { error: 'Not allowed.' });
  if (!process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_PUBLIC_KEY) return L.send(res, 500, { error: 'Push keys missing.' });
  webpush.setVapidDetails('mailto:noreply@compound.invalid', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const now = Date.now(); let users = 0, sentN = 0, dropped = 0; let cursor;
  try {
    do {
      const page = await list({ prefix: 'u/', cursor, limit: 500 }); cursor = page.cursor;
      for (const b of page.blobs.filter((x) => /\/push\.json$/.test(x.pathname))) {
        const cur = await L.readJson(b.pathname); if (!cur || !cur.data.sub) continue; users++;
        const sent = cur.data.sent || {}; const due = (cur.data.items || []).filter((i) => i.fireAt <= now + 12 * 3600e3 && now <= i.expire && !sent[i.id]);
        if (!due.length) continue;
        try {
          await webpush.sendNotification(cur.data.sub, JSON.stringify({ ids: due.map((i) => i.id) }), { TTL: 12 * 3600, urgency: 'normal' });
          due.forEach((i) => { sent[i.id] = now; }); Object.keys(sent).forEach((k) => { if (now - sent[k] > 14 * 86400e3) delete sent[k]; });
          cur.data.sent = sent; await L.writeJson(b.pathname, cur.data); sentN++;
        } catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) { await L.del(b.pathname, { access: 'private' }).catch(() => {}); dropped++; } else console.error('push fail', e && e.statusCode); }
      }
    } while (cursor);
    try { const lp = await list({ prefix: 'link/', limit: 500 }); for (const b of lp.blobs) if (now - new Date(b.uploadedAt).getTime() > 3600e3) await L.del(b.pathname, { access: 'private' }).catch(() => {}); } catch (e) { /* cleanup is best effort */ }
    return L.send(res, 200, { users, sent: sentN, dropped });
  } catch (e) { console.error('cron', e); return L.send(res, 500, { error: 'Cron failed.' }); }
};
