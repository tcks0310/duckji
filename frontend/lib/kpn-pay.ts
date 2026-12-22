import { apiFetch } from "@/lib/api"
import { detectApp } from "@/lib/app-mode"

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

const POPUP_NAME = "duckji_kpn_pay"
const RETURN_MSG = "DUCKJI_KPN_RETURN"
let popup: Window | null = null
let watch: ReturnType<typeof setInterval> | null = null

const isMobileUa = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
const canPopup = () => !isMobileUa() && !detectApp()

export function reserveKpnPopup() {
  if (typeof window === "undefined" || !canPopup()) return
  if (popup && !popup.closed) {
    popup.focus()
    return
  }
  const w = 560
  const h = 620
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2))
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2))
  try {
    popup = window.open("", POPUP_NAME, `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`)
  } catch {
    popup = null
  }
  if (!popup) return
  try {
    popup.document.title = "덕지 결제"
    popup.document.body.style.cssText = "margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font:14px sans-serif;color:#555"
    popup.document.body.textContent = "결제창을 여는 중이에요..."
  } catch {}
}

export function closeKpnPopup() {
  if (watch) clearInterval(watch)
  watch = null
  try {
    popup?.close()
  } catch {}
  popup = null
}

function watchPopup(win: Window) {
  let target = ""
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== window.location.origin || e.source !== win || e.data?.type !== RETURN_MSG) return
    const path = String(e.data.path || "")
    if (path.startsWith("/") && !path.startsWith("//")) target = path
  }
  window.addEventListener("message", onMessage)
  if (watch) clearInterval(watch)
  watch = setInterval(() => {
    if (!win.closed) return
    if (watch) clearInterval(watch)
    watch = null
    window.removeEventListener("message", onMessage)
    if (popup === win) popup = null
    if (!target) {
      const url = new URL(window.location.href)
      url.searchParams.set("kpn", "1")
      url.searchParams.delete("paymentId")
      url.searchParams.set("error", "결제를 취소했어요.")
      target = url.pathname + url.search
    }
    window.location.assign(target)
  }, 400)
}

function relayToOpener(): boolean {
  try {
    const opener = window.opener as Window | null
    if (window.name !== POPUP_NAME || !opener || opener.closed || opener.location.origin !== window.location.origin) return false
    opener.postMessage({ type: RETURN_MSG, path: window.location.pathname + window.location.search }, window.location.origin)
    window.close()
    return true
  } catch {
    return false
  }
}

export async function openKpnPayment(ticket: string, payMethod: KpnPayMethod = "CARD"): Promise<string | null> {
  const err = await submitKpnPayment(ticket, payMethod)
  if (err) closeKpnPopup()
  return err
}

async function submitKpnPayment(ticket: string, payMethod: KpnPayMethod): Promise<string | null> {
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

  const isMobile = isMobileUa()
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
  const win = popup && !popup.closed ? popup : null
  if (win) form.target = POPUP_NAME
  document.body.appendChild(form)
  form.submit()
  if (win) {
    form.remove()
    win.focus()
    watchPopup(win)
  }
  return null
}

// 결제 뒤 돌아온 주소의 KPN 값 (?kpn=1&paymentId=...&error=...). 없으면 null
export function readKpnReturn(): { paymentId: string; error: string } | null {
  if (typeof window === "undefined") return null
  if (new URLSearchParams(window.location.search).get("kpn") === "1" && relayToOpener()) return null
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
