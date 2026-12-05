import { apiFetch } from "@/lib/api"
import { loadPoints } from "@/lib/member-points"

// 한국결제네트웍스(KPN) FirstPay 결제 연동 클라이언트 (가맹점: 주식회사 시야 / siaa0000)
// - 덕지 포인트(DP) 충전 (1 DP = 1원)
// - 사주 즉시 결제 (덕냥이 AI 사주 10코인 990원 / 39코인 3,900원 / 덕지 도사 1,000 DP)

export type FirstPayMethod = "CARD" | "TRANSFER" | "VBANK"
export type FirstPayProductType = "dp_charge" | "saju_light" | "saju_deep" | "saju_dosa"

export interface SajuInstantProduct {
  id: Exclude<FirstPayProductType, "dp_charge">
  name: string
  shortLabel: string
  desc: string
  price: number
  coins: number
  badge?: string
  returnPath: string
}

export const SAJU_INSTANT_PRODUCTS: SajuInstantProduct[] = [
  {
    id: "saju_light",
    name: "덕냥이 AI 사주 · 가벼운 핵심 질문",
    shortLabel: "10 코인 (1,000 DP)",
    desc: "오늘 기준 O/X, 연락운, 선택 고민을 덕냥이 교수님께 바로 질문해요.",
    price: 1000,
    coins: 10,
    badge: "인기",
    returnPath: "/play/ducknyang-saju/?paid=saju_light",
  },
  {
    id: "saju_deep",
    name: "덕냥이 AI 사주 · 프리미엄 실전 답변지",
    shortLabel: "39 코인 즉시 결제",
    desc: "마음 읽기 + 정밀 명리·12신살·개고 통변 + 맞춤 실전 개운 처방 3단 답변지",
    price: 3900,
    coins: 39,
    badge: "추천",
    returnPath: "/play/ducknyang-saju/?paid=saju_deep",
  },
  {
    id: "saju_dosa",
    name: "덕지 도사 AI 사주 이용권",
    shortLabel: "1,000 DP 즉시 충전",
    desc: "덕지 도사 AI 사주 풀이 및 오늘의 운세 10회 이용 가능",
    price: 1000,
    coins: 1000,
    returnPath: "/play/saju-ai/",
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
  provider: "firstpay"
  configured: boolean
  gatewayUrl: string
  mxId: string
  mxIssueNo: string
  mxIssueDate: string
  amount: number
  creditDp: number
  orderName: string
  payMethod: FirstPayMethod
  productType: FirstPayProductType
  callHash: string
  returnUrl: string
  buyerName: string
  buyerEmail: string
}

export type FirstPayResult =
  | { status: "redirected"; orderNo: string }
  | { status: "ok"; creditedDp: number; balance: number; orderNo: string }
  | { status: "login" }
  | { status: "error"; error: string }

export async function prepareFirstPay(params: {
  productType: FirstPayProductType
  amount?: number
  payMethod: FirstPayMethod
  returnUrl?: string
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

// FirstPay 표준 결제창 POST 폼 전송
export function submitFirstPayGatewayForm(payload: FirstPayPreparePayload) {
  const form = document.createElement("form")
  form.method = "POST"
  form.action = payload.gatewayUrl
  form.acceptCharset = "UTF-8"

  const payTypeMap: Record<FirstPayMethod, string> = {
    CARD: "CARD",
    TRANSFER: "BANK",
    VBANK: "VACCT",
  }

  const fields: Record<string, string> = {
    MxID: payload.mxId,
    MxIssueNO: payload.mxIssueNo,
    MxIssueDate: payload.mxIssueDate,
    Amount: String(payload.amount),
    CcProdDesc: payload.orderName,
    CcNameOnCard: payload.buyerName,
    Email: payload.buyerEmail,
    PayMethod: payTypeMap[payload.payMethod],
    CallHash: payload.callHash,
    ReturnURL: payload.returnUrl,
    EncodeType: "U",
  }

  Object.entries(fields).forEach(([k, v]) => {
    const input = document.createElement("input")
    input.type = "hidden"
    input.name = k
    input.value = v
    form.appendChild(input)
  })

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
      }
    }
    return { status: "error", error: json?.error || "결제 승인 확인에 실패했습니다." }
  } catch {
    return { status: "error", error: "결제 승인 서버와 통신하지 못했습니다." }
  }
}
