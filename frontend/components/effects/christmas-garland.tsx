"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"

// 상단 메뉴 바로 아래에 매달린 크리스마스 장식 (hj 12-21): 초록 솔잎 가랜드 + 빨간 리본 + 반짝이는 전구
// 상단 메뉴(navbar.tsx)가 페이지 맨 위(메뉴 높이 아래)에 붙임: 메뉴는 고정이지만 장식은 스크롤하면 같이 올라감. 클릭은 막지 않음(pointer-events-none)
const BULB_COLORS = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f472b6", "#f97316"]

export function ChristmasGarland({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1440)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 1440))
    ro.observe(el)
    setWidth(el.clientWidth || 1440)
    return () => ro.disconnect()
  }, [])

  const swags = Math.max(3, Math.round(width / 150)) // 한 굽이 약 150px
  const sw = width / swags

  return (
    <div ref={ref} aria-hidden style={style} className={`pointer-events-none h-[44px] sm:h-[52px] ${className}`}>
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} 52`} preserveAspectRatio="none">
        {Array.from({ length: swags }).map((_, i) => {
          const x0 = i * sw
          const x1 = x0 + sw
          const mid = x0 + sw / 2
          const d = `M${x0} 2 Q${mid} 38 ${x1} 2`
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="#0f3d22" strokeWidth={13} strokeLinecap="round" />
              <path d={d} fill="none" stroke="#166534" strokeWidth={9} strokeLinecap="round" strokeDasharray="3 4" />
              <path d={d} fill="none" stroke="#22803f" strokeWidth={5} strokeLinecap="round" strokeDasharray="2 6" />
              {[0.25, 0.5, 0.75].map((k, j) => {
                const x = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * mid + k * k * x1
                const y = (1 - k) * (1 - k) * 2 + 2 * (1 - k) * k * 38 + k * k * 2
                const color = BULB_COLORS[(i * 3 + j) % BULB_COLORS.length]
                return (
                  <g key={j} className="winter-bulb" style={{ animationDelay: `${((i * 3 + j) % 7) * 0.35}s` }}>
                    <rect x={x - 2} y={y + 2} width={4} height={4} rx={1} fill="#a3a3a3" />
                    <ellipse cx={x} cy={y + 10} rx={3.8} ry={5.4} fill={color} />
                    <ellipse cx={x} cy={y + 10} rx={8} ry={10} fill={color} opacity={0.25} />
                  </g>
                )
              })}
            </g>
          )
        })}
        {Array.from({ length: swags + 1 }).map((_, i) => (
          <g key={`bow-${i}`} transform={`translate(${i * sw} 4)`}>
            <path d="M0 0 L-11 -5 L-11 6 Z" fill="#dc2626" />
            <path d="M0 0 L11 -5 L11 6 Z" fill="#dc2626" />
            <path d="M-2 2 L-6 16 L-1 13 Z" fill="#b91c1c" />
            <path d="M2 2 L6 16 L1 13 Z" fill="#b91c1c" />
            <circle r={3.2} fill="#facc15" />
          </g>
        ))}
      </svg>
    </div>
  )
}
