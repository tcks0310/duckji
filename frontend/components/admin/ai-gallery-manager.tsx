"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { ArrowLeftRight, ExternalLink, GripVertical, Pencil, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ImageUploadField } from "@/components/admin/image-upload-field"
import { uploadImageFile } from "@/lib/image-upload"
import {
  FRAME_SPOTS,
  ZONE_NAMES,
  deleteAiGalleryArtwork,
  fetchAdminAiGalleryArtworks,
  isIiternitiZoneSlot,
  isShowcaseSlot,
  sampleArtwork,
  saveAiGalleryArtwork,
  swapAiGallerySlots,
  viewpointFor,
  zoneOf,
  type AiGalleryArtwork,
  type AiGalleryArtworkInput,
} from "@/lib/ai-gallery"

// 큰 원본도 브라우저에서 긴 변 2048px WebP(안 되면 JPEG)로 줄여 업로드 버킷(img.duckji.com/exhibition/)에 올림
// 3D 전시장은 이미지 CloudFront 의 CORS 허용으로 그 주소를 WebGL 텍스처로 바로 씀
const MAX_ARTWORK_SIDE = 2048
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024

async function encodeGalleryArtworkImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("이미지 파일만 올릴 수 있습니다.")

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("이미지를 읽지 못했습니다."))
      el.src = objectUrl
    })

    const w0 = img.naturalWidth || img.width
    const h0 = img.naturalHeight || img.height
    const scale = Math.min(1, MAX_ARTWORK_SIDE / Math.max(w0, h0, 1))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(w0 * scale))
    canvas.height = Math.max(1, Math.round(h0 * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("이미지 변환을 지원하지 않는 브라우저입니다.")
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const toBlob = (mime: string, q: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, q))
    let blob: Blob | null = null
    for (const [mime, q] of [["image/webp", 0.92], ["image/webp", 0.82], ["image/jpeg", 0.9], ["image/jpeg", 0.78]] as const) {
      const b = await toBlob(mime, q)
      if (b && b.type === mime && b.size <= MAX_UPLOAD_BYTES) {
        blob = b
        break
      }
    }
    if (!blob) throw new Error("이미지 용량이 너무 큽니다. 해상도를 조금 줄여 다시 올려 주세요.")
    const ext = blob.type === "image/webp" ? "webp" : "jpg"
    return uploadImageFile("exhibition", new File([blob], `artwork.${ext}`, { type: blob.type }))
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

// 관리자 > 컨텐츠 > AI 갤러리 작품: /community/exhibition/ 3D 전시장 액자 1~21 자리에 거는 작품을 자리별로 교체
// 비워 둔 자리는 전시장에 샘플 작품이 걸림

const inputClass =
  "w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-sky-600"

const EMPTY: AiGalleryArtworkInput = { title: "", artist: "", description: "", imageUrl: "" }

const slotName = (slot: number) => {
  if (!isShowcaseSlot(slot)) return `${slot}번 액자`
  return slot <= 45 ? `쇼케이스 A-${slot - 42}번` : `쇼케이스 B-${slot - 45}번`
}

const spotLabel = (slot: number) => {
  const spot = FRAME_SPOTS.find((s) => s.slot === slot)!
  if (spot.kind === "showcase") {
    return slot <= 45
      ? `입구 좌측 쇼케이스 A · ${slot - 42}번 (7~15cm 2D)`
      : `입구 우측 쇼케이스 B · ${slot - 45}번 (7~15cm 2D)`
  }
  const zoneTitle = ZONE_NAMES[zoneOf(viewpointFor(spot).z)]
  if (isIiternitiZoneSlot(slot)) return `${zoneTitle} · 이터니티 멤버 자리`
  return `${zoneTitle}${spot.featured ? " · 메인 대표작(대형)" : ""}`
}

export function AiGalleryManager() {
  const [artworks, setArtworks] = useState<AiGalleryArtwork[] | null>(null)
  const [loadError, setLoadError] = useState("")
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState<AiGalleryArtworkInput>(EMPTY)
  const [errors, setErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState("")
  const [movingFrom, setMovingFrom] = useState<number | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const [swapping, setSwapping] = useState(false)

  const handleSwap = async (fromSlot: number, toSlot: number) => {
    if (fromSlot === toSlot || swapping) {
      setMovingFrom(null)
      return
    }
    setSwapping(true)
    setLoadError("")
    try {
      const updated = await swapAiGallerySlots(fromSlot, toSlot)
      setArtworks(updated)
      if (editing === fromSlot) setEditing(toSlot)
      else if (editing === toSlot) setEditing(fromSlot)
      setNotice(`${slotName(fromSlot)} ↔ ${slotName(toSlot)} 자리를 바꿨어요. 전시장에는 1분 안에 반영돼요.`)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "자리를 바꾸지 못했습니다.")
    } finally {
      setSwapping(false)
      setMovingFrom(null)
      setDragFrom(null)
      setDragOver(null)
    }
  }

  const load = () =>
    fetchAdminAiGalleryArtworks()
      .then((a) => {
        setArtworks(a)
        setLoadError("")
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "목록을 불러오지 못했습니다."))

  useEffect(() => {
    load()
  }, [])

  const bySlot = (slot: number) => artworks?.find((a) => a.slot === slot) || null
  const set = <K extends keyof AiGalleryArtworkInput>(k: K, v: AiGalleryArtworkInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const startEdit = (slot: number) => {
    const a = bySlot(slot)
    setForm(a ? { title: a.title, artist: a.artist, description: a.description, imageUrl: a.imageUrl } : EMPTY)
    setEditing(slot)
    setErrors([])
    setNotice("")
    requestAnimationFrame(() => document.getElementById("ai-gallery-form")?.scrollIntoView({ behavior: "smooth", block: "center" }))
  }

  const save = async () => {
    if (editing === null) return
    setSaving(true)
    try {
      await saveAiGalleryArtwork(editing, form)
      setNotice(`${editing}번 액자를 교체했어요. 전시장에는 1분 안에 반영돼요.`)
      setEditing(null)
      load()
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "저장하지 못했습니다."])
    } finally {
      setSaving(false)
    }
  }

  const remove = async (slot: number) => {
    if (!confirm(`${slot}번 액자의 작품을 내릴까요? 그 자리에는 샘플 작품이 걸려요.`)) return
    try {
      await deleteAiGalleryArtwork(slot)
      if (editing === slot) setEditing(null)
      setNotice(`${slot}번 액자를 비웠어요.`)
      load()
    } catch (e) {
      alert(e instanceof Error ? e.message : "지우지 못했습니다.")
    }
  }

  const registered = artworks?.length ?? 0
  const wallSpots = FRAME_SPOTS.filter((s) => s.kind !== "showcase")
  const showcaseSpots = FRAME_SPOTS.filter((s) => s.kind === "showcase")

  const renderSlotCard = (spot: (typeof FRAME_SPOTS)[number]) => {
    const a = bySlot(spot.slot)
    const preview = editing === spot.slot ? form : a
    const isShowcase = spot.kind === "showcase"
    const isMovingSource = movingFrom === spot.slot
    const isMoveTarget = movingFrom !== null && movingFrom !== spot.slot
    const isDropTarget = dragOver === spot.slot && dragFrom !== null && dragFrom !== spot.slot
    return (
      <div
        key={spot.slot}
        draggable={Boolean(a) && !swapping}
        onDragStart={(e) => {
          if (!a) return
          setDragFrom(spot.slot)
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", String(spot.slot))
        }}
        onDragOver={(e) => {
          if (dragFrom === null || dragFrom === spot.slot) return
          e.preventDefault()
          e.dataTransfer.dropEffect = "move"
          if (dragOver !== spot.slot) setDragOver(spot.slot)
        }}
        onDragLeave={() => {
          if (dragOver === spot.slot) setDragOver(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          const from = dragFrom ?? Number(e.dataTransfer.getData("text/plain"))
          if (from && from !== spot.slot) handleSwap(from, spot.slot)
          else {
            setDragFrom(null)
            setDragOver(null)
          }
        }}
        onDragEnd={() => {
          setDragFrom(null)
          setDragOver(null)
        }}
        onClick={() => {
          if (isMoveTarget) handleSwap(movingFrom, spot.slot)
        }}
        className={`rounded-2xl border bg-zinc-900/40 p-2.5 space-y-2 transition-all ${
          isMovingSource
            ? "border-emerald-400 ring-2 ring-emerald-400/40 bg-emerald-500/10"
            : isDropTarget
              ? "border-sky-400 ring-2 ring-sky-400/50 bg-sky-500/10 scale-[1.02]"
              : isMoveTarget
                ? "border-emerald-500/50 hover:border-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                : editing === spot.slot
                  ? "border-sky-600"
                  : isShowcase
                    ? "border-amber-500/35"
                    : "border-zinc-800"
        } ${a && !movingFrom ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        <div className="relative aspect-[4/5] rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
          {preview?.imageUrl ? (
            <img src={preview.imageUrl} alt="" draggable={false} className="max-w-full max-h-full object-contain pointer-events-none" />
          ) : (
            <span className="text-[11px] text-zinc-600 px-2 text-center">
              {isShowcase ? "진열장 샘플" : "샘플 작품"}
              <br />「{sampleArtwork(spot.slot).title}」
            </span>
          )}
          <span
            className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
              isShowcase
                ? "bg-amber-400 text-zinc-950"
                : isIiternitiZoneSlot(spot.slot)
                  ? "bg-indigo-500 text-white"
                  : "bg-black/70 text-zinc-200"
            }`}
          >
            {isShowcase
              ? spot.slot <= 45
                ? `A-0${spot.slot - 42}`
                : `B-0${spot.slot - 45}`
              : String(spot.slot).padStart(2, "0")}
          </span>
          {a && !movingFrom && (
            <span
              title="드래그해서 다른 자리로 이동"
              className="absolute top-1.5 right-1.5 p-0.5 rounded bg-black/60 text-zinc-400"
            >
              <GripVertical className="w-3 h-3" />
            </span>
          )}
          {isMoveTarget && (
            <div className="absolute inset-0 bg-emerald-950/60 flex items-center justify-center">
              <span className="px-2.5 py-1 rounded-full bg-emerald-400 text-zinc-950 text-[11px] font-extrabold shadow">
                여기로 {a ? "맞바꾸기" : "이동"}
              </span>
            </div>
          )}
        </div>
        <div className="text-xs font-semibold text-white truncate">{preview?.title || "비어 있음"}</div>
        <div className="text-[10px] text-zinc-500 truncate">{spotLabel(spot.slot)}</div>
        <div className="flex items-center gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => startEdit(spot.slot)}>
            <Pencil className="w-3 h-3 mr-1" />
            {a ? "수정" : "등록"}
          </Button>
          {a && (
            <Button
              size="sm"
              variant="outline"
              disabled={swapping}
              className={`h-7 text-[11px] px-2 ${
                isMovingSource ? "border-emerald-400 text-emerald-300 bg-emerald-500/15" : ""
              }`}
              onClick={() => setMovingFrom((cur) => (cur === spot.slot ? null : spot.slot))}
            >
              <ArrowLeftRight className="w-3 h-3 mr-1" />
              {isMovingSource ? "취소" : "이동"}
            </Button>
          )}
          {a && (
            <button type="button" onClick={() => remove(spot.slot)} className="ml-auto inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-red-400">
              <Trash2 className="w-3 h-3" /> 내리기
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">덕지 갤러리 작품 (400평)</h2>
          <p className="text-sm text-zinc-400 mt-1">
            덕지 갤러리 400평 3D 전시장의 벽면 액자 {wallSpots.length}개와 미니어처 유리 진열장 {showcaseSpots.length}자리를 자리별로 교체해요.
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            전체 등록 {registered} / {FRAME_SPOTS.length} · 8~21번은 2전시실 이터니티(IITERNITI) 멤버 전용 빈 자리 · 30번은 메인 홀 정면의 대형 액자예요.
          </p>
        </div>
        <a href="/community/exhibition/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300">
          <ExternalLink className="w-3.5 h-3.5" /> 전시장 열기
        </a>
      </div>

      {loadError && <p className="text-sm text-red-400">{loadError}</p>}
      {notice && <p className="text-sm text-emerald-400">{notice}</p>}
      {movingFrom !== null && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span>
            <strong className="text-white">{slotName(movingFrom)}</strong> 작품을 옮길 자리를 클릭해 주세요. (다른 작품이 있으면 서로 맞바뀝니다)
          </span>
          <button
            type="button"
            onClick={() => setMovingFrom(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 text-zinc-200 shrink-0"
          >
            <X className="w-3.5 h-3.5" /> 취소
          </button>
        </div>
      )}

      {/* 미니어처 유리 진열장 A·B (7~15cm 소형 2D 작품 각 3점, 총 6점) */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.04] p-4 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-amber-300">미니어처 유리 진열장 A · B (7~15cm 소형 2D 작품 총 6점)</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            크리스마스 입구 대문 좌·우 벽 쪽에 이동 동선과 겹치지 않게 대칭 배치된 유리 진열장 2대입니다. 드래그 또는 「이동」 버튼으로 자리도 바꿀 수 있습니다.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-200">쇼케이스 A (입구 좌측 · 3점)</p>
            <div className="grid grid-cols-3 gap-2.5">
              {showcaseSpots.filter((s) => s.caseId === "A").map(renderSlotCard)}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-200">쇼케이스 B (입구 우측 · 3점)</p>
            <div className="grid grid-cols-3 gap-2.5">
              {showcaseSpots.filter((s) => s.caseId === "B").map(renderSlotCard)}
            </div>
          </div>
        </div>
      </div>

      {/* 벽면 액자 작품 (1~42번) */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-zinc-200">벽면 액자 작품 (1~42번 · 8~21번 이터니티 멤버 전용 구역)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-3">
          {wallSpots.map(renderSlotCard)}
        </div>
      </div>

      {editing !== null && (
        <div id="ai-gallery-form" className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4 max-w-2xl">
          <div className="text-sm font-semibold text-white">
            {slotName(editing)} {bySlot(editing) ? "작품 교체" : "작품 등록"} <span className="text-zinc-500 font-normal">· {spotLabel(editing)}</span>
          </div>
          <ImageUploadField
            label="작품 이미지 (JPG·PNG·WEBP · 올리면 3D 전시장용으로 자동 최적화되어 바로 적용됩니다)"
            target="exhibition"
            upload={encodeGalleryArtworkImage}
            value={form.imageUrl}
            onChange={(v) => set("imageUrl", v)}
            hint="이미지를 고르거나 끌어다 놓으면 3D 액자용으로 줄여 올립니다."
          />
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-zinc-400">작품명</span>
            <input className={inputClass} value={form.title} maxLength={80} onChange={(e) => set("title", e.target.value)} placeholder="예: 새벽의 파동" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-zinc-400">작가 · AI 모델 (선택)</span>
            <input className={inputClass} value={form.artist} maxLength={60} onChange={(e) => set("artist", e.target.value)} placeholder="예: 덕지 AI Lab · Midjourney v7" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-zinc-400">작품 설명 (선택)</span>
            <textarea className={`${inputClass} min-h-[96px]`} value={form.description} maxLength={600} onChange={(e) => set("description", e.target.value)} placeholder="관람객에게 보여 줄 작품 소개" />
          </label>
          {errors.length > 0 && (
            <ul className="text-sm text-red-400 space-y-0.5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Button onClick={save} disabled={saving} className="h-9">
              {saving ? "저장 중..." : "저장"}
            </Button>
            <Button variant="outline" onClick={() => setEditing(null)} className="h-9">
              취소
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
