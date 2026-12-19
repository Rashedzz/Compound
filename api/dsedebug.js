/* Temporary diagnostic: shows the raw shape of dse.com.bd live endpoints. */
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json'); const out = {};
  for (const p of ['/api/live/snapshot', '/api/live/companies/quotes']) {
    try { const r = await fetch('https://www.dse.com.bd' + p, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CompoundApp/3.0)', Accept: 'application/json' }, signal: AbortSignal.timeout(9000) }); const t = await r.text(); out[p] = { status: r.status, type: r.headers.get('content-type'), len: t.length, head: t.slice(0, 1800) }; } catch (e) { out[p] = { err: String(e.message || e) }; }
  }
  res.end(JSON.stringify(out));
};
