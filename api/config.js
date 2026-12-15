// Noor Online · 공개 설정 (브라우저에 내려줘도 되는 값만)
// Vercel 환경변수:
//   SUPABASE_URL, SUPABASE_ANON_KEY (또는 SUPABASE_PUBLISHABLE_KEY)
//   PADDLE_ENV = sandbox | production
//   PADDLE_CLIENT_TOKEN  (test_... / live_...)
//   AUTH_OTP_LENGTH      (선택) Supabase 이메일 코드 자릿수, 기본 6
//   PADDLE_PRICES        JSON 예: {"rug_r1":"pri_...","rug_r2":"pri_...","repent":"pri_..."}
// ⚠ SUPABASE_SERVICE_ROLE_KEY, PADDLE_WEBHOOK_SECRET 는 절대 여기서 내보내지 마세요.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let prices = {};
  try { prices = JSON.parse(process.env.PADDLE_PRICES || '{}') } catch (e) { prices = {} }
  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  res.status(200).json({
    supabaseUrl: supabaseUrl && supabaseKey ? supabaseUrl : '',
    supabaseKey: supabaseUrl && supabaseKey ? supabaseKey : '',
    paddleEnv: process.env.PADDLE_ENV === 'production' ? 'production' : 'sandbox',
    paddleToken: process.env.PADDLE_CLIENT_TOKEN || '',
    prices,
    otpLength: Math.min(10, Math.max(6, parseInt(process.env.AUTH_OTP_LENGTH || '6', 10) || 6))
  });
};
