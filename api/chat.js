/* Bizly general chat through Vercel AI Gateway. Requires a signed-in cloud account and is rate limited per user per day. */
const L = require('./_lib');
const MODEL = 'anthropic/claude-haiku-5.5'; const DAILY = 80;
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { error: 'Method not allowed.' });
    if (!process.env.AI_GATEWAY_API_KEY) return L.send(res, 503, { error: 'Chat is not set up.' });
    const a = await L.authenticate(req, res, false); if (!a) return;
    const b = await L.body(req); const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-8).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return L.send(res, 400, { error: 'Nothing to answer.' });
    const day = new Date().toISOString().slice(0, 10); const cp = 'u/' + a.uk + '/chat-' + day + '.json'; const c = await L.readJson(cp); const n = c ? c.data.n : 0;
    if (n >= DAILY) return L.send(res, 429, { error: 'Daily chat limit reached. It resets tomorrow.' });
    const ctx = typeof b.context === 'string' ? b.context.slice(0, 1800) : '';
    const system = 'You are Bizly, the voice assistant inside Compound, a personal money manager used by a business leader in Bangladesh. You can talk about any topic, not only money. Today is ' + (b.today || day) + '. Your replies are spoken aloud, so keep them short: usually one to three sentences, plain words, no markdown, no lists, no emojis. Reply in the language the user spoke (English or Bangla). Be warm, direct and honest. Say when you are unsure and do not invent facts, prices or figures; you have no live market data in chat. For money, tax or legal topics give practical general information and say you are not a licensed adviser only when it matters. You cannot perform actions in the app from chat; app commands are handled elsewhere.' + (ctx ? '\n\nThe user\'s own money summary, use it only if relevant and never repeat it unprompted:\n' + ctx : '');
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AI_GATEWAY_API_KEY }, body: JSON.stringify({ model: MODEL, max_tokens: 500, messages: [{ role: 'system', content: system }].concat(msgs) }), signal: AbortSignal.timeout(25000) });
    if (!r.ok) { const t = await r.text().catch(() => ''); console.error('gateway', r.status, t.slice(0, 300)); return L.send(res, r.status === 402 || r.status === 429 ? 503 : 502, { error: r.status === 402 ? 'The AI budget is used up for now.' : 'The AI service did not answer. Try again.' }); }
    const j = await r.json(); const reply = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!reply) return L.send(res, 502, { error: 'Empty answer.' });
    L.writeJson(cp, { n: n + 1 }).catch(() => {});
    return L.send(res, 200, { reply: String(reply).trim(), left: DAILY - n - 1 });
  } catch (e) { console.error('chat', e); return L.send(res, 500, { error: 'Chat is unavailable right now.' }); }
};
