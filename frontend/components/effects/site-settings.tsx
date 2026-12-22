"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Globe, Moon, Sun } from "lucide-react"
import { LanguageSelector } from "@/components/ui/language-selector"
import { EffectsToggle } from "@/components/effects/effects-toggle"
import { setSiteTheme, useSiteTheme } from "@/lib/site-theme"
import { useTopPanel } from "@/lib/top-panel"

// 상단 오른쪽 '설정' 버튼 하나 (hj 12-21): 누르면 작은 창에서 언어·라이트/다크·노래(마우스 효과 포함)를 한곳에서 고름
export function SiteSettings() {
  const [open, setOpen] = useState(false)
  const [theme] = useSiteTheme()
  const boxRef = useRef<HTMLDivElement>(null)
  useTopPanel("settings", open, () => setOpen(false))

  // 바깥을 누르거나 Esc 로 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const modeButton = (value: "light" | "dark", label: string, Icon: typeof Sun) => {
    const on = theme === value
    return (
      <button
        type="button"
        onClick={() => setSiteTheme(value)}
        aria-pressed={on}
        aria-label={label}
        title={label}
        className={`flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-full text-xs font-bold transition-colors ${
          on
            ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white"
            : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        }`}
      >
        <Icon className="w-4 h-4" />
      </button>
    )
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="설정 (언어·화면 모드·소리)"
        aria-expanded={open}
        title="설정"
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
          open
            ? "bg-black/[0.06] text-zinc-900 dark:bg-white/10 dark:text-white"
            : "text-zinc-600 hover:text-zinc-900 hover:bg-black/5 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10"
        }`}
      >
        <Globe className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute right-0 top-full mt-2 z-50 w-64 rounded-2xl p-4 space-y-4 bg-white text-zinc-900 border border-black/10 shadow-xl shadow-black/10 dark:bg-zinc-950 dark:text-zinc-100 dark:border-white/10 dark:shadow-black/60"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">언어 · Language</p>
              <LanguageSelector fill />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">화면 모드</p>
              <div className="flex gap-1 p-1 rounded-full bg-zinc-100 dark:bg-zinc-900">
                {modeButton("light", "라이트 모드", Sun)}
                {modeButton("dark", "다크 모드", Moon)}
              </div>
            </div>
            {/* 앱에서는 노래·마우스 효과가 없어 숨김 */}
            <div className="app-hide flex items-center justify-between">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">배경음악 · 마우스 효과</p>
              <EffectsToggle />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
