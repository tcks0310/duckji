"use client"

import * as React from "react"
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Lock, LogIn, Sparkles, Store } from "lucide-react"
import { DuckroomPage, type DuckroomHandlers } from "@/components/DuckroomPage"
import { createMemoryStorage } from "@/components/duckroom/storage"
import {
  DEMO_GOODS,
  DEMO_OWNER,
  type AvatarLook,
  type BegRecord,
  type DiaryEntry,
  type DuckroomOwner,
  type GiftRecord,
  type GoodsPost,
  type GoodsRecord,
  type GuestbookEntry,
  type IlchonFriend,
  type IlchonRequest,
  type IlchonReview,
  type LikeState,
  type LockedCollectionItem,
  type MiniatureRecord,
  type PhotoRecord,
} from "@/data/duckroomData"
import { apiFetch } from "@/lib/api"
import { uploadImageFile } from "@/lib/image-upload"
import { loadPoints, useMemberPoints } from "@/lib/member-points"
import { useStoreProducts } from "@/lib/store"

type RoomApiResponse = {
  success: boolean
  isOwner?: boolean
  member: { id: string; name: string; avatarUrl: string | null }
  state: Record<string, any>
  visits: { today: number; total: number }
  purchasedProductIds: number[]
  // 3D 갤러리에서 산 작품 (서버가 주문으로 확인, orderNo 는 방 주인에게만)
  purchasedArtworks?: PurchasedArtwork[]
  social?: RoomSocial
  viewer?: { id: string; name: string; look?: AvatarLook; requestPending: boolean } | null
}

type PurchasedArtwork = {
  id: string
  orderNo: string | null
  slot: number
  title: string
  artist: string
  imageUrl: string
  priceDp: number
  quantity: number
  purchasedAt: string
}

type RoomSocial = {
  isFriend: boolean
  guestbook: GuestbookEntry[]
  diary: DiaryEntry[]
  photos: PhotoRecord[]
  miniatures: MiniatureRecord[]
  reviews: IlchonReview[]
  friends: IlchonFriend[]
  goodsLikes: Record<string, LikeState>
  ilchonRequests?: IlchonRequest[]
  gifts?: GiftRecord[]
  begs?: BegRecord[]
}

type ApiResult = { ok: boolean; status: number; data: any; message: string }

async function call(method: string, path: string, body?: unknown): Promise<ApiResult> {
  try {
    const res = await apiFetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await res.json().catch(() => null)
    if (res.status === 401 && typeof window !== "undefined") {
      window.location.href = `/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
    }
    return { ok: res.ok && Boolean(data?.success), status: res.status, data, message: data?.error || (res.ok ? "" : "잠시 뒤 다시 해 주세요.") }
  } catch {
    return { ok: false, status: 0, data: null, message: "서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
}

const GALLERY_SLUG = "duckroom-show"

// 덕룸 자랑 글 → 덕지 갤러리 글 (갤러리 글쓰기 규칙·제한은 갤러리 서버가 그대로 적용)
async function shareToGallery(post: GoodsPost, sourceImage?: string): Promise<string> {
  const src = sourceImage || post.image
  if (!src) throw new Error("사진이 없어요")
  const blob = await (await fetch(src)).blob()
  const url = await uploadImageFile("gallery", new File([blob], "duckroom.png", { type: blob.type || "image/png" }))
  const lines = [post.story, post.source ? `구매처·시리즈: ${post.source}` : "", post.price > 0 ? `가격: ${post.price.toLocaleString()}원` : ""].filter(Boolean)
  const res = await call("POST", "/api/galleries/posts", {
    gallerySlug: GALLERY_SLUG,
    title: post.title.slice(0, 100),
    body: lines.join("\n"),
    media: [url],
    hashtags: post.tags,
  })
  if (!res.ok || !res.data?.post?.id) throw new Error(res.message || "잠시 뒤 다시 해 주세요")
  return String(res.data.post.id)
}

const blobFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type || "image/png" })
const REPORT_LABEL = { guestbook: "방명록", review: "덕메 한마디", photo: "사진", photo_comment: "댓글" } as const

export function DuckroomApp() {
  return (
    <Suspense fallback={<LoadingState />}>
      <DuckroomInner />
    </Suspense>
  )
}

function LoadingState() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-zinc-700 dark:text-zinc-300">
      <div className="w-8 h-8 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
      <p className="text-sm font-semibold">덕룸 진열장을 준비하는 중...</p>
    </div>
  )
}

function DuckroomInner() {
  const searchParams = useSearchParams()
  const visitMemberId = searchParams.get("member")?.trim() || ""

  const [status, setStatus] = useState<"loading" | "auth_required" | "ready" | "error">("loading")
  const [roomData, setRoomData] = useState<RoomApiResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState("")
  const [viewerMode, setViewerMode] = useState<"owner" | "visitor">("owner")

  const store = useStoreProducts()
  const memberPoints = useMemberPoints()
  const memoryStorage = useMemo(() => createMemoryStorage(), [])

  const loadRoom = useCallback(async () => {
    setStatus("loading")
    setErrorMsg("")
    try {
      const endpoint = visitMemberId
        ? `/api/duckroom/member/${encodeURIComponent(visitMemberId)}`
        : "/api/duckroom/me"
      const res = await apiFetch(endpoint, { cache: "no-store" })
      if (res.status === 401 && !visitMemberId) {
        setStatus("auth_required")
        return
      }
      const data = (await res.json().catch(() => null)) as RoomApiResponse | null
      if (!res.ok || !data?.success) {
        setErrorMsg("덕룸 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")
        setStatus("error")
        return
      }
      setRoomData(data)
      setViewerMode(visitMemberId && !data.isOwner ? "visitor" : "owner")
      setStatus("ready")
    } catch {
      setErrorMsg("서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.")
      setStatus("error")
    }
  }, [visitMemberId])

  useEffect(() => {
    loadRoom()
  }, [loadRoom])

  // 방명록·덕메 등 기록만 다시 받아 옴 (화면은 그대로)
  const refreshSocial = useCallback(async () => {
    const endpoint = visitMemberId ? `/api/duckroom/member/${encodeURIComponent(visitMemberId)}` : "/api/duckroom/me"
    const res = await call("GET", endpoint)
    if (res.ok) setRoomData((prev) => (prev ? { ...prev, social: res.data.social, viewer: res.data.viewer ?? prev.viewer } : prev))
  }, [visitMemberId])
  const refreshSoon = useCallback(() => {
    setTimeout(() => void refreshSocial(), 400)
  }, [refreshSocial])

  const roomId = roomData?.member.id ?? ""
  const postsRef = useRef<GoodsPost[] | null>(null)
  const commentsRef = useRef<Record<string, string> | null>(null)
  const commentTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 회원 본인 상태 DB 저장 헬퍼
  const savePatch = useCallback(
    async (patch: Record<string, unknown>) => {
      if (viewerMode !== "owner") return
      try {
        await apiFetch("/api/duckroom/me", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        })
      } catch {
        // 네트워크 일시 오류 무시
      }
    },
    [viewerMode]
  )

  const handlers = useMemo<DuckroomHandlers>(
    () => ({
      onShowroomChange: (showroom) => void savePatch({ showroom }),
      onRoomSkinChange: (roomSkin) => void savePatch({ roomSkin }),
      onHompySkinChange: (hompySkin) => void savePatch({ hompySkin }),
      onAvatarSave: (look) => void savePatch({ look }),
      onStatusChange: (s) => void savePatch({ mood: s.mood, statusText: s.text, bubbleStyle: s.bubbleStyle }),
      onProfileChange: (p) => void savePatch({ intro: p.intro }),
      onBgmChange: (bgmTrack) => void savePatch({ bgmTrack }),
      onGoodsComment: (goodsId, comment) => {
        commentsRef.current = { ...(commentsRef.current ?? roomData?.state?.goodsComments ?? {}), [goodsId]: comment.slice(0, 200) }
        if (commentTimer.current) clearTimeout(commentTimer.current)
        commentTimer.current = setTimeout(() => void savePatch({ goodsComments: commentsRef.current }), 800)
      },
      onGoodsLike: (goodsId, _like, kind) => {
        if (!kind || !roomId) return
        void call("POST", `/api/duckroom/rooms/${roomId}/reactions`, { target: goodsId, kind })
      },
      onRoomReact: (friendId, kind) => void call("POST", `/api/duckroom/rooms/${encodeURIComponent(friendId)}/reactions`, { target: "room", kind }),
      onGuestbookPost: (entry, targetRoom) =>
        void call("POST", `/api/duckroom/rooms/${encodeURIComponent(targetRoom ?? roomId)}/guestbook`, { text: entry.text, secret: Boolean(entry.secret) }).then(refreshSoon),
      onGuestbookDelete: (id) => void call("DELETE", `/api/duckroom/guestbook/${id}`).then(refreshSoon),
      onGuestbookReply: (id, text) => void call("PUT", `/api/duckroom/guestbook/${id}/reply`, { text }).then(refreshSoon),
      onDiarySave: (entry) => void call("POST", "/api/duckroom/me/diary", entry).then(refreshSoon),
      onDiaryDelete: (id) => void call("DELETE", `/api/duckroom/me/diary/${id}`).then(refreshSoon),
      onPhotoUpload: async (image, meta) => {
        const url = await uploadImageFile("duckroom", blobFile(image, "photo.jpg"))
        const res = await call("POST", "/api/duckroom/me/photos", { title: meta.title, folder: meta.folder, image: url })
        if (!res.ok) throw new Error(res.message)
        refreshSoon()
        return { url }
      },
      onPhotoDelete: (id) => void call("DELETE", `/api/duckroom/me/photos/${id}`).then(refreshSoon),
      onPhotoComment: (photoId, text) => void call("POST", `/api/duckroom/photos/${photoId}/comments`, { text }).then(refreshSoon),
      onPhotoCommentDelete: (id) => void call("DELETE", `/api/duckroom/photo-comments/${id}`).then(refreshSoon),
      onMiniatureCreate: async (record, png) => {
        let url: string
        try {
          url = await uploadImageFile("duckroom", blobFile(png, "miniature.png"))
        } catch (e) {
          return { error: e instanceof Error ? e.message : "미니어처를 저장하지 못했어요" }
        }
        const res = await call("POST", "/api/duckroom/me/miniatures", { name: record.name, style: record.style, size: record.size, stand: record.stand, image: url })
        if (res.data?.code === "insufficient_dp") return { insufficient: 1 }
        if (!res.ok) return { error: res.message }
        loadPoints()
        return { id: res.data.id as string, url }
      },
      onMiniatureDelete: (id) => void call("DELETE", `/api/duckroom/me/miniatures/${id}`).then(refreshSoon),
      onIlchonRequest: (req) =>
        void call("POST", `/api/duckroom/rooms/${roomId}/ilchon-requests`, req).then((res) => {
          if (!res.ok && typeof window !== "undefined" && res.status !== 401) window.alert(res.message)
          refreshSoon()
        }),
      onIlchonAccept: (request, names) => void call("POST", `/api/duckroom/me/ilchon-requests/${request.id}/accept`, names).then(refreshSoon),
      onIlchonDecline: (id) => void call("POST", `/api/duckroom/me/ilchon-requests/${id}/decline`).then(refreshSoon),
      onIlchonBreak: (friendId) => void call("DELETE", `/api/duckroom/me/friends/${encodeURIComponent(friendId)}`).then(refreshSoon),
      onIlchonReviewPost: (toFriendId, text) =>
        void call("POST", `/api/duckroom/rooms/${encodeURIComponent(toFriendId === "owner" ? roomId : toFriendId)}/reviews`, { text }).then(refreshSoon),
      onIlchonReviewDelete: (id) => void call("DELETE", `/api/duckroom/reviews/${id}`).then(refreshSoon),
      onGift: async (req) => {
        const res = await call("POST", "/api/duckroom/me/gifts", {
          itemId: req.itemId,
          to: req.toFriendId === "owner" ? roomId : req.toFriendId,
          message: req.message,
          begId: req.begId,
        })
        if (!res.ok) return { ok: false, message: res.message || "선물을 보내지 못했어요." }
        loadPoints()
        refreshSoon()
        return { ok: true, message: res.data.message, wallet: { balance: Number(res.data.balance ?? 0), ledger: [] } }
      },
      onBeg: async (req) => {
        const res = await call("POST", "/api/duckroom/me/begs", { itemId: req.itemId, to: req.toFriendId === "owner" ? roomId : req.toFriendId, message: req.message })
        if (!res.ok) return { ok: false, message: res.message || "조르기를 보내지 못했어요." }
        refreshSoon()
        return { ok: true }
      },
      onBegDecline: (begId) => void call("POST", `/api/duckroom/me/begs/${begId}/decline`).then(refreshSoon),
      onReport: (target) => {
        if (typeof window === "undefined") return
        if (!window.confirm(`이 ${REPORT_LABEL[target.kind]}을(를) 신고할까요? 운영팀이 확인 후 처리해요.`)) return
        void call("POST", "/api/duckroom/reports", { targetType: target.kind, targetId: target.id, reason: "etc" }).then((res) => {
          if (res.status !== 401) window.alert(res.ok ? res.data.message : res.message)
        })
      },
      onCharge: async () => {
        if (typeof window !== "undefined") window.location.href = "/mypage/charge/"
        return { ok: false, message: "DP 충전 페이지로 이동합니다." }
      },
      // 상점 구매: 서버가 가격표로 DP 를 차감하고 보유 목록을 돌려줌 (화면이 보유를 직접 저장하지 않음)
      onPurchase: async ({ itemIds }) => {
        try {
          const res = await apiFetch("/api/duckroom/me/purchase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemIds }),
          })
          const d = await res.json().catch(() => null)
          if (!res.ok || !d?.success) return { ok: false, message: d?.error || "구매하지 못했어요." }
          loadPoints()
          return { ok: true, message: d.message, owned: d.owned }
        } catch {
          return { ok: false, message: "서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요." }
        }
      },
    }),
    [savePatch, roomId, refreshSoon, roomData?.state?.goodsComments]
  )

  // 실제 덕지 스토어 판매 상품 + 회원 본인 구매 굿즈를 덕룸 굿즈·컬렉션으로 매핑
  const { goodsList, lockedList } = useMemo(() => {
    const purchasedSet = new Set(roomData?.purchasedProductIds ?? [])
    const storeProducts = store.products || []

    const ownedStoreGoods: GoodsRecord[] = storeProducts
      .filter((p) => purchasedSet.has(p.id))
      .map((p) => ({
        id: `store-${p.id}`,
        name: p.name,
        option: p.categoryName || "덕지 스토어 공식 굿즈",
        series: p.series || "DUCKJI STORE",
        price: p.priceDp ?? 0,
        quantity: 1,
        purchasedAt: p.createdAt ? p.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
        orderNo: `DUCKJI-${p.id}`,
        image: p.imageUrls?.[0] || "g594.png",
        slots: ["shelf", "desk", "floor"],
        comment: p.description?.slice(0, 60) || "덕지 스토어에서 구매한 공식 굿즈!",
        likes: { envy: 0, god: 0 },
        verified: true,
      }))

    const lockedStoreItems: LockedCollectionItem[] = storeProducts
      .filter((p) => !purchasedSet.has(p.id))
      .slice(0, 30)
      .map((p) => ({
        id: `store-${p.id}`,
        name: p.name,
        price: p.priceDp ?? 0,
      }))

    // 3D 갤러리에서 산 작품: 그림은 벽, 진열장 작품(43번 이후 자리)은 선반·책상·바닥에
    const artworkGoods: GoodsRecord[] = (roomData?.purchasedArtworks ?? [])
      .filter((a) => a.imageUrl)
      .map((a) => ({
        id: `artwork-${a.id}`,
        name: a.title,
        option: "3D 갤러리 작품",
        series: a.artist || "DUCKJI GALLERY",
        price: a.priceDp,
        quantity: a.quantity,
        purchasedAt: a.purchasedAt,
        orderNo: a.orderNo ?? "",
        image: a.imageUrl,
        slots: a.slot >= 43 ? ["shelf", "desk", "floor"] : ["wall", "shelf", "desk"],
        comment: "3D 갤러리에서 구매한 작품이에요!",
        likes: { envy: 0, god: 0 },
        verified: true,
      }))

    // 아직 구매한 스토어 상품·작품이 없는 신규 회원은 스타터 굿즈 2점으로 진열장 체험 가능
    const owned = [...artworkGoods, ...ownedStoreGoods]
    const finalGoods = owned.length > 0 ? owned : DEMO_GOODS.slice(0, 2)
    return { goodsList: finalGoods, lockedList: lockedStoreItems }
  }, [roomData?.purchasedProductIds, roomData?.purchasedArtworks, store.products])

  if (status === "loading") return <LoadingState />

  if (status === "auth_required") {
    return (
      <div className="max-w-lg mx-auto my-12 p-8 rounded-3xl border border-amber-400/30 bg-white dark:bg-zinc-950/90 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
          <Lock className="w-7 h-7 text-amber-700 dark:text-amber-300" />
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[11px] font-black text-rose-700 dark:text-rose-200 tracking-wider">
            TEST · 시범 운영 중
          </div>
          <p className="text-xs font-extrabold tracking-widest text-amber-700 dark:text-amber-300">DUCKROOM · 회원 전용 진열장</p>
          <h1 className="text-2xl font-black text-zinc-900 dark:text-white">나만의 덕룸을 열어 보세요</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed break-keep">
            덕룸은 회원마다 개별적으로 저장되는 나만의 굿즈 진열장 쇼룸입니다. 로그인하면 내가 구매한 덕지 스토어 굿즈와 나만의 진열장·덕캐를 직접 꾸미고 보관할 수 있습니다.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
          <Link
            href="/login/?next=/community/duckroom/"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-sm font-extrabold transition-colors"
          >
            <LogIn className="w-4 h-4" />
            로그인하고 내 덕룸 들어가기
          </Link>
          <Link
            href="/store/goods/"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-black/10 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-sm font-bold transition-colors"
          >
            <Store className="w-4 h-4" />
            굿즈샵 구경하기
          </Link>
        </div>
      </div>
    )
  }

  if (status === "error" || !roomData) {
    return (
      <div className="max-w-md mx-auto my-16 p-6 rounded-2xl border border-black/10 dark:border-zinc-800 bg-white dark:bg-zinc-950/90 text-center space-y-3">
        <p className="text-sm text-red-700 dark:text-red-300">{errorMsg || "덕룸을 불러오지 못했습니다."}</p>
        <button
          type="button"
          onClick={loadRoom}
          className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-bold text-zinc-900 dark:text-white"
        >
          다시 시도
        </button>
      </div>
    )
  }

  const st = roomData.state || {}
  const social = roomData.social
  const owner: DuckroomOwner = {
    ...DEMO_OWNER,
    level: st.duckjiLevel ?? 1,
    friends: social?.friends.length ?? 0,
    dp: 0,
    openedAt: undefined,
    favorite: typeof st.favorite === "string" && st.favorite ? st.favorite : undefined,
    name: roomData.member.name,
    handle: `@${roomData.member.id.slice(0, 12)}`,
    statusTitle: st.statusTitle || "덕질 중",
    statusText: st.statusText || `${roomData.member.name}의 덕룸에 오신 걸 환영해요!`,
    intro: st.intro || `${roomData.member.name}의 나만의 굿즈 진열장 쇼룸입니다.`,
  }

  return (
    <div className="w-full">
      {/* 덕지 스토어 연동 안내 바 */}
      <div className="max-w-[1180px] mx-auto px-3 sm:px-6 pt-2 pb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex flex-wrap items-center gap-2 text-amber-700 dark:text-amber-200/90">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/45 text-[10px] font-black text-rose-700 dark:text-rose-200 tracking-wider">
            TEST
          </span>
          <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
          <span>
            <strong className="text-zinc-900 dark:text-white">{roomData.member.name}</strong> 님의 전용 덕룸 (테스트 버전) · 스토어 구매 굿즈{" "}
            <strong className="text-emerald-700 dark:text-emerald-300">{roomData.purchasedProductIds.length}종</strong>
            {roomData.purchasedArtworks?.length ? (
              <>
                {" "}· 3D 갤러리 작품 <strong className="text-emerald-700 dark:text-emerald-300">{roomData.purchasedArtworks.length}점</strong>
              </>
            ) : null}{" "}
            연동됨
          </span>
        </div>
        <Link
          href="/store/goods/"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-700 dark:text-amber-200 font-bold transition-colors"
        >
          <Store className="w-3.5 h-3.5" />
          스토어 상품 보러가기 ({store.products.length})
        </Link>
      </div>

      <DuckroomPage
        assetBasePath="/images/duckroom"
        aiModelBasePath={null}
        viewer={viewerMode}
        owner={owner}
        goods={goodsList}
        lockedCollection={lockedList}
        initialShowroom={st.showroom}
        initialSkin={st.roomSkin}
        look={st.look}
        bubbleStyle={st.bubbleStyle}
        mood={st.mood}
        hompySkin={st.hompySkin}
        bgmTrack={st.bgmTrack}
        initialBgmSource={st.bgmSource}
        badgeState={st.equippedBadge ? { equipped: st.equippedBadge } : undefined}
        level={st.duckjiLevel ?? 1}
        owned={st.owned}
        wallet={{ balance: memberPoints.balance ?? 0, ledger: [] }}
        baseVisits={roomData.visits}
        shareUrl={`https://www.duckji.com/community/duckroom/?member=${encodeURIComponent(roomData.member.id)}`}
        onBadgeEquip={(badgeId) => void savePatch({ equippedBadge: badgeId })}
        onBgmSourceChange={(bgmSource) => void savePatch({ bgmSource })}
        guestbook={social?.guestbook}
        diary={social?.diary}
        photos={social?.photos}
        miniatures={social?.miniatures}
        friends={social?.friends}
        ilchonRequests={social?.ilchonRequests}
        ilchonReviews={social?.reviews}
        gifts={social?.gifts}
        begs={social?.begs}
        goodsLikes={social?.goodsLikes}
        goodsComments={st.goodsComments}
        viewerName={roomData.viewer?.name ?? "손님"}
        viewerLook={roomData.viewer?.look}
        viewerIsIlchon={Boolean(social?.isFriend)}
        initialGoodsPosts={st.goodsPosts}
        onGoodsPostCreate={(post, sourceImage) => {
          const save = (p: GoodsPost) => {
            const clean = { ...p, image: p.image.startsWith("data:") ? "" : p.image }
            postsRef.current = [clean, ...(postsRef.current ?? st.goodsPosts ?? []).filter((x: GoodsPost) => x.id !== p.id)].slice(0, 100)
            void savePatch({ goodsPosts: postsRef.current })
          }
          if (!post.shareToGallery) {
            save(post)
            return
          }
          save({ ...post, shareToGallery: false })
          return shareToGallery(post, sourceImage).then((galleryPostId) => {
            save({ ...post, galleryPostId })
            return { galleryPostId }
          })
        }}
        storage={memoryStorage}
        handlers={handlers}
        showGuideOnFirstVisit={false}
      />
    </div>
  )
}
