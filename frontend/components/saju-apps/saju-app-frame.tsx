"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { Home } from "lucide-react"

export type SajuAppId = "saju" | "saju-mbti" | "ducknyang-saju" | "gwansang" | "saju-dice"

const TABS: { id: SajuAppId; label: string; shortLabel: string; href: string }[] = [
  { id: "saju-mbti", label: "🧬 심층 MBTI", shortLabel: "🧬 심층 MBTI", href: "/saju-mbti/" },
  { id: "saju", label: "🔮 실전 사주풀이", shortLabel: "🔮 사주", href: "/saju/" },
  { id: "ducknyang-saju", label: "🐱 덕냥이의 AI 사주풀이", shortLabel: "🐱 AI 사주", href: "/play/ducknyang-saju/" },
  { id: "gwansang", label: "👁️ 관상×사주", shortLabel: "👁️ 관상", href: "/gwansang/" },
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

  // 공유 URL 쿼리 파라미터(?code=... 등)를 iframe 내부 앱으로 그대로 전달
  useEffect(() => {
    if (typeof window === "undefined") return
    const qs = window.location.search
    if (qs) {
      setIframeSrc(`${src}${qs}`)
    }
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
