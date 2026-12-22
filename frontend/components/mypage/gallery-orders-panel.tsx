"use client"

import { useEffect, useState } from "react"
import { LINE } from "@/components/shop/shop-ui"
import Link from "next/link"
import { artworkGoodsHref } from "@/lib/mall"
import { fetchMyGalleryOrders, GALLERY_ORDER_STATUS_LABEL, type GalleryOrder, type GalleryOrderStatus } from "@/lib/ai-gallery"

const STATUS_STYLE: Record<GalleryOrderStatus, string> = {
  paid: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  shipped: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  delivered: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  canceled: "bg-zinc-200/50 dark:bg-zinc-700/50 text-zinc-500 dark:text-zinc-400",
}
const fmtDate = (s: string) => new Date(s).toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })

export function GalleryOrdersPanel() {
  const [orders, setOrders] = useState<GalleryOrder[]>([])
  useEffect(() => {
    fetchMyGalleryOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
  }, [])
  if (!orders.length) return null
  return (
    <section className="mt-10 space-y-4">
      <h2 className="text-lg font-bold text-zinc-900 dark:text-white">3D 갤러리 작품 구매</h2>
      {orders.map((o) => {
        const canceled = o.status === "canceled"
        return (
          <article key={o.orderNo} className={`rounded-xl bg-zinc-50/60 dark:bg-zinc-900/60 border ${LINE} overflow-hidden`}>
            <header className={`px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${LINE} bg-black/[0.02] dark:bg-white/[0.02]`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-base font-bold text-zinc-900 dark:text-white">{fmtDate(o.createdAt)}</span>
                <span className="text-xs text-zinc-500">주문 번호 {o.orderNo}</span>
              </div>
              <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${STATUS_STYLE[o.status]}`}>{GALLERY_ORDER_STATUS_LABEL[o.status]}</span>
            </header>
            <div className="px-4 sm:px-5 py-4 flex gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-[#f2f2f0] p-1 flex items-center justify-center shrink-0">
                {o.imageUrl && <img src={o.imageUrl} alt="" className={`max-w-full max-h-full object-contain ${canceled ? "opacity-50" : ""}`} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className={`text-sm font-bold line-clamp-2 ${canceled ? "text-zinc-500 dark:text-zinc-400" : "text-zinc-900 dark:text-white"}`}>{o.title}</div>
                {o.artist && <div className="text-xs text-zinc-500 truncate">{o.artist}</div>}
                <div className="mt-1 text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">{o.quantity}점</div>
              </div>
            </div>
            <footer className={`px-4 sm:px-5 py-3 border-t ${LINE} flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm`}>
              <div className="min-w-0 space-y-0.5">
                <div className="text-zinc-700 dark:text-zinc-300 truncate">
                  <span className="text-zinc-500">받는 분</span> {o.recipient.name}
                  <span className="text-zinc-600"> · </span>
                  <span className="text-zinc-500 dark:text-zinc-400">{o.recipient.address}</span>
                </div>
                {o.trackingNo && (
                  <div className="text-zinc-700 dark:text-zinc-300">
                    <span className="text-zinc-500">송장 번호</span> <span className="font-bold tabular-nums">{o.trackingNo}</span>
                  </div>
                )}
                {canceled && o.canceledAt && <div className="text-zinc-500">{fmtDate(o.canceledAt)} 취소 · DP 환불 완료</div>}
                {!canceled && (
                  <Link href={artworkGoodsHref(o.orderNo)} className="inline-block text-emerald-700 dark:text-emerald-300 underline underline-offset-4">
                    이 작품으로 굿즈 만들기
                  </Link>
                )}
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs text-zinc-500 mr-2">결제</span>
                <span className={`text-base font-black tabular-nums ${canceled ? "text-zinc-500 line-through" : "text-zinc-900 dark:text-white"}`}>{o.totalDp.toLocaleString()} DP</span>
              </div>
            </footer>
          </article>
        )
      })}
    </section>
  )
}
