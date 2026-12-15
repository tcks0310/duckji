"use client"

// 통합 검색 공통 처리 (홈 큰 검색창 · 검색 결과 페이지(/search) · 상단 검색창이 같이 씀)
// - 검색 실행 기록: recordSearch 한 곳에서만 보냄 (검색어 순위·방문 통계는 여기에 붙이면 됨)
// - 사이트 안 검색: rankBySearch 로 정확도 점수를 매겨 먼저 보여 줌
// - 외부 검색: fetchWebSearch(카카오(다음)·네이버 검색 API, 서버 web-search 서비스) + 네이버·구글 바로가기
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"
import { trackSearch } from "@/lib/analytics"
import { fetchMapRanking, trackMapSearch, type MapRankingItem } from "@/lib/map-stats"
import { SITE_MENU, PARTNER_MENU } from "@/lib/site-menu"
import type { PartyEvent } from "@/lib/party-api"
import type { FundingProject } from "@/types/funding"
import type { PopupEvent } from "@/data/popup-data"

export type SearchSource = "home-bar" | "header" | "search-page" | "popular-keyword"

// 검색 결과 페이지 주소 (홈 검색창 · 상단 검색창 · 인기 검색어 모두 여기로 이동)
export const searchPageHref = (q: string) => (q.trim() ? `/search/?q=${encodeURIComponent(q.trim())}` : "/search/")
export function goToSearch(q: string) {
  window.location.href = searchPageHref(q)
}

// ---------- 검색 실행 기록 ----------
export function recordSearch(query: string, source: SearchSource) {
  const q = query.trim()
  if (!q) return
  void source // 어디서 검색했는지 (방문 통계에서 나눠 보려면 여기서 함께 보냄)
  trackMapSearch(q) // 인기 검색어 순위 (map-stats)
  trackSearch(q) // 관리자 방문 통계의 사이트 안 검색어 (analytics)
  popularCache = null
}

// ---------- 인기 검색어 (map-stats 검색어 집계: 오늘, 없으면 최근 7일) ----------
let popularCache: { at: number; items: MapRankingItem[] } | null = null
export async function loadPopularKeywords(limit = 10): Promise<MapRankingItem[]> {
  if (popularCache && Date.now() - popularCache.at < 60_000) return popularCache.items.slice(0, limit)
  let items = await fetchMapRanking({ type: "keyword", period: "day", limit: 10 })
  if (items.length === 0) items = await fetchMapRanking({ type: "keyword", period: "week", limit: 10 })
  popularCache = { at: Date.now(), items }
  return items.slice(0, limit)
}

export function usePopularKeywords(enabled = true) {
  const [items, setItems] = useState<MapRankingItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled || items) return
    loadPopularKeywords()
      .then(setItems)
      .catch(() => {
        setFailed(true)
        setItems([])
      })
  }, [enabled, items])
  return { items, failed, reload: () => setItems(null) }
}

// ---------- 정확도 점수 ----------
// 제목이 검색어와 같으면 가장 높고, 제목 시작 > 제목 포함 > 다른 칸 포함 순.
// 띄어쓰기를 무시하고도 비교하고(나혼자만레벨업 = 나 혼자만 레벨업), 여러 단어면 모든 단어가 어딘가에 있어야 함.
export interface SearchField {
  text: string | null | undefined
  weight: number // 제목 3, 부제·작품명 2, 장소·설명 1 정도
}

const norm = (s: string) => s.toLowerCase().trim()
const compact = (s: string) => norm(s).replace(/\s+/g, "")

export function searchScore(query: string, fields: SearchField[]): number {
  const q = norm(query)
  if (!q) return 0
  const qc = compact(q)
  const tokens = q.split(/\s+/).filter(Boolean)
  const texts = fields.map((f) => ({ t: norm(f.text || ""), c: compact(f.text || ""), w: f.weight }))

  // 모든 단어가 어느 칸엔가 있으면 높은 점수, 일부 핵심 단어만 맞아도(2글자 이상) 후보로 살림
  const allTokens = tokens.every((tok) => texts.some((x) => x.t.includes(tok) || x.c.includes(tok)))
  const wholeCompactMatch = texts.some((x) => x.c.includes(qc))
  const matchedTokens = tokens.filter((tok) => tok.length >= 2 && texts.some((x) => x.t.includes(tok) || x.c.includes(tok)))
  if (!allTokens && !wholeCompactMatch && matchedTokens.length === 0) return 0

  let score = 0
  for (const x of texts) {
    if (!x.t) continue
    if (x.t === q || x.c === qc) score += 100 * x.w
    else if (x.t.startsWith(q) || x.c.startsWith(qc)) score += 60 * x.w
    else if (x.t.includes(q) || x.c.includes(qc)) score += 40 * x.w
    else score += tokens.filter((tok) => x.t.includes(tok) || x.c.includes(tok)).length * 10 * x.w
  }
  if (!allTokens && !wholeCompactMatch) score = Math.round(score * 0.45)
  return score
}

// ---------- 홈페이지 메뉴·페이지·콘텐츠 통합 인덱스 ----------
export interface SitePageSearchItem {
  id: string
  category: string
  title: string
  description: string
  href: string
  badge?: string
  keywords: string
}

const EXTRA_KEYWORDS: Record<string, string> = {
  "saju-mbti": "MBTI 심층MBTI 사주MBTI 50문항 심리테스트 성격유형 궁합 덕냥이 본체",
  "saju-main": "사주 실전사주 만세력 명리 대운 조후 용신 운세 9번 치트키 도사 덕지 덕순 사주풀이",
  "ducknyang-saju": "AI사주 덕냥이 사주풀이 타로 심리학 운세 운명 치트키",
  gwansang: "관상 사주 얼굴 5관 눈 코 입 이마 턱 관상풀이 관상사주",
  ticketing: "티켓팅 광클 포도알 좌석 대기열 보안문자 콘서트 예매 30초 미니게임",
  duckjiduckji: "덕지덕지 아케이드 보스 액션 스테이지 미니게임",
  duckguri: "덕구리 사다리 클래식 어드벤처 함정 미니게임",
  "wonder-duckji": "덕지팡팡 원더덕지 여덟황금알 러닝 오토런 액션 미니게임",
  "pang-duckji": "덕지악당 콤보어택 두더지 30초 보스 미니게임",
  ecard: "E카드 이카드 카드게임 심리전 천상계 지하계 5배 보너스 미니게임",
  "saju-dice": "주사위 12지지 천운주사위 윷놀이 12간지 동물 미니게임",
  quiz: "덕력퀴즈 퀴즈 포인트 DP 보상 미니게임",
  "ai-gallery": "덕지갤러리 AI갤러리 3D전시장 400평 전시회 쇼케이스 미니어처 바이올린 조소 아이노브 아이노브코리아 AINOV AI도슨트 디지털트윈 이터니티 IITERNITI 영에서 MV 뮤직비디오",
  "ai-gallery-3d": "덕지갤러리 AI갤러리 3D전시장 400평 전시회 쇼케이스 바이올린 아이노브 AINOV AI도슨트 이터니티 IITERNITI 영에서",
  duckroom: "덕룸 내덕룸 쇼룸 진열장 굿즈진열 피규어 덕캐 테스트",
  "duckroom-my": "덕룸 내덕룸 쇼룸 진열장 굿즈진열 피규어 덕캐",
  goods: "굿즈샵 스토어 굿즈 피규어 레진킷 프라모델 컬렉션 한정판 쇼핑 럭키박스",
  mall: "덕지몰 팝업집기 디스플레이 비품 B2B",
  "pay-center": "결제 결제센터 포인트 DP 충전 카드결제 한국결제네트웍스 KPN 사주결제",
  gallery: "커뮤니티 덕지갤러리 게시판 세차덕후 코스어 이달의굿즈 스쿼드 글쓰기 사진피드",
  b2b: "입점 광고 신청 제휴 파트너 팝업주최사 B2B",
  contact: "제휴문의 이메일 문의 고객센터",
}

const STATIC_EXTRA_PAGES: SitePageSearchItem[] = [
  {
    id: "page-games-hub",
    category: "미니게임",
    title: "덕지 미니게임 · 실시간 리더보드",
    description: "덕지 광클 티켓팅, 덕지덕지, 덕구리, 덕지 팡팡, 덕지 악당, E-카드, 주사위, 퀴즈와 전체 게임 랭킹",
    href: "/games/",
    badge: "ARCADE",
    keywords: "미니게임 게임 아케이드 랭킹 리더보드 순위 점수",
  },
  {
    id: "page-world",
    category: "세계관",
    title: "덕지 세계관 · 여덟 황금알",
    description: "덕지와 덕순이, 천상계와 지하계, 여덟 황금알의 공식 세계관 이야기",
    href: "/world/",
    keywords: "세계관 스토리 여덟황금알 덕지 덕순 천상계 지하계 캐릭터",
  },
  {
    id: "page-mypage",
    category: "내 정보",
    title: "마이페이지 · 덕지 포인트(DP) 관리",
    description: "내 프로필, 닉네임 변경, 포인트 충전·내역, 주문·펀딩 참여 내역 확인",
    href: "/mypage/",
    keywords: "마이페이지 내정보 닉네임 포인트 충전 DP 주문내역 펀딩내역",
  },
  {
    id: "page-charge",
    category: "결제",
    title: "덕지 포인트(DP) 충전",
    description: "스토어·펀딩·사주에서 바로 쓰는 덕지 포인트(DP) 충전하기",
    href: "/mypage/charge/",
    keywords: "포인트 충전 DP 결제 카드결제",
  },
  {
    id: "page-about",
    category: "덕지 소개",
    title: "덕지(DUCKJI) 소개",
    description: "덕후들의 성지 DUCKJI 서비스 소개 및 공식 파트너 안내",
    href: "/about/",
    keywords: "덕지 소개 회사소개 시야 SIAA 덕후들의성지",
  },
]

let cachedSitePages: SitePageSearchItem[] | null = null
export function getSitePagesIndex(): SitePageSearchItem[] {
  if (cachedSitePages) return cachedSitePages
  const list: SitePageSearchItem[] = []
  const seenHref = new Set<string>()
  const push = (item: SitePageSearchItem) => {
    if (seenHref.has(item.href)) return
    seenHref.add(item.href)
    list.push(item)
  }

  for (const g of SITE_MENU) {
    push({
      id: `group-${g.id}`,
      category: "메뉴",
      title: g.title || g.label,
      description: g.desc,
      href: g.href,
      keywords: `${g.label} ${g.title} ${g.desc} ${EXTRA_KEYWORDS[g.id] || ""}`,
    })
    for (const item of g.items) {
      push({
        id: `item-${item.id}`,
        category: g.label,
        title: item.label,
        description: item.desc,
        href: item.href,
        badge: item.badge,
        keywords: `${g.label} ${item.label} ${item.desc} ${EXTRA_KEYWORDS[item.id] || ""}`,
      })
      for (const sub of item.children || []) {
        push({
          id: `sub-${sub.id}`,
          category: `${g.label} · ${item.label}`,
          title: sub.label,
          description: sub.desc,
          href: sub.href,
          badge: sub.badge,
          keywords: `${g.label} ${item.label} ${sub.label} ${sub.desc}`,
        })
      }
    }
  }
  for (const p of PARTNER_MENU) {
    push({
      id: `partner-${p.id}`,
      category: "파트너",
      title: p.label,
      description: p.desc,
      href: p.href,
      keywords: `${p.label} ${p.desc} ${EXTRA_KEYWORDS[p.id] || ""}`,
    })
  }
  for (const extra of STATIC_EXTRA_PAGES) push(extra)
  cachedSitePages = list
  return list
}

export function searchSitePages(query: string, limit = 12): SitePageSearchItem[] {
  const q = query.trim()
  if (!q) return []
  return rankBySearch(getSitePagesIndex(), q, (p) => [
    { text: p.title, weight: 4 },
    { text: p.category, weight: 2.5 },
    { text: p.keywords, weight: 2 },
    { text: p.description, weight: 1.5 },
  ]).slice(0, limit)
}

export function rankBySearch<T>(items: T[], query: string, fields: (item: T) => SearchField[], tieBreak?: (item: T) => number): T[] {
  return items
    .map((item, index) => ({ item, index, score: searchScore(query, fields(item)) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (tieBreak ? tieBreak(b.item) - tieBreak(a.item) : 0) || a.index - b.index)
    .map((x) => x.item)
}

// ---------- 사이트 안 검색 (서버 DB) ----------
// 서비스마다 ?q= 로 DB 에서 찾아 정확도 순으로 돌려줌 (팝업·펀딩·게시글은 서버가 순위를 매김, 게시글은 제목·해시태그·내용)
// 파티·갤러리는 서버가 포함 여부만 걸러 주므로 여기서 같은 기준으로 순위를 매김
export interface BoardSearchPost {
  id: number
  galleryId: number
  galleryName: string
  gallerySlug: string
  authorName: string
  head: string
  title: string
  excerpt: string
  commentCount: number
  voteCount: number // 덕업 수
  hashtags: string[]
  coverUrl: string | null
  createdAt: string
}

export interface GallerySearchItem {
  id: number
  slug: string
  name: string
  category?: string
  description?: string
  aliases?: string[]
}

export interface StoreSearchProduct {
  id: number
  name: string
  series: string
  categoryName: string
  description: string
  priceDp: number | null
  badge: string
  imageUrl: string | null
  soldOut: boolean
}

export interface GalleryArtworkSearchItem {
  slot: number
  title: string
  artist: string
  description: string
}

export interface SiteSearchResult {
  query: string
  pages: SitePageSearchItem[]
  goods: StoreSearchProduct[]
  artworks: GalleryArtworkSearchItem[]
  popups: PopupEvent[]
  fundings: FundingProject[]
  parties: PartyEvent[]
  galleries: GallerySearchItem[]
  posts: BoardSearchPost[]
  failed: string[] // 불러오지 못한 분야 (서버 오류·미배포)
}

async function getJson<T>(path: string, pick: (json: any) => T): Promise<T> {
  const res = await apiFetch(path, { cache: "no-store" })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) throw new Error(json?.error || `HTTP ${res.status}`)
  return pick(json)
}

let storeCatalogCache: { at: number; items: StoreSearchProduct[] } | null = null
async function loadStoreProductsForSearch(): Promise<StoreSearchProduct[]> {
  if (storeCatalogCache && Date.now() - storeCatalogCache.at < 60_000) return storeCatalogCache.items
  const items = await getJson("/api/store/products", (j) =>
    ((j.products || []) as any[])
      .filter((p) => p && p.isActive !== false)
      .map(
        (p): StoreSearchProduct => ({
          id: Number(p.id),
          name: String(p.name || ""),
          series: String(p.series || ""),
          categoryName: String(p.categoryName || p.category || ""),
          description: String(p.description || ""),
          priceDp: typeof p.priceDp === "number" ? p.priceDp : null,
          badge: String(p.badge || ""),
          imageUrl: Array.isArray(p.imageUrls) && p.imageUrls[0] ? String(p.imageUrls[0]) : null,
          soldOut: Boolean(p.soldOut),
        })
      )
  )
  storeCatalogCache = { at: Date.now(), items }
  return items
}

let artworksCache: { at: number; items: GalleryArtworkSearchItem[] } | null = null
async function loadGalleryArtworksForSearch(): Promise<GalleryArtworkSearchItem[]> {
  if (artworksCache && Date.now() - artworksCache.at < 60_000) return artworksCache.items
  const items = await getJson("/api/notices/ai-gallery", (j) =>
    ((j.artworks || []) as any[]).map(
      (a): GalleryArtworkSearchItem => ({
        slot: Number(a.slot),
        title: String(a.title || ""),
        artist: String(a.artist || ""),
        description: String(a.description || ""),
      })
    )
  )
  artworksCache = { at: Date.now(), items }
  return items
}

export async function searchSite(query: string, limit = 20): Promise<SiteSearchResult> {
  const q = query.trim()
  const enc = encodeURIComponent(q)
  const pages = searchSitePages(q, limit)
  const [popups, fundings, parties, galleries, posts, goodsAll, artworksAll] = await Promise.allSettled([
    getJson(`/api/popups?q=${enc}&limit=${limit}`, (j) => j.popups as PopupEvent[]),
    getJson(`/api/funding/projects?q=${enc}&limit=${limit}`, (j) => j.projects as FundingProject[]),
    getJson(`/api/party/events?q=${enc}`, (j) => j.events as PartyEvent[]),
    getJson(`/api/galleries?q=${enc}`, (j) => j.galleries as GallerySearchItem[]),
    getJson(`/api/galleries/posts?q=${enc}&limit=${limit}`, (j) =>
      (j.posts as any[]).map(
        (p): BoardSearchPost => ({
          ...p,
          voteCount: p.upCount ?? 0,
          hashtags: p.hashtags || [],
          coverUrl: p.cover?.type === "image" ? p.cover.url : null,
        })
      )
    ),
    loadStoreProductsForSearch(),
    loadGalleryArtworksForSearch(),
  ])
  const failed: string[] = []
  const value = <T,>(r: PromiseSettledResult<T[]>, name: string): T[] => {
    if (r.status === "fulfilled") return r.value || []
    failed.push(name)
    return []
  }
  const goods = rankBySearch(
    goodsAll.status === "fulfilled" ? goodsAll.value : [],
    q,
    (g) => [
      { text: g.name, weight: 3.5 },
      { text: g.series, weight: 2.5 },
      { text: g.categoryName, weight: 2 },
      { text: g.description, weight: 1 },
    ]
  ).slice(0, limit)
  const artworks = rankBySearch(
    artworksAll.status === "fulfilled" ? artworksAll.value : [],
    q,
    (a) => [
      { text: a.title, weight: 3.5 },
      { text: a.artist, weight: 3 },
      { text: a.description, weight: 1 },
    ]
  ).slice(0, limit)

  return {
    query: q,
    pages,
    goods,
    artworks,
    popups: value(popups, "popups"),
    fundings: value(fundings, "funding"),
    parties: rankBySearch(value(parties, "party"), q, (e) => [
      { text: e.title, weight: 3 },
      { text: e.workTitle, weight: 2 },
      { text: e.characterName, weight: 2 },
      { text: e.description, weight: 0.5 },
    ]).slice(0, limit),
    galleries: rankBySearch(value(galleries, "gallery"), q, (g) => [
      { text: g.name, weight: 3 },
      { text: (g.aliases || []).join(" "), weight: 2 },
    ]).slice(0, limit),
    posts: value(posts, "board"),
    failed,
  }
}

// 입력이 멈추고 delay 뒤에 서버 검색 (같은 검색어는 다시 부르지 않음)
const searchCache = new Map<string, SiteSearchResult>()
export function useSiteSearch(query: string, { enabled = true, delay = 300, limit = 20 } = {}) {
  const [result, setResult] = useState<SiteSearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    const q = query.trim()
    if (!enabled || !q) {
      setLoading(false)
      return
    }
    const key = `${limit}|${q.toLowerCase()}`
    const cached = searchCache.get(key)
    if (cached) {
      setResult(cached)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    const timer = window.setTimeout(() => {
      searchSite(q, limit).then((r) => {
        if (r.failed.length < 5) {
          if (searchCache.size > 100) searchCache.clear()
          searchCache.set(key, r)
        }
        if (cancelled) return
        setResult(r)
        setLoading(false)
      })
    }, delay)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, enabled, delay, limit])
  const current = result && result.query === query.trim() ? result : null
  return { result: current, loading: loading || (!!query.trim() && !current) }
}

// ---------- 외부 검색 ----------
export interface WebSearchItem {
  title: string
  link: string
  description: string
  source: string
  date: string | null
}

export interface WebSearchSection {
  provider: "kakao" | "naver"
  groups: { label: string; items: WebSearchItem[] }[]
}

export interface WebSearchResult {
  configured: boolean // false 면 외부 검색 API 가 하나도 연결 안 됨 → 바로가기만
  sections: WebSearchSection[] // 카카오(다음)·네이버 중 되는 쪽
}

const EMPTY_WEB: WebSearchResult = { configured: false, sections: [] }

export async function fetchWebSearch(query: string): Promise<WebSearchResult> {
  const q = query.trim()
  if (!q) return EMPTY_WEB
  try {
    const res = await apiFetch(`/api/web-search?q=${encodeURIComponent(q)}`)
    if (!res.ok) return EMPTY_WEB
    const json = await res.json()
    return { configured: Boolean(json.configured), sections: Array.isArray(json.sections) ? json.sections : [] }
  } catch {
    return EMPTY_WEB
  }
}

export const daumSearchUrl = (q: string) => `https://search.daum.net/search?q=${encodeURIComponent(q.trim())}`
export const naverSearchUrl = (q: string) => `https://search.naver.com/search.naver?query=${encodeURIComponent(q.trim())}`
export const googleSearchUrl = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q.trim())}`
