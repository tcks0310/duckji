"use client"

// 덕지 갤러리 화면: 300평 3D 전시장 + 대형 미디어 월(MV) + BGM + 조작 버튼 + 평면도 + 작품 목록 + AINOV KOREA 파트너 소개
// 아무것도 누르지 않고 잠시 두면 자동 관람이 시작되어 작품을 차례로 계속 보여 줌

import * as React from "react"
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Canvas } from "@react-three/fiber"
import {
  Award,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  DoorOpen,
  Expand,
  ExternalLink,
  Film,
  Footprints,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import {
  FRAME_SPOTS,
  GALLERY_HALLS,
  LARGE_MEDIA_WALL,
  PARTITIONS,
  ROOM,
  ROOM_AREA_M2,
  ROOM_AREA_PYEONG,
  STATIONS,
  artworkBuyHref,
  buildHallArtworks,
  ZONE_NAMES,
  routeBetween,
  useAiGalleryRawArtworks,
  zoneOf,
  type DisplayArtwork,
  type GalleryHallNo,
} from "@/lib/ai-gallery"
import { useIsAdmin } from "@/lib/admin-access"
import { GalleryScene, type GalleryController, type GalleryPose, type GalleryState } from "./gallery-scene"
import { drawSampleArt } from "./sample-art"

const AUTO_START_IDLE_MS = 12000 // 입장 후 아무 조작이 없으면 자동 관람 시작
const AUTO_DWELL_MS = 6500 // 작품 한 점을 보여 주는 시간

const HALL_NUMBERS: readonly GalleryHallNo[] = [1, 2, 3, 4, 5]
type HallNo = GalleryHallNo
const HALL_NAMES_STORAGE_KEY = "duckji_3d_gallery_halls_v3"
const DEFAULT_HALL_NAMES: Record<HallNo, string> = {
  1: GALLERY_HALLS[0].defaultName,
  2: GALLERY_HALLS[1].defaultName,
  3: GALLERY_HALLS[2].defaultName,
  4: GALLERY_HALLS[3].defaultName,
  5: GALLERY_HALLS[4].defaultName,
}

function loadHallNames(): Record<HallNo, string> {
  if (typeof window === "undefined") return { ...DEFAULT_HALL_NAMES }
  try {
    const raw = localStorage.getItem(HALL_NAMES_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_HALL_NAMES }
    const parsed = JSON.parse(raw) as Record<string, string>
    const out = { ...DEFAULT_HALL_NAMES }
    for (const n of HALL_NUMBERS) {
      const v = typeof parsed[String(n)] === "string" ? parsed[String(n)].trim().slice(0, 24) : ""
      if (v) out[n] = v
    }
    return out
  } catch {
    return { ...DEFAULT_HALL_NAMES }
  }
}

function artSrc(art: DisplayArtwork) {
  return art.imageUrl ?? drawSampleArt(art.displayNo ?? art.slot).toDataURL("image/jpeg", 0.9)
}

// ---------------- 평면도 (로드맵) ----------------
interface MiniMapHandle {
  setPose: (p: GalleryPose) => void
}

const MiniMap = React.forwardRef<MiniMapHandle, { current: number | null; focus: number | null; artworks: DisplayArtwork[]; onStation: (id: number) => void; onSlot: (slot: number) => void }>(
  function MiniMap({ current, focus, artworks, onStation, onSlot }, ref) {
    const [pose, setPose] = useState<GalleryPose>({ x: STATIONS[0].x, z: STATIONS[0].z, yaw: 0 })
    useImperativeHandle(ref, () => ({ setPose }), [])
    const S = 4.2 // px per m (400평 22m x 60m 스케일)
    const hw = ROOM.width / 2
    const hd = ROOM.depth / 2
    const px = (x: number) => (x + hw) * S
    const pz = (z: number) => (z + hd) * S
    const route = useMemo(() => {
      const pts: string[] = []
      for (let i = 0; i < STATIONS.length - 1; i++) {
        const path = routeBetween(STATIONS[i], STATIONS[i + 1])
        path.forEach((p, k) => (i === 0 || k > 0) && pts.push(`${px(p.x)},${pz(p.z)}`))
      }
      return pts.join(" ")
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    // 시선 방향 (yaw 0 = 위쪽 = 안쪽)
    const dirX = -Math.sin(pose.yaw)
    const dirZ = -Math.cos(pose.yaw)
    const cone = (spread: number) => {
      const a = Math.atan2(dirZ, dirX)
      return `${px(pose.x) + Math.cos(a + spread) * 26},${pz(pose.z) + Math.sin(a + spread) * 26}`
    }
    return (
      <svg
        viewBox={`-6 -6 ${ROOM.width * S + 12} ${ROOM.depth * S + 12}`}
        className="w-[64px] sm:w-[84px] lg:w-[104px] h-auto drop-shadow-sm"
        role="img"
        aria-label="전시장 평면도"
      >
        <rect x={0} y={0} width={ROOM.width * S} height={ROOM.depth * S} rx={3} fill="rgba(255,255,255,0.92)" stroke="#1f1f22" strokeWidth={3} />
        {PARTITIONS.map((p) => (
          <rect key={p.id} x={px(p.x1)} y={pz(p.z) - 1.8} width={(p.x2 - p.x1) * S} height={3.6} fill="#1f1f22" />
        ))}
        {/* 대형 미디어 월 표시 */}
        <rect
          x={px(LARGE_MEDIA_WALL.x - LARGE_MEDIA_WALL.width / 2)}
          y={pz(LARGE_MEDIA_WALL.z) - 2}
          width={LARGE_MEDIA_WALL.width * S}
          height={4}
          rx={1.5}
          fill="#6366f1"
        >
          <title>{LARGE_MEDIA_WALL.title}</title>
        </rect>
        <polyline points={route} fill="none" stroke="#f0a020" strokeWidth={2.2} strokeDasharray="5 5" />
        {artworks.map((art) => {
          const f = FRAME_SPOTS.find((s) => s.slot === art.slot)
          if (!f) return null
          return (
            <circle
              key={f.slot}
              cx={px(f.x)}
              cy={pz(f.z)}
              r={focus === f.slot ? 5 : 3}
              fill={focus === f.slot ? "#f0a020" : "#6b6b70"}
              className="cursor-pointer"
              onClick={() => onSlot(f.slot)}
            >
              <title>{`No. ${art.displayNo ?? art.slot} · ${art.title}`}</title>
            </circle>
          )
        })}
        {STATIONS.map((s) => (
          <circle
            key={s.id}
            cx={px(s.x)}
            cy={pz(s.z)}
            r={6}
            fill={current === s.id ? "#f0a020" : "#ffffff"}
            stroke="#f0a020"
            strokeWidth={2.5}
            className="cursor-pointer"
            onClick={() => onStation(s.id)}
          >
            <title>{s.label}</title>
          </circle>
        ))}
        <polygon points={`${px(pose.x)},${pz(pose.z)} ${cone(-0.5)} ${cone(0.5)}`} fill="rgba(59,130,246,0.28)" />
        <circle cx={px(pose.x)} cy={pz(pose.z)} r={6} fill="#2563eb" stroke="#fff" strokeWidth={2.5} />
        <text x={ROOM.width * S / 2} y={ROOM.depth * S - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill="#6b6b70">
          입구
        </text>
      </svg>
    )
  }
)

// ---------------- 크게 보기 ----------------
function Lightbox({ art, onClose }: { art: DisplayArtwork; onClose: () => void }) {
  const src = useMemo(() => artSrc(art), [art])
  return (
    <div className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={art.title}>
      <button type="button" onClick={onClose} className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="닫기">
        <X className="w-5 h-5" />
      </button>
      <figure className="max-w-5xl w-full flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt={art.title} className="max-h-[76vh] w-auto max-w-full object-contain shadow-2xl bg-white p-3 sm:p-5" />
        <figcaption className="text-center">
          <div className="text-white text-lg font-extrabold">{art.title}</div>
          <div className="text-zinc-400 text-sm">{art.artist}</div>
          {art.description && <p className="mt-2 text-zinc-300 text-sm max-w-2xl break-keep">{art.description}</p>}
          {art.sale && (
            <div className="mt-3 flex justify-center">
              {art.sale.soldOut ? (
                <span className="text-sm font-bold text-zinc-400">{art.sale.priceDp.toLocaleString()} DP · 품절</span>
              ) : (
                <Link href={artworkBuyHref(art.slot)} className="inline-flex items-center h-10 px-5 rounded-lg bg-white text-zinc-900 text-sm font-bold hover:bg-zinc-200">
                  {art.sale.priceDp.toLocaleString()} DP 구매하기
                </Link>
              )}
            </div>
          )}
        </figcaption>
      </figure>
    </div>
  )
}

// ---------------- 대형 미디어 월 MV 플레이어 모달 ----------------
function VideoModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={LARGE_MEDIA_WALL.title}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
        aria-label="영상 닫기"
      >
        <X className="w-5 h-5" />
      </button>
      <div
        className="w-full max-w-5xl rounded-2xl overflow-hidden border border-zinc-700/80 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-300 shrink-0">
              <Film className="w-3 h-3" /> LARGE MEDIA WALL
            </span>
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">{LARGE_MEDIA_WALL.title}</h3>
          </div>
          <a
            href={`https://www.youtube.com/watch?v=${LARGE_MEDIA_WALL.youtubeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-amber-300 shrink-0"
          >
            YouTube에서 보기 <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="relative w-full aspect-video bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${LARGE_MEDIA_WALL.youtubeId}?autoplay=1&rel=0`}
            title={LARGE_MEDIA_WALL.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 w-full h-full border-0"
          />
        </div>
        <div className="px-4 py-2.5 bg-zinc-950 text-xs text-zinc-400 flex items-center justify-between gap-2">
          <span>덕지 갤러리 300평 중앙 대형 미디어 월 특별 상영작</span>
          <span className="text-zinc-500">ESC 또는 바깥 클릭으로 닫기</span>
        </div>
      </div>
    </div>
  )
}

// ---------------- 메인 ----------------
export default function GalleryExperience() {
  const isAdmin = useIsAdmin()
  const rawArtworks = useAiGalleryRawArtworks()
  const controllerRef = useRef<GalleryController | null>(null)
  const miniRef = useRef<MiniMapHandle>(null)
  const poseRef = useRef<GalleryPose>({ x: STATIONS[0].x, z: STATIONS[0].z, yaw: 0 })
  const stageRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<GalleryState>({ station: 0, focus: null, moving: false })
  const [auto, setAuto] = useState(false)
  const [touched, setTouched] = useState(false)
  const [lightbox, setLightbox] = useState<DisplayArtwork | null>(null)
  const [mvOpen, setMvOpen] = useState(false)
  const [bgmOn, setBgmOn] = useState(false)
  const bgmMutedByUserRef = useRef(false)
  const [fullscreen, setFullscreen] = useState(false)
  const lastInput = useRef(Date.now())

  // 갤러리 1관 ~ 5관 선택 및 관별 이름 설정
  const [activeHall, setActiveHall] = useState<HallNo>(1)
  const [hallNames, setHallNames] = useState<Record<HallNo, string>>(() => ({ ...DEFAULT_HALL_NAMES }))
  const [editingHall, setEditingHall] = useState(false)
  const [hallNameInput, setHallNameInput] = useState("")

  useEffect(() => {
    setHallNames(loadHallNames())
    const param = Number(new URLSearchParams(window.location.search).get("hall"))
    if (param >= 1 && param <= 5) setActiveHall(param as HallNo)
  }, [])

  const selectHall = useCallback((hallNo: HallNo) => {
    setActiveHall(hallNo)
    setEditingHall(false)
    setLightbox(null)
    setAuto(false)
    setState({ station: 0, focus: null, moving: false })
    controllerRef.current?.goToStation(0)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set("hall", String(hallNo))
      window.history.replaceState({}, "", url.toString())
    } catch {}
  }, [])

  const openRenameHall = useCallback(() => {
    setHallNameInput(hallNames[activeHall])
    setEditingHall(true)
  }, [activeHall, hallNames])

  const saveHallName = useCallback((e?: React.FormEvent) => {
    e?.preventDefault()
    const cleaned = hallNameInput.trim().slice(0, 24) || DEFAULT_HALL_NAMES[activeHall]
    setHallNames((prev) => {
      const next = { ...prev, [activeHall]: cleaned }
      try {
        localStorage.setItem(HALL_NAMES_STORAGE_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
    setEditingHall(false)
  }, [activeHall, hallNameInput])

  const resetHallName = useCallback(() => {
    const def = DEFAULT_HALL_NAMES[activeHall]
    setHallNameInput(def)
    setHallNames((prev) => {
      const next = { ...prev, [activeHall]: def }
      try {
        localStorage.setItem(HALL_NAMES_STORAGE_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
    setEditingHall(false)
  }, [activeHall])

  const [zone, setZone] = useState(zoneOf(STATIONS[0].z))
  const onPose = useCallback((p: GalleryPose) => {
    poseRef.current = p
    miniRef.current?.setPose(p)
    setZone(zoneOf(p.z)) // 같은 값이면 다시 그리지 않음
  }, [])

  // 사람이 직접 조작하면 자동 관람을 멈춤
  const userInput = useCallback(() => {
    lastInput.current = Date.now()
    setTouched(true)
    setAuto(false)
  }, [])

  const goStation = useCallback((id: number, byUser = true) => {
    if (byUser) userInput()
    controllerRef.current?.goToStation(id)
  }, [userInput])
  const focusSlot = useCallback((slot: number, byUser = true) => {
    if (byUser) userInput()
    controllerRef.current?.focusSlot(slot)
  }, [userInput])

  // 현재 관의 실제 전시 작품 목록 (1·2·3전시실 균등 배치)
  const artworks = useMemo(
    () => (rawArtworks === undefined ? null : buildHallArtworks(rawArtworks, activeHall)),
    [rawArtworks, activeHall]
  )
  const activeHallDef = useMemo(
    () => GALLERY_HALLS.find((h) => h.hallNo === activeHall) ?? GALLERY_HALLS[0],
    [activeHall]
  )
  const isPopupHall = Boolean(activeHallDef.popup3d)

  const stepSlot = useCallback(
    (dir: 1 | -1) => {
      const list = artworks ?? []
      if (list.length === 0) return 1
      if (state.focus !== null) {
        const curIdx = list.findIndex((a) => a.slot === state.focus)
        if (curIdx >= 0) return list[(curIdx + dir + list.length) % list.length].slot
      }
      const zone = zoneOf(poseRef.current.z)
      const inZone = list.filter((a) => {
        const f = FRAME_SPOTS.find((s) => s.slot === a.slot)
        return f ? zoneOf(f.z + (f.rotY === 0 ? 0.5 : f.rotY === Math.PI ? -0.5 : 0)) === zone : false
      })
      const first = inZone[0]?.slot ?? list[0].slot
      if (dir === 1) return first
      const firstIdx = list.findIndex((a) => a.slot === first)
      return list[(firstIdx - 1 + list.length) % list.length].slot
    },
    [state.focus, artworks]
  )

  // 자동 관람: 도착한 뒤 잠시 보여 주고 다음 작품으로
  useEffect(() => {
    if (isPopupHall || !auto || state.moving || !artworks) return
    const t = setTimeout(() => focusSlot(stepSlot(1), false), state.focus === null ? 900 : AUTO_DWELL_MS)
    return () => clearTimeout(t)
  }, [isPopupHall, auto, state.moving, state.focus, artworks, focusSlot, stepSlot])

  // 전시장이 화면에 보이는 동안 가만히 있으면 자동 관람 시작 (보이기 시작한 때부터 셈)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (isPopupHall || auto || touched || !artworks || !inView) return
    lastInput.current = Date.now()
    const t = setInterval(() => {
      if (Date.now() - lastInput.current > AUTO_START_IDLE_MS) setAuto(true)
    }, 1000)
    return () => clearInterval(t)
  }, [isPopupHall, auto, touched, artworks, inView])

  // 키보드: ← → 작품, ↑ ↓ 동선, 스페이스 자동 관람
  useEffect(() => {
    if (isPopupHall) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      if (mvOpen) {
        if (e.key === "Escape") setMvOpen(false)
        return
      }
      if (lightbox) {
        if (e.key === "Escape") setLightbox(null)
        return
      }
      const stage = stageRef.current
      if (!stage) return
      const rect = stage.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight) return
      const cur = state.station ?? 0
      if (e.key === "ArrowRight") focusSlot(stepSlot(1))
      else if (e.key === "ArrowLeft") focusSlot(stepSlot(-1))
      else if (e.key === "ArrowUp") goStation(Math.min(STATIONS.length - 1, cur + 1))
      else if (e.key === "ArrowDown") goStation(Math.max(0, cur - 1))
      else if (e.key === " ") setAuto((a) => !a)
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isPopupHall, lightbox, mvOpen, state.station, focusSlot, goStation, stepSlot])

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === stageRef.current)
    document.addEventListener("fullscreenchange", onFs)
    return () => document.removeEventListener("fullscreenchange", onFs)
  }, [])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else stageRef.current?.requestFullscreen?.().catch(() => {})
  }

  const focused = state.focus !== null ? artworks?.find((a) => a.slot === state.focus) ?? null : null
  const zoneName = ZONE_NAMES[zone]
  const nextStation = state.station !== null && state.station < STATIONS.length - 1 ? state.station + 1 : null

  const toggleBgm = useCallback(() => {
    setBgmOn((prev) => {
      const next = !prev
      bgmMutedByUserRef.current = !next
      return next
    })
  }, [])

  const openMv = useCallback(() => {
    userInput()
    setMvOpen(true)
  }, [userInput])

  const activeHallName = hallNames[activeHall]
  const activeHallBadge = activeHallName === `${activeHall}관` ? `갤러리 ${activeHall}관` : `${activeHall}관 · ${activeHallName}`

  return (
    <div className="space-y-6">
      {/* 상위 갤러리 1관 ~ 5관 선택 바 + 관 이름 설정 */}
      <section aria-label="갤러리 관 선택" className="rounded-2xl border border-zinc-800 bg-zinc-950/85 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="전시관 목록">
            {HALL_NUMBERS.map((n) => {
              const selected = activeHall === n
              const def = GALLERY_HALLS.find((h) => h.hallNo === n)
              const label = `${n}관 · ${hallNames[n]}`
              const cnt = def?.sourceSlots.length ?? 0
              return (
                <button
                  key={n}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectHall(n)}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                    selected
                      ? "bg-white text-black shadow-sm"
                      : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-zinc-600 hover:text-white"
                  }`}
                >
                  {label}{" "}
                  <span className={`text-[11px] font-semibold ${selected ? "text-zinc-600" : "text-zinc-500"}`}>
                    {def?.popup3d ? "(3D 팝업)" : cnt > 0 ? `(${cnt}점)` : "(준비 중)"}
                  </span>
                </button>
              )
            })}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={openRenameHall}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-200 transition-colors shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
              {activeHall}관 이름 변경 (관리자)
            </button>
          )}
        </div>

        {isAdmin && editingHall && (
          <form onSubmit={saveHallName} className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
            <label htmlFor="gallery-hall-name-input" className="text-xs font-bold text-zinc-300 shrink-0">
              갤러리 {activeHall}관 이름
            </label>
            <input
              id="gallery-hall-name-input"
              type="text"
              value={hallNameInput}
              onChange={(e) => setHallNameInput(e.target.value)}
              maxLength={24}
              placeholder="예: 메인 특별전, 원화관, 피규어관"
              autoFocus
              className="flex-1 min-w-[180px] h-9 rounded-lg bg-zinc-900 border border-zinc-700 px-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 h-9 px-3.5 rounded-lg bg-white text-black text-xs font-extrabold hover:bg-zinc-200"
            >
              <Check className="w-3.5 h-3.5" />
              저장
            </button>
            <button
              type="button"
              onClick={resetHallName}
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold"
              title="기본 이름으로 되돌리기"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              기본값
            </button>
            <button
              type="button"
              onClick={() => setEditingHall(false)}
              className="h-9 px-2.5 rounded-lg text-zinc-400 hover:text-white text-xs font-semibold"
            >
              취소
            </button>
            <p className="w-full text-[11px] text-zinc-500">
              ※ 현재 브라우저에 바로 반영됩니다. 전체 사용자 공유용 서버 저장 기능은 준비 중입니다.
            </p>
          </form>
        )}
      </section>

      {/* 덕지 갤러리 배경음악 (IITERNITI - 영에서) — MV 모달 열릴 때는 자동 일시정지 */}
      {bgmOn && !mvOpen && (
        <iframe
          src={`https://www.youtube.com/embed/${LARGE_MEDIA_WALL.youtubeId}?autoplay=1&loop=1&playlist=${LARGE_MEDIA_WALL.youtubeId}&controls=0&modestbranding=1`}
          title="덕지 갤러리 BGM - IITERNITI 영에서 (from zero)"
          allow="autoplay; encrypted-media"
          className="fixed w-px h-px opacity-0 pointer-events-none -left-[9999px] -top-[9999px]"
          aria-hidden="true"
          tabIndex={-1}
        />
      )}

      <div
        ref={stageRef}
        className={`relative w-full overflow-hidden ${isPopupHall ? "bg-[#7d0c12]" : "bg-[#f2f2f0]"} select-none ${fullscreen ? "h-screen" : "h-[72vh] min-h-[480px] max-h-[860px] rounded-2xl border border-zinc-800"}`}
        onPointerDown={(e) => {
          if (isPopupHall) return
          // 첫 터치/클릭 시 사용자가 끄지 않았다면 배경음악(영에서) 자동 시작
          if (!bgmOn && !bgmMutedByUserRef.current && !mvOpen) {
            setBgmOn(true)
          }
          // 3D 화면을 직접 끌거나 누르면 자동 관람을 멈춤 (아래 버튼들은 각자 처리)
          if (e.target instanceof HTMLCanvasElement) userInput()
          else {
            lastInput.current = Date.now()
            setTouched(true)
          }
        }}
      >
        {isPopupHall ? (
          <>
            <iframe
              src="/duckji-popup/index.html"
              title="덕지 팝업 3D 스토어"
              className="w-full h-full border-0 block bg-[#7d0c12]"
              allow="fullscreen"
            />
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-2 rounded-lg bg-white/90 text-zinc-800 shadow hover:bg-white"
                aria-label={fullscreen ? "전체 화면 끝내기" : "전체 화면"}
              >
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </>
        ) : (
          <>
        {artworks ? (
          <Canvas
            key={`hall-${activeHall}`}
            dpr={[1, 1.75]}
            gl={{ antialias: true, powerPreference: "high-performance" }}
            camera={{ fov: 62, near: 0.05, far: 130, position: [STATIONS[0].x, ROOM.eye, STATIONS[0].z] }}
            onPointerMissed={() => {}}
            fallback={<div className="absolute inset-0 grid place-items-center text-sm text-zinc-600">이 브라우저는 3D(WebGL)를 지원하지 않아요. 아래 작품 목록에서 감상해 주세요.</div>}
          >
            <GalleryScene
              artworks={artworks}
              controllerRef={controllerRef}
              state={state}
              onState={(s) => {
                setState(s)
                if (s.moving) setLightbox(null)
              }}
              onPose={onPose}
              onPickSlot={(slot) => focusSlot(slot)}
              onPickStation={(id) => goStation(id)}
              onPlayVideo={openMv}
              autoLook={!auto}
            />
          </Canvas>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-zinc-500">전시장 조명을 켜는 중...</div>
        )}

        {/* 왼쪽 위: 전시장 이름 */}
        <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col items-start gap-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900/85 text-white px-3 py-1 text-[11px] font-extrabold tracking-wide">
            DUCKJI GALLERY · {activeHallBadge}
            <span className="text-zinc-400 font-semibold">· {ROOM_AREA_M2.toLocaleString()}㎡ (약 {Math.round(ROOM_AREA_PYEONG)}평)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-block rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-bold text-zinc-700">{zoneName}</div>
            {bgmOn && !mvOpen && (
              <div className="inline-flex items-center gap-1 rounded-full bg-indigo-950/85 text-indigo-200 border border-indigo-400/30 px-2.5 py-0.5 text-[10px] font-bold">
                <Music className="w-3 h-3 text-indigo-300 animate-pulse" />
                BGM · IITERNITI - 영에서
              </div>
            )}
          </div>
        </div>

        {/* 오른쪽 위: 평면도 · 전체 화면 */}
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-white/90 text-zinc-800 shadow hover:bg-white"
            aria-label={fullscreen ? "전체 화면 끝내기" : "전체 화면"}
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <MiniMap ref={miniRef} current={state.station} focus={state.focus} artworks={artworks ?? []} onStation={(id) => goStation(id)} onSlot={(s) => focusSlot(s)} />
        </div>

        {/* 처음 안내 */}
        {!touched && !auto && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-24 sm:bottom-28 rounded-full bg-zinc-900/85 text-white text-xs sm:text-sm font-semibold px-4 py-2 shadow-lg animate-pulse whitespace-nowrap">
            바닥의 <span className="text-amber-300">주황색 화살표</span>를 누르면 안쪽으로 이동해요 · 드래그로 둘러보기
          </div>
        )}

        {/* 작품 설명 */}
        {focused && !state.moving && (
          <div className="absolute left-3 bottom-20 sm:left-4 sm:bottom-24 w-[min(300px,calc(100%-24px))] rounded-xl bg-white/95 shadow-xl border border-zinc-200 p-4 text-zinc-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-500">
                {activeHall}관 · No. {String(focused.displayNo ?? focused.slot).padStart(2, "0")} / {(artworks ?? []).length}
              </span>
              {focused.sample && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500">샘플</span>}
            </div>
            <h2 className="mt-1 text-base font-extrabold leading-snug">{focused.title}</h2>
            <p className="text-xs text-zinc-500">{focused.artist}</p>
            {focused.description && <p className="mt-2 text-xs text-zinc-700 leading-relaxed line-clamp-2 sm:line-clamp-3 break-keep">{focused.description}</p>}
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  userInput()
                  setLightbox(focused)
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-600"
              >
                <Expand className="w-3.5 h-3.5" /> 크게 보기
              </button>
              {focused.sale && <SaleAction art={focused} onClick={userInput} />}
            </div>
          </div>
        )}

        {/* 아래: 조작 버튼 */}
        <div className="absolute inset-x-0 bottom-3 sm:bottom-4 flex justify-center px-2">
          <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl bg-zinc-900/88 backdrop-blur px-1.5 py-1.5 shadow-xl">
            <CtrlButton label="입구로" onClick={() => goStation(0)}>
              <DoorOpen className="w-4 h-4" />
            </CtrlButton>
            <CtrlButton label="이전 작품" onClick={() => focusSlot(stepSlot(-1))}>
              <ChevronLeft className="w-4 h-4" />
            </CtrlButton>
            <button
              type="button"
              onClick={() => {
                lastInput.current = Date.now()
                setTouched(true)
                setAuto((a) => !a)
              }}
              className={`inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                auto ? "bg-amber-400 text-zinc-900" : "bg-white text-zinc-900 hover:bg-amber-100"
              }`}
            >
              {auto ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {auto ? "자동 관람 중" : "자동 관람"}
            </button>
            <CtrlButton label="다음 작품" onClick={() => focusSlot(stepSlot(1))}>
              <ChevronRight className="w-4 h-4" />
            </CtrlButton>
            <CtrlButton label={nextStation !== null ? `${STATIONS[nextStation].label}(으)로 이동` : "안쪽으로 이동"} onClick={() => goStation(nextStation ?? Math.min(STATIONS.length - 1, 1 + (state.station ?? 0)))} disabled={state.station === STATIONS.length - 1}>
              <Footprints className="w-4 h-4" />
            </CtrlButton>
            <div className="w-px h-5 bg-white/15 mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={openMv}
              title="대형 미디어 월 MV 재생 (IITERNITI - 영에서)"
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-bold bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/40 border border-indigo-400/35 transition-colors"
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">MV 재생</span>
            </button>
            <button
              type="button"
              onClick={toggleBgm}
              title={bgmOn ? "배경음악 끄기 (IITERNITI - 영에서)" : "배경음악 켜기 (IITERNITI - 영에서)"}
              aria-label={bgmOn ? "배경음악 끄기" : "배경음악 켜기"}
              className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-bold transition-colors ${
                bgmOn
                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/35"
                  : "text-zinc-200 hover:bg-white/10"
              }`}
            >
              {bgmOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden md:inline">{bgmOn ? "BGM ON" : "BGM"}</span>
            </button>
          </div>
        </div>
          </>
        )}
      </div>

      {lightbox && <Lightbox art={lightbox} onClose={() => setLightbox(null)} />}
      {mvOpen && <VideoModal onClose={() => setMvOpen(false)} />}

      {/* 작품 목록 */}
      {!isPopupHall && (
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white">
            {activeHallBadge} <span className="text-sm font-semibold text-zinc-400">· {activeHallDef.subtitle}</span>
          </h2>
          <p className="text-xs text-zinc-500">작품을 누르면 전시장 안 그 액자 앞으로 이동해요</p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-3">
          {(artworks ?? []).map((art) => (
            <ArtCard
              key={`${activeHall}:${art.displayNo ?? art.slot}:${art.imageUrl ?? "s"}`}
              art={art}
              active={state.focus === art.slot}
              onClick={() => {
                focusSlot(art.slot)
                stageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
              }}
            />
          ))}
        </div>
      </section>
      )}

      {/* 공식 파트너: 주식회사 아이노브코리아 (AINOV KOREA) & 보유 특허/핵심 기술 */}
      <section className="rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50 dark:bg-transparent dark:bg-gradient-to-br dark:from-zinc-950 dark:via-zinc-900/95 dark:to-indigo-950/40 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-black/10 dark:border-zinc-800/80 pb-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/35 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-700 dark:text-amber-300">
              <Award className="w-3.5 h-3.5" />
              OFFICIAL TECHNOLOGY PARTNER
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              덕지(DUCKJI) × <span className="text-amber-700 dark:text-amber-300">주식회사 아이노브코리아 (AINOV KOREA)</span>
            </h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 max-w-3xl leading-relaxed break-keep">
              덕지 갤러리는 AI(인공지능) · Innovation(혁신) · Vision(비전)을 결합한 아트테크 전문 기업{" "}
              <strong className="text-zinc-900 dark:text-white">아이노브코리아(AINOV KOREA)</strong>와의 공식 파트너십을 통해
              차세대 3D 가상 전시와 AI 도슨트 경험을 제공합니다.
            </p>
          </div>
          <a
            href="https://www.ainov.kr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-amber-300 px-4 py-2.5 text-sm font-extrabold transition-colors shrink-0 self-start md:self-center"
          >
            AINOV KOREA 공식 홈페이지
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-indigo-700 dark:text-indigo-300">
            <Sparkles className="w-4 h-4" />
            AINOV KOREA 보유 특허 및 핵심 아트테크 기술
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-amber-400/30 bg-zinc-50/80 dark:bg-zinc-900/80 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-amber-400/15 text-amber-700 dark:text-amber-300">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wider">핵심 특허 기술</span>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">AI 3D 가상 도슨트 (AI Docent)</h3>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-keep">
                인공지능 기반 3D 가상 도슨트가 전시 작품의 배경 서사, 작가 의도, 기법을 시공간 제약 없이
                지능형으로 해설하고 관람객과 인터랙티브하게 소통하는 특허 기반 전시 가이드 기술입니다.
              </p>
            </div>

            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">공간 구축 기술</span>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">3D 디지털 트윈 가상 전시장</h3>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-keep">
                오프라인 미술관·갤러리·팝업 공간을 웹 환경의 실감형 3D 디지털 트윈으로 정밀 구현하고,
                실시간 조명·동선·쇼케이스를 연동해 몰입도 높은 가상 관람 경험을 제공합니다.
              </p>
            </div>

            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-sky-700 dark:text-sky-300 uppercase tracking-wider">AI 비전 · VFX</span>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">AI 시각콘텐츠(VFX) &amp; 대형 미디어 연출</h3>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-keep">
                AI 비전과 VFX 파이프라인을 결합해 대형 미디어 월, 버추얼 아티스트 콘텐츠, 인터랙티브
                미디어 아트를 온·오프라인 전시 공간에 최적화하여 연출합니다.
              </p>
            </div>

            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">IP 비즈니스</span>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">문화예술 · 콘텐츠 IP 공간 기획 및 브랜딩</h3>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-keep">
                웹툰·애니메이션·현대미술·버추얼 아이돌 등 다양한 문화예술 IP를 전시·팝업·디지털
                아카이브로 확장하는 온·오프라인 통합 공간 브랜딩 솔루션을 운영합니다.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function CtrlButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-zinc-100 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}

function SaleAction({ art, onClick }: { art: DisplayArtwork; onClick?: () => void }) {
  if (!art.sale) return null
  const price = `${art.sale.priceDp.toLocaleString()} DP`
  if (art.sale.soldOut) return <span className="text-xs font-bold text-zinc-400">{price} · 품절</span>
  return (
    <Link href={artworkBuyHref(art.sourceSlot ?? art.slot)} onClick={onClick} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-zinc-900 text-white text-xs font-bold hover:bg-zinc-700">
      {price} 구매하기
    </Link>
  )
}

function ArtCard({ art, active, onClick }: { art: DisplayArtwork; active: boolean; onClick: () => void }) {
  const [src, setSrc] = useState<string | null>(art.imageUrl)
  const displayNo = art.displayNo ?? art.slot
  useEffect(() => {
    if (!art.imageUrl) setSrc(drawSampleArt(displayNo).toDataURL("image/jpeg", 0.7))
    else setSrc(art.imageUrl)
  }, [art.imageUrl, displayNo])
  return (
    <button type="button" onClick={onClick} className={`group text-left rounded-xl overflow-hidden border bg-white dark:bg-zinc-900/70 transition-all hover:-translate-y-0.5 ${active ? "border-amber-400" : "border-black/10 dark:border-zinc-800 hover:border-black/15 dark:hover:border-zinc-600"}`}>
      <div className="aspect-[4/5] bg-[#f2f2f0] p-2 flex items-center justify-center">
        {src && <img src={src} alt={art.title} loading="lazy" className="max-w-full max-h-full object-contain shadow-md" />}
      </div>
      <div className="p-2">
        <div className="text-[10px] font-bold text-zinc-500">No. {String(displayNo).padStart(2, "0")}</div>
        <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate group-hover:text-amber-700 dark:group-hover:text-amber-300">{art.title}</div>
        <div className="text-[10px] text-zinc-500 truncate">{art.artist}</div>
        {art.sale && (
          <div className={`mt-0.5 text-[10px] font-bold tabular-nums ${art.sale.soldOut ? "text-zinc-400" : "text-amber-700 dark:text-amber-300"}`}>
            {art.sale.priceDp.toLocaleString()} DP{art.sale.soldOut ? " · 품절" : ""}
          </div>
        )}
      </div>
    </button>
  )
}
