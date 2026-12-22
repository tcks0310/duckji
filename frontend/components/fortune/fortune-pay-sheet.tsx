"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { CreditCard, Coins, X } from "lucide-react"
import { completeFortuneOrder, fetchFortuneProducts, startFortuneOrder, type FortuneProduct, type FortuneUnlock } from "@/lib/fortune-pay"
import { clearKpnReturn, readKpnReturn } from "@/lib/kpn-pay"

// 운세 상품 바로 결제 시트 (상품 화면 위에 뜸). 회원: DP 또는 카드, 비회원: 카드 (비회원가)
// 크리에이터 태그(?c=)는 주문에 같이 실어 크리에이터별 결제 집계에 씀
export function FortunePaySheet({
  product,
  returnPath,
  onClose,
  onPaid,
}: {
  product: string | null
  returnPath: string
  onClose: () => void
  onPaid: (unlock: Pick<FortuneUnlock, "product" | "unlockToken">) => void
}) {
  const [items, setItems] = useState<FortuneProduct[]>([])
  const [isMember, setIsMember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!product) return
    setError("")
    try {
      setIsMember(Boolean(localStorage.getItem("dukji_user")))
    } catch {}
    if (!items.length) fetchFortuneProducts().then(setItems)
  }, [product, items.length])

  if (!product) return null
  const item = items.find((p) => p.code === product)
  const price = item ? (isMember ? item.price : item.guestPrice) : null

  const pay = async (payMethod: "DP" | "KPN") => {
    setBusy(true)
    setError("")
    let creatorRef = ""
    try {
      creatorRef = sessionStorage.getItem("duckji_creator_ref") || ""
    } catch {}
    const r = await startFortuneOrder({ product, payMethod, returnPath, meta: creatorRef ? { creatorRef } : undefined })
    if (r.status === "paid") onPaid(r.unlock)
    else if (r.status === "error") setError(r.error)
    if (r.status !== "redirected") setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/70 p-3" role="dialog" aria-modal="true" aria-label="운세 결제">
      <div className="w-full max-w-sm rounded-2xl border border-black/10 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 text-zinc-900 dark:text-zinc-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300">{isMember ? "회원가" : "비회원 결제"}</p>
            <h2 className="mt-1 text-base font-black break-keep">{item?.name || "운세 상품"}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="닫기" className="p-1 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-3 text-2xl font-black text-zinc-900 dark:text-white">{price === null ? "…" : `${price.toLocaleString()}원`}</p>
        {!isMember && item && item.guestPrice > item.price && (
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 break-keep">
            로그인하면 회원가 {item.price.toLocaleString()}원이에요. 비회원으로 결제해도 나중에 가입하면 이 결제가 계정에 붙어요.
          </p>
        )}
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            disabled={busy || price === null}
            onClick={() => pay("KPN")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-zinc-950 hover:bg-amber-300 disabled:opacity-60"
          >
            <CreditCard className="w-4 h-4" /> 카드로 결제
          </button>
          {isMember && (
            <button
              type="button"
              disabled={busy || price === null}
              onClick={() => pay("DP")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-zinc-50 dark:bg-zinc-900 px-4 py-3 text-sm font-bold text-amber-700 dark:text-amber-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-60"
            >
              <Coins className="w-4 h-4" /> DP 로 결제
            </button>
          )}
        </div>
        {error && <p className="mt-3 text-xs font-bold text-rose-600 dark:text-rose-300 break-keep">{error}</p>}
      </div>
    </div>
  )
}

// 카드 결제 뒤 돌아왔을 때(?kpn=1&paymentId=) 열람권을 열고 주소를 정리. 결과를 한 번 알려 줌
export function useFortuneKpnReturn(onDone: (r: { ok: true; unlock: FortuneUnlock } | { ok: false; error: string }) => void) {
  const done = React.useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const ret = readKpnReturn()
    if (!ret) return
    clearKpnReturn()
    if (!ret.paymentId) {
      done.current({ ok: false, error: ret.error || "결제가 완료되지 않았어요." })
      return
    }
    completeFortuneOrder(ret.paymentId).then((r) => done.current(r.ok ? r : { ok: false, error: ret.error || r.error }))
  }, [])
}
