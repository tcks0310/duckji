"use client"

import { useEffect, useState } from "react"
import { ApiError } from "@/lib/community-api"
import { apiFetch } from "@/lib/api"

// AI 덕지 갤러리 (/ai-gallery/) — 약 100평(14m × 24m = 336㎡) 3D 전시장
// 작품은 관리자 센터 › 컨텐츠 › AI 갤러리 작품에서 액자 자리(1~21)별로 언제든 교체
// (backend site-notices 서비스 ai-gallery.ts, 표 notices.ai_gallery_artworks)
// 비어 있는 자리는 브라우저에서 그린 샘플 작품을 걸어 둠

// ---------------- 전시장 치수 (미터) ----------------
// x: 왼쪽(-) ~ 오른쪽(+), z: 입구(+) ~ 안쪽(-), y: 위
export const ROOM = {
  width: 14, // x -7 ~ 7
  depth: 24, // z -12 ~ 12
  height: 4.5,
  partitionHeight: 3.4,
  partitionThickness: 0.3,
  eye: 1.6,
} as const
export const ROOM_AREA_M2 = ROOM.width * ROOM.depth // 336㎡ ≈ 101.6평
export const ROOM_AREA_PYEONG = Math.round((ROOM_AREA_M2 / 3.3058) * 10) / 10

// 가벽 2개로 3개 전시실을 지그재그로 이어 관람 동선을 만듦
//   1전시실(입구, z 4~12) → 오른쪽 통로 → 2전시실(z -4~4) → 왼쪽 통로 → 3전시실(안쪽, z -12~-4)
export const PARTITIONS = [
  { id: "A", z: 4, x1: -7, x2: 2 },
  { id: "B", z: -4, x1: -2, x2: 7 },
] as const
// 가벽 사이 통로 한가운데 (동선이 가벽을 뚫고 지나가지 않도록 경유)
export const GAPS = { "12": { x: 4.5, z: 4 }, "23": { x: -4.5, z: -4 } } as const

export type Zone = 1 | 2 | 3
export const zoneOf = (z: number): Zone => (z > 4 ? 1 : z > -4 ? 2 : 3)
export const ZONE_NAMES: Record<Zone, string> = { 1: "1전시실 · 입구", 2: "2전시실 · 중앙", 3: "3전시실 · 메인 홀" }

// ---------------- 액자 자리 ----------------
// rotY: 액자가 바라보는 방향 (0 = 입구 쪽(+z), π = 안쪽(-z), π/2 = 오른쪽(+x), -π/2 = 왼쪽(-x))
export interface FrameSpot {
  slot: number
  x: number
  y: number
  z: number
  rotY: number
  maxW: number
  maxH: number
  featured?: boolean
  kind?: "frame" | "showcase" // 기본값 frame(벽면 액자), showcase(미니어처 유리 진열장)
  caseId?: "A" | "B"
}

// 1전시실 입구 대문 좌·우 벽 쪽에 대칭 배치한 미니어처 유리 진열장 2개 (이동 동선과 완전히 분리)
export const DISPLAY_CASES = [
  {
    id: "A" as const,
    label: "쇼케이스 A (입구 좌측)",
    plaqueTitle: "MINIATURE SHOWCASE A",
    x: -3.2,
    z: 11.2,
    rotY: Math.PI, // 전시장 안쪽(-z)을 정면으로 바라봄
    width: 1.62,
    depth: 0.58,
    baseHeight: 0.94,
    glassHeight: 0.58,
    slotOffsets: [-0.46, 0, 0.46] as const,
    slots: [22, 23, 24] as const,
  },
  {
    id: "B" as const,
    label: "쇼케이스 B (입구 우측)",
    plaqueTitle: "MINIATURE SHOWCASE B",
    x: 3.2,
    z: 11.2,
    rotY: Math.PI, // 전시장 안쪽(-z)을 정면으로 바라봄
    width: 1.62,
    depth: 0.58,
    baseHeight: 0.94,
    glassHeight: 0.58,
    slotOffsets: [-0.46, 0, 0.46] as const,
    slots: [25, 26, 27] as const,
  },
] as const

export const DISPLAY_CASE = DISPLAY_CASES[0]
export const SHOWCASE_SLOTS = [22, 23, 24, 25, 26, 27] as const
export const isShowcaseSlot = (slot: number) => slot >= 22 && slot <= 27

const W = ROOM.width / 2 - 0.04 // 벽면에서 4cm 띄움
const D = ROOM.depth / 2 - 0.04
const P = ROOM.partitionThickness / 2 + 0.04
const PI = Math.PI
const R = PI / 2
const L = -PI / 2

// 관람 순서대로 번호를 붙임 (자동 관람도 이 순서)
export const FRAME_SPOTS: FrameSpot[] = [
  // 1전시실
  { slot: 1, x: -W, y: 1.65, z: 9, rotY: R, maxW: 1.7, maxH: 2.0 },
  { slot: 2, x: -W, y: 1.65, z: 6, rotY: R, maxW: 1.7, maxH: 2.0 },
  { slot: 3, x: -4.6, y: 1.65, z: 4 + P, rotY: 0, maxW: 2.0, maxH: 1.8 },
  { slot: 4, x: -1.0, y: 1.65, z: 4 + P, rotY: 0, maxW: 1.8, maxH: 1.8 },
  { slot: 5, x: W, y: 1.65, z: 9.5, rotY: L, maxW: 1.7, maxH: 2.0 },
  { slot: 6, x: W, y: 1.65, z: 6.6, rotY: L, maxW: 1.7, maxH: 2.0 },
  // 2전시실
  { slot: 7, x: W, y: 1.65, z: 0, rotY: L, maxW: 2.2, maxH: 2.0 },
  { slot: 8, x: 4.6, y: 1.65, z: -4 + P, rotY: 0, maxW: 2.0, maxH: 1.8 },
  { slot: 9, x: 1.0, y: 1.65, z: -4 + P, rotY: 0, maxW: 1.8, maxH: 1.8 },
  { slot: 10, x: -1.0, y: 1.65, z: 4 - P, rotY: PI, maxW: 1.8, maxH: 1.8 },
  { slot: 11, x: -4.6, y: 1.65, z: 4 - P, rotY: PI, maxW: 2.0, maxH: 1.8 },
  { slot: 12, x: -W, y: 1.65, z: 0, rotY: R, maxW: 2.2, maxH: 2.0 },
  // 3전시실 (메인 홀)
  { slot: 13, x: -W, y: 1.65, z: -6.6, rotY: R, maxW: 1.7, maxH: 2.0 },
  { slot: 14, x: -W, y: 1.65, z: -9.6, rotY: R, maxW: 1.7, maxH: 2.0 },
  { slot: 15, x: -4.3, y: 1.65, z: -D, rotY: 0, maxW: 1.8, maxH: 2.0 },
  { slot: 16, x: 0, y: 1.85, z: -D, rotY: 0, maxW: 3.0, maxH: 2.4, featured: true },
  { slot: 17, x: 4.3, y: 1.65, z: -D, rotY: 0, maxW: 1.8, maxH: 2.0 },
  { slot: 18, x: W, y: 1.65, z: -9.6, rotY: L, maxW: 1.7, maxH: 2.0 },
  { slot: 19, x: W, y: 1.65, z: -6.6, rotY: L, maxW: 1.7, maxH: 2.0 },
  { slot: 20, x: 4.6, y: 1.65, z: -4 - P, rotY: PI, maxW: 2.0, maxH: 1.8 },
  { slot: 21, x: 1.0, y: 1.65, z: -4 - P, rotY: PI, maxW: 1.8, maxH: 1.8 },
  // 미니어처 유리 진열장 A (입구 좌측, 7~15cm 소형 2D 작품 3점)
  ...DISPLAY_CASES[0].slots.map((slot, i) => ({
    slot,
    x: DISPLAY_CASES[0].x - DISPLAY_CASES[0].slotOffsets[i],
    y: DISPLAY_CASES[0].baseHeight + 0.23,
    z: DISPLAY_CASES[0].z,
    rotY: DISPLAY_CASES[0].rotY,
    maxW: 0.34,
    maxH: 0.36,
    kind: "showcase" as const,
    caseId: "A" as const,
  })),
  // 미니어처 유리 진열장 B (입구 우측, 7~15cm 소형 2D 작품 3점)
  ...DISPLAY_CASES[1].slots.map((slot, i) => ({
    slot,
    x: DISPLAY_CASES[1].x - DISPLAY_CASES[1].slotOffsets[i],
    y: DISPLAY_CASES[1].baseHeight + 0.23,
    z: DISPLAY_CASES[1].z,
    rotY: DISPLAY_CASES[1].rotY,
    maxW: 0.34,
    maxH: 0.36,
    kind: "showcase" as const,
    caseId: "B" as const,
  })),
]
export const AI_GALLERY_SLOTS = FRAME_SPOTS.map((f) => f.slot)

// 액자·진열장을 정면에서 보는 자리와 시선 (시선 yaw: 0 이면 안쪽(-z)을 봄)
export function viewpointFor(spot: FrameSpot) {
  const nx = Math.sin(spot.rotY)
  const nz = Math.cos(spot.rotY)
  const dist = spot.kind === "showcase" ? 1.45 : Math.max(2.6, spot.maxH * 1.6, spot.maxW * 1.35)
  return { x: spot.x + nx * dist, z: spot.z + nz * dist, yaw: spot.rotY }
}

// ---------------- 바닥 화살표 동선 (로드맵) ----------------
export interface Station {
  id: number
  label: string
  x: number
  z: number
  yaw: number
}

// 지점에 도착하면 다음 화살표가 보이도록 다음 지점 쪽을 바라봄 (마지막 메인 홀은 정면 대표작)
const STATION_POINTS: Omit<Station, "yaw">[] = [
  { id: 0, label: "입구", x: 0, z: 11.2 },
  { id: 1, label: "1전시실", x: 0, z: 6.8 },
  { id: 2, label: "오른쪽 통로", x: 4.5, z: 5.6 },
  { id: 3, label: "2전시실 입구", x: 4.5, z: 1.4 },
  { id: 4, label: "2전시실", x: 0, z: 0 },
  { id: 5, label: "왼쪽 통로", x: -4.5, z: -1.6 },
  { id: 6, label: "3전시실 입구", x: -4.5, z: -6.4 },
  { id: 7, label: "메인 홀", x: 0, z: -7.6 },
]
export const STATIONS: Station[] = STATION_POINTS.map((s, i) => {
  const next = STATION_POINTS[i + 1]
  return { ...s, yaw: next ? Math.atan2(-(next.x - s.x), -(next.z - s.z)) : 0 }
})

// 두 지점 사이 이동 경로 (다른 전시실이면 통로 한가운데를 거쳐 감)
export function routeBetween(from: { x: number; z: number }, to: { x: number; z: number }) {
  const a = zoneOf(from.z)
  const b = zoneOf(to.z)
  const path: { x: number; z: number }[] = [{ x: from.x, z: from.z }]
  if (a !== b) {
    const step = a < b ? 1 : -1
    for (let zone = a; zone !== b; zone = (zone + step) as Zone) {
      const key = (step > 0 ? `${zone}${zone + 1}` : `${zone - 1}${zone}`) as keyof typeof GAPS
      const g = GAPS[key]
      // 통로를 곧게 지나가도록 가벽 앞뒤로 한 점씩
      path.push({ x: g.x, z: g.z + step * 1.0 }, { x: g.x, z: g.z - step * 1.0 })
    }
  }
  path.push({ x: to.x, z: to.z })
  return path
}

// ---------------- 작품 ----------------
export interface AiGalleryArtwork {
  slot: number
  title: string
  artist: string
  description: string
  imageUrl: string
  updatedAt: string
}
export type AiGalleryArtworkInput = Omit<AiGalleryArtwork, "slot" | "updatedAt">

// 화면에 거는 작품 (관리자가 올린 작품 또는 샘플)
export interface DisplayArtwork {
  slot: number
  title: string
  artist: string
  description: string
  imageUrl: string | null // null 이면 샘플 (브라우저에서 그림)
  sample: boolean
}

const SAMPLE_INFO: { title: string; desc: string }[] = [
  { title: "새벽의 파동", desc: "해가 뜨기 직전 한강 위로 번지는 빛의 결을 알고리즘으로 풀어낸 작품" },
  { title: "덕지의 꿈 #1", desc: "취미가 깊어질 때 피어나는 상상의 색을 원형 리듬으로 표현" },
  { title: "도시의 오후", desc: "고덕비즈밸리 창가에 비친 오후 햇살을 기하학 면으로 재구성" },
  { title: "여름 정원", desc: "생성형 붓질로 그린 초록빛 정원의 기억" },
  { title: "리버뷰", desc: "강을 따라 흐르는 저녁 노을과 물비늘" },
  { title: "별빛 수집가", desc: "밤하늘의 별을 하나씩 모아 엮은 픽셀 성운" },
  { title: "흐름 No.7", desc: "보이지 않는 바람의 흐름을 수천 개의 선으로 시각화" },
  { title: "바우하우스 덕", desc: "원·사각·삼각의 기본 도형으로 그린 덕지의 초상" },
  { title: "푸른 시간", desc: "깊은 새벽의 푸른 정적을 그라데이션으로 담아냄" },
  { title: "팝업의 기억", desc: "줄 서서 기다리던 팝업스토어의 설렘을 색 블록으로" },
  { title: "산등성이", desc: "겹겹이 이어지는 능선과 안개의 레이어" },
  { title: "동심원", desc: "한 점에서 시작된 마음이 퍼져 나가는 모양" },
  { title: "황금알", desc: "여덟 황금알 전설에서 영감을 받은 빛의 조각" },
  { title: "네온 산책", desc: "비 오는 밤 거리의 네온사인을 추상화" },
  { title: "모자이크 정원", desc: "작은 타일 수백 장으로 이룬 꽃밭" },
  { title: "덕지 유니버스", desc: "메인 홀 대표작 — 덕지 세계관의 별과 행성을 한 화면에" },
  { title: "오로라", desc: "북쪽 하늘의 빛 커튼을 생성형 노이즈로 재현" },
  { title: "선과 면", desc: "단순한 선과 면의 긴장감" },
  { title: "물결 연구", desc: "물결 패턴의 반복과 변주" },
  { title: "따뜻한 오후", desc: "주광 아래 놓인 정물의 색감" },
  { title: "다음 전시", desc: "다음 AI 작품이 걸릴 자리 — 관리자 센터에서 언제든 교체됩니다" },
  { title: "쇼케이스 A · ①", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 좌측 유리 진열장 1번 자리" },
  { title: "쇼케이스 A · ②", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 좌측 유리 진열장 2번 자리" },
  { title: "쇼케이스 A · ③", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 좌측 유리 진열장 3번 자리" },
  { title: "쇼케이스 B · ①", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 우측 유리 진열장 1번 자리" },
  { title: "쇼케이스 B · ②", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 우측 유리 진열장 2번 자리" },
  { title: "쇼케이스 B · ③", desc: "7~15cm 소형 작품을 2D로 진열하는 입구 우측 유리 진열장 3번 자리" },
]

export function sampleArtwork(slot: number): DisplayArtwork {
  const info = SAMPLE_INFO[(slot - 1) % SAMPLE_INFO.length]
  return {
    slot,
    title: info.title,
    artist: "DUCKJI AI Lab · 샘플 작품",
    description: info.desc,
    imageUrl: null,
    sample: true,
  }
}

export function buildDisplayArtworks(registered: AiGalleryArtwork[] | null): DisplayArtwork[] {
  return FRAME_SPOTS.map((spot) => {
    const a = registered?.find((r) => r.slot === spot.slot)
    return a
      ? { slot: a.slot, title: a.title, artist: a.artist, description: a.description, imageUrl: a.imageUrl || null, sample: false }
      : sampleArtwork(spot.slot)
  })
}

// ---------------- API ----------------
async function request<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {}
  let res: Response
  try {
    res = await apiFetch(path, {
      cache: "no-store",
      ...rest,
      headers: json === undefined ? rest.headers : { "Content-Type": "application/json", ...rest.headers },
      body: json === undefined ? rest.body : JSON.stringify(json),
    })
  } catch {
    throw new ApiError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.", 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.success === false) {
    throw new ApiError(data.error || data.errors?.[0] || "요청을 처리하지 못했습니다.", res.status)
  }
  return data as T
}

const inlineImageCache = new Map<string, string>()

const isInlineImageRef = (url: string) =>
  url.startsWith("/api/notices/ai-gallery/") && url.includes("/image-data")

async function fetchSingleWithRetry(url: string, retries = 3): Promise<string | null> {
  const cached = inlineImageCache.get(url)
  if (cached) return cached
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await apiFetch(url, { cache: "force-cache" })
      const data = await res.json().catch(() => ({}))
      if (res.ok && typeof data.dataUrl === "string" && data.dataUrl.length > 0) {
        inlineImageCache.set(url, data.dataUrl)
        return data.dataUrl
      }
    } catch {
      // retry
    }
    if (attempt < retries - 1) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)))
    }
  }
  return null
}

// 27개 슬롯을 한꺼번에 27개 요청으로 쏘면 Lambda/연결 풀에 부하가 걸려 일부가 엑박이 나므로,
// 4개씩 배치 요청(/images-batch) + 실패 시 단건 재시도로 100% 안정적으로 불러옴
async function resolveArtworkList(list: AiGalleryArtwork[]): Promise<AiGalleryArtwork[]> {
  const resolved = new Map<number, string>()
  const pending: AiGalleryArtwork[] = []

  for (const item of list) {
    if (!isInlineImageRef(item.imageUrl)) {
      resolved.set(item.slot, item.imageUrl)
    } else {
      const cached = inlineImageCache.get(item.imageUrl)
      if (cached) resolved.set(item.slot, cached)
      else pending.push(item)
    }
  }

  // 4개씩 묶어 순차 배치 조회 (동시 2개 배치 이하로 제한해 안정성 확보)
  const BATCH_SIZE = 4
  const batches: AiGalleryArtwork[][] = []
  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    batches.push(pending.slice(i, i + BATCH_SIZE))
  }

  const runBatch = async (batch: AiGalleryArtwork[]) => {
    const slotsParam = batch.map((b) => b.slot).join(",")
    const vParam = encodeURIComponent(batch.map((b) => b.updatedAt).join("|"))
    let batchOk = false
    for (let attempt = 0; attempt < 2 && !batchOk; attempt++) {
      try {
        const res = await apiFetch(`/api/notices/ai-gallery/images-batch?slots=${slotsParam}&v=${vParam}`, {
          cache: "force-cache",
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok && data?.success && data.images && typeof data.images === "object") {
          for (const b of batch) {
            const img = data.images[String(b.slot)]
            if (typeof img === "string" && img.length > 0) {
              inlineImageCache.set(b.imageUrl, img)
              resolved.set(b.slot, img)
            }
          }
          batchOk = true
        }
      } catch {
        // fallback below
      }
      if (!batchOk && attempt === 0) await new Promise((r) => setTimeout(r, 200))
    }

    // 배치에서 빠진 슬롯은 단건 재시도로 확실히 복구
    for (const b of batch) {
      if (!resolved.has(b.slot)) {
        const single = await fetchSingleWithRetry(b.imageUrl, 3)
        if (single) resolved.set(b.slot, single)
      }
    }
  }

  // 최대 동시 2개 배치씩 실행
  for (let i = 0; i < batches.length; i += 2) {
    await Promise.all(batches.slice(i, i + 2).map(runBatch))
  }

  return list.map((item) => ({
    ...item,
    imageUrl: resolved.get(item.slot) ?? "",
  }))
}

export const fetchAiGalleryArtworks = () =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/notices/ai-gallery").then((d) => resolveArtworkList(d.artworks))
export const fetchAdminAiGalleryArtworks = () =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/notices/admin/ai-gallery").then((d) => resolveArtworkList(d.artworks))
export const saveAiGalleryArtwork = (slot: number, input: AiGalleryArtworkInput) =>
  request<{ artwork: AiGalleryArtwork }>(`/api/notices/admin/ai-gallery/${slot}`, { method: "PUT", json: input }).then((d) => d.artwork)
export const deleteAiGalleryArtwork = (slot: number) => request(`/api/notices/admin/ai-gallery/${slot}`, { method: "DELETE" })
export const swapAiGallerySlots = (fromSlot: number, toSlot: number) =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/notices/admin/ai-gallery/swap", {
    method: "POST",
    json: { fromSlot, toSlot },
  }).then((d) => resolveArtworkList(d.artworks))

// 공개 화면: 등록 작품을 받아 21자리 전체를 채운 목록 (서버 오류면 샘플로 전부 채움)
export function useAiGalleryArtworks() {
  const [artworks, setArtworks] = useState<DisplayArtwork[] | null>(null)
  useEffect(() => {
    let alive = true
    fetchAiGalleryArtworks()
      .then((list) => alive && setArtworks(buildDisplayArtworks(list)))
      .catch(() => alive && setArtworks(buildDisplayArtworks(null)))
    return () => {
      alive = false
    }
  }, [])
  return artworks
}
