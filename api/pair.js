// Noor Online · 다른 기기 로그인 전달 (PC에서 요청 → 폰에서 메일 링크 클릭 → PC 로그인)
// 폰이 암호화한 로그인 토큰을 잠깐(3분) 맡아 두었다가, PC가 한 번 가져가면 바로 지웁니다.
// 암호 키는 메일 링크에만 들어 있어 서버는 내용을 읽을 수 없습니다 (AES-GCM, 브라우저에서 암복호화).
// 환경변수: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (또는 KV_REST_API_URL / KV_REST_API_TOKEN)
// 없으면 501을 돌려주고, 게임은 Supabase Realtime으로만 전달합니다.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const K = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!U || !K) return res.status(501).json({ error: 'store not configured' });
  const r = cmd => fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then(x => x.json());
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = String(b.id || ''), iv = String(b.iv || ''), c = String(b.c || '');
      if (!/^[0-9a-f]{32}$/.test(id) || !/^[0-9a-f]{24}$/.test(iv) || !/^[A-Za-z0-9+/=]{20,12000}$/.test(c)) return res.status(400).json({ error: 'bad' });
      await r(['SET', 'pair:' + id, JSON.stringify({ iv, c }), 'EX', 180, 'NX']);
      return res.status(200).json({ ok: true });
    }
    const id = String((req.query && req.query.id) || '');
    if (!/^[0-9a-f]{32}$/.test(id)) return res.status(400).json({ error: 'bad' });
    const out = await r(['GETDEL', 'pair:' + id]);
    if (!out || !out.result) return res.status(204).end();
    return res.status(200).send(out.result);
  } catch (e) { return res.status(500).json({ error: 'store error' }) }
};
