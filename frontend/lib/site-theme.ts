"use client"

import { useCallback, useEffect, useState } from "react"
import { THEME_STORAGE_KEY as STORAGE_KEY } from "@/lib/site-theme-script"

// 라이트(흰색)·다크(검정) 모드 — <html> 의 class 가 "dark" 면 다크, "light" 면 라이트
// 지금은 상단 메뉴·전체 메뉴·홈 바탕·겨울 무대·푸터만 두 모드를 따름 (다른 화면은 다크 그대로, hj 피드백 뒤 넓힘)
export type SiteTheme = "light" | "dark"

const EVENT = "duckji-theme-change"

function readTheme(): SiteTheme {
  if (typeof document === "undefined") return "dark"
  return document.documentElement.classList.contains("light") ? "light" : "dark"
}

export function setSiteTheme(theme: SiteTheme) {
  const root = document.documentElement
  root.classList.toggle("light", theme === "light")
  root.classList.toggle("dark", theme === "dark")
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* 저장 못 해도 이번 화면에는 적용 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }))
}

export function useSiteTheme(): [SiteTheme, () => void] {
  const [theme, setTheme] = useState<SiteTheme>("dark")
  useEffect(() => {
    // 화면이 다시 그려지며(hydration) <html> class 가 처음 값으로 돌아간 경우를 위해 저장된 값을 한 번 더 붙임
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if ((saved === "light" || saved === "dark") && saved !== readTheme()) {
        document.documentElement.classList.toggle("light", saved === "light")
        document.documentElement.classList.toggle("dark", saved === "dark")
      }
    } catch {
      /* 저장소를 못 읽으면 기본(다크) */
    }
    setTheme(readTheme())
    const onChange = () => setTheme(readTheme())
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])
  const toggle = useCallback(() => setSiteTheme(readTheme() === "dark" ? "light" : "dark"), [])
  return [theme, toggle]
}
