"use client"

import * as React from "react"
import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Lock, LogIn, Sparkles, Store } from "lucide-react"
import { DuckroomPage, type DuckroomHandlers } from "@/components/DuckroomPage"
import { createMemoryStorage } from "@/components/duckroom/storage"
import { DEMO_GOODS, DEMO_OWNER, type DuckroomOwner, type GoodsRecord, type LockedCollectionItem } from "@/data/duckroomData"
import { apiFetch } from "@/lib/api"
import { loadPoints, useMemberPoints } from "@/lib/member-points"
import { useStoreProducts } from "@/lib/store"

type RoomApiResponse = {
  success: boolean
  isOwner?: boolean
  member: { id: string; name: string; avatarUrl: string | null }
  state: Record<string, any>
  visits: { today: number; total: number }
  purchasedProductIds: number[]
}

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
    [savePatch]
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
        likes: { envy: p.wishCount || 0, god: 0 },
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

    // 아직 구매한 스토어 상품이 없는 신규 회원은 스타터 굿즈 2점으로 진열장 체험 가능
    const finalGoods = ownedStoreGoods.length > 0 ? ownedStoreGoods : DEMO_GOODS.slice(0, 2)
    return { goodsList: finalGoods, lockedList: lockedStoreItems }
  }, [roomData?.purchasedProductIds, store.products])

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
  const owner: DuckroomOwner = {
    ...DEMO_OWNER,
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
            <strong className="text-emerald-700 dark:text-emerald-300">{roomData.purchasedProductIds.length}종</strong> 연동됨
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
        storage={memoryStorage}
        handlers={handlers}
        showGuideOnFirstVisit={false}
      />
    </div>
  )
}
