module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  try {
    const r = await fetch('https://www.dse.com.bd/api/live/snapshot', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CompoundApp/3.0)' }, signal: AbortSignal.timeout(9000) }); const j = await r.json(); const out = {};
    const walk = (o, p, d) => { if (d > 3 || o == null) return; if (Array.isArray(o)) { out[p] = 'array[' + o.length + '] first=' + JSON.stringify(o[0]).slice(0, 400); return; } if (typeof o === 'object') { Object.keys(o).forEach((k) => walk(o[k], p + '.' + k, d + 1)); return; } out[p] = JSON.stringify(o).slice(0, 80); };
    walk(j, '$', 0); res.end(JSON.stringify(out));
  } catch (e) { res.end(JSON.stringify({ err: String(e.message || e) })); }
};
