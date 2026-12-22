import { apiFetch } from "@/lib/api"
import { closeKpnPopup, openKpnPayment, reserveKpnPopup } from "@/lib/kpn-pay"

// 운세 상품 결제 (/api/fortune). 회원은 DP 또는 카드, 비회원은 카드(KPN)만 — 비회원 결제는 운세 상품에만
// 비회원 열람권은 unlockToken 으로 다시 열고(브라우저에 보관), 가입 뒤 /api/fortune/claim 으로 계정에 붙음

export interface FortuneProduct {
  code: string
  name: string
  price: number // 회원가
  guestPrice: number // 비회원가
}

export interface FortuneUnlock {
  orderId: string
  product: string
  amount: number
  isMemberPrice: boolean
  unlockToken: string
  meta: Record<string, unknown>
  paidAt: string | null
}

const UNLOCKS_KEY = "duckji_fortune_unlocks" // { [상품]: { token, at } } — 운세 화면(iframe)들도 같이 읽음

export async function fetchFortuneProducts(): Promise<FortuneProduct[]> {
  try {
    const res = await apiFetch("/api/fortune/products", { cache: "no-store" })
    const d = await res.json().catch(() => null)
    return d?.success ? d.products : []
  } catch {
    return []
  }
}

// 이 브라우저에 열람권 보관 (비회원이 다시 와도 열리게)
export function rememberUnlock(u: Pick<FortuneUnlock, "product" | "unlockToken">) {
  try {
    const cur = JSON.parse(localStorage.getItem(UNLOCKS_KEY) || "{}")
    cur[u.product] = { token: u.unlockToken, at: Date.now() }
    localStorage.setItem(UNLOCKS_KEY, JSON.stringify(cur))
  } catch {}
}

type OrderResult = { status: "paid"; unlock: Pick<FortuneUnlock, "product" | "unlockToken"> } | { status: "redirected" } | { status: "error"; error: string }

// 결제 시작. DP 면 바로 열람권, 카드면 결제창으로 넘어감 (돌아오면 completeFortuneOrder)
export async function startFortuneOrder(params: {
  product: string
  payMethod: "DP" | "KPN"
  returnPath: string // 결제 뒤 돌아올 /play/... 화면
  meta?: Record<string, unknown> // 크리에이터 태그(creatorRef) 등
}): Promise<OrderResult> {
  if (params.payMethod === "KPN") reserveKpnPopup()
  let d: any = null
  try {
    const res = await apiFetch("/api/fortune/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    })
    d = await res.json().catch(() => null)
    if (!res.ok || !d?.success) {
      closeKpnPopup()
      return { status: "error", error: d?.error || "결제를 시작하지 못했어요." }
    }
  } catch {
    closeKpnPopup()
    return { status: "error", error: "결제 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
  if (d.paid) {
    closeKpnPopup()
    const unlock = { product: d.product as string, unlockToken: d.unlockToken as string }
    rememberUnlock(unlock)
    return { status: "paid", unlock }
  }
  const err = await openKpnPayment(d.ticket, "CARD")
  return err ? { status: "error", error: err } : { status: "redirected" }
}

// 카드 결제 뒤 돌아왔을 때 열람권 열기
export async function completeFortuneOrder(orderId: string): Promise<{ ok: true; unlock: FortuneUnlock } | { ok: false; error: string }> {
  try {
    const res = await apiFetch(`/api/fortune/orders/${encodeURIComponent(orderId)}/complete`, { method: "POST" })
    const d = await res.json().catch(() => null)
    if (!res.ok || !d?.success) return { ok: false, error: d?.error || "결제를 확인하지 못했어요." }
    rememberUnlock(d.unlock)
    return { ok: true, unlock: d.unlock }
  } catch {
    return { ok: false, error: "결제 서버에 연결하지 못했어요. 새로 고침해 다시 확인해 주세요." }
  }
}

// 내 열람권: 회원은 계정의 것 전부, 비회원은 이 브라우저에 보관한 열람권 (서버가 결제를 확인한 것만)
export async function fetchMyUnlocks(): Promise<FortuneUnlock[]> {
  let tokens: string[] = []
  try {
    const saved = JSON.parse(localStorage.getItem(UNLOCKS_KEY) || "{}") as Record<string, { token?: string }>
    tokens = [...new Set(Object.values(saved).map((v) => String(v?.token || "")).filter((t) => /^ft_[a-f0-9]{24}$/.test(t)))].slice(0, 10)
  } catch {}
  const urls = tokens.length ? tokens.map((t) => `/api/fortune/unlocks?token=${t}`) : ["/api/fortune/unlocks"]
  const all = new Map<string, FortuneUnlock>()
  await Promise.all(
    urls.map(async (u) => {
      try {
        const d = await (await apiFetch(u, { cache: "no-store" })).json()
        if (d?.success && Array.isArray(d.unlocks)) for (const x of d.unlocks as FortuneUnlock[]) all.set(x.orderId, x)
      } catch {}
    })
  )
  return [...all.values()]
}
