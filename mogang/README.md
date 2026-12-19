# 모강 (모두의 강의, MOGANG) — `https://mogang.siaa.kr`

주식회사 시야가 운영하는 오프라인 클래스·세미나 중개 및 공간 대여 플랫폼 **모강(모두의 강의)** 전용 Next.js 프론트엔드(`mogang/`)입니다.
회원·강의·결제·정산 API는 기존 백엔드(`:4000`, `/api/classes`, `/api/auth`, `/api/users`)를 공유합니다.

---

## 1. 로컬 실행 방법

루트 폴더에서 아래 명령으로 실행합니다.

```bash
# 1. 백엔드 실행 (:4000)
npm run dev:backend

# 2. 모강 프론트엔드 실행 (:3001 -> http://localhost:3001)
npm run dev:mogang

# 3. 덕지 프론트엔드 실행 (:3000 -> /classes 접근 시 http://localhost:3001 로 리다이렉트)
npm run dev:frontend
```

---

## 2. 필수 환경변수 목록

### A. 모강 프론트엔드 (`mogang/` — Vercel 프로젝트에 등록)

| 변수명 | 설명 | 로컬 예시 | 운영(Vercel) 값 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | 회원·강의·결제 백엔드 API 주소 | `http://localhost:4000` | `https://api.duckji.com` |
| `NEXT_PUBLIC_SITE_URL` | 모강 canonical 및 OG 기준 주소 | `http://localhost:3001` | `https://mogang.siaa.kr` |

### B. 덕지 프론트엔드 (`frontend/` — `/classes` 리다이렉트 및 상단 메뉴용)

| 변수명 | 설명 | 로컬 기본값 | 운영 값 |
| --- | --- | --- | --- |
| `MOGANG_URL` | `/classes/*` 301 리다이렉트 대상 주소 | `http://localhost:3001` | `https://mogang.siaa.kr` |
| `NEXT_PUBLIC_MOGANG_URL` | 클라이언트 메뉴 및 폴백 리다이렉트 주소 | `http://localhost:3001` | `https://mogang.siaa.kr` |

### C. 백엔드 (`backend/`)

| 변수명 | 설명 | 비고 |
| --- | --- | --- |
| `FRONTEND_ORIGIN` | CORS 허용 도메인 목록 (쉼표 구분) | 코드에서 `https://mogang.siaa.kr`, `http://localhost:3001` 기본 포함 |
| `DATABASE_URL` | PostgreSQL 연결 문자열 | 로컬 미연결 시 SQLite 자동 폴백 |
| `PORTONE_STORE_ID` | PortOne V2 상점 ID | 미설정 시 결제 버튼 `"결제 준비 중"` 표시 |
| `PORTONE_CHANNEL_KEY` | PortOne V2 결제 채널 키 | 미설정 시 결제 버튼 `"결제 준비 중"` 표시 |
| `PORTONE_API_SECRET` | PortOne V2 REST API 시크릿 | 서버 결제 금액·상태 대조 및 취소용 |
| `PORTONE_WEBHOOK_SECRET` | PortOne V2 웹훅 시크릿 | `/api/classes/payments/webhook` 서명 검증용 |
| `CLASSES_DATA_KEY` | 정산 계좌·연락처 AES-256-GCM 암호화 키 (64자리 hex) | 미설정 시 `MEMBER_DATA_KEY` 사용 |

---

## 3. 사람이 대시보드에서 진행해야 할 배포 및 도메인(`mogang.siaa.kr`) 연결 순서

1. **Vercel 새 프로젝트 생성**
   - Vercel 대시보드 접속 → **Add New... → Project** 선택
   - 현재 GitHub 저장소를 Import한 뒤 **Root Directory**를 `mogang`으로 지정합니다.
   - **Environment Variables**에 다음 값을 등록합니다:
     - `NEXT_PUBLIC_API_BASE_URL` = `https://api.duckji.com`
     - `NEXT_PUBLIC_SITE_URL` = `https://mogang.siaa.kr`
   - **Deploy** 버튼을 눌러 첫 빌드를 배포합니다.

2. **커스텀 도메인(`mogang.siaa.kr`) 추가**
   - 배포된 Vercel 프로젝트의 **Settings → Domains**로 이동합니다.
   - `mogang.siaa.kr`를 입력하고 **Add**를 클릭합니다.
   - Vercel이 안내하는 CNAME 레코드 값(예: `cname.vercel-dns.com`)을 확인합니다.

3. **`siaa.kr` DNS 관리 콘솔에서 CNAME 등록**
   - `siaa.kr` 도메인을 관리하는 DNS 대시보드(가비아/Route53/Cloudflare 등)에 접속합니다.
   - 새 DNS 레코드를 추가합니다:
     - **타입(Type)**: `CNAME`
     - **호스트/이름(Name)**: `mogang`
     - **값/대상(Target)**: `cname.vercel-dns.com.` (Vercel 안내 값)
     - **TTL**: 기본값 (예: 300 또는 자동)
   - Vercel Domains 화면에서 SSL 인증서 발급 및 `Valid Configuration` 상태를 확인합니다.

4. **덕지(duckji.com) 및 백엔드 운영 환경변수 반영**
   - 덕지 프론트 배포 환경변수에 `MOGANG_URL=https://mogang.siaa.kr`, `NEXT_PUBLIC_MOGANG_URL=https://mogang.siaa.kr`를 추가합니다.
   - CloudFront/S3 또는 웹서버 리다이렉트 규칙에서 `/classes*` 요청을 `https://mogang.siaa.kr` 대응 경로로 301 리다이렉트합니다.
