// Noor Online · Paddle 웹훅 → Supabase purchases 테이블 기록
// 결제 성공 여부는 오직 이 서버 경로로만 확정합니다 (브라우저의 "결제 완료" 신호는 믿지 않음).
// Vercel 환경변수:
//   PADDLE_WEBHOOK_SECRET     Paddle > Developer tools > Notifications 의 secret key (pdl_ntfset_...)
//   PADDLE_PRICES             config.js 와 같은 JSON (상품 ↔ 가격 ID 대조용)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (또는 SUPABASE_SECRET_KEY)
const crypto = require('crypto');

// 서명은 "받은 그대로의 본문"으로 계산해야 하므로 스트림을 직접 읽습니다.
async function readRaw(req) {
  let raw = '';
  if (!req.readableEnded) {
    raw = await new Promise((ok, no) => {
      const chunks = [];
      req.on('data', c => chunks.push(typeof c === 'string' ? Buffer.from(c) : c));
      req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
      req.on('error', no);
    });
  }
  if (raw) return raw;
  try { // 플랫폼이 이미 본문을 읽어 둔 경우
    const b = req.body;
    if (typeof b === 'string') return b;
    if (Buffer.isBuffer(b)) return b.toString('utf8');
    if (b && typeof b === 'object') return JSON.stringify(b);
  } catch (e) {}
  return '';
}

// Paddle-Signature: ts=...;h1=...  (키 교체 중에는 h1 이 여러 개 올 수 있음)
function verify(header, raw, secret, toleranceSec = 300) {
  if (!header || !secret) return false;
  let ts = null; const sigs = [];
  for (const part of String(header).split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === 'ts') ts = v; else if (k === 'h1') sigs.push(v);
  }
  if (!ts || !sigs.length || !/^\d+$/.test(ts)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(ts + ':' + raw).digest('hex');
  const e = Buffer.from(expected, 'hex');
  return sigs.some(s => { try { const b = Buffer.from(s, 'hex'); return b.length === e.length && crypto.timingSafeEqual(b, e) } catch (_) { return false } });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  const SB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!secret || !SB || !KEY) return res.status(503).json({ error: 'not configured' });

  const raw = await readRaw(req);
  if (!verify(req.headers['paddle-signature'], raw, secret)) return res.status(401).json({ error: 'bad signature' });

  let ev; try { ev = JSON.parse(raw) } catch (e) { return res.status(400).json({ error: 'bad json' }) }
  const type = ev.event_type, d = ev.data || {};
  if (!['transaction.completed', 'transaction.paid'].includes(type)) return res.status(200).json({ ok: true, ignored: type });

  const cd = d.custom_data || {};
  const userId = UUID.test(String(cd.user_id || '')) ? cd.user_id : null;
  const item = String(cd.item || '').slice(0, 40);
  let prices = {}; try { prices = JSON.parse(process.env.PADDLE_PRICES || '{}') } catch (e) {}
  const paidPriceIds = (d.items || []).map(it => it && it.price && it.price.id).filter(Boolean);
  // customData 조작 방지: 실제로 결제된 가격 ID가 해당 상품의 가격 ID와 같아야 지급
  const priceOk = !!prices[item] && paidPriceIds.includes(prices[item]);
  const status = !userId ? 'no_user' : !priceOk ? 'price_mismatch' : (d.status || (type === 'transaction.completed' ? 'completed' : 'paid'));
  const totals = (d.details && d.details.totals) || {};

  const row = {
    txn_id: String(d.id || ev.event_id),
    user_id: userId,
    item,
    amount: totals.grand_total != null ? String(totals.grand_total) : (totals.total != null ? String(totals.total) : null),
    currency: d.currency_code || null,
    status,
    paddle_customer_id: d.customer_id || null,
    raw: d
  };
  const headers = { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' };
  if (/^eyJ/.test(KEY)) headers.Authorization = 'Bearer ' + KEY; // 기존 service_role(JWT) 키일 때만
  try {
    const r = await fetch(SB.replace(/\/$/, '') + '/rest/v1/purchases?on_conflict=txn_id', { method: 'POST', headers, body: JSON.stringify(row) });
    if (!r.ok) { const t = await r.text(); console.error('supabase insert failed', r.status, t.slice(0, 300)); return res.status(500).json({ error: 'store' }) }
  } catch (e) { console.error(e); return res.status(500).json({ error: 'store' }) }
  // 회개의 기부(금·낙타·양): 결제가 확정된 경우에만 공유 장부(배너·명단)에 기록
  const DON = { don_gold: ['gold', 100], don_camel: ['camel', 50], don_sheep: ['sheep', 30] };
  const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, K2 = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  // 속죄 기부(문 밖 피드야 함 b=0 · 하람 청소원 b=1): sq_<금액>
  const SQ_TIERS = [1, 5, 10, 50, 100, 1000]; // USD
  const sqm = /^sq_(\d+)$/.exec(item), sqA = sqm ? Number(sqm[1]) : 0;
  const isSq = !!sqm && SQ_TIERS.includes(sqA);
  if ((DON[item] || isSq) && ['completed', 'paid'].includes(status) && U && K2) {
    const sv = Number(cd.s), bb = Number(cd.b);
    const e = DON[item]
      ? { id: row.txn_id.slice(0, 24), n: String(cd.n || '—').slice(0, 16), a: DON[item][1], b: 3, k: DON[item][0], s: sv >= 1 && sv <= 6 ? sv : 1, t: Date.now() }
      : { id: row.txn_id.slice(0, 24), n: String(cd.n || '—').slice(0, 16), a: sqA, b: bb === 0 ? 0 : 1, s: sv >= 1 && sv <= 6 ? sv : 1, t: Date.now() };
    const key = 'sadaqa:usd:' + Math.floor((Date.now() + 3 * 3600e3) / 864e5);
    const rc = cmd => fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + K2, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    try {
      const cur = await (await rc(['LRANGE', key, 0, -1])).json();
      if (!(cur.result || []).some(x => { try { return JSON.parse(x).id === e.id } catch (_) { return false } })) {
        await rc(['RPUSH', key, JSON.stringify(e)]); await rc(['EXPIRE', key, 172800]);
      }
    } catch (err) { console.error('ledger push failed', err) }
  }
  return res.status(200).json({ ok: true, status });
}

module.exports = handler;
module.exports.verify = verify;
module.exports.config = { api: { bodyParser: false } };
