import { apiFetch } from "@/lib/api"

// 한국결제네트웍스(KPN) FirstPay 결제창 열기 (DP 충전·운세 상품 공통)
// 주문은 기능 서비스(users 충전, fortune 운세)가 만들어 암호화한 주문표(ticket)를 주고,
// 결제창 값(서명 CallHash 포함)은 VPC 밖 auth(/api/auth/payments/kpn/prepare)가 만들어 줌. 금액은 서버 기준
// 결제 뒤 KPN → auth(/api/auth/payments/kpn/return, 최종 승인) → 주문 때 정한 화면으로 ?kpn=1&paymentId= 를 붙여 돌아옴

export type KpnPayMethod = "CARD" | "TRANSFER" | "VBANK"

interface KpnPrepared {
  gatewayUrl: string
  mobileGatewayUrl: string
  mxId: string
  mxIssueNo: string
  mxIssueDate: string
  amount: number
  orderName: string
  payMethod: KpnPayMethod
  callHash: string
  returnUrl: string
}

const SELECT_PAYMENT: Record<KpnPayMethod, string> = { CARD: "CRDT", TRANSFER: "ACCT", VBANK: "VACT" }

// 주문표로 결제창을 엶 (성공하면 페이지가 결제창으로 넘어감). 실패하면 오류 문구
export async function openKpnPayment(ticket: string, payMethod: KpnPayMethod = "CARD"): Promise<string | null> {
  let data: (KpnPrepared & { success?: boolean; error?: string }) | null = null
  try {
    const res = await apiFetch("/api/auth/payments/kpn/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, payMethod }),
    })
    data = await res.json().catch(() => null)
    if (!res.ok || !data?.success) return data?.error || "결제를 준비하지 못했어요. 잠시 뒤 다시 해 주세요."
  } catch {
    return "결제 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요."
  }

  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  const clean = (v: string) => v.replace(/\|/g, " ")
  const api = new URL(data.returnUrl)
  // FDK 매뉴얼: 파이프(|)로 이은 PAYDATA 한 칸을 결제창 주소로 POST
  const pairs: [string, string][] = [
    ["MxID", data.mxId],
    ["MxIssueNO", data.mxIssueNo],
    ["MxIssueDate", data.mxIssueDate],
    ["CcProdDesc", clean(data.orderName).slice(0, 60)],
    ["Amount", String(data.amount)],
    ["rtnUrl", data.returnUrl],
    ["ItemInfo", "2"], // 2: 디지털 콘텐츠
    ["connectionType", "https"],
    ["URL", api.host],
    ["DBPATH", api.pathname],
    ["Currency", "KRW"],
    ["SelectPayment", SELECT_PAYMENT[data.payMethod] || "CRDT"],
    ["Tmode", isMobile ? "MOB" : "WEB"],
    ["LangType", "HAN"],
    ["CardSelect", "00"],
    ["escrowYn", "N"],
    ["EncodeType", "U"],
    ["CallHash", data.callHash],
  ]
  const form = document.createElement("form")
  form.method = "POST"
  form.action = isMobile ? data.mobileGatewayUrl : data.gatewayUrl
  form.acceptCharset = "euc-kr"
  const input = document.createElement("input")
  input.type = "hidden"
  input.name = "PAYDATA"
  input.value = pairs.map(([k, v]) => `${k}=${v}|`).join("")
  form.appendChild(input)
  document.body.appendChild(form)
  form.submit()
  return null
}

// 결제 뒤 돌아온 주소의 KPN 값 (?kpn=1&paymentId=...&error=...). 없으면 null
export function readKpnReturn(): { paymentId: string; error: string } | null {
  if (typeof window === "undefined") return null
  const sp = new URLSearchParams(window.location.search)
  if (sp.get("kpn") !== "1") return null
  return { paymentId: sp.get("paymentId") || "", error: sp.get("error") || "" }
}

// 주소에서 KPN 값을 지움 (새로 고침해도 다시 처리하지 않게)
export function clearKpnReturn() {
  const url = new URL(window.location.href)
  for (const k of ["kpn", "paymentId", "error"]) url.searchParams.delete(k)
  window.history.replaceState(null, "", url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : "") + url.hash)
}
