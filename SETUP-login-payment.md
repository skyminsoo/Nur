# Noor Online · 이메일 로그인 + 테스트 결제 설정 가이드

이메일 로그인은 Supabase, 테스트 결제는 Paddle 샌드박스로 합니다. 샌드박스라 실제 돈은 나가지 않습니다.
키를 Vercel 환경변수에 넣기 전에는 지금처럼 **데모 결제**로 동작하니, 순서대로 천천히 하면 됩니다.

```
[브라우저] 이메일 → 6자리 코드 → 로그인(Supabase)
     │  양탄자 구매 클릭
     ▼
[Paddle 결제창] 테스트 카드 결제 ──▶ [Paddle 서버] ──웹훅──▶ /api/paddle-webhook
                                                               │ 서명 검증 + 가격 ID 대조
                                                               ▼
[브라우저] ◀── 결제 내역 조회 ─── [Supabase DB: purchases / profiles]
```

---

## 1. Supabase (로그인 + DB + 실시간 멀티)

1. https://supabase.com → **Start your project** → GitHub 계정으로 로그인
2. **New project**: Organization 선택, Project name `noor-online`, **Database Password** 입력(따로 적어 두기), Region **Northeast Asia (Seoul)** → **Create new project** (1~2분 대기)
3. 왼쪽 메뉴 **SQL Editor** → 새 쿼리 → `supabase/schema.sql` 내용을 통째로 붙여넣기 → **Run**
   - "Success. No rows returned" 가 나오면 성공. **Table Editor** 에 `profiles`, `purchases` 가 보입니다.
4. **이메일 템플릿은 지금은 건너뛰기**
   - 2026년 6월 이후 새 무료 프로젝트는 외부 메일 서버(Custom SMTP)를 연결하기 전엔 템플릿을 고칠 수 없습니다.
   - 그래도 괜찮습니다: 게임은 **메일 링크 로그인** 방식입니다. 「Confirm email address」(첫 가입) 또는 「Log In」 링크를 누르면 게임으로 돌아와 로그인되고, 처음 열어 둔 게임 창도 몇 초 안에 자동으로 로그인 상태가 됩니다.
   - 메일 링크는 **게임과 같은 기기·같은 브라우저**에서 열어야 합니다(휴대폰 메일 앱에서 누르면 휴대폰 쪽만 로그인됨).
   - 테스터들에게 열 때는 아래 **[부록] 외부 메일 서버 연결**을 한 뒤, 템플릿 두 개("Confirm sign up", "Magic link or OTP")에 코드를 넣으세요:
   ```html
   <h2>Noor Online</h2>
   <p>아래 코드를 게임 화면에 입력하세요 / Enter this code in the game:</p>
   <p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p>
   ```
5. **Authentication → URL Configuration**
   - **Site URL**: 배포 주소 (예: `https://noor-online.vercel.app`) → Save
   - **Redirect URLs → Add URL**: `https://noor-online.vercel.app/**` (내 배포 주소 + `/**`) → Save
   - 로그인 메일의 링크를 누르면 이 주소로 돌아와 자동 로그인됩니다. 이 칸이 비어 있으면 링크가 다른 곳으로 가거나 오류가 납니다.
6. **Project Settings(톱니바퀴) → API Keys** 에서 키 복사
   - **Publishable key** (`sb_publishable_...`) → Vercel `SUPABASE_PUBLISHABLE_KEY`
   - **Secret key** (`sb_secret_...`, Reveal 눌러 복사) → Vercel `SUPABASE_SECRET_KEY` ⚠ 절대 공개 금지
   - **Project URL**: 프로젝트 홈 화면 상단 **Connect** 버튼 또는 **Project Settings → Data API** 에 있는 `https://xxxx.supabase.co` → Vercel `SUPABASE_URL`
   - (예전 방식 anon / service_role 키도 동작하지만 2026년 말 폐지 예정이라 새 키를 권장)

> ⚠ **메일 발송 제한**: Supabase 기본 메일 서버는 **Supabase 조직(팀) 멤버 이메일로만** 보내고, 시간당 발송량도 아주 적습니다.
> 본인 테스트는 Supabase에 가입한 이메일로 하면 되고, 테스터들에게 열려면 아래 [부록]으로 외부 메일 서버를 연결해야 합니다.

## 2. Paddle 샌드박스 (테스트 결제)

1. https://sandbox-vendors.paddle.com 가입 (실서비스 계정과 별개)
2. **Catalog → Products** 에서 상품 3개 만들기 → 각각 **일회성(one-time) 가격**을 **USD**로 추가

   | 게임 상품 (회개의 기부) | 키(PADDLE_PRICES) | 가격 |
   |---|---|---|
   | 금 | `don_gold` | $100 |
   | 낙타 | `don_camel` | $50 |
   | 양 | `don_sheep` | $30 |

   각 가격의 ID(`pri_...`)를 복사해 둡니다. (유료 양탄자·₩10만 회개하기는 v34에서 회개의 기부로 대체되어 더 이상 쓰지 않습니다.)

   이어서 **속죄 기부(피드야)** 용 상품 6개를 **USD**로 추가합니다 (하람 청소원 기부 · 문 밖 피드야 함 공용):

   | 게임 상품 (속죄 기부) | 키(PADDLE_PRICES) | 가격 |
   |---|---|---|
   | 속죄 기부 $1 | `sq_1` | $1 |
   | 속죄 기부 $5 | `sq_5` | $5 |
   | 속죄 기부 $10 | `sq_10` | $10 |
   | 속죄 기부 $50 | `sq_50` | $50 |
   | 속죄 기부 $100 | `sq_100` | $100 |
   | 속죄 기부 $1,000 | `sq_1000` | $1,000 |

   - 게임의 모든 결제·기부 금액은 **USD 기준**입니다 (금·낙타·양 포함).
   - Paddle은 상품마다 가격이 정해져 있어야 해서, 실결제가 켜지면 기부 금액은 이 6단계 버튼에서만 고를 수 있습니다(자유 입력 금액은 데모에서만).
   - USD 최소 결제 금액은 $0.70이라 $1부터 가능합니다. 일부 단계만 등록하면 등록한 금액만 결제창으로 열립니다.
3. **Checkout → Checkout settings → Default payment link** 에 배포 주소 입력 (샌드박스는 승인 없이 아무 도메인 가능)
4. **Developer tools → Authentication** → **Client-side token** 생성 (`test_...`) → `PADDLE_CLIENT_TOKEN`
5. **Developer tools → Notifications → New destination**
   - URL: `https://배포주소/api/paddle-webhook`
   - 이벤트: `transaction.completed` 체크 (선택: `transaction.paid`)
   - 저장 후 표시되는 **Secret key** → `PADDLE_WEBHOOK_SECRET`

## 3. Vercel 환경변수

Vercel → 프로젝트 → **Settings → Environment Variables** 에 추가 후 **Redeploy**

| 이름 | 값 | 공개 여부 |
|---|---|---|
| `SUPABASE_URL` | https://xxxx.supabase.co | 공개돼도 됨 |
| `SUPABASE_PUBLISHABLE_KEY` | sb_publishable_... (또는 예전 anon 키를 `SUPABASE_ANON_KEY`로) | 공개돼도 됨 (보안 규칙이 보호) |
| `SUPABASE_SECRET_KEY` | sb_secret_... (또는 예전 service_role 키를 `SUPABASE_SERVICE_ROLE_KEY`로) | **비밀** |
| `PADDLE_ENV` | `sandbox` | — |
| `PADDLE_CLIENT_TOKEN` | `test_...` | 공개돼도 됨 |
| `PADDLE_WEBHOOK_SECRET` | `pdl_ntfset_...` | **비밀** |
| `PADDLE_PRICES` | 아래 JSON 한 줄 | 공개돼도 됨 |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | (기존 사다카 장부용) 있으면 결제된 기부가 모든 이용자의 배너·명단에 표시 | **비밀** |
| `AUTH_OTP_LENGTH` | (선택) 코드 자릿수, 기본 6 | — |

`PADDLE_PRICES` 예시 (따옴표 포함, 한 줄로). ⚠ `<...>` 부분은 **반드시 Paddle에서 복사한 실제 가격 ID로 바꿔야** 합니다. 그대로 넣으면 결제창에 "Something went wrong"이 뜹니다.
```
{"don_gold":"<금 가격ID>","don_camel":"<낙타 가격ID>","don_sheep":"<양 가격ID>","sq_1":"<$1 가격ID>","sq_5":"<$5 가격ID>","sq_10":"<$10 가격ID>","sq_50":"<$50 가격ID>","sq_100":"<$100 가격ID>","sq_1000":"<$1000 가격ID>"}
```
실제 값 모양: `pri_01jxxxxxxxxxxxxxxxxxxxxxxx` (pri_ + 26자 정도).
가격 ID 찾는 곳: Paddle 샌드박스 → **Catalog → Products** → 상품 클릭 → **Prices** 목록의 가격 줄 오른쪽 `…` → **Copy price ID**.
(상품 ID `pro_…`가 아니라 가격 ID `pri_…`입니다.)
확인: 배포 후 `https://<도메인>/api/config` 를 열면 prices에 실제 pri_ 값 9개가 보여야 합니다.

## 4. 테스트 순서

1. 배포 주소 접속 → 오른쪽 위 **로그인**(또는 시작 화면 닉네임 아래 "이메일로 로그인") 버튼이 보이면 설정 성공
2. Supabase에 가입한 이메일 입력 → 메일로 온 코드 입력 → 버튼이 **계정**으로 바뀜
3. **회개하기 → 금·낙타·양 중 선택** → Paddle 결제창(Test Mode 표시)에서
   - 카드 `4242 4242 4242 4242`, 만료일은 미래 아무 날짜, CVC 아무 3자리
4. 몇 초 뒤 "결제가 확인되었습니다" → 회개의 시간 시작, 왼쪽 위 기부 배너 3분 · 오늘의 기부자 명단에 기록
5. **계정** 화면 → 결제 내역 확인. Supabase **Table Editor → purchases** 에도 한 줄이 생깁니다.
6. 다른 브라우저(또는 시크릿 창)에서 같은 이메일로 로그인 → 회개 시간·타와프 누적이 그대로 이어지는지 확인

## 5. 안 될 때

| 증상 | 원인 / 해결 |
|---|---|
| 로그인 버튼이 안 보임 | 환경변수 미설정 또는 Redeploy 안 함. `배포주소/api/config` 에서 `supabaseUrl` 값이 보이는지 확인 |
| "Email address not authorized" | 기본 메일 서버 제한 → Supabase 팀 멤버 이메일로 테스트하거나 SMTP 연결 |
| 메일에 코드가 없고 링크만 옴 | 정상입니다(기본 템플릿). 링크를 누르면 로그인됩니다. 코드로 받고 싶으면 [부록] SMTP 연결 후 템플릿 수정 |
| 결제는 됐는데 "확인이 늦어지고 있어요" | Paddle Notifications 로그에서 웹훅 응답 확인. 401이면 `PADDLE_WEBHOOK_SECRET` 불일치, 503이면 Supabase 키 누락 |
| 결제 내역 상태가 "확인 필요" | `price_mismatch`: `PADDLE_PRICES`의 가격 ID가 실제 결제한 가격과 다름 |
| 결제창이 안 뜸 | `PADDLE_CLIENT_TOKEN` 또는 Default payment link 미설정 |
| 결제창에 "Something went wrong" (v48부터 2.6초 뒤 결제창이 닫히며 오류 내용이 하단에 표시됨) | ① `PADDLE_PRICES` 값이 예시(`pri_01...`) 그대로 / 상품 ID(`pro_`)를 넣음 / 다른 환경(라이브) 가격 ID ② Default payment link 미설정 ③ 가격이 Archived 상태 |
| 기부 누르면 "결제 상품이 아직 연결되지 않았어요 (sq_10)" | `PADDLE_PRICES`에 그 키가 없음 → 9개 키 모두 넣기 |
| 폰에서 메일 링크를 눌렀는데 PC를 로그인시키고 싶음 | v42부터 자동: 폰에 "PC에서 로그인되었습니다"가 뜨고 PC가 로그인됨. Upstash 변수가 있으면 더 확실(`/api/pair`) |

## 6. 실서비스로 넘어갈 때 (나중에)

- Paddle **실계정**(paddle.com) 가입·심사 → 같은 상품/가격을 실계정에 다시 만들고 `PADDLE_ENV=production`, 실 토큰·시크릿·가격 ID로 교체
- Supabase 외부 SMTP 연결 (필수)
- 이용약관·환불 정책(디지털 상품 청약철회) 페이지 준비
- 사다카·피디야 "기부" 기능은 기부금품법 검토 전까지 데모로 유지 (이번 연동 대상에서 제외)

## 7. 기부 배너·명단과 결제의 관계
- 실결제(Paddle)가 켜져 있으면 **회개의 기부 기록은 결제 웹훅만** 공유 장부(Upstash)에 쓸 수 있습니다. 브라우저에서 직접 보낸 기부 기록은 거절(403)되므로, 돈을 내지 않고 배너·명단에 이름을 올릴 수 없습니다.
- 결제 금액과 품목이 맞지 않으면(가격 ID 조작) 장부에도 기록되지 않습니다.

## 8. 실시간 멀티플레이 (같이 걷고 기도하기)
Supabase 설정(1장)만 끝나 있으면 **추가 설정 없이** 켜집니다. 같은 서버(맵)에 들어온 사람끼리 서로의 캐릭터·이름·걸음·기도 자세가 실시간으로 보입니다.

- 확인: 두 기기(또는 일반 창 + 시크릿 창)로 같은 서버에 입장 → 오른쪽 위 **"2명 함께 순례 중"** 표시
- 로그인하지 않은 손님도 닉네임으로 참여합니다. 목록에서 원치 않는 사람은 **숨기기** 가능
- Supabase **Realtime → Settings** 에서 "Allow public access"(공개 채널 허용)가 켜져 있어야 합니다(기본값). 끄면 멀티플레이가 연결되지 않습니다.

**요금·한도 (Supabase Realtime)**
- 메시지 1건은 "보낸 1건 + 받는 사람 수"로 집계됩니다. 같은 맵에 사람이 많을수록 사람 수의 제곱에 가깝게 늘어납니다.
- 무료: 동시 접속 200명, 초당 메시지 100건, 월 200만 건 / Pro($25/월): 동시 500명, 초당 500건, 월 500만 건(초과 100만 건당 $2.50)
- 게임은 메시지를 아끼도록 만들었습니다: 혼자면 전송 0건, 똑바로 걸으면 약 3초에 1건, 방향을 틀거나 기도 자세가 바뀔 때만 추가 전송.
- 대략 한 맵에 10명이 함께 걷기·기도를 계속하면 초당 수십 건 수준입니다. 테스터가 늘면 Supabase 대시보드 **Reports → Realtime** 에서 사용량을 확인하세요.

## [부록] 외부 메일 서버(Custom SMTP) 연결 — 테스터에게 열 때

**A. 지금 바로: Gmail 계정으로 보내기 (도메인 없어도 됨, 하루 수백 통 수준)**
1. 보낼 Gmail 계정 하나 준비 (예: noor.online.app@gmail.com — 개인 메일보다 전용 계정 추천)
2. Google 계정 → **보안** → **2단계 인증** 켜기
3. https://myaccount.google.com/apppasswords → 앱 이름 `Supabase` → **만들기** → 16자리 **앱 비밀번호** 복사 (공백 빼고)
4. Supabase **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** 켜기
   | 칸 | 값 |
   |---|---|
   | Sender email address | 위 Gmail 주소 |
   | Sender name | `Noor Online` |
   | Host | `smtp.gmail.com` |
   | Port number | `465` |
   | Username | 위 Gmail 주소 |
   | Password | 3번의 앱 비밀번호 |
   | Minimum interval | `60` (초) |
   → **Save changes**
5. **Templates** 탭이 열리면 위 4번 HTML을 두 템플릿에 넣고 Save

**B. 정식 서비스: 내 도메인 + Resend (무료 월 3,000통·하루 100통)**
- 도메인(예: noor-online.com)을 구입해야 합니다. vercel.app 주소로는 인증이 안 됩니다.
- Resend 가입 → Domains 에 도메인 추가 → 안내된 DNS 레코드 등록 → Verify
- Resend **Settings → Integrations → Connect to Supabase** 를 쓰면 SMTP 값이 자동으로 채워집니다.
  (수동 입력 시: Host `smtp.resend.com`, Port `465`, Username `resend`, Password = Resend API 키, Sender = `noreply@내도메인`)


---
## 9. 6자리 코드 로그인으로 바꾸기 (v48) — Supabase 설정

게임 코드는 이미 "코드 받기 → 6자리 입력" 방식입니다. **메일에 숫자가 들어가게 하는 설정만** 하면 됩니다.
(메일 문구 수정은 Supabase 정책상 커스텀 SMTP를 켜야 열립니다.)

### 9-1. 커스텀 SMTP 켜기 (Gmail 기준, 무료)
1. 보낼 Gmail 계정에서 **2단계 인증** 켜기 → https://myaccount.google.com/security
2. **앱 비밀번호** 만들기 → https://myaccount.google.com/apppasswords → 이름 `Noor Supabase` → 16자리 비밀번호 복사
3. Supabase → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** 켜기
   | 항목 | 값 |
   |---|---|
   | Sender email | 위 Gmail 주소 |
   | Sender name | `Noor Online` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | 위 Gmail 주소 |
   | Password | 앱 비밀번호 16자리 (공백 없이) |
   | Minimum interval | `30` 초 (그대로) |
4. Save

### 9-2. 메일 템플릿에 숫자 코드 넣기
Supabase → **Authentication → Emails → Templates** 에서 **Magic Link** 와 **Confirm signup** 두 개 모두 아래처럼 바꾸고 Save.
(새로 가입하는 사람은 Confirm signup, 기존 사람은 Magic Link 메일을 받습니다.)

- Subject: `Noor Online 로그인 코드 / Your sign-in code: {{ .Token }}`
- Body (Source 탭):
```html
<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;text-align:center">
  <h2 style="margin:0 0 12px">Noor Online</h2>
  <p>로그인 코드 · Your sign-in code</p>
  <p style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:16px 0">{{ .Token }}</p>
  <p style="color:#666;font-size:13px">게임 화면에 입력하세요 (10분 안에).<br>Enter this code in the game within 10 minutes.</p>
  <p style="color:#999;font-size:12px">본인이 요청하지 않았다면 이 메일을 무시하세요.<br>If you didn't ask for this, you can ignore this email.</p>
</div>
```
- `{{ .ConfirmationURL }}` (링크)는 빼도 됩니다. 남겨 두면 링크를 눌러도 로그인됩니다.

### 9-3. 코드 길이·유효시간
Supabase → **Authentication → Sign In / Providers → Email**
- **Email OTP Length**: `6`
- **Email OTP Expiration**: `600` (10분)
- Confirm email: 켜둔 그대로
- Vercel `AUTH_OTP_LENGTH` 도 `6` (지금 6으로 되어 있음)

### 9-4. 보내기 한도 늘리기
Supabase → **Authentication → Rate Limits** → **Rate limit for sending emails** → `100` 정도 (커스텀 SMTP를 켜야 바뀝니다. Gmail 자체 한도는 하루 약 500통)

### 9-5. 닉네임 잠금 SQL 실행
Supabase → **SQL Editor** → `supabase/nick-lock.sql` 내용을 붙여 넣고 **Run**
- 닉네임 2~12자, 대소문자 무시 중복 금지, 한 번 정하면 변경·삭제 불가 (서버에서 막음)
- 예전 버전에서 이미 닉네임이 저장된 계정은 그 닉네임으로 고정됩니다

### 9-6. 확인
1. 시크릿 창에서 게임 열기 → 1단계에서 이메일 입력 → **코드 받기**
2. 메일에 6자리 숫자 확인 → 입력하면 자동 확인
3. 닉네임 입력 → 다음 → 확인창 → 이후 닉네임 칸이 잠김

## 10. 기도 알림 켜기 (v53)
1. 파일을 GitHub에 올리고 Vercel 배포가 끝나길 기다립니다.
2. Supabase → **SQL Editor** → 새 쿼리 → `supabase/prayer-alarm.sql` 내용을 통째로 붙여넣고 **Run** → `기도 알림 준비 완료`가 나오면 끝.
3. 폰에서 게임 → 메뉴 → 기도 알림 → 알림 받기 → 허용 → **시험 알림**. 기기 알림이 뜨면 성공입니다.
- 안 오면: Supabase → **Integrations → Cron**에서 `noor-prayer-alarm` 실행 기록, Vercel → **Logs**에서 `/api/push-send`를 확인하세요. 정상 응답은 200입니다.
