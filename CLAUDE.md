# CLAUDE.md — DUCKJI (덕지) & 모두의 수강 (MODU CLASS) 통합 프로젝트 가이드

이 문서는 로컬 PC의 Claude 및 AI 에이전트가 `duckji` 모노레포(`https://github.com/tcks0310/duckji.git`)와 신규 구축된 **「모두의 수강 (강동아이파크더리버 공간대여 & 클래스 플랫폼)」**을 일관성 있게 개발·관리하기 위한 연동 지침서입니다.

## 1. 법인 및 오프라인 거점 정보
- **운영 법인**: 주식회사 시야 (SIAA Co., Ltd. / 대표자: 이예인 / 사업자등록번호: 873-81-03909)
- **서울 지점 (핵심 오프라인 거점)**: 서울특별시 강동구 고덕비즈밸리로 51, 강동아이파크더리버 651호 (및 3F CGV 앞 특설존)
- **공간 대관 협력사**: 아이노브코리아(MOU)
- **굿즈 제작 협력사**: 더클코리아(MOU)

## 2. 아키텍처 및 배포 구성
- **프론트엔드 (`frontend/`)**: Next.js 14 정적 빌드 (`output: 'export'`, `trailingSlash: true`) → AWS S3 + CloudFront (`www.duckji.com`)
- **백엔드 (`backend/`)**: Hono 기반 마이크로서비스 (`backend/src/services/<서비스명>`) → AWS API Gateway (`api.duckji.com`) + 서비스별 AWS Lambda + RDS PostgreSQL
- **인증 및 자체 PG 결제**:
  - 회원 세션: `dukji_member_session` (카카오, 네이버, 구글, 애플, 이메일 로그인)
  - 자체 PG: PortOne V2 (`@portone/browser-sdk`, KG이니시스 채널 연동)
    - 결제 검증(VPC 외부): `backend/src/services/auth/payment.ts` (`/api/auth/payments/dp-charge/verify`)
    - 결제 주문/완료(VPC 내부): `backend/src/services/users/charges.ts` (`/api/users/me/points/charges`)

## 3. 「모두의 수강 (MODU CLASS)」 핵심 비즈니스 규칙 (`/classes/`)
1. **공간 대여**: 강동아이파크더리버 내 다목적 공간(651호 크리에이티브 스튜디오, 3F 아트리움 클래스 라운지, 오피스 리버뷰 세미나룸, 4F 미디어 & 보컬 스튜디오 등)을 대여하여 누구나 강의를 개설할 수 있음.
2. **수강료 책정**: 강사가 직접 수강료를 설정하되 **최소 5,000원 이상(100원 단위, 최대 500,000원)**으로 설정 (`MIN_CLASS_PRICE = 5000`).
3. **결제 방식**: 플랫폼 자체 PG(PortOne V2 신용·체크카드, 실시간 계좌이체) 및 덕지 포인트(1 DP = 1원)로 결제.
4. **수수료 및 정산 (12% 플랫폼 수수료 / 88% 강사 계좌 입금)**:
   - 플랫폼 수수료율: **12%** (`PLATFORM_FEE_RATE = 0.12`, 공간 이용·PG 결제수수료·플랫폼 중개수수료 포함)
   - 강사 정산율: **88%** (`netAmount = grossAmount - Math.round(grossAmount * 0.12)`)
   - 강사는 클래스 개설 시 정산받을 **은행명, 계좌번호, 예금주**를 등록하며, 관리자는 `/admin/?tab=classes` 정산 대장에서 등록 계좌로 88% 정산금을 입금 처리함.

## 4. 주요 경로 및 파일 구조
- **프론트엔드 메뉴**: `frontend/lib/site-menu.ts` (`id: "classes"`, 대분류 `모두의 수강`)
- **프론트엔드 타입/서비스**:
  - `frontend/types/classes.ts`
  - `frontend/lib/classes-service.ts`
- **프론트엔드 화면**:
  - `/classes/` (`frontend/app/classes/page.tsx`): 모두의 수강 메인 (공간 쇼케이스, 12% 수수료/88% 정산 시뮬레이터, 추천 클래스)
  - `/classes/browse/` (`frontend/app/classes/browse/page.tsx`): 클래스 전체 탐색·필터링
  - `/classes/spaces/` (`frontend/app/classes/spaces/page.tsx`): 강동아이파크더리버 대여 공간 상세 및 공간 지정 개설
  - `/classes/new/` (`frontend/app/classes/new/page.tsx`): 클래스 개설 신청 (최소 5,000원 설정, 정산 계좌 등록)
  - `/classes/detail/?id=` (`frontend/app/classes/detail/page.tsx`): 클래스 상세 및 자체 PG/DP 수강 결제
  - `/classes/my/` (`frontend/app/classes/my/page.tsx`): 내 수강권 조회 및 강사 전용 88% 정산·수강생 관리
- **관리자 화면**:
  - `frontend/components/admin/classes-manager.tsx` (`/admin/?tab=classes`)
- **백엔드 서비스**:
  - `backend/src/services/classes/` (`/api/classes/*`) 및 `backend/src/services/funding/routes.ts` (`/api/funding/classes/*` 호환 마운트)
  - `backend/src/services/saju/` (`/api/saju/analyze`, `/api/saju/consult`, `/api/saju/coins`)
  - `backend/src/services/payments/` (`/api/payments/config`, `/api/payments/firstpay/prepare`, `/api/payments/firstpay/approve`)

## 5. 덕지 사주(운명 치트키 9) 자체 API 필수 연동 원칙 (절대 변경 금지)
- 모든 사주·명리 관련 기능 및 AI 답변 생성 시 **반드시 `backend/src/services/saju/engine.ts` (`POST /api/saju/analyze`, `POST /api/saju/consult`) 및 `frontend/lib/ducknyang-saju.ts`를 단일 기준(Source of Truth)으로 참조**한다.
- 외부 사주 API로 대체하거나 LLM이 격국·용신·희신·기신·12신살·지장간 암명합·4고지 개고·십성 배합을 임의로 재판정하지 않는다.
- 기준일(`baseDate`)은 하드코딩하지 않고 동적으로 주입한다.

## 6. 결제 센터 (한국결제네트웍스 FirstPay + 포트원 V2)
- 결제 센터 경로: `/pay/` 및 `/mypage/charge/`
- 가맹점 정보: 주식회사 시야 (`873-81-03909`, 대표 이예인, `FIRSTPAY_MID=siaa0000`)
- `FIRSTPAY_PASSKEY`는 반드시 백엔드 환경변수로만 관리하며 프론트엔드/Git에 노출하지 않는다.

## 7. 신규 메뉴·도메인 추가 시 SEO 자동 등록 원칙
- `frontend/lib/site-menu.ts`에 신규 메뉴를 추가하면 `frontend/scripts/generate-sitemap.mjs`(`prebuild`)가 `frontend/public/sitemap.xml`에 자동 반영하며, 빌드 시 운영 API(`https://api.duckji.com/api/galleries/sitemap.xml`)의 갤러리 게시글·덕지순례 코스까지 함께 병합한다.
- 신규 페이지에는 반드시 고유 `metadata`(`title`, `description`, `alternates.canonical`, `openGraph`)를 포함한다.
- `www.duckji.com` 하위 경로가 아닌 **별도 서브도메인/신규 도메인**을 추가하는 경우, 구글 서치콘솔 및 네이버 서치어드바이저에도 해당 도메인을 추가 등록하고 사이트맵을 제출한다.
