/* Temporary diagnostic: finds how dse.com.bd loads its price table. Removed once the real source is wired. */
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json'); const out = { pages: [] };
  const get = async (u) => { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CompoundApp/3.0)', Accept: '*/*' }, signal: AbortSignal.timeout(9000) }); const t = await r.text(); return { u, status: r.status, type: r.headers.get('content-type'), len: t.length, t }; } catch (e) { return { u, err: String(e.message || e), t: '' }; } };
  const p = await get('https://www.dse.com.bd/markets/latest-share-price'); out.pages.push({ u: p.u, status: p.status, len: p.len, err: p.err });
  const scripts = Array.from(new Set((p.t.match(/\/_next\/static\/[^"'\s)]+\.js/g) || []).concat(p.t.match(/src="([^"]+\.js[^"]*)"/g) || []))).slice(0, 40); out.scripts = scripts.length;
  const cands = new Set(); (p.t.match(/["'`](\/api\/[A-Za-z0-9_\-\/?=&.]+)["'`]/g) || []).forEach((x) => cands.add(x)); (p.t.match(/https?:\/\/[A-Za-z0-9.\-]+\/[A-Za-z0-9_\-\/.]*(?:price|share|quote|market)[A-Za-z0-9_\-\/.?=&]*/gi) || []).forEach((x) => cands.add(x));
  for (const s of scripts.slice(0, 25)) { const u = s.replace(/^src="|"$/g, ''); const full = u.startsWith('http') ? u : 'https://www.dse.com.bd' + (u.startsWith('/') ? '' : '/') + u; const j = await get(full); (j.t.match(/["'`](\/api\/[A-Za-z0-9_\-\/?=&.${}]+)["'`]/g) || []).forEach((x) => cands.add(x)); (j.t.match(/["'`]https?:\/\/[A-Za-z0-9.\-]+\/[^"'`\s]{0,100}["'`]/g) || []).filter((x) => /price|share|quote|market|ltp|live|dse/i.test(x)).forEach((x) => cands.add(x)); if (/Loading live prices/.test(j.t)) out.loadingFile = full; const m = /.{200}Loading live prices.{300}/s.exec(j.t); if (m) out.loadingCtx = m[0]; }
  out.candidates = Array.from(cands).slice(0, 80); out.head = p.t.slice(0, 600);
  res.end(JSON.stringify(out));
};
