import { apiFetch } from "@/lib/api"
import { clearKpnReturn, closeKpnPopup, openKpnPayment, readKpnReturn, reserveKpnPopup } from "@/lib/kpn-pay"
import { loadPoints } from "@/lib/member-points"

// DP 충전 결제 (한국결제네트웍스 KPN 다이렉트, 1 DP = 1원)
// 1) users 서비스에 충전 주문(암호화 주문표) → 2) auth 가 결제창 값 서명 → KPN 결제창(페이지 이동)
// 3) KPN → auth 최종 승인 → 주문 때 정한 화면으로 ?kpn=1&paymentId= 를 붙여 돌아옴 → 4) users 가 유료 DP 입금 (confirmCharge)

export type PayMethod = "CARD" | "TRANSFER"
// pending: 결제창으로 넘어가는 중 (결과는 돌아온 화면에서 takeChargeReturn 으로 받음)
export type ChargeResult = { status: "ok"; amount: number; balance: number } | { status: "pending" } | { status: "canceled"; message: string } | { status: "error"; error: string }

async function post(path: string, body?: unknown) {
  try {
    const res = await apiFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    })
    const json = await res.json().catch(() => ({}))
    return { ok: res.ok && json.success !== false, status: res.status, json }
  } catch {
    return { ok: false, status: 0, json: { error: "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요." } }
  }
}

const errorOf = (r: { status: number; json: any }, fallback: string) =>
  r.status === 401 ? "로그인이 필요해요." : r.json?.error || fallback

// 결제를 마친 paymentId → DP 입금 (auth 가 남긴 승인 쿠키 필요, 같은 결제는 한 번만 입금됨)
export async function confirmCharge(paymentId: string): Promise<ChargeResult> {
  const c = await post(`/api/users/me/points/charges/${encodeURIComponent(paymentId)}/complete`)
  if (!c.ok) return { status: "error", error: errorOf(c, "DP 를 넣지 못했어요. 고객센터로 문의해 주세요.") }
  await loadPoints()
  return { status: "ok", amount: c.json.amount, balance: c.json.balance }
}

// 충전 주문을 만들고 KPN 결제창으로 이동
// purpose: 앱에서 굿즈·펀딩 결제 때 모자란 금액만 카드로 낼 때 (결제창 상품명이 '굿즈 주문'·'펀딩 참여'로 나옴, lib/card-pay.ts)
// returnPath: 결제 뒤 돌아올 화면 (서버가 충전·굿즈 주문·펀딩 참여 화면만 허용, 아니면 충전 화면)
export async function chargeDp(amount: number, payMethod: PayMethod, opts: { purpose?: "goods" | "funding" | "exhibition"; returnPath?: string } = {}): Promise<ChargeResult> {
  reserveKpnPopup()
  const o = await post("/api/users/me/points/charges", { amount, purpose: opts.purpose, returnPath: opts.returnPath })
  if (!o.ok) {
    closeKpnPopup()
    return { status: "error", error: errorOf(o, "충전 주문을 만들지 못했어요.") }
  }
  const err = await openKpnPayment(o.json.ticket, payMethod)
  if (err) return { status: "error", error: err }
  return { status: "pending" }
}

// 결제창에서 돌아온 화면이면(?kpn=1) 주소를 정리하고 결과를 줌. 아니면 null
export async function takeChargeReturn(): Promise<ChargeResult | null> {
  const back = readKpnReturn()
  if (!back) return null
  clearKpnReturn()
  if (back.error || !back.paymentId) return { status: "canceled", message: back.error || "결제가 완료되지 않았어요." }
  return confirmCharge(back.paymentId)
}
