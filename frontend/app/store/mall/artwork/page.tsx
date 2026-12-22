"use client"

import * as React from "react"
import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, CheckCircle2, ImageOff } from "lucide-react"

import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { AttachmentField, EmailField, FieldLabel, fieldClass, type Attachment } from "@/components/store/inquiry-fields"
import { fetchMallItems, fetchMyArtworkGoods, isCustomMade, submitArtworkGoods, type ArtworkGoodsRequest, type MallItem } from "@/lib/mall"
import { fetchMyGalleryOrders, type GalleryOrder } from "@/lib/ai-gallery"
import { getMyInfo, goToLogin } from "@/lib/member-auth"
import { ApiError } from "@/lib/community-api"

// 스토어 › 덕지몰 › 구매 작품으로 굿즈 만들기 (/store/mall/artwork/?order=<작품 주문 번호>)
// 3D 갤러리에서 산 작품과 덕지몰 '맞춤제작' 품목(관리자가 덕지몰 관리에서 올림)을 골라 제작을 신청 → 관리자가 '덕지몰 관리'에서 견적 답변 → 아래 '내 제작 신청'에 보임
// 산 작품인지는 서버가 주문으로 확인함

const fmtDate = (s: string) => new Date(s).toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-black/10 dark:border-zinc-700 bg-black/[0.03] dark:bg-white/[0.03] p-5 sm:p-6 space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">{title}</h2>
        {desc && <p className="text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>}
      </div>
      {children}
    </section>
  )
}

function Thumb({ src, className = "w-14 h-14" }: { src: string; className?: string }) {
  return src ? (
    <img src={src} alt="" className={`${className} rounded-md object-contain bg-[#f2f2f0] p-0.5 shrink-0`} />
  ) : (
    <div className={`${className} rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 shrink-0`}>
      <ImageOff className="w-4 h-4" />
    </div>
  )
}

export default function ArtworkGoodsPage() {
  return (
    <Suspense fallback={null}>
      <ArtworkGoodsInner />
    </Suspense>
  )
}

function ArtworkGoodsInner() {
  const params = useSearchParams()
  const [status, setStatus] = useState<"loading" | "login" | "ready" | "error">("loading")
  const [orders, setOrders] = useState<GalleryOrder[]>([])
  const [requests, setRequests] = useState<ArtworkGoodsRequest[]>([])
  const [orderNo, setOrderNo] = useState("")
  const [goodsItems, setGoodsItems] = useState<MallItem[] | null>(null)
  const [itemId, setItemId] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [contactName, setContactName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [emailKey, setEmailKey] = useState(0)
  const [message, setMessage] = useState("")
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState<string | null>(null)

  const loadRequests = useCallback(() => {
    fetchMyArtworkGoods().then((r) => r.ok && setRequests(r.items))
  }, [])

  useEffect(() => {
    fetchMyGalleryOrders()
      .then((list) => {
        const owned = list.filter((o) => o.status !== "canceled")
        setOrders(owned)
        const want = params.get("order") || ""
        setOrderNo(owned.find((o) => o.orderNo === want)?.orderNo || owned[0]?.orderNo || "")
        setStatus("ready")
        loadRequests()
      })
      .catch((e) => setStatus(e instanceof ApiError && e.status === 401 ? "login" : "error"))
    fetchMallItems().then((r) => {
      const list = r.ok ? r.items.filter(isCustomMade) : []
      setGoodsItems(list)
      setItemId(list[0]?.id ?? null)
    })
    getMyInfo().then((r) => {
      if (!r.success) return
      setContactName((v) => v || r.info.profile.realName || r.info.user.name || "")
      setPhone((v) => v || r.info.profile.phone || "")
      if (r.info.user.email) {
        setEmail((v) => v || r.info.user.email)
        setEmailKey((k) => k + 1)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onBusy = useCallback((b: boolean) => setUploading(b), [])
  const picked = orders.find((o) => o.orderNo === orderNo)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || uploading) return
    setError("")
    if (!picked) return setError("굿즈로 만들 작품을 골라 주세요.")
    if (!email) return setError("이메일 아이디와 도메인을 모두 입력해 주세요.")
    if (!itemId) return setError("만들 굿즈 품목을 골라 주세요.")
    setSubmitting(true)
    const r = await submitArtworkGoods({
      artworkOrderNo: picked.orderNo,
      itemId,
      quantity,
      contactName,
      contactPhone: phone,
      contactEmail: email,
      message,
      attachments: attachments.map((a) => a.url),
    })
    setSubmitting(false)
    if (!r.ok) return setError(r.error)
    setDone(r.code)
    setMessage("")
    setAttachments([])
    loadRequests()
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="store" itemId="mall" />

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-20 space-y-6">
        <Link href="/store/mall" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
          <ArrowLeft className="w-4 h-4" />
          덕지몰로 돌아가기
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold text-zinc-900 dark:text-white">구매 작품으로 굿즈 만들기</h1>
          <p className="text-base text-zinc-500 dark:text-zinc-400 leading-relaxed break-keep">
            3D 갤러리에서 구매한 작품의 디자인으로 맞춤 굿즈를 만들어 드려요. 신청하면 담당자가 확인한 뒤 이 페이지와 알림으로 견적을 알려 드립니다. 사이트에서 바로 결제하지 않아요.
          </p>
        </header>

        {status === "loading" && <p className="py-10 text-center text-sm text-zinc-500">불러오는 중...</p>}

        {status === "login" && (
          <div className="rounded-xl border border-black/10 dark:border-zinc-700 px-6 py-10 text-center space-y-4">
            <p className="text-base text-zinc-700 dark:text-zinc-300">로그인하면 구매한 작품으로 굿즈 제작을 신청할 수 있어요.</p>
            <button onClick={() => goToLogin()} className="px-5 py-3 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-sm font-semibold">
              로그인하기
            </button>
          </div>
        )}

        {status === "error" && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">구매한 작품을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>}

        {status === "ready" && done && (
          <div className="rounded-xl border border-black/10 dark:border-zinc-700 bg-black/[0.03] dark:bg-white/[0.03] px-6 py-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-700 dark:text-emerald-400 mx-auto" />
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">제작 신청을 받았어요</h2>
            <p className="text-base text-zinc-700 dark:text-zinc-300 break-keep">담당자가 확인한 뒤 견적을 알려 드릴게요. 아래 내 제작 신청에서 진행 상황을 볼 수 있어요.</p>
            {done && <p className="text-sm text-zinc-500">접수 번호 <strong className="text-zinc-900 dark:text-white tabular-nums">{done}</strong></p>}
            <button onClick={() => setDone(null)} className="px-5 py-3 rounded-full border border-black/15 dark:border-zinc-600 text-sm font-semibold">
              다른 굿즈 신청하기
            </button>
          </div>
        )}

        {status === "ready" && !done && orders.length === 0 && (
          <div className="rounded-xl border border-black/10 dark:border-zinc-700 px-6 py-10 text-center space-y-4">
            <p className="text-base text-zinc-700 dark:text-zinc-300 break-keep">아직 구매한 작품이 없어요. 3D 갤러리에서 마음에 드는 작품을 구매하면 그 디자인으로 굿즈를 만들 수 있어요.</p>
            <Link href="/community/exhibition/" className="inline-block px-5 py-3 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-sm font-semibold">
              3D 갤러리 가기
            </Link>
          </div>
        )}

        {status === "ready" && !done && orders.length > 0 && (
          <form onSubmit={submit} className="space-y-5">
            <Section title="작품 고르기" desc="구매한 작품 중 굿즈로 만들 작품을 골라 주세요.">
              <ul className="divide-y divide-black/10 dark:divide-zinc-800 rounded-lg border border-black/10 dark:border-zinc-800">
                {orders.map((o) => (
                  <li key={o.orderNo}>
                    <label className="flex items-center gap-3 px-3 py-3 cursor-pointer">
                      <input type="radio" name="artwork" checked={orderNo === o.orderNo} onChange={() => setOrderNo(o.orderNo)} className="w-4 h-4 accent-emerald-400 shrink-0" />
                      <Thumb src={o.imageUrl} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-zinc-900 dark:text-white truncate">{o.title}</span>
                        <span className="block text-xs text-zinc-500 truncate">
                          {o.artist ? `${o.artist} · ` : ""}
                          {fmtDate(o.createdAt)} 구매
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="만들 굿즈">
              {goodsItems === null ? (
                <p className="text-sm text-zinc-500">품목을 불러오는 중...</p>
              ) : goodsItems.length === 0 ? (
                <p className="text-sm text-zinc-500 break-keep">지금은 맞춤 제작할 수 있는 품목이 없어요. 품목이 올라오면 신청할 수 있어요.</p>
              ) : (
                <ul className="divide-y divide-black/10 dark:divide-zinc-800 rounded-lg border border-black/10 dark:border-zinc-800">
                  {goodsItems.map((it) => (
                    <li key={it.id}>
                      <label className="flex items-center gap-3 px-3 py-3 cursor-pointer">
                        <input type="radio" name="goods" checked={itemId === it.id} onChange={() => setItemId(it.id)} className="w-4 h-4 accent-emerald-400 shrink-0" />
                        <Thumb src={it.imageUrls[0] || ""} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-zinc-900 dark:text-white truncate">{it.name}</span>
                          <span className="block text-xs text-zinc-500 truncate">
                            {it.categoryName}
                            {it.spec ? ` · ${it.spec}` : ""}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <div className="sm:max-w-[8rem]">
                <FieldLabel htmlFor="ag-qty" required>
                  수량
                </FieldLabel>
                <input
                  id="ag-qty"
                  type="number"
                  min={1}
                  max={10000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.min(Math.max(1, parseInt(e.target.value, 10) || 1), 10000))}
                  className={fieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ag-note">요청 사항</FieldLabel>
                <textarea
                  id="ag-note"
                  rows={4}
                  maxLength={3000}
                  placeholder="원하는 크기, 색, 문구, 받고 싶은 날짜, 예산 등을 자유롭게 적어 주세요."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={`${fieldClass} resize-y`}
                />
              </div>
              <div>
                <FieldLabel>참고 사진</FieldLabel>
                <AttachmentField value={attachments} onChange={setAttachments} onBusyChange={onBusy} max={5} />
              </div>
            </Section>

            <Section title="연락처" desc="견적 안내를 받을 연락처예요.">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel htmlFor="ag-name" required>
                    이름
                  </FieldLabel>
                  <input id="ag-name" required maxLength={100} value={contactName} onChange={(e) => setContactName(e.target.value)} className={fieldClass} />
                </div>
                <div>
                  <FieldLabel htmlFor="ag-phone" required>
                    연락처
                  </FieldLabel>
                  <input id="ag-phone" type="tel" required inputMode="tel" placeholder="010-1234-5678" value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="ag-email" required>
                  이메일
                </FieldLabel>
                <EmailField key={emailKey} id="ag-email" value={email} onChange={setEmail} />
              </div>
            </Section>

            <div className="space-y-3">
              {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
              <button
                type="submit"
                disabled={submitting || uploading || !itemId}
                className="w-full py-3.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-base font-semibold disabled:opacity-60"
              >
                {submitting ? "보내는 중..." : uploading ? "사진 올리는 중..." : "제작 신청 보내기"}
              </button>
            </div>
          </form>
        )}

        {status === "ready" && requests.length > 0 && (
          <section className="space-y-3 pt-4">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">내 제작 신청</h2>
            <ul className="space-y-3">
              {requests.map((r) => (
                <li key={r.code} className="rounded-xl border border-black/10 dark:border-zinc-700 p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Thumb src={r.artwork?.imageUrl || ""} className="w-12 h-12" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {r.items.map((i) => `${i.name} ${i.quantity.toLocaleString()}개`).join(", ")}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {r.artwork?.title || "작품"} · {fmtDate(r.createdAt)} · {r.code}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-bold ${
                        r.status === "quoted"
                          ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          : r.status === "done"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : r.status === "cancelled"
                              ? "bg-zinc-200/50 dark:bg-zinc-700/50 text-zinc-500"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {r.statusLabel}
                    </span>
                  </div>
                  {r.reply ? (
                    <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2.5">
                      <p className="text-xs text-zinc-500 mb-1">담당자 견적 답변 · {fmtDate(r.reply.updatedAt)}</p>
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">{r.reply.text}</p>
                    </div>
                  ) : (
                    r.status !== "cancelled" && <p className="text-xs text-zinc-500">담당자가 확인하고 있어요. 견적이 나오면 여기와 알림으로 알려 드려요.</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
