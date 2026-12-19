module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  try { const r = await fetch('https://www.dse.com.bd/api/live/snapshot', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CompoundApp/3.0)' }, signal: AbortSignal.timeout(9000) }); const j = await r.json(); const rows = j.prices.rows; res.end(JSON.stringify({ cols: j.prices.cols, gp: rows.find((x) => x[0] === 'GP'), brac: rows.find((x) => x[0] === 'BRACBANK'), r2: rows[2], n: rows.length })); } catch (e) { res.end(JSON.stringify({ err: String(e.message || e) })); }
};
