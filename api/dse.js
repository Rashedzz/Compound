/* Reads the Dhaka Stock Exchange's live data feed (dse.com.bd) and returns it as JSON. Never invents or estimates data. */
const UA = 'Mozilla/5.0 (compatible; CompoundApp/3.0)';
const URL_SNAPSHOT = 'https://www.dse.com.bd/api/live/snapshot';
const r2 = (n) => Math.round(n * 100) / 100;

function parse(j) {
  const p = j && j.prices; if (!p || !Array.isArray(p.cols) || !Array.isArray(p.rows)) return null;
  const ix = {}; p.cols.forEach((c, i) => { ix[c] = i; }); if (ix.code == null || ix.ltp == null) return null;
  const items = [];
  for (const r of p.rows) {
    const ltp = Number(r[ix.ltp]); const sym = String(r[ix.code] || '').toUpperCase(); if (!sym || !(ltp > 0)) continue;
    const g = (k) => { const v = Number(r[ix[k]]); return isFinite(v) && v > 0 ? v : null; };
    const pct = Number(r[ix.percent]);
    items.push({ sym, c: ltp, ltp, high: g('high'), low: g('low'), open: g('open'), close: g('close'), ycp: g('ycp'), change: isFinite(pct) ? r2(pct) : null, volume: g('volume'), trades: g('trades'), valueMn: g('value'), category: ix.category != null ? r[ix.category] : null, sector: ix.sector != null ? r[ix.sector] : null });
  }
  const m = j.market || {}, s = (p.session || m.session || {});
  return { items, date: s.sessionDate || '', asOf: (m.totals && m.totals.tradeTime) || s.sessionDate || '', open: !!s.isOpen, phase: s.phase || '', indices: (m.indices || []).map((x) => ({ key: x.key, value: r2(x.value), change: r2(x.change), percent: r2(x.percent) })) };
}
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Access-Control-Allow-Origin', '*');
  let data = null, lastErr = '';
  try { const r = await fetch(URL_SNAPSHOT, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(9000) }); if (r.ok) data = parse(await r.json()); else lastErr = 'HTTP ' + r.status; } catch (e) { lastErr = String(e && e.message || e); }
  if (!data) { res.statusCode = 502; return res.end(JSON.stringify({ error: 'Could not read live prices from the Dhaka Stock Exchange, so none are shown.', detail: lastErr })); }
  if (data.items.length < 100) { res.statusCode = 502; return res.end(JSON.stringify({ error: 'The exchange feed looked incomplete, so no prices are shown.', rows: data.items.length })); }
  const q = req.query || {}; const date = data.date || new Date().toISOString().slice(0, 10);
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  if (q.symbol) { const s = String(q.symbol).toUpperCase(); const it = data.items.find((x) => x.sym === s); if (!it) { res.statusCode = 404; return res.end(JSON.stringify({ error: s + ' is not in the DSE price list.', listed: false })); } return res.end(JSON.stringify({ listed: true, asOf: data.asOf, date, marketOpen: data.open, item: it, source: 'dse.com.bd' })); }
  if (q.market) return res.end(JSON.stringify({ asOf: data.asOf, date, marketOpen: data.open, phase: data.phase, indices: data.indices, source: 'dse.com.bd' }));
  return res.end(JSON.stringify({ asOf: data.asOf, date, marketOpen: data.open, count: data.items.length, source: 'dse.com.bd', indices: data.indices, items: data.items }));
};
