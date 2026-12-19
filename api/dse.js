/* Reads the Dhaka Stock Exchange public "latest share price" table and returns it as JSON. Never invents data. */
const UA = 'Mozilla/5.0 (compatible; CompoundApp/3.0)';
const SOURCES = ['https://www.dsebd.org/latest_share_price_scroll_l.php', 'https://dsebd.org/latest_share_price_scroll_l.php'];
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = (s) => { const v = parseFloat(String(s).replace(/,/g, '')); return isFinite(v) ? v : NaN; };

function parse(html) {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || []; let idx = null; const items = [];
  for (const r of rows) {
    const cells = (r.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(strip); if (cells.length < 8) continue;
    const up = cells.map((c) => c.toUpperCase());
    if (up.some((c) => c.indexOf('TRADING CODE') >= 0)) {
      const f = (re) => up.findIndex((c) => re.test(c));
      idx = { code: f(/TRADING CODE/), ltp: f(/^LTP/), high: f(/^HIGH/), low: f(/^LOW/), close: f(/^CLOSEP/), ycp: f(/^YCP/), trade: f(/^TRADE/), vol: f(/^VOLUME/), val: f(/^VALUE/) }; continue;
    }
    const m = idx || { code: 1, ltp: 2, high: 3, low: 4, close: 5, ycp: 6, trade: 8, val: 9, vol: 10 };
    const sym = (cells[m.code] || '').trim(); if (!/^[A-Za-z0-9&._-]{2,24}$/.test(sym)) continue;
    const ltp = num(cells[m.ltp]), high = num(cells[m.high]), low = num(cells[m.low]), close = num(cells[m.close]), ycp = num(cells[m.ycp]);
    if (!(ltp > 0)) continue; if (high > 0 && low > 0 && (ltp > high * 1.0001 || ltp < low * 0.9999)) continue; // sanity: LTP must sit inside the day's range
    items.push({ sym: sym.toUpperCase(), c: ltp, ltp, high: high || null, low: low || null, close: close > 0 ? close : null, ycp: ycp > 0 ? ycp : null, change: ycp > 0 ? Math.round((ltp - ycp) / ycp * 10000) / 100 : null, trades: num(cells[m.trade]) || null, volume: num(cells[m.vol]) || null });
  }
  return items;
}
function asOf(html) {
  const t = strip(html); const m = /Latest Share Price (?:On|as on|of)?\s*([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})(?:\s+at\s+(\d{1,2}:\d{2}\s*[AP]M))?/i.exec(t) || /([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})\s+at\s+(\d{1,2}:\d{2}\s*[AP]M)/i.exec(t);
  if (!m) return { text: '', date: '' };
  const d = new Date(m[1].replace(',', '') + ' 12:00 UTC'); const date = isNaN(d) ? '' : d.toISOString().slice(0, 10);
  return { text: m[1] + (m[2] ? ' ' + m[2] : ''), date };
}
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Access-Control-Allow-Origin', '*');
  let html = '', lastErr = '';
  for (const url of SOURCES) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(9000) }); if (r.ok) { html = await r.text(); if (html.length > 5000) break; } else lastErr = 'HTTP ' + r.status; } catch (e) { lastErr = String(e && e.message || e); }
  }
  if (!html) { res.statusCode = 502; return res.end(JSON.stringify({ error: 'Could not reach the Dhaka Stock Exchange site.', detail: lastErr })); }
  const items = parse(html); const when = asOf(html);
  if (items.length < 50) { res.statusCode = 502; return res.end(JSON.stringify({ error: 'Could not read the DSE price table, so no prices are shown.', rows: items.length })); }
  const q = req.query || {}; const date = when.date || new Date().toISOString().slice(0, 10);
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
  if (q.symbol) { const s = String(q.symbol).toUpperCase(); const it = items.find((x) => x.sym === s); if (!it) { res.statusCode = 404; return res.end(JSON.stringify({ error: s + ' is not in the DSE price list.', listed: false })); } return res.end(JSON.stringify({ listed: true, asOf: when.text, date, item: it, source: 'dsebd.org' })); }
  if (q.format === 'feed') return res.end(JSON.stringify(items.map((x) => ({ sym: x.sym, c: x.c, d: date }))));
  return res.end(JSON.stringify({ asOf: when.text, date, count: items.length, source: 'dsebd.org', items }));
};
