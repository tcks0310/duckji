"use client"

import * as React from "react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ExternalLink, Eye, EyeOff, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react"
import { ImageUploadField } from "@/components/admin/image-upload-field"
import { STATUS_LABELS, fundingService } from "@/lib/funding-service"
import type { FundingHomeBanner, FundingHomeBannerInput, FundingProject } from "@/types/funding"

const inputCls =
  "w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-sky-600"
const primaryCls = "h-9 px-4 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-sm font-semibold disabled:opacity-50"
const secondaryCls = "h-9 px-4 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm disabled:opacity-50"
const dangerCls = "h-9 px-3 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 text-xs disabled:opacity-50"

const EMPTY_FORM: FundingHomeBannerInput = {
  projectId: "",
  title: "",
  subtitle: "",
  badge: "",
  imageUrl: "",
  mobileImageUrl: null,
  linkUrl: null,
  sortOrder: 0,
  isPublished: true,
}

export function FundingHomeBannersManager() {
  const [banners, setBanners] = useState<FundingHomeBanner[]>([])
  const [projects, setProjects] = useState<FundingProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<FundingHomeBannerInput>(EMPTY_FORM)

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([
      fundingService.adminListHomeBanners(),
      fundingService.adminList().then((d) => d.projects).catch(() => [] as FundingProject[]),
    ])
      .then(([b, p]) => {
        setBanners(b)
        setProjects(p)
        setError("")
      })
      .catch((e) => setError(e?.message || "배너 목록을 불러오지 못했습니다."))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const selectedProject = form.projectId ? projectMap.get(form.projectId) : undefined

  const openNew = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, sortOrder: banners.length })
    setFormOpen(true)
    setError("")
  }

  const openEdit = (b: FundingHomeBanner) => {
    setEditingId(b.id)
    setForm({
      projectId: b.projectId,
      title: b.title,
      subtitle: b.subtitle,
      badge: b.badge,
      imageUrl: b.imageUrl,
      mobileImageUrl: b.mobileImageUrl,
      linkUrl: b.linkUrl,
      sortOrder: b.sortOrder,
      isPublished: b.isPublished,
    })
    setFormOpen(true)
    setError("")
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.imageUrl.trim()) {
      setError("대표 사진을 먼저 올려주세요.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const payload: FundingHomeBannerInput = {
        ...form,
        mobileImageUrl: form.mobileImageUrl?.trim() || null,
        linkUrl: form.linkUrl?.trim() || null,
      }
      if (editingId !== null) {
        await fundingService.adminUpdateHomeBanner(editingId, payload)
      } else {
        await fundingService.adminCreateHomeBanner(payload)
      }
      closeForm()
      load()
    } catch (err: any) {
      setError(err?.message || "저장하지 못했습니다.")
    } finally {
      setSaving(false)
    }
  }

  const togglePublish = async (b: FundingHomeBanner) => {
    try {
      await fundingService.adminUpdateHomeBanner(b.id, { isPublished: !b.isPublished })
      load()
    } catch (err: any) {
      setError(err?.message || "상태를 바꾸지 못했습니다.")
    }
  }

  const handleDelete = async (b: FundingHomeBanner) => {
    if (!window.confirm("이 홈 펀딩 배너를 삭제할까요?")) return
    try {
      await fundingService.adminDeleteHomeBanner(b.id)
      load()
    } catch (err: any) {
      setError(err?.message || "삭제하지 못했습니다.")
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-white">홈 펀딩 대문 배너</h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            홈 화면 메인 대문과 하단 광고 사이의 덕지 펀딩 쇼케이스에 노출할 사진과 연결 펀딩을 등록합니다. 여러 개를 게시하면 순서대로 6초마다 자동 슬라이드됩니다.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={load} className={`${secondaryCls} inline-flex items-center gap-1.5`}>
            <RefreshCw className="w-3.5 h-3.5" />
            새로고침
          </button>
          <button type="button" onClick={openNew} className={`${primaryCls} inline-flex items-center gap-1.5`}>
            <Plus className="w-4 h-4" />
            새 배너 등록
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</p>}

      {formOpen && (
        <form onSubmit={handleSubmit} className="p-5 rounded-xl bg-zinc-900 border border-zinc-700 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h4 className="text-sm font-bold text-white">{editingId !== null ? "배너 수정" : "새 펀딩 대문 배너 등록"}</h4>
            <button type="button" onClick={closeForm} className="text-zinc-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 md:col-span-2">
              <span className="text-xs font-bold text-zinc-400">연결할 펀딩 선택</span>
              <select
                value={form.projectId}
                onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
                className={inputCls}
              >
                <option value="">연결 안 함 (펀딩 메인 / 또는 아래 직접 주소로 이동)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{STATUS_LABELS[p.status] || p.status}] {p.title} ({p.creatorName})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-zinc-500">
                펀딩을 고르면 배너 클릭 시 해당 펀딩 상세 페이지로 바로 이동하고, 달성률·D-day·참여 인원이 자동으로 표시됩니다.
              </p>
            </label>

            <div className="md:col-span-2">
              <ImageUploadField
                label="대표 사진 (필수 · PC/공통)"
                value={form.imageUrl}
                onChange={(v) => setForm((f) => ({ ...f, imageUrl: v }))}
                target="fundingVenues"
                hint="권장 1600×900 가로형 이미지 (JPG·PNG·WebP, 10MB 이하). 끌어다 놓아도 됩니다."
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label="모바일 사진 (선택)"
                value={form.mobileImageUrl || ""}
                onChange={(v) => setForm((f) => ({ ...f, mobileImageUrl: v || null }))}
                target="fundingVenues"
                hint="모바일 화면에서 다른 비율의 사진을 쓰고 싶을 때만 올리세요. 비워두면 대표 사진이 표시됩니다."
              />
            </div>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-400">배지 문구 (선택)</span>
              <input
                className={inputCls}
                value={form.badge}
                onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
                placeholder="예: HOT 펀딩, 단독 오픈 (비우면 펀딩 상태 자동 표시)"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-400">노출 순서 (낮을수록 먼저)</span>
              <input
                type="number"
                className={inputCls}
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-400">배너 제목 (선택)</span>
              <input
                className={inputCls}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={selectedProject ? `비우면 "${selectedProject.title}" 표시` : "비우면 연결된 펀딩 제목 자동 표시"}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-400">직접 이동 주소 (선택)</span>
              <input
                className={inputCls}
                value={form.linkUrl || ""}
                onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value || null }))}
                placeholder="비우면 연결된 펀딩 상세 주소로 자동 이동"
              />
            </label>

            <label className="space-y-1.5 md:col-span-2">
              <span className="text-xs font-bold text-zinc-400">배너 설명 (선택)</span>
              <input
                className={inputCls}
                value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                placeholder={selectedProject ? `비우면 "${selectedProject.summary}" 표시` : "비우면 연결된 펀딩 한 줄 소개 자동 표시"}
              />
            </label>

            <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer md:col-span-2">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
                className="rounded border-zinc-700 bg-zinc-950"
              />
              홈 화면에 바로 게시
            </label>
          </div>

          {/* 실시간 미리보기 */}
          {form.imageUrl && (
            <div className="space-y-1.5 pt-2">
              <span className="text-xs font-bold text-zinc-400">미리보기</span>
              <div className="relative h-56 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950">
                <img src={form.imageUrl} alt="" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-400 text-zinc-950 text-xs font-extrabold">
                    {form.badge || (selectedProject ? STATUS_LABELS[selectedProject.status] : "덕지 펀딩")}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                  <p className="text-lg font-black text-white truncate">
                    {form.title || selectedProject?.title || "덕지 펀딩"}
                  </p>
                  <p className="text-xs text-zinc-300 truncate">
                    {form.subtitle || selectedProject?.summary || "팬들과 함께 만드는 덕지 펀딩"}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button type="button" onClick={closeForm} className={secondaryCls}>
              취소
            </button>
            <button type="submit" disabled={saving} className={primaryCls}>
              {saving ? "저장 중..." : editingId !== null ? "수정 저장" : "배너 등록"}
            </button>
          </div>
        </form>
      )}

      {/* 등록된 배너 목록 */}
      {loading ? (
        <div className="p-8 text-center text-sm text-zinc-500 rounded-xl bg-zinc-900 border border-zinc-800">불러오는 중...</div>
      ) : banners.length === 0 ? (
        <div className="p-8 text-center space-y-2 rounded-xl bg-zinc-900 border border-zinc-800">
          <p className="text-sm font-semibold text-zinc-300">등록된 홈 펀딩 배너가 없습니다.</p>
          <p className="text-xs text-zinc-500">
            배너를 등록하지 않으면 현재 진행 중인 펀딩의 대표 사진이 자동으로 홈 대문에 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {banners.map((b) => {
            const linked = b.projectId ? projectMap.get(b.projectId) : undefined
            const targetHref = b.linkUrl || (b.projectId ? `/funding/detail/?id=${encodeURIComponent(b.projectId)}` : "/funding/")
            return (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl bg-zinc-900 border border-zinc-800"
              >
                <div className="w-full sm:w-44 h-28 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
                  <img src={b.imageUrl} alt={b.title || linked?.title || "펀딩 배너"} className="w-full h-full object-cover" />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        b.isPublished ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {b.isPublished ? "게시 중" : "숨김"}
                    </span>
                    <span className="text-xs text-zinc-500">순서 {b.sortOrder}</span>
                    {b.badge && <span className="text-xs text-amber-300 font-semibold">#{b.badge}</span>}
                  </div>
                  <p className="text-sm font-bold text-white truncate">
                    {b.title || linked?.title || "(제목 미지정)"}
                  </p>
                  {linked ? (
                    <p className="text-xs text-sky-300 flex items-center gap-1 truncate">
                      <span>연결 펀딩: {linked.title}</span>
                      <a href={targetHref} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </p>
                  ) : b.linkUrl ? (
                    <p className="text-xs text-zinc-400 truncate">이동 주소: {b.linkUrl}</p>
                  ) : (
                    <p className="text-xs text-zinc-500">이동 주소: /funding/</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePublish(b)}
                    className={`${secondaryCls} !h-8 !px-3 text-xs inline-flex items-center gap-1`}
                  >
                    {b.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {b.isPublished ? "숨김" : "게시"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    className={`${secondaryCls} !h-8 !px-3 text-xs inline-flex items-center gap-1`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b)}
                    className={`${dangerCls} !h-8 inline-flex items-center gap-1`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    삭제
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
