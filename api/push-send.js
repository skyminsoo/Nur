// Noor Online · 기도 알림 발송 — Supabase 예약 작업(1분마다)이 보낼 사람이 있을 때만 호출합니다.
// 비밀번호는 supabase/prayer-alarm.sql 이 자동으로 만들어 push_config 표에 넣어 두므로 따로 설정할 것이 없습니다.
const crypto = require('crypto');
const N = require('./_push.js');
const same = (a, b) => { const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(x, y) };
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!N.ready()) return res.status(501).json({ error: 'not configured' });
  const started = Date.now(), out = { sent: 0, late: 0, gone: 0, fail: 0 };
  try {
    const cfg = await N.db('push_config?id=eq.1&select=secret'), given = String(req.headers['x-push-secret'] || '');
    if (!cfg || !cfg[0] || !given || !same(given, cfg[0].secret)) return res.status(401).json({ error: 'no' });
    const one = async r => {
      const now = Date.now(), due = Date.parse(r.next_at), q = 'push_subs?endpoint=eq.' + encodeURIComponent(r.endpoint);
      const n = N.nextAlarm({ lat: r.lat, lon: r.lon, zone: r.zone, on: r.prayers, lead: r.lead }, Math.max(now, due) + 1000);
      // 먼저 다음 시각으로 넘긴 쪽만 보냄 → 겹쳐 실행돼도 한 번만 울림
      const got = await N.db(q + '&next_at=eq.' + encodeURIComponent(r.next_at), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ next_at: n ? new Date(n.at).toISOString() : null, next_key: n ? n.key : null }) });
      if (!got || !got.length) return;
      if (now - due > 10 * 6e4) { out.late++; return } // 너무 늦은 알림은 보내지 않음
      const st = await N.push({ endpoint: r.endpoint, keys: r.keys }, N.message(r, r.next_key, due + r.lead * 6e4));
      if (st < 300) out.sent++; else if (st === 404 || st === 410) { out.gone++; await N.db(q, { method: 'DELETE' }) } else { out.fail++; console.error('push status', st, new URL(r.endpoint).hostname) }
    };
    while (Date.now() - started < 8000) {
      const rows = await N.db('push_subs?next_at=lte.' + encodeURIComponent(new Date().toISOString()) + '&order=next_at.asc&limit=200&select=*');
      if (!rows || !rows.length) break;
      for (let i = 0; i < rows.length; i += 25) await Promise.all(rows.slice(i, i + 25).map(r => one(r).catch(e => { out.fail++; console.error('push', e.message) })));
      if (rows.length < 200) break;
    }
    return res.status(200).json(out);
  } catch (e) { console.error('push-send', e.message); return res.status(500).json({ error: 'server' }) }
};
