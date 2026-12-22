"use client"

import * as React from "react"
import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Lock, PenSquare } from "lucide-react"
import { Notice } from "@/components/gallery/gallery-shell"
import { GalleryLayout } from "@/components/gallery/gallery-layout"
import { HotStrip, MoreButton, NoticeStrip, PostGrid, PostList, useFeed } from "@/components/gallery/post-cards"
import { fetchFeed, fetchGallery, fetchHot, type Gallery, type Permissions, type PostSummary } from "@/lib/community-api"

// 갤러리 한 곳 (/community/gallery/board?slug=goods-monthly): 공지 고정 + 사진 격자(또는 글 목록)
export default function GalleryBoardPage() {
  return (
    <Suspense fallback={null}>
      <GalleryBoard />
    </Suspense>
  )
}

function GalleryBoard() {
  const slug = useSearchParams().get("slug") || ""
  const [info, setInfo] = useState<{ gallery: Gallery; notices: PostSummary[]; viewer: Permissions } | null>(null)
  const [hot, setHot] = useState<PostSummary[]>([])
  const [selectedHead, setSelectedHead] = useState<string>("")
  const [error, setError] = useState("")
  const feed = useFeed((cursor) => fetchFeed({ gallery: slug, cursor }), [slug])

  useEffect(() => {
    setInfo(null)
    setError("")
    setSelectedHead("")
    if (!slug) return setError("갤러리를 골라 주세요.")
    fetchGallery(slug)
      .then(setInfo)
      .catch((e) => setError(e.message))
    fetchHot(slug, 6)
      .then(setHot)
      .catch(() => setHot([]))
  }, [slug])

  const gallery = info?.gallery

  // 게시판별 고유 canonical·메타태그 동적 반영 (검색엔진 색인용)
  useEffect(() => {
    if (!gallery) return
    const url = `https://www.duckji.com/community/gallery/board/?slug=${encodeURIComponent(gallery.slug)}`
    const desc = (gallery.description || `${gallery.name} — 덕지 갤러리 게시판`).slice(0, 150)
    document.title = `${gallery.name} · 덕지 갤러리 | DUCKJI`

    document.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove())
    const canonical = document.createElement("link")
    canonical.rel = "canonical"
    canonical.href = url
    document.head.appendChild(canonical)

    const setMeta = (selector: string, attr: "name" | "property", key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector)
      if (!el) {
        el = document.createElement("meta")
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.content = content
    }
    setMeta('meta[name="description"]', "name", "description", desc)
    setMeta('meta[property="og:title"]', "property", "og:title", `${gallery.name} · 덕지 갤러리 | DUCKJI`)
    setMeta('meta[property="og:description"]', "property", "og:description", desc)
    setMeta('meta[property="og:url"]', "property", "og:url", url)
    if (gallery.coverImageUrl) {
      setMeta('meta[property="og:image"]', "property", "og:image", gallery.coverImageUrl)
    }
  }, [gallery])

  // 공지로 고정한 글은 피드에서 빠지고 위 공지 띠에만 보임
  const allPosts = feed.posts || []
  const headOptions = Array.from(
    new Set([...(gallery?.heads || []), ...allPosts.map((p) => p.head).filter((h): h is string => Boolean(h))])
  )
  const posts = selectedHead ? allPosts.filter((p) => p.head === selectedHead) : allPosts

  return (
    <GalleryLayout activeSlug={slug}>
      {error && <Notice tone="error">{error}</Notice>}
      {gallery && info && (
        <>
          <header className="rounded-2xl overflow-hidden border border-black/10 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60">
            {gallery.coverImageUrl && <img src={gallery.coverImageUrl} alt="" className="w-full h-32 sm:h-44 object-cover" />}
            <div className="p-4 sm:p-5 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h1 className="flex items-center gap-2 text-2xl font-black text-zinc-900 dark:text-white">
                  {gallery.name}
                  {gallery.writeRole === "admin" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-semibold">
                      <Lock className="w-3 h-3" />
                      운영팀 글
                    </span>
                  )}
                </h1>
                {gallery.description && <p className="text-sm text-zinc-500 dark:text-zinc-400">{gallery.description}</p>}
                <p className="text-xs text-zinc-500">
                  글 {(gallery.posts ?? 0).toLocaleString()}개{gallery.status === "dormant" && " · 휴면 중"}
                </p>
              </div>
              {info.viewer.canWrite ? (
                <Link
                  href={`/community/gallery/write/?slug=${encodeURIComponent(gallery.slug)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-bold"
                >
                  <PenSquare className="w-4 h-4" />
                  글쓰기
                </Link>
              ) : (
                info.viewer.writeBlockedReason && (
                  <span className="text-sm text-zinc-500">
                    {info.viewer.writeBlockedReason}
                    {info.viewer.writeBlockedReason.startsWith("로그인") && (
                      <Link href="/login" className="ml-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                        로그인
                      </Link>
                    )}
                  </span>
                )
              )}
            </div>
          </header>

          <NoticeStrip notices={info.notices} />
          {gallery.layout === "grid" && <HotStrip posts={hot.filter((p) => p.upCount > 0 || p.commentCount > 0)} />}

          {headOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="말머리 필터">
              <button
                type="button"
                role="tab"
                aria-selected={selectedHead === ""}
                onClick={() => setSelectedHead("")}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  selectedHead === ""
                    ? "bg-emerald-500 text-black border-emerald-500"
                    : "bg-zinc-50/70 dark:bg-zinc-900/70 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-zinc-800 hover:border-black/15 dark:hover:border-zinc-600"
                }`}
              >
                전체
              </button>
              {headOptions.map((h) => (
                <button
                  key={h}
                  type="button"
                  role="tab"
                  aria-selected={selectedHead === h}
                  onClick={() => setSelectedHead(h)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    selectedHead === h
                      ? "bg-emerald-500 text-black border-emerald-500"
                      : "bg-zinc-50/70 dark:bg-zinc-900/70 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-zinc-800 hover:border-black/15 dark:hover:border-zinc-600"
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          )}

          {feed.error && <Notice tone="error">{feed.error}</Notice>}
          {feed.posts === null ? (
            <Notice>불러오는 중...</Notice>
          ) : gallery.layout === "grid" ? (
            <PostGrid posts={posts} />
          ) : (
            <PostList posts={posts} />
          )}
          <MoreButton onClick={feed.more} />
        </>
      )}
    </GalleryLayout>
  )
}
