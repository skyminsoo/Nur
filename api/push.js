// Noor Online · 기도 알림 신청/해제
//  GET                         → { key }  브라우저가 알림을 신청할 때 쓰는 공개 키
//  POST { action:'save', ... } → 신청·변경   { action:'del', endpoint } → 해제   { action:'test', sub, lang } → 시험 알림
const net = require('net');
const N = require('./_push.js');
const okSub = s => {
  try {
    if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1000 || !s.keys) return false;
    const u = new URL(s.endpoint), h = u.hostname;
    if (u.protocol !== 'https:' || u.port || u.username || !h.includes('.') || net.isIP(h) || h.startsWith('[') || /\.(local|internal|localhost)$/.test(h)) return false;
    const k = Buffer.from(String(s.keys.p256dh), 'base64url');
    return k.length === 65 && k[0] === 4 && Buffer.from(String(s.keys.auth), 'base64url').length === 16;
  } catch (e) { return false }
};
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!N.ready()) return res.status(501).json({ error: 'not configured' });
  if (req.method === 'GET') {
    // 표가 아직 없으면(SQL 미실행) 503 → 게임은 '켜 둔 동안만' 알림으로 동작
    try { await N.db('push_subs?select=endpoint&limit=1') } catch (e) { console.error('push table', e.message); return res.status(503).json({ error: 'no table' }) }
    return res.status(200).json({ key: N.vapid().pub });
  }
  if (req.method !== 'POST') return res.status(405).end();
  let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}) } catch (e) { return res.status(400).json({ error: 'bad' }) }
  try {
    if (b.action === 'del') {
      if (typeof b.endpoint !== 'string' || !b.endpoint || b.endpoint.length > 1000) return res.status(400).json({ error: 'bad' });
      await N.db('push_subs?endpoint=eq.' + encodeURIComponent(b.endpoint), { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }
    if (!okSub(b.sub)) return res.status(400).json({ error: 'bad sub' });
    const sub = { endpoint: b.sub.endpoint, keys: { p256dh: String(b.sub.keys.p256dh), auth: String(b.sub.keys.auth) } };
    const lang = N.TXT[b.lang] ? b.lang : 'en';
    if (b.action === 'test') { const st = await N.push(sub, N.testMessage(lang), 60); return res.status(st < 300 ? 200 : 502).json({ ok: st < 300, status: st }) }
    if (b.action !== 'save') return res.status(400).json({ error: 'bad' });
    const lat = Math.round(+b.lat * 100) / 100, lon = Math.round(+b.lon * 100) / 100, lead = [0, 5, 10, 15, 30].includes(+b.lead) ? +b.lead : 0;
    const on = N.ORDER.filter(k => Array.isArray(b.on) && b.on.includes(k));
    if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || !on.length) return res.status(400).json({ error: 'bad' });
    const zone = String(b.zone || '').slice(0, 60); try { N.offset(zone, Date.now()) } catch (e) { return res.status(400).json({ error: 'bad zone' }) }
    const row = { endpoint: sub.endpoint, keys: sub.keys, lat, lon, zone, label: String(b.label || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 40), prayers: on, lead, lang, updated_at: new Date().toISOString() };
    const n = N.nextAlarm({ lat, lon, zone, on, lead }, Date.now());
    row.next_at = n ? new Date(n.at).toISOString() : null; row.next_key = n ? n.key : null;
    await N.db('push_subs?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) });
    return res.status(200).json({ ok: true, next: n && { at: n.at, key: n.key } });
  } catch (e) { console.error('push', e.message); return res.status(500).json({ error: 'server' }) }
};
