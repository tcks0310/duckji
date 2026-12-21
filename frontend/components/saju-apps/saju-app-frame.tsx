"use client"

import * as React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Home, LogIn, UserCheck, UserPlus } from "lucide-react"
import { FortunePaySheet, useFortuneKpnReturn } from "@/components/fortune/fortune-pay-sheet"

export type SajuAppId = "saju" | "saju-mbti" | "fortune-daily" | "fortune-2027" | "fortune-objet" | "gwansang" | "saju-dice"

const TABS: { id: SajuAppId; label: string; shortLabel: string; href: string }[] = [
  { id: "saju-mbti", label: "🧬 심층 MBTI", shortLabel: "🧬 MBTI", href: "/play/mbti/" },
  { id: "saju", label: "🔮 심층 사주풀이", shortLabel: "🔮 사주", href: "/play/saju-deep/" },
  { id: "fortune-daily", label: "☀️ 오늘의 운세", shortLabel: "☀️ 오늘", href: "/play/daily/" },
  { id: "fortune-2027", label: "🔥 27년 운세", shortLabel: "🔥 27년", href: "/play/2027/" },
  { id: "fortune-objet", label: "✨ 개운 오브제", shortLabel: "✨ 오브제", href: "/play/objet/" },
]

export function SajuAppFrame({
  activeId,
  src,
  title,
  campaign,
}: {
  activeId: SajuAppId
  src: string
  title: string
  campaign?: string
}) {
  const [iframeSrc, setIframeSrc] = useState(src)
  const [authUser, setAuthUser] = useState<{ name?: string; email?: string; id?: string } | null>(null)
  const [currentHref, setCurrentHref] = useState("/")
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const [payProduct, setPayProduct] = useState<string | null>(null)
  const [payNotice, setPayNotice] = useState("")

  // 결제가 끝나면 운세 화면(iframe)을 ?unlock=<열람권> 으로 다시 열어 유료 내용을 보여 줌
  const openWithUnlock = useCallback(
    (token: string) => {
      const sp = new URLSearchParams(window.location.search)
      sp.set("unlock", token)
      const sep = src.includes("?") ? "&" : "?"
      setIframeSrc(`${src}${sep}${sp.toString()}`)
    },
    [src]
  )

  // 카드 결제 뒤 돌아왔을 때 (주소의 kpn 값은 여기서 먼저 지움)
  useFortuneKpnReturn((r) => {
    if (r.ok) {
      setPayNotice("결제가 확인됐어요.")
      openWithUnlock(r.unlock.unlockToken)
    } else {
      setPayNotice(r.error)
    }
  })

  useEffect(() => {
    if (typeof window === "undefined") return
    setCurrentHref(`${window.location.pathname}${window.location.search}`)
    const syncUser = () => {
      try {
        const raw = localStorage.getItem("dukji_user")
        if (!raw || raw === "null" || raw === "undefined") {
          setAuthUser(null)
          return
        }
        const u = JSON.parse(raw)
        if (u && (u.id || u.email || u.name || u.nickname)) {
          setAuthUser({ id: u.id, email: u.email, name: u.name || u.nickname || (u.email ? String(u.email).split("@")[0] : "회원") })
        } else {
          setAuthUser(null)
        }
      } catch {
        setAuthUser(null)
      }
    }
    syncUser()
    window.addEventListener("storage", syncUser)
    return () => window.removeEventListener("storage", syncUser)
  }, [])

  // iframe 내부에서 마우스/포인터가 움직일 때도 부모 창의 덕지·덕순 마우스 캐릭터가 그대로 따라오도록 좌표 전달
  const bindIframePointerBridge = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current()
      cleanupRef.current = null
    }
    const iframe = iframeRef.current
    if (!iframe) return
    try {
      const win = iframe.contentWindow
      if (!win) return
      const forward = (type: "pointermove" | "pointerdown" | "pointerup") => (e: PointerEvent) => {
        const rect = iframe.getBoundingClientRect()
        const evt = new PointerEvent(type, {
          clientX: rect.left + e.clientX,
          clientY: rect.top + e.clientY,
          pointerType: e.pointerType || "mouse",
          bubbles: false,
        })
        window.dispatchEvent(evt)
      }
      const onMove = forward("pointermove")
      const onDown = forward("pointerdown")
      const onUp = forward("pointerup")
      win.addEventListener("pointermove", onMove, { passive: true })
      win.addEventListener("pointerdown", onDown, { passive: true })
      win.addEventListener("pointerup", onUp, { passive: true })
      cleanupRef.current = () => {
        try {
          win.removeEventListener("pointermove", onMove)
          win.removeEventListener("pointerdown", onDown)
          win.removeEventListener("pointerup", onUp)
        } catch {}
      }
    } catch {}
  }, [])

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current()
    }
  }, [])

  // 공유 URL 쿼리 파라미터(?code=..., ?unlock=...)를 iframe 내부 앱으로 그대로 전달
  // + iframe 내부에서 결제/로그인 요청 시 부모 창(top-level)에서 KPN FirstPay/로그인 이동 (카톡 인앱 팝업 차단 방지)
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const sp = new URLSearchParams(window.location.search)
      const creatorParam = sp.get("c") || sp.get("creator_ref") || ""
      if (creatorParam) {
        sessionStorage.setItem("duckji_creator_ref", creatorParam.slice(0, 48))
      } else if (campaign && !sessionStorage.getItem("duckji_creator_ref")) {
        sessionStorage.setItem("duckji_creator_ref", campaign)
      }
    } catch {}
    const qs = window.location.search
    if (qs) {
      const sep = src.includes("?") ? "&" : "?"
      setIframeSrc(`${src}${sep}${qs.replace(/^\?/, "")}`)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== "object") return
      const msg = e.data as { type?: string; product?: string; next?: string; href?: string }
      const currentFull = `${window.location.pathname}${window.location.search}`
      if (msg.type === "DUCKJI_OPEN_PAY" && msg.product) {
        // 상품 화면에서 바로 결제 (비회원도 카드로)
        setPayNotice("")
        setPayProduct(String(msg.product).slice(0, 40))
      } else if (msg.type === "DUCKJI_OPEN_LOGIN") {
        const nextPath = msg.next && msg.next.startsWith("/") ? msg.next : currentFull
        window.location.href = `/login/?next=${encodeURIComponent(nextPath)}`
      } else if (msg.type === "DUCKJI_OPEN_SIGNUP") {
        const nextPath = msg.next && msg.next.startsWith("/") ? msg.next : currentFull
        window.location.href = `/join/?next=${encodeURIComponent(nextPath)}`
      } else if (msg.type === "DUCKJI_NAVIGATE" && msg.href && msg.href.startsWith("/")) {
        window.location.href = msg.href
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [src, campaign])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col h-[100dvh] w-full overflow-hidden bg-black text-zinc-100">
      <header className="min-h-11 shrink-0 flex items-center justify-between gap-1.5 px-2 sm:px-4 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] bg-black/95 border-b border-white/10 backdrop-blur-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold text-[#f4d692] hover:bg-[#D4AF37]/15 transition-colors shrink-0"
        >
          <Home className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">DUCKJI 홈</span>
          <span className="sm:hidden">홈</span>
        </Link>

        <nav aria-label="덕지 운세 메뉴" className={`flex-1 min-w-0 grid ${campaign?.startsWith("tiktok") ? "grid-cols-2 max-w-[170px] sm:max-w-none" : "grid-cols-5"} sm:flex sm:flex-none items-center gap-1`}>
          {(campaign?.startsWith("tiktok")
            ? [
                { id: "saju-mbti" as SajuAppId, label: "🧬 심층 MBTI", shortLabel: "🧬 MBTI", href: "/play/tiktok-mbti/" },
                { id: "saju" as SajuAppId, label: "🔮 심층 사주풀이", shortLabel: "🔮 사주", href: "/play/tiktok-saju/" },
              ]
            : TABS
          ).map((t) => {
            const active = t.id === activeId
            return (
              <Link
                key={t.id}
                href={t.href}
                className={`px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-center truncate transition-colors ${
                  active
                    ? "bg-[#D4AF37] text-[#140e04]"
                    : "text-zinc-200 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.shortLabel.replace(/^[^\s]+\s/, "")}</span>
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {authUser ? (
            <Link
              href="/mypage/"
              title="내 계정 (로그인됨)"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10.5px] sm:text-xs font-bold hover:bg-emerald-500/25 transition-colors max-w-[130px] sm:max-w-[200px]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <UserCheck className="w-3 h-3 hidden sm:inline shrink-0" />
              <span className="truncate">{authUser.name || "회원"}</span>
              <span className="hidden md:inline text-[10px] text-emerald-300/90 shrink-0">로그인됨</span>
            </Link>
          ) : (
            <>
              <Link
                href={`/login/?next=${encodeURIComponent(currentHref)}`}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 text-zinc-200 hover:text-white hover:border-zinc-500 text-[10.5px] sm:text-xs font-bold transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3 h-3 hidden sm:inline" />
                로그인
              </Link>
              <Link
                href={`/join/?next=${encodeURIComponent(currentHref)}`}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/55 text-[#f4d692] hover:bg-[#D4AF37]/30 text-[10.5px] sm:text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3 h-3 hidden sm:inline" />
                회원가입
              </Link>
            </>
          )}
        </div>
      </header>

      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={title}
        onLoad={bindIframePointerBridge}
        className="w-full flex-1 min-h-0 border-0 block bg-[#0d0a14]"
        allow="clipboard-write; web-share; autoplay; camera"
      />

      <FortunePaySheet
        product={payProduct}
        returnPath={currentHref.split("?")[0] || "/play/"}
        onClose={() => setPayProduct(null)}
        onPaid={(u) => {
          setPayProduct(null)
          setPayNotice("결제가 확인됐어요.")
          openWithUnlock(u.unlockToken)
        }}
      />
      {payNotice && (
        <button
          type="button"
          onClick={() => setPayNotice("")}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[85] rounded-full bg-zinc-900/95 border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-100 shadow-xl"
        >
          {payNotice}
        </button>
      )}
    </div>
  )
}
