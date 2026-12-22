import * as React from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

// 홈 섹션 공통 틀 (hj 12-22): 모든 섹션이 같은 폭·제목·글자색·선을 씀. 상자·띠 없이 배경 위에 바로 놓이고
// 라이트/다크(<html class>)에 따라 글자·선·바탕이 함께 바뀜. 테두리는 border-black/10·border-white/10
// (tailwind.config 가 border-zinc-* 를 금색으로 덮어써서)
export const HOME_T1 = "text-zinc-900 dark:text-white"
export const HOME_T2 = "text-zinc-600 dark:text-zinc-300"
export const HOME_T3 = "text-zinc-500 dark:text-zinc-400"
export const HOME_LINE = "border-black/10 dark:border-white/10"
export const HOME_DIVIDE = "divide-y divide-black/[0.07] dark:divide-white/[0.08]"
export const HOME_SURFACE = "bg-black/[0.04] dark:bg-white/[0.06]"
export const HOME_HOVER_TEXT = "group-hover:text-amber-600 dark:group-hover:text-amber-300"
export const HOME_CONTAINER = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-0 2xl:px-8"

export function HomeSection({
  id,
  label,
  children,
  className = "",
}: {
  id: string
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section id={id} aria-label={label} className={`${HOME_CONTAINER} ${className}`}>
      {children}
    </section>
  )
}

// 섹션 제목 줄: 왼쪽 제목(+작은 설명), 오른쪽 '전체 보기' 또는 넘기기 버튼
export function HomeSectionHeader({
  title,
  sub,
  href,
  linkLabel = "전체 보기",
  right,
}: {
  title: string
  sub?: React.ReactNode
  href?: string
  linkLabel?: string
  right?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 mb-3 sm:mb-4">
      {/* 제목은 한 줄: 굵은 제목 + 옆에 작은 설명(넓은 화면만) */}
      <div className="min-w-0 flex items-baseline gap-3">
        <h2 className={`shrink-0 text-lg sm:text-xl font-black tracking-tight ${HOME_T1}`}>{title}</h2>
        {sub && <p className={`hidden sm:block truncate text-xs ${HOME_T3}`}>{sub}</p>}
      </div>
      <div className="shrink-0 flex items-center gap-3">
        {right}
        {href && (
          <Link href={href} className={`group inline-flex items-center gap-1 text-xs sm:text-sm font-bold ${HOME_T2} hover:text-amber-600 dark:hover:text-amber-300 transition-colors`}>
            {linkLabel} <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  )
}

// 좌우 넘기기 버튼 한 쌍
export function HomeArrows({ onPrev, onNext, label }: { onPrev: () => void; onNext: () => void; label: string }) {
  const cls = `w-8 h-8 rounded-full border ${HOME_LINE} ${HOME_T2} flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors`
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={`이전 ${label}`} onClick={onPrev} className={cls}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2}><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <button type="button" aria-label={`다음 ${label}`} onClick={onNext} className={cls}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2}><path d="m9 18 6-6-6-6" /></svg>
      </button>
    </div>
  )
}

// 가로로 넘겨 보는 줄: 스크롤 맞춤(snap)으로 손가락·트랙패드로 넘기고, 버튼은 한 화면씩
export function useHScroll() {
  const ref = React.useRef<HTMLUListElement>(null)
  const move = (dir: -1 | 1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.85, 240), behavior: "smooth" })
  }
  return { ref, prev: () => move(-1), next: () => move(1) }
}
