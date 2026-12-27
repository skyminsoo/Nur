// Noor Online · 기도 알림 공통 코드 (밑줄로 시작하는 파일은 주소로 열리지 않음)
// 추가 환경변수 없음: 이미 있는 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 만 사용
//  - 푸시 서명 키(VAPID)는 서비스 키에서 계산해 만듦. 따로 정하고 싶으면 VAPID_PRIVATE_KEY(base64url 32바이트)
const crypto = require('crypto');
const SB = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SK = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const ready = () => !!(SB && SK);
const b64u = b => Buffer.from(b).toString('base64url');

/* ---- Supabase REST ---- */
async function db(path, opt = {}) {
  const h = { apikey: SK, 'Content-Type': 'application/json', ...(opt.headers || {}) };
  if (!SK.startsWith('sb_')) h.Authorization = 'Bearer ' + SK;
  const r = await fetch(SB + '/rest/v1/' + path, { ...opt, headers: h });
  const t = await r.text();
  if (!r.ok) { const e = new Error('db ' + r.status + ' ' + t.slice(0, 200)); e.status = r.status; throw e }
  return t ? JSON.parse(t) : null;
}

/* ---- 기도 시간 (게임 index.html 의 prayerTimes 와 같은 계산) ---- */
const R = Math.PI / 180, n180 = x => ((x + 180) % 360 + 360) % 360 - 180;
function solar(ms) {
  const d = ms / 864e5 - 10957.5, g = R * (357.529 + .98560028 * d), q = 280.459 + .98564736 * d, l = R * (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)), e = R * (23.439 - 3.6e-7 * d);
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R, dec = Math.asin(Math.sin(e) * Math.sin(l));
  return { dec, eqt: n180(q - ra) / 15 };
}
function prayerTimes(ms, lat, lon, tz) {
  const lo = new Date(ms + tz * 36e5), base = Date.UTC(lo.getUTCFullYear(), lo.getUTCMonth(), lo.getUTCDate()) - tz * 36e5;
  const s = solar(base + 12 * 36e5), la = lat * R, noon = 12 + tz - lon / 15 - s.eqt;
  const H = a => Math.acos(Math.max(-1, Math.min(1, (Math.sin(a) - Math.sin(la) * Math.sin(s.dec)) / (Math.cos(la) * Math.cos(s.dec))))) / R / 15;
  const asr = Math.atan(1 / (1 + Math.tan(Math.abs(la - s.dec)))), t = h => base + h * 36e5;
  return { fajr: t(noon - H(-18 * R)), dhuhr: t(noon + .03), asr: t(noon + H(asr)), maghrib: t(noon + H(-.833 * R)), isha: t(noon + H(-17 * R)) };
}
const ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
function offset(zone, ms) { // IANA 시간대 → 그 시각의 UTC 차이(시간). 서머타임 자동 반영
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms)).forEach(x => p[x.type] = +x.value);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1e3) * 1e3) / 9e5) / 4;
}
function nextAlarm(a, after) { // a: {lat,lon,zone,on:[...],lead(분)} → {at,key,t}
  let best = null;
  for (let i = -1; i <= 2; i++) {
    const day = after + i * 864e5, p = prayerTimes(day, a.lat, a.lon, offset(a.zone, day));
    for (const k of ORDER) { if (!a.on.includes(k)) continue; const at = p[k] - a.lead * 6e4; if (at > after && (!best || at < best.at)) best = { at, key: k, t: p[k] } }
  }
  return best;
}

/* ---- 알림 문구 ---- */
const TXT = {
  ko: { P: { fajr: '새벽(파즈르)', dhuhr: '정오(주흐르)', asr: '오후(아스르)', maghrib: '일몰(마그립)', isha: '밤(이샤)' }, now: '{p} 예배 시간이에요', pre: '{p} 예배 {n}분 전이에요', b: '{c} {t} · 누르 온라인에서 함께 기도해요', test: '알림이 잘 켜졌어요', testB: '기도 시간마다 이렇게 알려 드릴게요' },
  en: { P: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'It is time for {p}', pre: '{p} in {n} minutes', b: '{c} {t} · Pray together in Noor Online', test: 'Prayer alerts are on', testB: 'We will let you know like this at prayer time' },
  ar: { P: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }, now: 'حان وقت صلاة {p}', pre: 'صلاة {p} بعد {n} دقيقة', b: '{c} {t} · لنصلِّ معًا في نور أونلاين', test: 'تم تفعيل تنبيهات الصلاة', testB: 'سنذكّرك هكذا عند دخول وقت الصلاة' },
  zh: { P: { fajr: '晨礼', dhuhr: '晌礼', asr: '晡礼', maghrib: '昏礼', isha: '宵礼' }, now: '{p}时间到了', pre: '距{p}还有{n}分钟', b: '{c} {t} · 在 Noor Online 一起礼拜', test: '礼拜提醒已开启', testB: '到礼拜时间会这样提醒您' },
  my: { P: { fajr: 'ဖဂျ်ရ်', dhuhr: 'ဇုဟ်ရ်', asr: 'အဆ်ရ်', maghrib: 'မဂ်ရိဗ်', isha: 'အီရှာ' }, now: '{p} ဝတ်ပြုချိန် ရောက်ပါပြီ', pre: '{p} ဝတ်ပြုချိန် {n} မိနစ်အလို', b: '{c} {t} · Noor Online တွင် အတူဝတ်ပြုပါ', test: 'ဝတ်ပြုချိန် သတိပေးချက် ဖွင့်ပြီးပါပြီ', testB: 'ဝတ်ပြုချိန်တိုင်း ဤသို့ အသိပေးပါမည်' }
};
const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
function message(row, key, t) {
  const x = TXT[row.lang] || TXT.en, z = offset(row.zone, t), d = new Date(t + z * 36e5), hm = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  return { title: fill(row.lead ? x.pre : x.now, { p: x.P[key], n: row.lead }), body: fill(x.b, { c: row.label || '', t: hm }).trim(), tag: 'noor-prayer', dir: row.lang === 'ar' ? 'rtl' : 'ltr', lang: row.lang, at: t };
}
function testMessage(lang) { const x = TXT[lang] || TXT.en; return { title: x.test, body: x.testB, tag: 'noor-test', dir: lang === 'ar' ? 'rtl' : 'ltr', lang } }

/* ---- Web Push (RFC 8291 암호화 + RFC 8292 서명) ---- */
let VK = null;
function vapid() {
  if (VK) return VK;
  const e = crypto.createECDH('prime256v1');
  e.setPrivateKey(process.env.VAPID_PRIVATE_KEY ? Buffer.from(process.env.VAPID_PRIVATE_KEY, 'base64url') : crypto.createHmac('sha256', SK).update('noor-online-vapid-v1').digest());
  const pub = e.getPublicKey(), d = Buffer.concat([Buffer.alloc(32), e.getPrivateKey()]).subarray(-32);
  const key = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)), d: b64u(d) } });
  return VK = { pub: b64u(pub), key };
}
function encrypt(sub, text) {
  const ua = Buffer.from(sub.keys.p256dh, 'base64url'), auth = Buffer.from(sub.keys.auth, 'base64url'), me = crypto.createECDH('prime256v1'), as = me.generateKeys(), salt = crypto.randomBytes(16);
  const hk = (ikm, s, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const ikm = hk(me.computeSecret(ua), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32);
  const cek = hk(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hk(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce), body = Buffer.concat([c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([as.length]), as, body]);
}
async function push(sub, msg, ttl = 600) { // → HTTP 상태 코드
  const v = vapid(), u = new URL(sub.endpoint);
  const h = b64u('{"typ":"JWT","alg":"ES256"}') + '.' + b64u(JSON.stringify({ aud: u.origin, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: 'mailto:nur.online26@gmail.com' }));
  const sig = crypto.sign('sha256', Buffer.from(h), { key: v.key, dsaEncoding: 'ieee-p1363' });
  const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${h}.${b64u(sig)}, k=${v.pub}` }, body: encrypt(sub, JSON.stringify(msg)) });
  return r.status;
}
module.exports = { ready, db, nextAlarm, prayerTimes, offset, message, testMessage, push, vapid, encrypt, ORDER, TXT };
