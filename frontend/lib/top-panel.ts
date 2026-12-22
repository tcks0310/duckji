"use client"

import { useEffect, useRef } from "react"

// 상단 오른쪽·전체 메뉴 창은 한 번에 하나만 열림
const EVENT = "duckji:top-panel"

export function announceTopPanel(id: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: id }))
}

export function useTopPanel(id: string, open: boolean, close: () => void) {
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (open) announceTopPanel(id)
  }, [id, open])
  useEffect(() => {
    if (!open) return
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) closeRef.current()
    }
    window.addEventListener(EVENT, onOther)
    return () => window.removeEventListener(EVENT, onOther)
  }, [id, open])
}
