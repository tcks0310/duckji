"use client"

import * as React from "react"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronLeft, ChevronRight, Flame, Palette, Plus, Sparkles, Users } from "lucide-react"
import { daysLeft, displayStatus, fundingService, fundingTypeLabel, progressOf } from "@/lib/funding-service"
import type { FundingHomeBanner, FundingProject } from "@/types/funding"

const ROTATE_MS = 6000

type SlideItem = {
  key: string
  imageUrl: string
  mobileImageUrl?: string | null
  badge: string
  title: string
  subtitle: string
  href: string
  external?: boolean
  project?: FundingProject
}

const fmtWon = (n: number) => `${n.toLocaleString("ko-KR")}원`

function dDayBadge(p: FundingProject): string {
  const left = daysLeft(p.endDate)
  if (left < 0) return "마감"
  if (left === 0) return "오늘 마감"
  return `D-${left}`
}

// 홈 메인 대문 아래, 하단 광고 배너 위에 들어가는 '대문 사이즈' 덕지 펀딩 쇼케이스
// 좌측: 관리자 > 펀딩 관리 > 홈 대문 배너에서 등록한 사진 슬라이드(클릭 시 연결된 펀딩으로 이동)
// 우측: 현재 진행 중·인기 덕지 펀딩 목록 + 전체 보기 / 펀딩 열기 바로가기
export function HomeFundingShowcase() {
  const [banners, setBanners] = useState<FundingHomeBanner[]>([])
  const [projects, setProjects] = useState<FundingProject[]>([])
  const [loading, setLoading] = useState(true)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([
      fundingService.getHomeBanners().catch(() => []),
      fundingService.getAllProjects().catch(() => []),
    ]).then(([b, p]) => {
      if (!alive) return
      setBanners(b)
      setProjects(p)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])

  // 진행 중·목표 달성 순으로 정렬된 공개 펀딩 목록
  const featuredProjects = useMemo(() => {
    const score = (p: FundingProject) => {
      const active = p.status === "live" ? 2 : p.status === "success" ? 1 : 0
      return active * 100000 + progressOf(p) * 10 + p.currentCount
    }
    return [...projects].filter((p) => p.status === "live" || p.status === "success").sort((a, b) => score(b) - score(a))
  }, [projects])

  // 좌측 메인 비주얼 슬라이드: 관리자 등록 배너 우선, 없으면 진행 중 펀딩 대표 사진 자동 노출
  const slides = useMemo<SlideItem[]>(() => {
    if (banners.length > 0) {
      return banners.map((b) => {
        const linked = b.projectId ? projectMap.get(b.projectId) : undefined
        const href = b.linkUrl
          ? b.linkUrl
          : b.projectId
            ? `/funding/detail/?id=${encodeURIComponent(b.projectId)}`
            : "/funding/"
        return {
          key: `banner-${b.id}`,
          imageUrl: b.imageUrl,
          mobileImageUrl: b.mobileImageUrl,
          badge: b.badge || (linked ? displayStatus(linked) : "덕지 펀딩"),
          title: b.title || linked?.title || "덕지 펀딩",
          subtitle: b.subtitle || linked?.summary || "팬들과 함께 만드는 생일카페·대관·한정판 굿즈 펀딩",
          href,
          external: href.startsWith("http://") || href.startsWith("https://"),
          project: linked,
        }
      })
    }
    return featuredProjects
      .filter((p) => p.thumbnailUrl || p.images?.[0])
      .slice(0, 6)
      .map((p) => ({
        key: `project-${p.id}`,
        imageUrl: p.thumbnailUrl || p.images[0],
        badge: displayStatus(p),
        title: p.title,
        subtitle: p.summary,
        href: `/funding/detail/?id=${encodeURIComponent(p.id)}`,
        project: p,
      }))
  }, [banners, featuredProjects, projectMap])

  useEffect(() => {
    if (index >= slides.length) setIndex(0)
  }, [slides.length, index])

  useEffect(() => {
    if (slides.length < 2 || paused) return
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % slides.length)
    }, ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [slides.length, paused])

  const current = slides[index] || null
  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length)
  const next = () => setIndex((i) => (i + 1) % slides.length)

  return (
    // 테두리 상자 없이 화면 폭 전체 띠, 내용은 가운데 1600px 까지 (hj 12-21)
    <section aria-label="덕지 펀딩 쇼케이스" className="relative w-full bg-zinc-950 dark:bg-black">
    <div className="relative mx-auto w-full max-w-[1600px] lg:h-[550px] overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_410px]">
      {/* 좌측: 대문 사이즈 펀딩 비주얼 배너 */}
      <div
        className="relative h-[360px] sm:h-[440px] lg:h-full overflow-hidden bg-gradient-to-br from-[#3a0912] via-[#1c070d] to-zinc-950"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {current ? (
          <>
            {/* 배경 사진 (클릭 시 연결된 펀딩으로 이동) */}
            {current.external ? (
              <a href={current.href} target="_blank" rel="noopener noreferrer" className="block w-full h-full group">
                <SlidePicture slide={current} />
              </a>
            ) : (
              <Link href={current.href} className="block w-full h-full group">
                <SlidePicture slide={current} />
              </Link>
            )}

            {/* 상단/하단 가독성 그라데이션 */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/25" />

            {/* 상단 뱃지 & 라벨 */}
            <div className="absolute top-4 sm:top-5 left-4 sm:left-6 right-4 sm:right-6 z-10 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 text-zinc-950 text-xs font-extrabold shadow-lg">
                  <Sparkles className="w-3.5 h-3.5" />
                  {current.badge}
                </span>
                {current.project && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-amber-300 text-xs font-bold tabular-nums">
                    {dDayBadge(current.project)}
                  </span>
                )}
              </div>
              {slides.length > 1 && (
                <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-zinc-200 tabular-nums">
                  {index + 1} / {slides.length}
                </span>
              )}
            </div>

            {/* 좌우 넘기기 버튼 */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="이전 펀딩 배너"
                  className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="다음 펀딩 배너"
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* 하단 정보 오버레이 */}
            <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-7 space-y-3 pointer-events-none">
              <div className="space-y-1.5 max-w-2xl">
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white leading-tight drop-shadow break-keep line-clamp-2">
                  {current.title}
                </h2>
                {current.subtitle && (
                  <p className="text-xs sm:text-sm text-zinc-200/90 leading-relaxed line-clamp-2 break-keep">
                    {current.subtitle}
                  </p>
                )}
              </div>

              {current.project && (
                <div className="max-w-lg space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-emerald-300 tabular-nums">
                      {progressOf(current.project)}% 달성
                      {current.project.targetAmount > 0 ? ` · ${fmtWon(current.project.currentAmount)}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-300 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {current.project.currentCount.toLocaleString()}명 참여
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(4, progressOf(current.project)))}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1 pointer-events-auto">
                {/* 동그라미 인디케이터 (메인 대문과 동일한 감성) */}
                <div className="flex items-center gap-2">
                  {slides.length > 1 &&
                    slides.map((s, i) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setIndex(i)}
                        aria-label={`${i + 1}번째 펀딩 배너 보기`}
                        className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                          i === index ? "bg-emerald-400 ring-4 ring-emerald-400/30" : "bg-zinc-400/70 hover:bg-zinc-200"
                        }`}
                      />
                    ))}
                </div>

                {current.external ? (
                  <a
                    href={current.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-300 text-xs sm:text-sm font-extrabold shadow-lg transition-colors"
                  >
                    펀딩 보러가기 <ArrowRight className="w-4 h-4" />
                  </a>
                ) : (
                  <Link
                    href={current.href}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-300 text-xs sm:text-sm font-extrabold shadow-lg transition-colors"
                  >
                    펀딩 보러가기 <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>
          </>
        ) : (
          /* 등록된 배너·펀딩 사진이 아직 없을 때의 기본 펀딩 히어로 */
          <div className="h-full w-full flex flex-col justify-between p-6 sm:p-9 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.22),transparent_55%),linear-gradient(135deg,#3f0a16_0%,#19060b_55%,#09090b_100%)]">
            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              DUCKJI FUNDING
            </div>
            <div className="space-y-3 max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight break-keep">
                팬들이 직접 여는
                <br />
                덕지 펀딩 프로젝트
              </h2>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed break-keep">
                생일카페·상영회 대관부터 한정판 굿즈 공동구매까지. 원하는 덕질 이벤트를 펀딩으로 함께 실현해 보세요.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link
                  href="/funding/"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-sm font-extrabold transition-colors"
                >
                  펀딩 둘러보기 <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/funding/new/"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-bold transition-colors"
                >
                  <Plus className="w-4 h-4" /> 펀딩 열기
                </Link>
              </div>
            </div>
            <p className="text-xs text-zinc-500">
              {loading ? "펀딩 정보를 불러오는 중..." : "관리자 센터 › 펀딩 관리 › 홈 대문 배너에서 대표 사진을 등록할 수 있어요."}
            </p>
          </div>
        )}
      </div>

      {/* 우측: 진행 중 덕지 펀딩 리스트 */}
      <div className="flex flex-col min-h-0 border-t border-white/10 lg:border-t-0 lg:border-l border-white/10 bg-zinc-950/95">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5" /> DUCKJI FUNDING
            </p>
            <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
              덕지 펀딩{" "}
              {featuredProjects.length > 0 && (
                <span className="text-emerald-400 text-sm font-bold tabular-nums">{featuredProjects.length}</span>
              )}
            </h3>
          </div>
          <Link
            href="/funding/"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-bold text-white transition-colors shrink-0"
          >
            전체 보기 <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex-1 min-h-0 max-h-[260px] lg:max-h-none overflow-y-auto overscroll-contain [scrollbar-width:thin] divide-y divide-zinc-800/70">
          {loading ? (
            <div className="p-6 text-center text-xs text-zinc-500">펀딩 목록을 불러오는 중...</div>
          ) : featuredProjects.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-zinc-300">진행 중인 펀딩이 아직 없어요</p>
              <p className="text-xs text-zinc-500">첫 번째 덕지 펀딩을 직접 열어 보세요!</p>
            </div>
          ) : (
            featuredProjects.slice(0, 8).map((p) => {
              const pct = progressOf(p)
              const thumb = p.thumbnailUrl || p.images?.[0] || ""
              return (
                <Link
                  key={p.id}
                  href={`/funding/detail/?id=${encodeURIComponent(p.id)}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.04] transition-colors group"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0">
                    {thumb ? (
                      <img src={thumb} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-zinc-600">펀딩</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="text-zinc-400 truncate">{p.topicName || fundingTypeLabel(p.type)}</span>
                      <span className="text-zinc-700">·</span>
                      <span className="text-amber-300 font-semibold tabular-nums shrink-0">{dDayBadge(p)}</span>
                    </div>
                    <p className="text-sm font-bold text-zinc-100 group-hover:text-emerald-300 transition-colors truncate">
                      {p.title}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${Math.min(100, Math.max(3, pct))}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold text-emerald-300 tabular-nums shrink-0">{pct}%</span>
                    </div>
                  </div>
                </Link>
              )
            })
          )}
        </div>

        <div className="p-3.5 border-t border-white/10 space-y-2 shrink-0 bg-zinc-950">
          <Link
            href="/community/exhibition/"
            className="flex items-center justify-between px-3.5 h-10 rounded-xl bg-gradient-to-r from-cyan-500/20 via-sky-500/15 to-amber-500/15 hover:from-cyan-500/30 hover:to-amber-500/25 border border-cyan-400/35 text-xs font-extrabold text-cyan-200 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-cyan-300" />
              AI 갤러리 바로가기
              <span className="px-1.5 py-0.5 rounded bg-cyan-400/20 text-[10px] font-bold text-cyan-200">3D</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-cyan-300" />
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/funding/browse/"
              className="flex items-center justify-center h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-200 transition-colors"
            >
              펀딩 둘러보기
            </Link>
            <Link
              href="/funding/new/"
              className="flex items-center justify-center gap-1 h-9 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-xs font-extrabold text-zinc-950 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> 펀딩 열기
            </Link>
          </div>
        </div>
      </div>
    </div>
    </section>
  )
}

function SlidePicture({ slide }: { slide: SlideItem }) {
  return (
    <picture className="block w-full h-full">
      {slide.mobileImageUrl && <source media="(max-width: 767px)" srcSet={slide.mobileImageUrl} />}
      <img
        src={slide.imageUrl}
        alt={slide.title}
        className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500"
      />
    </picture>
  )
}
