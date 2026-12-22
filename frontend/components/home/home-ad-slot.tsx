"use client"

import * as React from "react"
import { useEffect, useRef, useState } from "react"
import { Megaphone } from "lucide-react"
import { recordNoticeEvent, useHomeAds, usePostBottomAds, type AdPlacement, type PublicSiteNotice } from "@/lib/site-notices"

// 홈 광고 자리 (왼쪽·오른쪽 날개, 아래 가로 칸). 광고는 관리자 센터 › 공지 팝업·광고 배너에서 이미지·링크·기간을 정함
// 걸린 광고가 없으면 빈 광고 자리와 '광고 제휴 문의' 버튼만 보여 줌. 기간이 끝난 광고는 서버가 빼서 저절로 내려감
// 같은 자리에 광고가 여러 개면 우선순위 순으로 8초마다 돌아가며 보여 줌

export const AD_APPLY_HREF = "/partners/apply/"
const applyHref = (slot: AdPlacement) => `${AD_APPLY_HREF}?slot=${slot}`
const ROTATE_MS = 8000
const NO_ADS: PublicSiteNotice[] = []

// 화면 폭 조건. 처음(정적 HTML)에는 null 이라 그 사이에는 광고를 그리지도, 노출로 세지도 않음
function useMedia(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [query])
  return matches
}
// 좌·우 날개 칸이 보이는 폭 (tailwind 2xl). 이보다 좁으면 HomeInlineAds 가 같은 광고를 본문 사이에 보여 줌
const WING_QUERY = "(min-width: 1536px)"

function useRotation(ads: PublicSiteNotice[]) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setIndex(0)
    if (ads.length < 2) return
    const t = window.setInterval(() => setIndex((i) => (i + 1) % ads.length), ROTATE_MS)
    return () => window.clearInterval(t)
  }, [ads])
  const ad = ads[index] || null
  // 한 페이지에서 광고마다 노출 한 번만 기록
  const seen = useRef(new Set<number>())
  useEffect(() => {
    if (ad && !seen.current.has(ad.id)) {
      seen.current.add(ad.id)
      recordNoticeEvent(ad.id, "view")
    }
  }, [ad])
  return ad
}

type AdView = Pick<PublicSiteNotice, "id" | "imageUrl" | "mobileImageUrl" | "title" | "body" | "linkUrl" | "linkNewTab" | "linkLabel">

// 광고 이미지 (모바일 이미지가 있으면 좁은 화면에서 그것을 씀). 이미지 전체가 링크
function AdImage({ ad, className, imgClassName }: { ad: AdView; className?: string; imgClassName?: string }) {
  const picture = (
    <picture className="block w-full h-full">
      {ad.mobileImageUrl && <source media="(max-width: 767px)" srcSet={ad.mobileImageUrl} />}
      <img src={ad.imageUrl || ""} alt={ad.title || "광고"} className={imgClassName} />
    </picture>
  )
  if (!ad.linkUrl) return <div className={className}>{picture}</div>
  return (
    <a
      href={ad.linkUrl}
      target={ad.linkNewTab ? "_blank" : undefined}
      rel={ad.linkNewTab ? "noopener noreferrer sponsored" : "sponsored"}
      onClick={() => ad.id > 0 && recordNoticeEvent(ad.id, "click")}
      className={className}
    >
      {picture}
    </a>
  )
}

function ApplyButton({ slot, compact }: { slot: AdPlacement; compact?: boolean }) {
  return (
    <a
      href={applyHref(slot)}
      className={`flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700/80 bg-zinc-900/90 text-zinc-300 hover:border-emerald-500 hover:text-emerald-300 transition-colors font-semibold ${
        compact ? "px-3 py-2 text-[11px]" : "px-4 py-2.5 text-xs"
      }`}
    >
      <Megaphone className="w-3.5 h-3.5 shrink-0" />
      <span>광고 제휴 문의</span>
    </a>
  )
}

// 광고 글 (제목·설명·바로가기). 사진 크기와 상관없이 칸 크기는 그대로고, 넘치는 글은 줄임표로 자름
function AdText({ ad, className = "", bodyClamp = "line-clamp-4", themed }: { ad: AdView; className?: string; bodyClamp?: string; themed?: boolean }) {
  if (!ad.title && !ad.body) return null
  return (
    <div className={`min-w-0 space-y-1 ${className}`}>
      {ad.title && <p className={`text-sm font-bold ${themed ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-100"} leading-snug line-clamp-2 break-keep`}>{ad.title}</p>}
      {ad.body && <p className={`text-xs ${themed ? "text-zinc-600 dark:text-zinc-400" : "text-zinc-400"} leading-relaxed whitespace-pre-line break-keep ${bodyClamp}`}>{ad.body}</p>}
      {ad.linkUrl && (
        <a
          href={ad.linkUrl}
          target={ad.linkNewTab ? "_blank" : undefined}
          rel={ad.linkNewTab ? "noopener noreferrer sponsored" : "sponsored"}
          onClick={() => ad.id > 0 && recordNoticeEvent(ad.id, "click")}
          className={`inline-block pt-0.5 text-xs font-semibold ${themed ? "text-amber-600 dark:text-amber-300" : "text-amber-300 hover:text-amber-200"}`}
        >
          {ad.linkLabel || "자세히 보기"} →
        </a>
      )}
    </div>
  )
}

// 왼쪽·오른쪽 날개 광고. 폭은 고정이고 사진은 따로 테두리 없이 폭에 맞춰 줄어들며, 글은 사진 아래로 이어짐. 제휴 문의 버튼은 광고가 없을 때만
// 넓은 화면(1024px 이상)에서는 가운데 큰 카드와 같은 높이로 붙어 있고, 스크롤해도 사라지지 않음
// 좁은 화면에서는 가운데 카드 아래 가로 두 칸으로 들어감
export function WingAdSlot({ slot, className = "", preview }: { slot: "ad_left" | "ad_right"; className?: string; preview?: PublicSiteNotice | null }) {
  // preview: 관리자 화면 미리보기 (주면 서버 광고 대신 그것만 보여 줌)
  const live = useHomeAds(slot)
  const ad = useRotation(preview !== undefined ? NO_ADS : live.ads) || (preview ?? null)
  const side = slot === "ad_left" ? "왼쪽" : "오른쪽"
  const hasText = !!ad && !!(ad.title || ad.body)
  // 홈: 넓은 화면에서 옆 카드 높이를 따라감(칸 자체는 높이를 늘리지 않음). 미리보기: 홈 카드 높이(550px)로 고정
  const frame = preview === undefined ? "lg:self-stretch lg:relative" : "relative h-[550px]"
  const inner = preview === undefined ? "lg:absolute lg:inset-0" : "absolute inset-0"

  return (
    <aside aria-label={`광고 (${side})`} className={`w-full lg:w-52 xl:w-60 2xl:w-64 shrink-0 ${frame} ${className}`}>
      <div className={`${inner} flex flex-col gap-2.5 p-3 rounded-2xl bg-zinc-950/95 border border-zinc-800/90 shadow-2xl text-xs overflow-hidden`}>
        <div className="text-[10px] leading-none text-zinc-600 font-semibold tracking-wider shrink-0">AD · 광고</div>
        {ad ? (
          <>
            <AdImage
              ad={ad}
              className={`block w-full max-w-[15rem] mx-auto lg:max-w-none ${hasText ? "shrink-0" : "lg:flex-1 lg:min-h-0"}`}
              imgClassName={`w-full rounded-xl object-contain object-top ${hasText ? "h-auto max-h-80" : "h-auto max-h-96 lg:max-h-none lg:h-full"}`}
            />
            {hasText && <AdText ad={ad} className="flex-1 min-h-0 overflow-hidden" />}
          </>
        ) : (
          <div className="flex-1 min-h-[8rem] flex flex-col items-center justify-center gap-1.5 w-full rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 text-center px-4">
            <span className="text-sm font-bold text-zinc-400">광고 자리</span>
            <span className="text-[11px] text-zinc-500 leading-relaxed break-keep">이 자리에 행사와 브랜드를 알려 보세요</span>
          </div>
        )}
        {/* 광고가 걸려 있으면 '광고 제휴 문의'는 숨김 (빈 자리일 때만 보임) */}
        {!ad && (
          <div className="shrink-0">
            <ApplyButton slot={slot} compact />
          </div>
        )}
      </div>
    </aside>
  )
}

// 홈 아래 가로 광고 칸 (본문 끝, 푸터 위). 높이는 고정. 글은 왼쪽 일정 폭, 사진은 남은 칸 안에 잘리지 않게 원래 비율로 들어감
// 글 없이 사진만 건 광고는 칸 전체에 사진만 보여 줌
export function BottomAdSlot({ className = "", preview }: { className?: string; preview?: PublicSiteNotice | null }) {
  // 홈 아래 가로 광고 (hj 12-22): 테두리 없이 높이를 고정해 자리를 늘 확보. 라이트/다크를 따름
  const live = useHomeAds("ad_bottom")
  const ad = useRotation(preview !== undefined ? NO_ADS : live.ads) || (preview ?? null)
  const hasText = !!ad && !!(ad.title || ad.body)

  return (
    <section aria-label="광고 (아래)" className={`w-full ${className}`}>
      <div className="flex items-stretch gap-4 h-36 sm:h-40 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] overflow-hidden">
        {ad ? (
          <>
            {hasText && <AdText ad={ad} themed bodyClamp="line-clamp-2" className="w-[38%] sm:w-[24%] lg:w-[20%] max-w-[17rem] shrink-0 self-center py-3 pl-4 overflow-hidden" />}
            <AdImage ad={ad} className="block h-full flex-1 min-w-0" imgClassName="w-full h-full object-contain" />
          </>
        ) : (
          <a href={applyHref("ad_bottom")} className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3 text-zinc-400 dark:text-zinc-500 hover:text-amber-600 dark:hover:text-amber-300 transition-colors">
            <Megaphone className="w-4 h-4" />
            <span className="text-sm font-bold">광고 자리</span>
            <span className="text-xs">홈 아래 가로 배너 · 광고 제휴 문의</span>
          </a>
        )}
      </div>
      <p className="mt-1.5 text-[10px] tracking-wider text-zinc-400 dark:text-zinc-500">AD · 광고</p>
    </section>
  )
}

// 덕지 갤러리 게시글 아래, 댓글 위에 걸리는 광고 배너. 걸린 광고가 없으면 아무것도 그리지 않음
export function PostBottomAdSlot({
  gallerySlug,
  className = "",
  preview,
}: {
  gallerySlug?: string
  className?: string
  preview?: PublicSiteNotice | null
}) {
  const live = usePostBottomAds(preview !== undefined ? "" : gallerySlug || "")
  const ads = preview !== undefined ? NO_ADS : live.ads
  const [index, setIndex] = useState(0)
  const containerRef = useRef<HTMLElement | null>(null)
  const seen = useRef(new Set<number>())
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setIndex(0)
    if (ads.length < 2) return
    const t = window.setInterval(() => setIndex((i) => (i + 1) % ads.length), ROTATE_MS)
    return () => window.clearInterval(t)
  }, [ads])

  const ad = (preview !== undefined ? preview : ads[index]) || null

  useEffect(() => {
    if (preview !== undefined || !ad || ad.id <= 0) return
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible(true)
      },
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [preview, ad?.id])

  useEffect(() => {
    if (preview !== undefined || !visible || !ad || ad.id <= 0) return
    if (!seen.current.has(ad.id)) {
      seen.current.add(ad.id)
      recordNoticeEvent(ad.id, "view")
    }
  }, [preview, visible, ad])

  if (!ad) return null
  const hasText = !!(ad.title || ad.body)

  return (
    <section ref={containerRef} aria-label="광고" className={`w-full ${className}`}>
      <div className="relative flex items-stretch gap-4 h-36 sm:h-40 rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden">
        <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-black/65 text-[11px] leading-none font-medium text-zinc-200 pointer-events-none">
          광고
        </span>
        {hasText && (
          <AdText
            ad={ad}
            bodyClamp="line-clamp-2"
            className="w-[38%] sm:w-[24%] lg:w-[20%] max-w-[17rem] shrink-0 self-center py-3 pl-4 overflow-hidden"
          />
        )}
        <AdImage
          ad={ad}
          className="block h-full flex-1 min-w-0 py-2 px-2"
          imgClassName="w-full h-full object-contain"
        />
      </div>
    </section>
  )
}

// 홈 좌·우 날개 광고 (hj 12-22): 넓은 화면(1536px 이상)에서 본문 양옆에 160×600 칸을 늘 비워 둠
// 광고가 있든 없든 칸 크기·위치가 같아 본문 폭이 바뀌지 않음. 칸은 스크롤해도 메뉴 아래 같은 자리에 붙어 있음(sticky)
// 테두리 없이 옅은 바탕만, 라이트/다크를 따름. 1536px 보다 좁으면 이 칸 대신 HomeInlineAds. 광고가 없으면 '광고 자리 · 광고 제휴 문의'만 작게
export const WING_AD_W = 160
export function HomeWingRail({ slot }: { slot: "ad_left" | "ad_right" }) {
  const live = useHomeAds(slot)
  const wide = useMedia(WING_QUERY)
  const ad = useRotation(wide ? live.ads : NO_ADS)
  const side = slot === "ad_left" ? "왼쪽" : "오른쪽"
  return (
    <aside aria-label={`광고 (${side})`} className="hidden 2xl:block w-[160px] shrink-0">
      <div className="sticky" style={{ top: "calc(var(--site-header-h, 64px) + 24px)" }}>
        <div className="relative w-[160px] h-[600px] rounded-xl overflow-hidden bg-black/[0.04] dark:bg-white/[0.05]">
          {ad ? (
            <AdImage ad={ad} className="block w-full h-full" imgClassName="w-full h-full object-contain" />
          ) : (
            <a href={applyHref(slot)} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center px-4 text-zinc-400 dark:text-zinc-500 hover:text-amber-600 dark:hover:text-amber-300 transition-colors">
              <Megaphone className="w-4 h-4" />
              <span className="text-xs font-bold">광고 자리</span>
              <span className="text-[11px]">광고 제휴 문의</span>
            </a>
          )}
        </div>
        <p className="mt-1.5 text-[10px] tracking-wider text-zinc-400 dark:text-zinc-500">AD · 광고</p>
      </div>
    </aside>
  )
}

// 1536px 보다 좁은 화면 (hj 12-22): 날개 칸이 들어갈 자리가 없어, 같은 좌·우 광고를 본문 사이 가로 칸으로 보여 줌
// 768px 이상은 왼쪽·오른쪽 광고를 나란히, 휴대폰은 한 칸에서 두 자리 광고를 번갈아
// 칸 높이는 고정이고 세로 포스터도 날개 칸과 비슷한 크기(폭 약 160px)로 잘리지 않게 들어감
export function HomeInlineAds() {
  const left = useHomeAds("ad_left").ads
  const right = useHomeAds("ad_right").ads
  const wide = useMedia(WING_QUERY)
  const phone = useMedia("(max-width: 767px)")
  const both = React.useMemo(() => [...left, ...right], [left, right])
  const active = wide === false && phone !== null
  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InlineAdCard slot="ad_left" ads={active ? (phone ? both : left) : NO_ADS} />
        <InlineAdCard slot="ad_right" ads={active && !phone ? right : NO_ADS} className="hidden md:block" />
      </div>
      <p className="mt-1.5 text-[10px] tracking-wider text-zinc-400 dark:text-zinc-500">AD · 광고</p>
    </div>
  )
}

function InlineAdCard({ slot, ads, className = "" }: { slot: "ad_left" | "ad_right"; ads: PublicSiteNotice[]; className?: string }) {
  const ad = useRotation(ads)
  const hasText = !!ad && !!(ad.title || ad.body)
  return (
    <aside aria-label={`광고 (${slot === "ad_left" ? "왼쪽" : "오른쪽"})`} className={`min-w-0 h-56 rounded-xl overflow-hidden bg-black/[0.04] dark:bg-white/[0.05] ${className}`}>
      {ad ? (
        <div className={`flex h-full items-center ${hasText ? "gap-4" : "justify-center"}`}>
          <AdImage
            ad={{ ...ad, imageUrl: ad.mobileImageUrl || ad.imageUrl, mobileImageUrl: null }}
            className={`block h-full shrink-0 ${hasText ? "max-w-[55%]" : "max-w-full"}`}
            imgClassName="h-full w-auto max-w-full object-contain"
          />
          {hasText && <AdText ad={ad} themed className="flex-1 py-3 pr-4 overflow-hidden" />}
        </div>
      ) : (
        <a href={applyHref(slot)} className="flex h-full flex-col items-center justify-center gap-1.5 text-center px-4 text-zinc-400 dark:text-zinc-500 hover:text-amber-600 dark:hover:text-amber-300 transition-colors">
          <Megaphone className="w-4 h-4" />
          <span className="text-xs font-bold">광고 자리</span>
          <span className="text-[11px]">광고 제휴 문의</span>
        </a>
      )}
    </aside>
  )
}
