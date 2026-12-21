"use client"

import * as React from "react"
import Link from "next/link"
import { Heart, MapPin, MessageCircle, PenSquare, Play } from "lucide-react"
import type { PopupEvent } from "@/data/popup-data"
import { popupDetailHref } from "@/lib/popup-service"
import { fetchFeed, fetchHot, postHref, type PostSummary } from "@/lib/community-api"
import { HOT_CLIP_PLATFORMS, useHotClips } from "@/lib/hot-clips"
import { daysLeft, displayStatus, fundingService, progressOf } from "@/lib/funding-service"
import type { FundingProject } from "@/types/funding"
import { timeAgo } from "@/lib/notifications"
import { HomeTodayCalendar } from "@/components/home/home-today-calendar"
import {
  HOME_HOVER_TEXT,
  HOME_SURFACE,
  HOME_T1,
  HOME_T2,
  HOME_T3,
  HomeArrows,
  HomeSection,
  HomeSectionHeader,
  useHScroll,
} from "@/components/home/home-ui"

// 홈 섹션 (hj 12-22): 오늘의 덕지(달력+그날 목록, 아래 지금 열린 팝업 슬라이드) → SNS 핫클립 → 덕지 펀딩 → 덕지 갤러리 인기글
// 모두 home-ui 의 같은 틀(폭·제목 줄·글자색·선)을 쓰고 상자·띠 없이 배경 위에 놓임. 라이트/다크에 따라 함께 바뀜

// ---------------------------------------------------------------------------
// 1. 오늘의 덕지
// ---------------------------------------------------------------------------
export function HomeTodaySection({ popups }: { popups: PopupEvent[] }) {
  return (
    <HomeSection id="section-home-today" label="오늘의 덕지">
      <HomeSectionHeader title="오늘의 덕지" sub="날짜를 고르면 그날 열린 팝업과 이벤트를 보여 줘요" href="/popups/calendar/" linkLabel="팝업 캘린더" />
      <HomeTodayCalendar popups={popups} />
      <OpenPopupsSlider popups={popups} />
    </HomeSection>
  )
}

// 지금 열려 있는 팝업 포스터가 천천히 흘러감 (마우스를 올리면 멈춤, 화살표로 한 장씩)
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
    <div className="mt-8">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className={`text-base sm:text-lg font-black ${HOME_T1}`}>
          지금 열려 있는 팝업 {items.length > 0 && <span className={`ml-1 text-sm font-bold ${HOME_T3}`}>{items.length}곳</span>}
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
          <ul ref={marquee.trackRef} className="flex gap-4 w-max will-change-transform">
            {loop.map((p, i) => (
              <li key={`${p.id}-${i}`} className="w-[150px] sm:w-[180px] shrink-0" aria-hidden={i >= loop.length / 2}>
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
      <div className={`relative aspect-[3/4] rounded-xl overflow-hidden ${HOME_SURFACE} group-focus-visible:ring-2 group-focus-visible:ring-amber-400`}>
        <img src={popup.posterUrl} alt={popup.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_STYLE[popup.status]}`}>{popup.statusLabel}</span>
      </div>
      <p className={`mt-2 text-sm font-bold leading-snug line-clamp-2 ${HOME_T1} ${HOME_HOVER_TEXT}`}>{popup.title}</p>
      <p className={`mt-0.5 flex items-center gap-1 text-xs truncate ${HOME_T3}`}>
        <MapPin className="w-3 h-3 shrink-0" />
        <span className="truncate">{popup.venueName || popup.location}</span>
      </p>
      <p className={`text-[11px] tabular-nums ${HOME_T3}`}>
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
      <div className="grid grid-cols-1 gap-4 lg:gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <h2 className={`text-xl sm:text-2xl font-black tracking-tight ${HOME_T1}`}>SNS 핫클립</h2>
          <p className={`mt-1 text-xs sm:text-sm ${HOME_T3}`}>YouTube · CHZZK · TikTok 에서 덕지가 고른 영상</p>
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
// 3. 덕지 펀딩: 진행 중·목표 달성 펀딩을 좌우로 넘겨 봄
// ---------------------------------------------------------------------------
function dDay(p: FundingProject) {
  const left = daysLeft(p.endDate)
  return left < 0 ? "마감" : left === 0 ? "오늘 마감" : `D-${left}`
}

export function HomeFundingSection() {
  const [projects, setProjects] = React.useState<FundingProject[] | null>(null)
  const scroller = useHScroll()

  React.useEffect(() => {
    let alive = true
    fundingService
      .getAllProjects()
      .catch(() => [] as FundingProject[])
      .then((list) => {
        if (!alive) return
        // 아직 마감 전인 펀딩을 앞에, 그다음 진행 중 > 목표 달성, 진행률·참여 인원 순
        const score = (p: FundingProject) => (daysLeft(p.endDate) >= 0 ? 4 : 0) * 100000 + (p.status === "live" ? 2 : 1) * 100000 + progressOf(p) * 10 + p.currentCount
        setProjects(list.filter((p) => p.status === "live" || p.status === "success").sort((a, b) => score(b) - score(a)).slice(0, 12))
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <HomeSection id="section-home-funding" label="덕지 펀딩">
      <HomeSectionHeader
        title="덕지 펀딩"
        sub="팬들이 함께 여는 생일카페 · 대관 · 굿즈 펀딩"
        href="/funding/"
        right={projects && projects.length > 0 ? <HomeArrows label="펀딩" onPrev={scroller.prev} onNext={scroller.next} /> : null}
      />
      {projects === null ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={`w-[240px] sm:w-[260px] shrink-0 aspect-[4/3] rounded-xl animate-pulse ${HOME_SURFACE}`} />
          ))}
        </div>
      ) : projects.length ? (
        <ul ref={scroller.ref} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {projects.map((p) => {
            const pct = progressOf(p)
            const img = p.thumbnailUrl || p.images?.[0]
            return (
              <li key={p.id} className="w-[240px] sm:w-[260px] shrink-0 snap-start">
                <Link href={`/funding/detail/?id=${encodeURIComponent(p.id)}`} className="group block">
                  <div className={`relative aspect-[4/3] rounded-xl overflow-hidden ${HOME_SURFACE}`}>
                    {img && <img src={img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-[11px] font-bold text-white">{displayStatus(p)}</span>
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-400 text-[11px] font-black text-zinc-950">{dDay(p)}</span>
                  </div>
                  <p className={`mt-2.5 text-sm font-bold leading-snug line-clamp-2 ${HOME_T1} ${HOME_HOVER_TEXT}`}>{p.title}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-black text-amber-600 dark:text-amber-300 tabular-nums">{pct}%</span>
                    <span className="flex-1 h-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <span className="block h-full rounded-full bg-amber-500 dark:bg-amber-300" style={{ width: `${Math.min(100, pct)}%` }} />
                    </span>
                    <span className={`text-[11px] tabular-nums ${HOME_T3}`}>{p.currentCount}명</span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className={`py-8 text-center text-sm ${HOME_T3}`}>
          지금 진행 중인 펀딩이 없어요.{" "}
          <Link href="/funding/new/" className="font-bold text-amber-600 dark:text-amber-300 hover:underline">
            펀딩 열기
          </Link>
        </p>
      )}
    </HomeSection>
  )
}

// ---------------------------------------------------------------------------
// 4. 덕지 갤러리 인기글 목록 (최근 24시간 인기글, 없으면 새 글)
// ---------------------------------------------------------------------------
export function HomeGallerySection() {
  const [posts, setPosts] = React.useState<PostSummary[] | null>(null)
  const [isHot, setIsHot] = React.useState(true)

  React.useEffect(() => {
    let alive = true
    fetchHot(undefined, 10)
      .then(async (hot) => {
        if (hot.length) return { list: hot, hot: true }
        const { posts: latest } = await fetchFeed({ limit: 10 })
        return { list: latest, hot: false }
      })
      .then(({ list, hot }) => {
        if (!alive) return
        setPosts(list.slice(0, 10))
        setIsHot(hot)
      })
      .catch(() => alive && setPosts([]))
    return () => {
      alive = false
    }
  }, [])

  return (
    <HomeSection id="section-home-gallery" label="덕지 갤러리">
      <HomeSectionHeader title={isHot ? "덕지 갤러리 인기글" : "덕지 갤러리 새 글"} sub={isHot ? "최근 24시간 동안 많이 본 글" : "방금 올라온 글"} href="/community/gallery/" linkLabel="갤러리 가기" />
      {posts === null ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`h-14 my-1.5 rounded-lg animate-pulse ${HOME_SURFACE}`} />
          ))}
        </div>
      ) : posts.length ? (
        <ol className="grid grid-cols-1 lg:grid-cols-2 lg:grid-flow-col lg:grid-rows-5 gap-x-10">
          {posts.map((p, i) => (
            <li key={p.id} className={`border-b border-black/[0.07] dark:border-white/[0.08] ${i === 0 || i === 5 ? "lg:border-t" : ""} ${i === 0 ? "border-t" : ""}`}>
              <GalleryRow post={p} rank={isHot ? i + 1 : null} />
            </li>
          ))}
        </ol>
      ) : (
        <div className="py-8 flex flex-col items-center gap-3 text-center">
          <p className={`text-sm ${HOME_T2}`}>아직 갤러리에 글이 없어요. 첫 사진을 올려 보세요!</p>
          <Link href="/community/gallery/write/" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-sm font-black text-zinc-950 transition-colors">
            <PenSquare className="w-4 h-4" /> 글쓰기
          </Link>
        </div>
      )}
    </HomeSection>
  )
}

function GalleryRow({ post, rank }: { post: PostSummary; rank: number | null }) {
  const cover = post.cover
  return (
    <Link href={postHref(post.id)} className="group flex items-center gap-3 sm:gap-4 py-3">
      {rank !== null && (
        <span className={`w-6 shrink-0 text-center text-sm font-black tabular-nums ${rank <= 3 ? "text-amber-600 dark:text-amber-300" : HOME_T3}`}>{rank}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm sm:text-[15px] font-bold truncate ${HOME_T1} ${HOME_HOVER_TEXT}`}>{post.title}</span>
        <span className={`mt-0.5 flex items-center gap-2 text-xs ${HOME_T3}`}>
          <span className="truncate">{post.galleryName}</span>
          <span aria-hidden>·</span>
          <span className="truncate max-w-[8rem]">{post.authorName}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{timeAgo(post.createdAt)}</span>
        </span>
      </span>
      <span className={`shrink-0 hidden sm:flex items-center gap-2.5 text-xs tabular-nums ${HOME_T3}`}>
        <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> {post.upCount}</span>
        <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> {post.commentCount}</span>
      </span>
      {cover && (
        <span className={`w-12 h-12 shrink-0 rounded-lg overflow-hidden ${HOME_SURFACE}`}>
          {cover.type === "video" ? (
            <video src={cover.url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
          ) : (
            <img src={cover.url} alt="" loading="lazy" className="w-full h-full object-cover" />
          )}
        </span>
      )}
    </Link>
  )
}
