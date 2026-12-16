"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { Home } from "lucide-react"

export type SajuAppId = "saju" | "saju-mbti" | "fortune-daily" | "fortune-2027" | "fortune-objet" | "gwansang" | "saju-dice"

const TABS: { id: SajuAppId; label: string; shortLabel: string; href: string }[] = [
  { id: "saju-mbti", label: "🧬 심층 MBTI", shortLabel: "🧬 MBTI", href: "/saju-mbti/" },
  { id: "saju", label: "🔮 심층 사주풀이", shortLabel: "🔮 사주", href: "/saju/" },
  { id: "fortune-daily", label: "☀️ 오늘의 운세", shortLabel: "☀️ 오늘", href: "/fortune/daily/" },
  { id: "fortune-2027", label: "🔥 27년 운세", shortLabel: "🔥 27년", href: "/fortune/2027/" },
  { id: "fortune-objet", label: "✨ 개운 오브제", shortLabel: "✨ 오브제", href: "/fortune/objet/" },
]

export function SajuAppFrame({
  activeId,
  src,
  title,
}: {
  activeId: SajuAppId
  src: string
  title: string
}) {
  const [iframeSrc, setIframeSrc] = useState(src)

  // 공유 URL 쿼리 파라미터(?code=..., ?unlock=...)를 iframe 내부 앱으로 그대로 전달
  // + iframe 내부에서 결제/로그인 요청 시 부모 창(top-level)에서 KPN FirstPay/로그인 이동 (카톡 인앱 팝업 차단 방지)
  useEffect(() => {
    if (typeof window === "undefined") return
    const qs = window.location.search
    if (qs) {
      setIframeSrc(`${src}${qs}`)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== "object") return
      const msg = e.data as { type?: string; product?: string; next?: string; href?: string }
      if (msg.type === "DUCKJI_OPEN_PAY" && msg.product) {
        const nextPath = msg.next && msg.next.startsWith("/") ? msg.next : window.location.pathname
        window.location.href = `/pay/?tab=saju&product=${encodeURIComponent(msg.product)}&next=${encodeURIComponent(nextPath)}`
      } else if (msg.type === "DUCKJI_OPEN_LOGIN") {
        const nextPath = msg.next && msg.next.startsWith("/") ? msg.next : window.location.pathname
        window.location.href = `/login/?next=${encodeURIComponent(nextPath)}`
      } else if (msg.type === "DUCKJI_NAVIGATE" && msg.href && msg.href.startsWith("/")) {
        window.location.href = msg.href
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [src])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#0d0a14] text-zinc-100">
      <header className="h-11 shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 bg-[#140d1d]/95 border-b border-amber-400/20 backdrop-blur-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-amber-300 hover:bg-amber-400/10 transition-colors shrink-0"
        >
          <Home className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">DUCKJI 홈</span>
          <span className="sm:hidden">홈</span>
        </Link>

        <nav aria-label="덕지 사주 콘텐츠 이동" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((t) => {
            const active = t.id === activeId
            return (
              <Link
                key={t.id}
                href={t.href}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-300 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.shortLabel}</span>
              </Link>
            )
          })}
        </nav>
      </header>

      <iframe
        src={iframeSrc}
        title={title}
        className="w-full flex-1 border-0 block bg-[#0d0a14]"
        allow="clipboard-write; web-share; autoplay; camera"
      />
    </div>
  )
}
