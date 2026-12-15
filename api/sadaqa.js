// 누르 온라인 · 사다카 공유 장부 (Vercel Serverless + Upstash Redis REST)
// 환경변수: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN  (또는 KV_REST_API_URL / KV_REST_API_TOKEN)
// ⚠ 실결제를 붙이면 POST는 PG 결제 검증(서버) 후에만 기록되도록 바꿔야 합니다. 지금은 테스트용.
const day = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5); // 메카 시각 자정 기준
module.exports = async (req, res) => {
  const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const K = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  res.setHeader('Cache-Control', 'no-store');
  if (!U || !K) return res.status(503).json({ error: 'store not configured' });
  const r = cmd => fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then(x => x.json());
  const key = 'sadaqa:usd:' + day(); // v40: 기부 단위 USD (원화 기록과 분리)
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const e = { id: String(b.id || '').slice(0, 24), n: String(b.n || '—').slice(0, 16), a: Number(b.a), b: Number(b.b), s: Number(b.s), t: Date.now() };
      // b: 0 피디야 함 · 1 하람 청소원 · 2 (예비) · 3 회개의 기부(금 $100 · 낙타 $50 · 양 $30, k = gold|camel|sheep)
      const DON = { gold: 100, camel: 50, sheep: 30 };
      if (e.b === 3) e.k = String(b.k || '');
      // 실결제(Paddle)에 해당 품목 가격이 등록돼 있으면, 그 기부는 결제 웹훅만 기록할 수 있음 (가짜 기록 방지)
      let prices = {}; try { prices = JSON.parse(process.env.PADDLE_PRICES || '{}') } catch (_) {}
      const paidItem = e.b === 3 ? 'don_' + e.k : 'sq_' + e.a;
      if (process.env.PADDLE_WEBHOOK_SECRET && prices[paidItem]) return res.status(403).json({ error: 'paid donations are recorded by the payment webhook' });
      const okAmt = e.b === 3 ? DON[e.k] === e.a : (Number.isInteger(e.a) && e.a >= 1 && e.a <= 1000 && [0, 1, 2].includes(e.b));
      if (!e.id || !okAmt || !(e.s >= 1 && e.s <= 6)) return res.status(400).json({ error: 'bad entry' });
      await r(['RPUSH', key, JSON.stringify(e)]); await r(['EXPIRE', key, 172800]); await r(['LTRIM', key, -2000, -1]);
      return res.status(200).json({ ok: true, e });
    }
    const out = await r(['LRANGE', key, 0, -1]);
    const list = (out.result || []).map(s => { try { return JSON.parse(s) } catch (_) { return null } }).filter(Boolean);
    return res.status(200).json({ day: day(), list });
  } catch (err) { return res.status(500).json({ error: 'store error' }) }
};
