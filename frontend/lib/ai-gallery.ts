"use client"

import { useEffect, useState } from "react"
import { ApiError } from "@/lib/community-api"
import { API_BASE_URL, apiFetch } from "@/lib/api"

// AI 덕지 갤러리 (/community/exhibition/) — 약 100평(14m × 24m = 336㎡) 3D 전시장
// 작품은 관리자 센터 › 컨텐츠 › AI 갤러리 작품에서 액자 자리(1~21)별로 언제든 교체
// (backend exhibition 서비스 /api/exhibition, 표 exhibition.artworks)
// 비어 있는 자리는 브라우저에서 그린 샘플 작품을 걸어 둠

// ---------------- 전시장 치수 (미터, 약 400평 초대형 롱 홀 3D 전시장) ----------------
// x: 왼쪽(-) ~ 오른쪽(+), z: 입구(+) ~ 안쪽(-), y: 위
export const ROOM = {
  width: 22, // x -11 ~ 11
  depth: 60, // z -30 ~ 30 (길이를 대폭 늘려 작품이 최대한 많이 들어가도록 설계)
  height: 5.8,
  partitionHeight: 4.2,
  partitionThickness: 0.36,
  eye: 1.65,
} as const
export const ROOM_AREA_M2 = ROOM.width * ROOM.depth // 1,320㎡ ≈ 399.3평
export const ROOM_AREA_PYEONG = Math.round((ROOM_AREA_M2 / 3.3058) * 10) / 10

// 가벽 2개로 3개 전시실을 지그재그로 이어 관람 동선을 만듦
//   1전시실(입구, z 14~30) → 오른쪽 통로 → 2전시실(IITERNITI 홀, z -8~14) → 왼쪽 통로 → 3전시실(메인 홀, z -30~-8)
export const PARTITIONS = [
  { id: "A", z: 14, x1: -11, x2: 3 },
  { id: "B", z: -8, x1: -3, x2: 11 },
] as const
// 가벽 사이 통로 한가운데 (동선이 가벽을 뚫고 지나가지 않도록 경유)
export const GAPS = { "12": { x: 7.0, z: 14 }, "23": { x: -7.0, z: -8 } } as const

export type Zone = 1 | 2 | 3
export const zoneOf = (z: number): Zone => (z > 14 ? 1 : z > -8 ? 2 : 3)
export const ZONE_NAMES: Record<Zone, string> = {
  1: "1전시실 · 입구 홀",
  2: "2전시실 · IITERNITI 미디어 홀",
  3: "3전시실 · 메인 홀",
}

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
    x: -4.6,
    z: 29.1,
    rotY: Math.PI, // 전시장 안쪽(-z)을 정면으로 바라봄
    width: 1.8,
    depth: 0.62,
    baseHeight: 0.94,
    glassHeight: 0.6,
    slotOffsets: [-0.52, 0, 0.52] as const,
    slots: [43, 44, 45] as const,
  },
  {
    id: "B" as const,
    label: "쇼케이스 B (입구 우측)",
    plaqueTitle: "MINIATURE SHOWCASE B",
    x: 4.6,
    z: 29.1,
    rotY: Math.PI, // 전시장 안쪽(-z)을 정면으로 바라봄
    width: 1.8,
    depth: 0.62,
    baseHeight: 0.94,
    glassHeight: 0.6,
    slotOffsets: [-0.52, 0, 0.52] as const,
    slots: [46, 47, 48] as const,
  },
] as const

export const DISPLAY_CASE = DISPLAY_CASES[0]
export const SHOWCASE_SLOTS = [43, 44, 45, 46, 47, 48] as const
export const isShowcaseSlot = (slot: number) => slot >= 43 && slot <= 48
export const isIiternitiZoneSlot = (slot: number) => slot >= 8 && slot <= 21

// 작품 3개 분량의 대형 미디어 전시 걸이 (2전시실 정면 가벽 — IITERNITI Official MV)
export const LARGE_MEDIA_WALL = {
  x: 4.0,
  y: 2.15,
  z: -8 + ROOM.partitionThickness / 2 + 0.06,
  rotY: 0,
  width: 7.2,
  height: 3.5,
  youtubeId: "2z-l2h6qZCQ",
  title: "IITERNITI (이터니티) — ‘영에서 (from zero)’ Official MV",
  subtitle: "클릭하면 공식 뮤직비디오가 재생됩니다 · 3작품 분량 대형 미디어 전시 걸이",
} as const

const W = ROOM.width / 2 - 0.05 // 벽면에서 5cm 띄움
const D = ROOM.depth / 2 - 0.05
const P = ROOM.partitionThickness / 2 + 0.05
const PI = Math.PI
const R = PI / 2
const L = -PI / 2

// 관람 순서대로 번호를 붙임 (벽면 액자 42점 + 미니어처 쇼케이스 6점 = 총 48점)
export const FRAME_SPOTS: FrameSpot[] = [
  // 1전시실 · 입구 홀 (z 14~30, 1~7번)
  { slot: 1, x: -W, y: 1.8, z: 26.2, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 2, x: -W, y: 1.8, z: 22.0, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 3, x: -W, y: 1.8, z: 17.8, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 4, x: -8.8, y: 1.8, z: 14 + P, rotY: 0, maxW: 2.3, maxH: 2.2 },
  { slot: 5, x: 0.8, y: 1.8, z: 14 + P, rotY: 0, maxW: 2.2, maxH: 2.2 },
  { slot: 6, x: W, y: 1.8, z: 24.5, rotY: L, maxW: 2.4, maxH: 2.5 },
  { slot: 7, x: W, y: 1.8, z: 19.0, rotY: L, maxW: 2.4, maxH: 2.5 },

  // 2전시실 · IITERNITI 미디어 홀 (z -8~14, 8~21번: 이터니티 멤버 사진 전용 14자리 + 대형 MV 스크린)
  { slot: 8, x: W, y: 1.8, z: 11.0, rotY: L, maxW: 2.3, maxH: 2.5 },
  { slot: 9, x: W, y: 1.8, z: 7.0, rotY: L, maxW: 2.3, maxH: 2.5 },
  { slot: 10, x: W, y: 1.8, z: 3.0, rotY: L, maxW: 2.3, maxH: 2.5 },
  { slot: 11, x: W, y: 1.8, z: -1.0, rotY: L, maxW: 2.3, maxH: 2.5 },
  { slot: 12, x: W, y: 1.8, z: -5.0, rotY: L, maxW: 2.3, maxH: 2.5 },
  { slot: 13, x: 9.3, y: 1.8, z: -8 + P, rotY: 0, maxW: 2.2, maxH: 2.2 },
  { slot: 14, x: -1.3, y: 1.8, z: -8 + P, rotY: 0, maxW: 2.2, maxH: 2.2 },
  { slot: 15, x: 0.6, y: 1.8, z: 14 - P, rotY: PI, maxW: 2.3, maxH: 2.2 },
  { slot: 16, x: -3.8, y: 1.8, z: 14 - P, rotY: PI, maxW: 2.3, maxH: 2.2 },
  { slot: 17, x: -8.2, y: 1.8, z: 14 - P, rotY: PI, maxW: 2.3, maxH: 2.2 },
  { slot: 18, x: -W, y: 1.8, z: 10.0, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 19, x: -W, y: 1.8, z: 6.0, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 20, x: -W, y: 1.8, z: 2.0, rotY: R, maxW: 2.3, maxH: 2.5 },
  { slot: 21, x: -W, y: 1.8, z: -2.0, rotY: R, maxW: 2.3, maxH: 2.5 },

  // 3전시실 · 메인 홀 (z -30~-8, 22~42번: 이인수 명장님 작품 및 대형 전시 구역 21자리)
  { slot: 22, x: -W, y: 1.8, z: -11.0, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 23, x: -W, y: 1.8, z: -14.4, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 24, x: -W, y: 1.8, z: -17.8, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 25, x: -W, y: 1.8, z: -21.2, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 26, x: -W, y: 1.8, z: -24.6, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 27, x: -W, y: 1.8, z: -28.0, rotY: R, maxW: 2.2, maxH: 2.4 },
  { slot: 28, x: -8.4, y: 1.8, z: -D, rotY: 0, maxW: 2.2, maxH: 2.4 },
  { slot: 29, x: -4.6, y: 1.8, z: -D, rotY: 0, maxW: 2.2, maxH: 2.4 },
  { slot: 30, x: 0, y: 2.1, z: -D, rotY: 0, maxW: 4.2, maxH: 3.0, featured: true },
  { slot: 31, x: 4.6, y: 1.8, z: -D, rotY: 0, maxW: 2.2, maxH: 2.4 },
  { slot: 32, x: 8.4, y: 1.8, z: -D, rotY: 0, maxW: 2.2, maxH: 2.4 },
  { slot: 33, x: W, y: 1.8, z: -28.0, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 34, x: W, y: 1.8, z: -24.6, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 35, x: W, y: 1.8, z: -21.2, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 36, x: W, y: 1.8, z: -17.8, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 37, x: W, y: 1.8, z: -14.4, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 38, x: W, y: 1.8, z: -11.0, rotY: L, maxW: 2.2, maxH: 2.4 },
  { slot: 39, x: 9.0, y: 1.8, z: -8 - P, rotY: PI, maxW: 2.2, maxH: 2.2 },
  { slot: 40, x: 5.6, y: 1.8, z: -8 - P, rotY: PI, maxW: 2.2, maxH: 2.2 },
  { slot: 41, x: 2.2, y: 1.8, z: -8 - P, rotY: PI, maxW: 2.2, maxH: 2.2 },
  { slot: 42, x: -1.2, y: 1.8, z: -8 - P, rotY: PI, maxW: 2.2, maxH: 2.2 },

  // 미니어처 유리 진열장 A (입구 좌측, 43~45번)
  ...DISPLAY_CASES[0].slots.map((slot, i) => ({
    slot,
    x: DISPLAY_CASES[0].x - DISPLAY_CASES[0].slotOffsets[i],
    y: DISPLAY_CASES[0].baseHeight + 0.23,
    z: DISPLAY_CASES[0].z,
    rotY: DISPLAY_CASES[0].rotY,
    maxW: 0.36,
    maxH: 0.38,
    kind: "showcase" as const,
    caseId: "A" as const,
  })),
  // 미니어처 유리 진열장 B (입구 우측, 46~48번)
  ...DISPLAY_CASES[1].slots.map((slot, i) => ({
    slot,
    x: DISPLAY_CASES[1].x - DISPLAY_CASES[1].slotOffsets[i],
    y: DISPLAY_CASES[1].baseHeight + 0.23,
    z: DISPLAY_CASES[1].z,
    rotY: DISPLAY_CASES[1].rotY,
    maxW: 0.36,
    maxH: 0.38,
    kind: "showcase" as const,
    caseId: "B" as const,
  })),
]
export const AI_GALLERY_SLOTS = FRAME_SPOTS.map((f) => f.slot)

// 액자·진열장을 정면에서 보는 자리와 시선 (시선 yaw: 0 이면 안쪽(-z)을 봄)
export function viewpointFor(spot: FrameSpot) {
  const nx = Math.sin(spot.rotY)
  const nz = Math.cos(spot.rotY)
  const dist = spot.kind === "showcase" ? 1.55 : Math.max(3.2, spot.maxH * 1.65, spot.maxW * 1.35)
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
  { id: 0, label: "입구", x: 0, z: 28.0 },
  { id: 1, label: "1전시실", x: 0, z: 20.5 },
  { id: 2, label: "오른쪽 통로", x: 7.0, z: 16.5 },
  { id: 3, label: "2전시실 입구", x: 7.0, z: 9.5 },
  { id: 4, label: "2전시실 · IITERNITI 홀", x: 0, z: 3.0 },
  { id: 5, label: "대형 MV 스크린 앞", x: 2.0, z: -2.5 },
  { id: 6, label: "왼쪽 통로", x: -7.0, z: -5.0 },
  { id: 7, label: "3전시실 입구", x: -7.0, z: -12.5 },
  { id: 8, label: "3전시실 중앙", x: 0, z: -17.5 },
  { id: 9, label: "메인 홀 · 바이올린 조소대", x: 0, z: -21.0 },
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
export interface ArtworkSale {
  priceDp: number
  soldOut: boolean
  maxPerOrder: number
}
export interface AiGalleryArtwork {
  slot: number
  title: string
  artist: string
  description: string
  imageUrl: string
  updatedAt: string
  sale?: ArtworkSale | null
}
export type AiGalleryArtworkInput = Omit<AiGalleryArtwork, "slot" | "updatedAt" | "sale">

// 화면에 거는 작품 (관리자가 올린 작품 또는 샘플)
export interface DisplayArtwork {
  slot: number
  displayNo?: number // 전체 순번 (1관: 1~20, 2관: 21~40, ..., 5관: 81~100)
  sourceSlot?: number // DB 원본 슬롯 번호 (구매 링크 연동)
  title: string
  artist: string
  description: string
  imageUrl: string | null // null 이면 샘플 (브라우저에서 그림)
  sample: boolean
  sale: ArtworkSale | null
}

export type GalleryHallNo = 1 | 2 | 3 | 4 | 5

export interface GalleryHallDef {
  hallNo: GalleryHallNo
  defaultName: string
  subtitle: string
  sourceSlots: number[]
  popup3d?: boolean
  upcoming?: boolean
}

// 1·2·3전시실 전체에 작품이 골고루 배치되도록 선정한 대표 3D 벽면 액자 자리 (30번 = 메인 홀 중앙 대표작)
const BALANCED_WALL_SLOTS = [1, 2, 4, 6, 8, 10, 13, 18, 24, 29, 30, 31, 35] as const

export const GALLERY_HALLS: readonly GalleryHallDef[] = [
  {
    hallNo: 1,
    defaultName: "덕지 팝업",
    subtitle: "걸어서 구경하는 덕지와 덕순의 3D 팝업스토어",
    sourceSlots: [],
    popup3d: true,
  },
  {
    hallNo: 2,
    defaultName: "이지선 교수전",
    subtitle: "Quietly, Steadily 외 10점",
    sourceSlots: [1, 2, 3, 4, 5, 6, 7, 32, 33, 34],
  },
  {
    hallNo: 3,
    defaultName: "IITERNITI 특별전",
    subtitle: "펄스나인 · 이터니티 멤버 11점 + 대형 MV",
    sourceSlots: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
  },
  {
    hallNo: 4,
    defaultName: "이인수 명장전",
    subtitle: "이인수 명장 대표작 10점",
    sourceSlots: [22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
  },
  {
    hallNo: 5,
    defaultName: "메탈브릭전",
    subtitle: "메탈브릭 · 슈퍼태권브이 & 마블 7점",
    sourceSlots: [35, 43, 44, 45, 46, 47, 48],
  },
] as const

export const HALL_SIZE = 20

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
  if (isIiternitiZoneSlot(slot)) {
    const idx = slot - 7
    return {
      slot,
      title: `IITERNITI 멤버 전시 자리 #${idx}`,
      artist: "IITERNITI · 빈 전시 자리",
      description: "이터니티(IITERNITI) 멤버 사진이 전시될 2전시실 중앙 미디어 홀 전용 빈 액자입니다. 관리자 센터에서 바로 등록할 수 있습니다.",
      imageUrl: null,
      sample: true,
      sale: null,
    }
  }
  if (isShowcaseSlot(slot)) {
    const isA = slot <= 45
    const idx = isA ? slot - 42 : slot - 45
    return {
      slot,
      title: `쇼케이스 ${isA ? "A" : "B"} · ${["①", "②", "③"][idx - 1] ?? idx}`,
      artist: "DUCKJI Showcase · 샘플",
      description: `7~15cm 소형 작품을 2D로 진열하는 입구 ${isA ? "좌측" : "우측"} 유리 진열장 ${idx}번 자리`,
      imageUrl: null,
      sample: true,
      sale: null,
    }
  }
  const info = SAMPLE_INFO[(slot - 1) % SAMPLE_INFO.length]
  return {
    slot,
    title: info.title,
    artist: "DUCKJI AI Lab · 샘플 작품",
    description: info.desc,
    imageUrl: null,
    sample: true,
    sale: null,
  }
}

export function buildDisplayArtworks(registered: AiGalleryArtwork[] | null): DisplayArtwork[] {
  return FRAME_SPOTS.map((spot) => {
    const a = registered?.find((r) => r.slot === spot.slot)
    return a
      ? { slot: a.slot, displayNo: a.slot, sourceSlot: a.slot, title: a.title, artist: a.artist, description: a.description, imageUrl: a.imageUrl || null, sample: false, sale: a.sale ?? null }
      : { ...sampleArtwork(spot.slot), displayNo: spot.slot, sourceSlot: spot.slot }
  })
}

function pickBalancedSlots(count: number): number[] {
  if (count <= 0) return []
  if (count >= BALANCED_WALL_SLOTS.length) return [...BALANCED_WALL_SLOTS].slice(0, count)
  // 1·2·3전시실(메인홀 대표작 30번 포함)에 균등 분배
  const out: number[] = []
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i * (BALANCED_WALL_SLOTS.length - 1)) / Math.max(1, count - 1))
    let candidate = BALANCED_WALL_SLOTS[idx]
    while (out.includes(candidate)) {
      const next = BALANCED_WALL_SLOTS.find((s) => !out.includes(s))
      if (!next) break
      candidate = next
    }
    out.push(candidate)
  }
  return out.sort((a, b) => a - b)
}

// 작가·테마별 1관~5관 작품 구성 (1·2·3전시실에 골고루 배치)
export function buildHallArtworks(registered: AiGalleryArtwork[] | null, hallNo: number): DisplayArtwork[] {
  const def = GALLERY_HALLS.find((h) => h.hallNo === hallNo) ?? GALLERY_HALLS[0]
  if (def.upcoming || def.sourceSlots.length === 0) {
    const previewSlots = pickBalancedSlots(6)
    return previewSlots.map((physicalSlot, idx) => ({
      slot: physicalSlot,
      displayNo: idx + 1,
      sourceSlot: 81 + idx,
      title: `신규 기획전 준비 중 #${idx + 1}`,
      artist: "DUCKJI GALLERY · 5관",
      description: "새로운 작가·브랜드 특별전이 곧 열릴 예정입니다.",
      imageUrl: null,
      sample: true,
      sale: null,
    }))
  }

  const physicalSlots = pickBalancedSlots(def.sourceSlots.length)
  return def.sourceSlots.map((srcSlot, idx) => {
    const physicalSlot = physicalSlots[idx] ?? idx + 1
    const a = registered?.find((r) => r.slot === srcSlot)
    if (a) {
      return {
        slot: physicalSlot,
        displayNo: idx + 1,
        sourceSlot: srcSlot,
        title: a.title,
        artist: a.artist,
        description: a.description,
        imageUrl: a.imageUrl || null,
        sample: false,
        sale: a.sale ?? null,
      }
    }
    return {
      ...sampleArtwork(srcSlot),
      slot: physicalSlot,
      displayNo: idx + 1,
      sourceSlot: srcSlot,
    }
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

// 예전에 DB 에 넣었던 작품 사진은 API 주소(/api/exhibition/artworks/<자리>/image)로 옴 → API 서버 주소를 붙임
const resolveArtworkList = (list: AiGalleryArtwork[]): AiGalleryArtwork[] =>
  list.map((item) => (item.imageUrl.startsWith("/api/") ? { ...item, imageUrl: `${API_BASE_URL}${item.imageUrl}` } : item))

export const fetchAiGalleryArtworks = () =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/exhibition/artworks").then((d) => resolveArtworkList(d.artworks))
export const fetchAdminAiGalleryArtworks = () =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/exhibition/admin/artworks").then((d) => resolveArtworkList(d.artworks))
export const saveAiGalleryArtwork = (slot: number, input: AiGalleryArtworkInput) =>
  request<{ artwork: AiGalleryArtwork }>(`/api/exhibition/admin/artworks/${slot}`, { method: "PUT", json: input }).then((d) => d.artwork)
export const deleteAiGalleryArtwork = (slot: number) => request(`/api/exhibition/admin/artworks/${slot}`, { method: "DELETE" })
export const swapAiGallerySlots = (fromSlot: number, toSlot: number) =>
  request<{ artworks: AiGalleryArtwork[] }>("/api/exhibition/admin/artworks/swap", {
    method: "POST",
    json: { fromSlot, toSlot },
  }).then((d) => resolveArtworkList(d.artworks))

// ---------------- 작품 구매 (DP 결제, 실물 배송) ----------------
export type GalleryOrderStatus = "paid" | "shipped" | "delivered" | "canceled"
export const GALLERY_ORDER_STATUS_LABEL: Record<GalleryOrderStatus, string> = { paid: "결제 완료", shipped: "발송", delivered: "배송 완료", canceled: "취소·환불" }
export interface GalleryRecipient {
  name: string
  phone: string
  postcode: string
  address: string
  addressDetail: string
}
export interface GalleryOrder {
  id: number
  orderNo: string
  status: GalleryOrderStatus
  slot: number
  title: string
  artist: string
  imageUrl: string
  priceDp: number
  quantity: number
  totalDp: number
  recipient: GalleryRecipient
  requestNote: string
  trackingNo: string
  createdAt: string
  shippedAt: string | null
  canceledAt: string | null
}
export const artworkBuyHref = (slot: number) => `/community/exhibition/buy/?slot=${slot}`
export const newOrderKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "") : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`

export const placeGalleryOrder = (input: { slot: number; quantity: number; requestKey: string; recipient: GalleryRecipient; requestNote: string }) =>
  request<{ order: GalleryOrder; dpBalance: number | null }>("/api/exhibition/orders", { method: "POST", json: input })
export const fetchMyGalleryOrders = () => request<{ orders: GalleryOrder[] }>("/api/exhibition/orders").then((d) => d.orders)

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

// 등록 작품 원본 목록 (1관~5관 전환 시 재요청 없이 20개씩 순번대로 슬라이스)
export function useAiGalleryRawArtworks() {
  const [raw, setRaw] = useState<AiGalleryArtwork[] | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    fetchAiGalleryArtworks()
      .then((list) => alive && setRaw(list))
      .catch(() => alive && setRaw(null))
    return () => {
      alive = false
    }
  }, [])
  return raw
}
