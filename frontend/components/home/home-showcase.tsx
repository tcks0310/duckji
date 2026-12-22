"use client"

import * as React from "react"
import Link from "next/link"
import { Heart, MessageCircle, PenSquare, Play } from "lucide-react"
import type { PopupEvent } from "@/data/popup-data"
import { popupDetailHref } from "@/lib/popup-service"
import { fetchFeed, fetchHot, postHref, type PostSummary } from "@/lib/community-api"
import { HOT_CLIP_PLATFORMS, useHotClips } from "@/lib/hot-clips"
import { daysLeft, displayStatus, fundingService, progressOf } from "@/lib/funding-service"
import type { FundingProject } from "@/types/funding"
import { HomeTodayCalendar } from "@/components/home/home-today-calendar"
import {
  HOME_DIVIDE,
  HOME_HOVER_TEXT,
  HOME_LINE,
  HOME_SURFACE,
  HOME_T1,
  HOME_T2,
  HOME_T3,
  HomeArrows,
  HomeSection,
  HomeSectionHeader,
} from "@/components/home/home-ui"

// 홈 섹션 (hj 12-22): 오늘의 덕지(달력+그날 목록, 아래 지금 열린 팝업 슬라이드) → SNS 핫클립 → 덕지 펀딩 → 덕지 갤러리 인기글
// 모두 home-ui 의 같은 틀(폭·제목 줄·글자색·선)을 쓰고 상자·띠 없이 배경 위에 놓임. 라이트/다크에 따라 함께 바뀜

// ---------------------------------------------------------------------------
// 1. 오늘의 덕지
// ---------------------------------------------------------------------------
export function HomeTodaySection({ popups }: { popups: PopupEvent[] }) {
  return (
    <HomeSection id="section-home-today" label="오늘의 덕지">
      <HomeSectionHeader title="오늘의 덕지" href="/popups/calendar/" linkLabel="팝업 캘린더" />
      <HomeTodayCalendar popups={popups}>
        <OpenPopupsSlider popups={popups} />
      </HomeTodayCalendar>
    </HomeSection>
  )
}

// 오늘 핫한 팝업: 지금 열린 팝업 포스터가 옆으로 천천히 흘러감 (마우스를 올리면 멈춤, 화살표로 한 장씩). 달력 오른쪽 목록 아래
function OpenPopupsSlider({ popups }: { popups: PopupEvent[] }) {
  const items = React.useMemo(
    () => popups.filter((p) => (p.status === "ongoing" || p.status === "closing_soon") && p.posterUrl).slice(0, 16),
    [popups]
  )
  // 포스터가 적어도 끊김 없이 돌도록 같은 목록을 이어 붙임
  const loop = React.useMemo(() => {
    if (!items.length) return []
    const base: PopupEvent[] = []
    while (base.length < 10) base.push(...items)
    return [...base, ...base]
  }, [items])
  const marquee = usePosterMarquee(loop.length)

  return (
    <div className={`mt-3 pt-3 border-t ${HOME_LINE}`}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className={`text-base font-black ${HOME_T1}`}>
          오늘 핫한 팝업 {items.length > 0 && <span className={`ml-1 text-xs font-bold ${HOME_T3}`}>{items.length}곳</span>}
        </h3>
        <div className="flex items-center gap-3">
          {loop.length > 0 && <HomeArrows label="팝업" onPrev={() => marquee.step(-1)} onNext={() => marquee.step(1)} />}
          <Link href="/popups/" className={`text-xs sm:text-sm font-bold ${HOME_T2} hover:text-amber-600 dark:hover:text-amber-300`}>
            전체 보기 →
          </Link>
        </div>
      </div>
      {loop.length ? (
        <div
          className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]"
          onMouseEnter={() => marquee.setHover(true)}
          onMouseLeave={() => marquee.setHover(false)}
          onFocus={() => marquee.setHover(true)}
          onBlur={() => marquee.setHover(false)}
        >
          <ul ref={marquee.trackRef} className="flex gap-3 w-max will-change-transform">
            {loop.map((p, i) => (
              <li key={`${p.id}-${i}`} className="w-[92px] sm:w-[100px] shrink-0" aria-hidden={i >= loop.length / 2}>
                <PopupPoster popup={p} tabIndex={i >= loop.length / 2 ? -1 : 0} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className={`py-8 text-center text-sm ${HOME_T3}`}>지금 열려 있는 팝업을 불러오고 있어요.</p>
      )}
    </div>
  )
}

const STATUS_STYLE: Record<PopupEvent["status"], string> = {
  ongoing: "bg-emerald-500 text-black",
  closing_soon: "bg-rose-500 text-white",
  upcoming: "bg-sky-500 text-black",
  ended: "bg-zinc-600 text-white",
}
const mmdd = (d: string) => d.replace(/^\d{4}-/, "").replace("-", ".")

function PopupPoster({ popup, tabIndex }: { popup: PopupEvent; tabIndex: number }) {
  return (
    <a href={popupDetailHref(popup.id)} tabIndex={tabIndex} className="group block outline-none">
      <div className={`relative aspect-[4/5] rounded-lg overflow-hidden ${HOME_SURFACE} group-focus-visible:ring-2 group-focus-visible:ring-amber-400`}>
        <img src={popup.posterUrl} alt={popup.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className={`absolute top-1.5 left-1.5 px-1.5 py-px rounded-full text-[10px] font-bold ${STATUS_STYLE[popup.status]}`}>{popup.statusLabel}</span>
      </div>
      <p className={`mt-1 text-[11px] font-bold truncate ${HOME_T1} ${HOME_HOVER_TEXT}`}>{popup.title}</p>
      <p className={`text-[10px] tabular-nums ${HOME_T3}`}>
        {mmdd(popup.startDate)} ~ {mmdd(popup.endDate)}
      </p>
    </a>
  )
}

// 포스터 흐름: 천천히 저절로 흘러가고(마우스를 올리면 멈춤), 화살표를 누르면 한 장씩 빠르게 넘김
// 목록을 두 번 이어 붙였으므로 절반 길이마다 처음으로 돌아가 끊김 없이 돎
const AUTO_SPEED = 32 // 초당 px

function usePosterMarquee(count: number) {
  const trackRef = React.useRef<HTMLUListElement>(null)
  const offset = React.useRef(0)
  const target = React.useRef<number | null>(null)
  const hover = React.useRef(false)

  React.useEffect(() => {
    const track = trackRef.current
    if (!track || !count) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000
      last = now
      if (target.current !== null) {
        const diff = target.current - offset.current
        if (Math.abs(diff) < 0.5) {
          offset.current = target.current
          target.current = null
        } else offset.current += diff * Math.min(1, dt * 10)
      } else if (!hover.current && !reduce) {
        offset.current += AUTO_SPEED * dt
      }
      const second = track.children[count / 2] as HTMLElement | undefined
      const half = second ? second.offsetLeft - (track.children[0] as HTMLElement).offsetLeft : track.scrollWidth / 2
      const x = half > 0 ? ((offset.current % half) + half) % half : 0
      track.style.transform = `translateX(${-x}px)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [count])

  const step = (dir: -1 | 1) => {
    const cards = trackRef.current?.children
    if (!cards || cards.length < 2) return
    const width = (cards[1] as HTMLElement).offsetLeft - (cards[0] as HTMLElement).offsetLeft
    const base = target.current ?? offset.current
    target.current = (Math.round(base / width) + dir) * width
  }

  return { trackRef, step, setHover: (v: boolean) => (hover.current = v) }
}

// ---------------------------------------------------------------------------
// 2. SNS 핫클립: 왼쪽 제목, 오른쪽 영상 목록 (관리자 센터 › 컨텐츠 관리 › 핫클립 관리, 자리 1~4)
// ---------------------------------------------------------------------------
export function HomeHotClipsSection() {
  const clips = useHotClips()
  return (
    <HomeSection id="section-home-hotclips" label="SNS 핫클립">
      <div className="grid grid-cols-1 gap-4 lg:gap-6 xl:gap-10 lg:grid-cols-[110px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <h2 className={`text-lg sm:text-xl font-black tracking-tight ${HOME_T1}`}>SNS 핫클립</h2>
        </div>
        {clips && clips.length === 0 ? (
          <p className={`py-6 text-sm ${HOME_T3}`}>곧 덕지가 고른 영상이 올라와요.</p>
        ) : (
          <ol className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5">
            {(clips || []).map((item) => {
              const platform = HOT_CLIP_PLATFORMS[item.platform] || HOT_CLIP_PLATFORMS.etc
              return (
                <li key={item.slot} className="min-w-0">
                  <a href={item.linkUrl} target="_blank" rel="noopener noreferrer" title={item.title} className="group block">
                    <div className={`relative aspect-video rounded-xl overflow-hidden ${HOME_SURFACE}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      <span className={`absolute top-2 left-2 text-[10px] font-black px-1.5 py-0.5 rounded text-white ${platform.tone}`}>{platform.label}</span>
                      <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="w-10 h-10 rounded-full bg-black/60 flex items-center justify-center text-white">
                          <Play className="w-4 h-4 ml-0.5 fill-current" />
                        </span>
                      </span>
                    </div>
                    <p className={`mt-2 text-sm font-bold leading-snug line-clamp-2 ${HOME_T1} ${HOME_HOVER_TEXT}`}>{item.title}</p>
                    {item.creator && <p className={`mt-0.5 text-xs truncate ${HOME_T3}`}>{item.creator}</p>}
                  </a>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </HomeSection>
  )
}

// ---------------------------------------------------------------------------
// 3. 덕지 펀딩: 한 장씩 크게 보여 주고 좌우로 넘김 (hj 12-22, 운영 홈의 펀딩 대문처럼). 높이는 낮게 유지
//    관리자 › 펀딩 관리 › 홈 대문 배너가 있으면 그것, 없으면 진행 중 펀딩 대표 사진
// ---------------------------------------------------------------------------
type FundingSlide = { key: string; imageUrl: string; mobileImageUrl?: string | null; badge: string; title: string; subtitle: string; href: string; external: boolean; project?: FundingProject }
const FUNDING_ROTATE_MS = 6000

function dDay(p: FundingProject) {
  const left = daysLeft(p.endDate)
  return left < 0 ? "마감" : left === 0 ? "오늘 마감" : `D-${left}`
}

function FundingCarousel() {
  const [slides, setSlides] = React.useState<FundingSlide[] | null>(null)
  const [index, setIndex] = React.useState(0)
  const [paused, setPaused] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    Promise.all([fundingService.getHomeBanners().catch(() => []), fundingService.getAllProjects().catch(() => [] as FundingProject[])]).then(([banners, projects]) => {
      if (!alive) return
      const byId = new Map(projects.map((p) => [p.id, p]))
      const isExt = (h: string) => /^https?:\/\//.test(h)
      if (banners.length) {
        setSlides(
          banners.map((b) => {
            const linked = b.projectId ? byId.get(b.projectId) : undefined
            const href = b.linkUrl || (b.projectId ? `/funding/detail/?id=${encodeURIComponent(b.projectId)}` : "/funding/")
            return {
              key: `b-${b.id}`,
              imageUrl: b.imageUrl,
              mobileImageUrl: b.mobileImageUrl,
              badge: b.badge || (linked ? displayStatus(linked) : "덕지 펀딩"),
              title: b.title || linked?.title || "덕지 펀딩",
              subtitle: b.subtitle || linked?.summary || "",
              href,
              external: isExt(href),
              project: linked,
            }
          }),
        )
        return
      }
      // 아직 마감 전인 펀딩을 앞에, 그다음 진행 중 > 목표 달성, 진행률·참여 인원 순
      const score = (p: FundingProject) => (daysLeft(p.endDate) >= 0 ? 400000 : 0) + (p.status === "live" ? 200000 : 100000) + progressOf(p) * 10 + p.currentCount
      setSlides(
        projects
          .filter((p) => (p.status === "live" || p.status === "success") && (p.thumbnailUrl || p.images?.[0]))
          .sort((x, y) => score(y) - score(x))
          .slice(0, 8)
          .map((p) => ({
            key: `p-${p.id}`,
            imageUrl: p.thumbnailUrl || p.images[0],
            badge: displayStatus(p),
            title: p.title,
            subtitle: p.summary,
            href: `/funding/detail/?id=${encodeURIComponent(p.id)}`,
            external: false,
            project: p,
          })),
      )
    })
    return () => {
      alive = false
    }
  }, [])

  const count = slides?.length || 0
  React.useEffect(() => {
    if (count < 2 || paused) return
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), FUNDING_ROTATE_MS)
    return () => window.clearInterval(t)
  }, [count, paused])
  const go = (dir: -1 | 1) => setIndex((i) => (i + dir + count) % count)
  const cur = slides && slides.length ? slides[index % slides.length] : null

  return (
      <div
        className={`relative aspect-[16/9] sm:aspect-[2/1] lg:aspect-auto lg:flex-1 rounded-2xl overflow-hidden ${HOME_SURFACE}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div aria-hidden className="max-lg:hidden pt-[56.25%]" />
        {slides === null ? (
          <div className="absolute inset-0 animate-pulse" />
        ) : cur ? (
          <>
            <a href={cur.href} target={cur.external ? "_blank" : undefined} rel={cur.external ? "noopener noreferrer" : undefined} className="group absolute inset-0 block">
              <picture aria-hidden className="absolute inset-0 block overflow-hidden">
                {cur.mobileImageUrl && <source media="(max-width: 767px)" srcSet={cur.mobileImageUrl} />}
                <img key={`${cur.key}-bg`} src={cur.imageUrl} alt="" className="w-full h-full object-cover scale-110 blur-2xl opacity-70" />
              </picture>
              <picture className="relative block w-full h-full">
                {cur.mobileImageUrl && <source media="(max-width: 767px)" srcSet={cur.mobileImageUrl} />}
                <img key={cur.key} src={cur.imageUrl} alt={cur.title} className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-[1.02]" />
              </picture>
              <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
              <span className="absolute left-14 bottom-5 sm:bottom-7 right-14 max-w-xl text-white">
                <span className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[11px] font-black text-zinc-950">{cur.badge}</span>
                  {cur.project && daysLeft(cur.project.endDate) >= 0 && <span className="px-2 py-0.5 rounded-full bg-black/55 text-[11px] font-bold tabular-nums">{dDay(cur.project)}</span>}
                </span>
                <span className="mt-2 text-lg sm:text-2xl font-black leading-tight line-clamp-2 break-keep">{cur.title}</span>
                {cur.subtitle && <span className="max-sm:hidden mt-1 text-sm text-white/80 line-clamp-1">{cur.subtitle}</span>}
                {cur.project && (
                  <span className="mt-3 flex items-center gap-2 max-w-sm">
                    <span className="text-sm font-black text-amber-300 tabular-nums">{progressOf(cur.project)}%</span>
                    <span className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
                      <span className="block h-full rounded-full bg-amber-300" style={{ width: `${Math.min(100, progressOf(cur.project))}%` }} />
                    </span>
                    <span className="text-[11px] text-white/70 tabular-nums">{cur.project.currentCount}명</span>
                  </span>
                )}
              </span>
            </a>
            {count > 1 && (
              <>
                {([-1, 1] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    aria-label={dir < 0 ? "이전 펀딩" : "다음 펀딩"}
                    onClick={() => go(dir)}
                    className={`absolute top-1/2 -translate-y-1/2 ${dir < 0 ? "left-3" : "right-3"} w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition-colors`}
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.4}><path d={dir < 0 ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} /></svg>
                  </button>
                ))}
                <div className="absolute right-4 top-4 sm:top-auto sm:right-5 sm:bottom-5 flex items-center gap-1.5">
                  {slides.map((sl, i) => (
                    <button
                      key={sl.key}
                      type="button"
                      aria-label={`${i + 1}번째 펀딩`}
                      onClick={() => setIndex(i)}
                      className={`h-1.5 rounded-full transition-all ${i === index % count ? "w-5 bg-amber-300" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm ${HOME_T3}`}>
            지금 진행 중인 펀딩이 없어요.
            <Link href="/funding/new/" className="font-bold text-amber-600 dark:text-amber-300 hover:underline">
              펀딩 열기
            </Link>
          </div>
        )}
      </div>
  )
}

// ---------------------------------------------------------------------------
// 4. 덕지 갤러리 인기글 목록 (최근 24시간 인기글, 없으면 새 글)
// ---------------------------------------------------------------------------
// 덕지 펀딩(왼쪽 2/3, 한 장씩 넘기는 대문) + 오늘의 인기글(오른쪽 1/3, 세로 목록 5개) 한 줄 (hj 12-22)
export function HomeFundingHotSection() {
  return (
    <HomeSection id="section-home-funding" label="덕지 펀딩 · 오늘의 인기글">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-8 lg:gap-6 xl:gap-10">
        <div className="min-w-0 flex flex-col">
          <HomeSectionHeader title="덕지 펀딩" href="/funding/" linkLabel="덕지 펀딩" />
          <FundingCarousel />
        </div>
        <div className="min-w-0 flex flex-col">
          <HotPostsList />
        </div>
      </div>
    </HomeSection>
  )
}

function HotPostsList() {
  const [posts, setPosts] = React.useState<PostSummary[] | null>(null)
  const [isHot, setIsHot] = React.useState(true)

  React.useEffect(() => {
    let alive = true
    fetchHot(undefined, 5)
      .then(async (hot) => {
        if (hot.length) return { list: hot, hot: true }
        const { posts: latest } = await fetchFeed({ limit: 5 })
        return { list: latest, hot: false }
      })
      .then(({ list, hot }) => {
        if (!alive) return
        setPosts(list.slice(0, 5))
        setIsHot(hot)
      })
      .catch(() => alive && setPosts([]))
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <HomeSectionHeader title={isHot ? "오늘의 인기글" : "새로 올라온 글"} href="/community/gallery/" linkLabel="덕지 갤러리" />
      {posts === null ? (
        <div className={`flex-1 min-h-[200px] rounded-xl animate-pulse ${HOME_SURFACE}`} />
      ) : posts.length ? (
        <ol className={`flex-1 flex flex-col border-y ${HOME_LINE} ${HOME_DIVIDE}`}>
          {posts.map((p, i) => (
            <li key={p.id} className="flex-1 min-h-0 flex items-center">
              <GalleryRow post={p} rank={isHot ? i + 1 : null} />
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex-1 py-6 flex flex-col items-center justify-center gap-3 text-center">
          <p className={`text-sm ${HOME_T2}`}>아직 갤러리에 글이 없어요. 첫 사진을 올려 보세요!</p>
          <Link href="/community/gallery/write/" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-sm font-black text-zinc-950 transition-colors">
            <PenSquare className="w-4 h-4" /> 글쓰기
          </Link>
        </div>
      )}
    </>
  )
}

function GalleryRow({ post, rank }: { post: PostSummary; rank: number | null }) {
  const cover = post.cover
  return (
    <Link href={postHref(post.id)} className="group w-full flex items-center gap-3 px-1 py-2.5">
      {rank !== null && <span className={`w-5 shrink-0 text-center text-base font-black tabular-nums ${rank <= 3 ? "text-amber-600 dark:text-amber-300" : HOME_T3}`}>{rank}</span>}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-bold truncate ${HOME_T1} ${HOME_HOVER_TEXT}`}>{post.title}</span>
        <span className={`mt-1 flex items-center gap-2 text-[11px] ${HOME_T3}`}>
          <span className="truncate">{post.galleryName}</span>
          <span className="shrink-0 inline-flex items-center gap-0.5"><Heart className="w-3 h-3" /> {post.upCount}</span>
          <span className="shrink-0 inline-flex items-center gap-0.5"><MessageCircle className="w-3 h-3" /> {post.commentCount}</span>
        </span>
      </span>
      {cover && cover.type !== "video" && (
        <span className={`w-11 h-11 shrink-0 rounded-md overflow-hidden ${HOME_SURFACE}`}>
          <img src={cover.url} alt="" loading="lazy" className="w-full h-full object-cover" />
        </span>
      )}
    </Link>
  )
}
