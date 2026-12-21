"use client"

import { Moon, Sun } from "lucide-react"
import { useSiteTheme } from "@/lib/site-theme"

// 상단 메뉴 오른쪽 라이트·다크 모드 바꾸기 버튼
export function ThemeToggle() {
  const [theme, toggle] = useSiteTheme()
  const dark = theme === "dark"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기"}
      title={dark ? "라이트 모드" : "다크 모드"}
      className="inline-flex items-center justify-center w-8 h-8 rounded-full text-zinc-600 hover:text-zinc-900 hover:bg-black/5 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
    >
      {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  )
}
