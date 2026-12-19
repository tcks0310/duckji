import { apiFetch } from "@/lib/api"
import { loadPoints } from "@/lib/member-points"

// 한국결제네트웍스(KPN) FirstPay 결제 연동 클라이언트 (가맹점: 주식회사 시야 / siaa0000)
// - 덕지 포인트(DP) 충전 (1 DP = 1원)
// - 사주 즉시 결제 (덕순이 AI 사주 10코인 990원 / 39코인 3,900원 / 덕지 도사 1,000 DP)

export type FirstPayMethod = "CARD" | "TRANSFER" | "VBANK" | "DP"
export type FirstPayProductType =
  | "dp_charge"
  | "fortune_mini"
  | "mbti_compat"
  | "saju_deep"
  | "tiktok_saju"
  | "test_100"
  | "saju_samhap"
  | "saju_samhap_upgrade"
  | "saju_extra_person"
  | "saju_light"
  | "saju_dosa"

export interface SajuInstantProduct {
  id: Exclude<FirstPayProductType, "dp_charge">
  name: string
  shortLabel: string
  desc: string
  price: number // 회원가 (로그인 할인가)
  guestPrice: number // 비회원가 (정가)
  coins: number
  badge?: string
  returnPath: string
}

export const SAJU_INSTANT_PRODUCTS: SajuInstantProduct[] = [
  {
    id: "fortune_mini",
    name: "오늘의 심층 운세 + 2027 핵심 월별 미니 패스",
    shortLabel: "회원 2,900원 · 비회원 3,900원",
    desc: "부담 없이 시작하는 소액 패스 · 오늘의 시간대별 재물/연애 풀이 + 2027 정미년 핵심 월별 세운 즉시 해금",
    price: 2900,
    guestPrice: 3900,
    coins: 2900,
    badge: "소액 입문",
    returnPath: "/fortune/daily/",
  },
  {
    id: "mbti_compat",
    name: "심층 MBTI 멀티 궁합 & 베스트 매칭",
    shortLabel: "회원 4,900원 · 비회원 6,900원",
    desc: "성격·대화, 업무·파트너, 연애·감정, 연인 속궁합 4대 분석 + 나와 맞는 16유형 베스트/워스트 전체 해금",
    price: 4900,
    guestPrice: 6900,
    coins: 4900,
    badge: "인기",
    returnPath: "/saju-mbti/",
  },
  {
    id: "saju_deep",
    name: "심층 사주풀이 (CH 03~08 전체 해금)",
    shortLabel: "회원 19,800원 · 비회원 24,800원",
    desc: "재물·직업, 연애·배우자, 귀인, 건강, 10년 대운·세운 타이밍 및 1:1 고민 맞춤 처방 6개 챕터 전체 열람",
    price: 19800,
    guestPrice: 24800,
    coins: 19800,
    badge: "추천",
    returnPath: "/saju/",
  },
  {
    id: "saju_samhap",
    name: "삼합 올인원 패키지 (사주 + 관상 + 손금 종합)",
    shortLabel: "회원 34,800원 · 비회원 39,800원",
    desc: "심층 사주 CH 01~08 + 얼굴 관상 5관 + 손금 5대선 + 3중 교차 종합 감정서까지 한 번에 열람 (심층 사주 보유 시 차액 15,000원)",
    price: 34800,
    guestPrice: 39800,
    coins: 34800,
    badge: "BEST",
    returnPath: "/saju/",
  },
  {
    id: "saju_extra_person",
    name: "소중한 사람 1인 추가 심층 감정권 (50% 할인)",
    shortLabel: "회원 9,900원 · 비회원 14,900원",
    desc: "연인·가족·파트너 등 소중한 사람 1명의 심층 사주풀이를 50% 할인가로 추가 열람하세요",
    price: 9900,
    guestPrice: 14900,
    coins: 9900,
    badge: "50%↓",
    returnPath: "/saju/",
  },
  {
    id: "tiktok_saju",
    name: "덕지 AI 플랫폼 이용료 (틱톡 크리에이터 특별가)",
    shortLabel: "틱톡 특별가 9,900원",
    desc: "틱톡 크리에이터 전용 특가! 심층 사주풀이(CH 03~08) 전체 해금 및 틱톡 MBTI SAJU×MBTI 본체 교차 비교 즉시 잠금 해제",
    price: 9900,
    guestPrice: 9900,
    coins: 9900,
    badge: "틱톡 특가",
    returnPath: "/tiktok/saju/",
  },
  {
    id: "test_100",
    name: "덕지 AI 플랫폼 이용료 (결제 테스트용 100원)",
    shortLabel: "결제 테스트 100원",
    desc: "실결제 승인 · 유료 해금 · 당일 취소 검증용 100원 테스트 상품 (결제 시 틱톡 사주 CH 03~08 및 SAJU×MBTI 즉시 해금)",
    price: 100,
    guestPrice: 100,
    coins: 100,
    badge: "TEST 100원",
    returnPath: "/tiktok/saju/",
  },
]

export const DP_PACKAGES = [
  { amount: 1000, dp: 1000, label: "1,000 DP" },
  { amount: 5000, dp: 5000, label: "5,000 DP" },
  { amount: 10000, dp: 10000, label: "10,000 DP", popular: true },
  { amount: 30000, dp: 30000, label: "30,000 DP" },
  { amount: 50000, dp: 50000, label: "50,000 DP" },
  { amount: 100000, dp: 100000, label: "100,000 DP" },
]

export interface FirstPayPreparePayload {
  provider: "firstpay" | "dp"
  paid?: boolean
  configured?: boolean
  gatewayUrl?: string
  mobileGatewayUrl?: string
  mxId?: string
  mxIssueNo: string
  mxIssueDate?: string
  amount: number
  creditDp?: number
  balance?: number
  orderName?: string
  payMethod?: FirstPayMethod
  productType: FirstPayProductType
  isMemberPrice?: boolean
  unlockToken?: string
  callHash?: string
  returnUrl?: string
  buyerName?: string
  buyerEmail?: string
}

export type FirstPayResult =
  | { status: "redirected"; orderNo: string }
  | { status: "ok"; creditedDp: number; balance: number; orderNo: string; productCode?: string; unlockToken?: string }
  | { status: "login" }
  | { status: "error"; error: string }

export async function prepareFirstPay(params: {
  productType: FirstPayProductType
  amount?: number
  payMethod: FirstPayMethod
  returnUrl?: string
  meta?: Record<string, unknown>
}): Promise<{ ok: true; data: FirstPayPreparePayload } | { ok: false; status: number; error: string }> {
  try {
    const res = await apiFetch("/api/users/me/points/payments/firstpay/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    })
    const json = await res.json().catch(() => null)
    if (res.status === 401) return { ok: false, status: 401, error: "결제를 위해 먼저 로그인해 주세요." }
    if (res.status === 404) {
      return {
        ok: false,
        status: 404,
        error: "결제 서버가 아직 업데이트 중입니다. 잠시 후 다시 시도해 주세요.",
      }
    }
    if (res.ok && json?.ok && json.data) return { ok: true, data: json.data }
    return { ok: false, status: res.status, error: json?.error || "결제 주문을 준비하지 못했습니다." }
  } catch {
    return { ok: false, status: 0, error: "결제 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." }
  }
}

// FDK(FirstPay) 공식 매뉴얼 표준 결제창 호출:
// 파이프(|) 구분 PAYDATA 단일 필드를 pg.firstpay.co.kr/jsp/main.jsp (모바일: mobile.jsp) 로 POST 전송
export function submitFirstPayGatewayForm(payload: FirstPayPreparePayload) {
  if (!payload.gatewayUrl || !payload.mxId) return
  const isMobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  const actionUrl = isMobile && payload.mobileGatewayUrl ? payload.mobileGatewayUrl : payload.gatewayUrl

  const selectPaymentMap: Record<FirstPayMethod, string> = {
    CARD: "CRDT",
    TRANSFER: "ACCT",
    VBANK: "VACT",
    DP: "ALL",
  }

  const sanitize = (v: string) => v.replace(/\|/g, " ")
  const pairs: [string, string][] = [
    ["MxID", payload.mxId],
    ["MxIssueNO", payload.mxIssueNo],
    ["MxIssueDate", payload.mxIssueDate || ""],
    ["CcProdDesc", "덕지 AI 플랫폼 이용료"],
    ["Amount", String(payload.amount)],
    ["rtnUrl", payload.returnUrl || "https://www.duckji.com/pay/"],
    ["ItemInfo", "2"], // 2: 디지털 컨텐츠
    ["connectionType", "https"],
    ["URL", "www.duckji.com"],
    ["DBPATH", "/api/users/me/points/payments/firstpay/approve"],
    ["Currency", "KRW"],
    ["SelectPayment", selectPaymentMap[payload.payMethod || "CARD"] || "ALL"],
    ["Tmode", isMobile ? "MOB" : "WEB"],
    ["LangType", "HAN"],
    ["CardSelect", "00"],
    ["escrowYn", "N"],
    ["CcNameOnCard", sanitize(payload.buyerName || "덕지 고객")],
    ["Email", sanitize(payload.buyerEmail || "")],
    ["EncodeType", "U"],
    ["CallHash", (payload.callHash || "").toUpperCase()],
  ]
  const payData = pairs.map(([k, v]) => `${k}=${v}|`).join("")

  const form = document.createElement("form")
  form.method = "POST"
  form.action = actionUrl
  form.acceptCharset = "euc-kr"
  form.setAttribute("accept-charset", "euc-kr")

  const input = document.createElement("input")
  input.type = "hidden"
  input.name = "PAYDATA"
  input.value = payData
  form.appendChild(input)

  document.body.appendChild(form)
  form.submit()
}

export async function approveFirstPay(params: {
  mxIssueNo: string
  replyCode: string
  replyMessage?: string
  amount: number
  callHash?: string
  txId?: string
  payMethod?: string
}): Promise<FirstPayResult> {
  try {
    const res = await apiFetch("/api/users/me/points/payments/firstpay/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    })
    const json = await res.json().catch(() => null)
    if (res.status === 401) return { status: "login" }
    if (res.ok && json?.ok && json.data) {
      await loadPoints()
      return {
        status: "ok",
        creditedDp: json.data.creditedDp,
        balance: json.data.balance,
        orderNo: json.data.paymentId,
        productCode: json.data.productCode,
        unlockToken: json.data.unlockToken,
      }
    }
    return { status: "error", error: json?.error || "결제 승인 확인에 실패했습니다." }
  } catch {
    return { status: "error", error: "결제 승인 서버와 통신하지 못했습니다." }
  }
}
