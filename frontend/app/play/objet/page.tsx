"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, ShoppingBag, Sparkles } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { apiFetch } from "@/lib/api"

type ElementKey = "목" | "화" | "토" | "금" | "수"

const ELEMENT_META: Record<
  ElementKey,
  { name: string; color: string; pill: string; need: string; objets: string[]; keywords: string[] }
> = {
  목: {
    name: "목(木) · 성장과 시작의 기운",
    color: "text-emerald-700 dark:text-emerald-300",
    pill: "border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    need: "추진력과 새로운 기회·창의력이 필요할 때 보완하는 기운입니다.",
    objets: ["원목·우드 공예 오브제", "그린 톤 아트워크·액자", "식물·성장 모티브 데스크 소품"],
    keywords: ["목", "우드", "나무", "그린", "이인수", "명장"],
  },
  화: {
    name: "화(火) · 열정과 인기·표현의 기운",
    color: "text-rose-600 dark:text-rose-300",
    pill: "border-rose-400/40 bg-rose-500/15 text-rose-700 dark:text-rose-300",
    need: "인기운·매력·활력과 막힌 흐름을 확 뚫어주는 따뜻한 기운입니다.",
    objets: ["골드·레드 포인트 조명 오브제", "따뜻한 톤의 한정판 아트 굿즈", "태양·불꽃 상징 피규어"],
    keywords: ["화", "레드", "골드", "로봇", "태권브이", "헐크"],
  },
  토: {
    name: "토(土) · 안정과 재물 축적의 기운",
    color: "text-amber-700 dark:text-amber-300",
    pill: "border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    need: "새는 돈을 막고 중심을 잡아 재물과 신뢰를 쌓아주는 기운입니다.",
    objets: ["세라믹·스톤 재물 트레이", "베이지·황금빛 오브제", "안정감 있는 컬렉션 피규어"],
    keywords: ["토", "황금", "골드", "레진", "스톤"],
  },
  금: {
    name: "금(金) · 결단과 성과·집중의 기운",
    color: "text-zinc-800 dark:text-zinc-200",
    pill: "border-zinc-300/40 bg-zinc-200/15 text-zinc-900 dark:text-zinc-100",
    need: "우유부단함을 끊어내고 승진·합격·계약 성사를 돕는 날카로운 기운입니다.",
    objets: ["메탈브릭 3D 메탈 조립 오브제", "실버·크리스탈 데스크 소품", "정밀 메탈 프라모델"],
    keywords: ["메탈", "브릭", "퍼즐", "실버", "로봇", "금"],
  },
  수: {
    name: "수(水) · 지혜와 유연함·인연의 기운",
    color: "text-sky-700 dark:text-sky-300",
    pill: "border-sky-400/40 bg-sky-500/15 text-sky-700 dark:text-sky-300",
    need: "과열된 스트레스를 식혀주고 지혜·재치·귀인 인연을 부르는 기운입니다.",
    objets: ["딥블루·블랙 유리 오브제", "고요한 수묵·블루 아트워크", "감성 무드 데스크 오브제"],
    keywords: ["블루", "블랙", "수", "유리", "아트"],
  },
}

interface StoreItem {
  id: number
  name: string
  series: string
  priceDp: number | null
  imageUrls: string[]
}

export default function LuckyObjetPage() {
  const [selected, setSelected] = useState<ElementKey>("수")
  const [detected, setDetected] = useState<ElementKey | null>(null)
  const [products, setProducts] = useState<StoreItem[]>([])

  useEffect(() => {
    try {
      const realProf = JSON.parse(localStorage.getItem("duckji_saju_real_profile") || "null")
      const saved = String((realProf && realProf.yongsin) || localStorage.getItem("duckji_my_yongsin") || "")
      for (const k of ["목", "화", "토", "금", "수"] as ElementKey[]) {
        if (saved.includes(k)) {
          setSelected(k)
          setDetected(k)
          break
        }
      }
    } catch {}
    apiFetch("/api/store/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.products)) {
          setProducts(d.products.filter((p: any) => p && p.isActive !== false))
        }
      })
      .catch(() => {})
  }, [])

  const meta = ELEMENT_META[selected]
  const matched = products.filter((p) =>
    meta.keywords.some((kw) => `${p.name} ${p.series}`.toLowerCase().includes(kw.toLowerCase()))
  )
  const shownProducts = (matched.length > 0 ? matched : products).slice(0, 6)

  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="fortune-objet" />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-7">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/35">
            <Sparkles className="w-3.5 h-3.5" />
            LUCKY OBJET · 오행 개운 큐레이션
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">나만의 개운 오브제</h1>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 break-keep">
            심층 사주풀이에서 찾은 <b>부족한 기운(용신)</b>을 일상 공간에 채워주는 맞춤 개운 오브제를 추천하고 바로 구매하실 수 있습니다.
          </p>
        </header>

        {/* 결제/사주 완료 회원용: 부족한 기운(용신) 자동 매칭 상단 고정 처방 */}
        {detected && (
          <section className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 dark:from-amber-950/40 via-white dark:via-zinc-950 to-white dark:to-zinc-950 p-5 sm:p-6 space-y-2 shadow-[0_0_24px_rgba(245,195,106,0.18)]">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[11px] font-black">
              👑 내 사주 용신 자동 매칭 완료
            </div>
            <h2 className="text-lg sm:text-xl font-black text-zinc-900 dark:text-white">
              방금 본 사주의 부족한 기운 — <span className={ELEMENT_META[detected].color}>{ELEMENT_META[detected].name}</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 break-keep">
              따로 고르실 필요 없이 내 사주에 꼭 필요한 <b>{detected} 기운 보완 오브제</b>를 아래 맨 위에 고정해 두었습니다.
            </p>
          </section>
        )}

        {/* 선택 오행 처방 카드 */}
        <section className="rounded-2xl border border-amber-400/35 bg-white/85 dark:bg-zinc-950/85 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={`text-lg font-black ${meta.color}`}>{meta.name}</h2>
            <Link href="/play/saju-deep/" className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline">
              {detected ? "다른 생년월일로 다시 찾기 →" : "내 부족한 기운(용신) 무료로 찾기 →"}
            </Link>
          </div>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 break-keep">{meta.need}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {meta.objets.map((o) => (
              <span key={o} className="px-3 py-1 rounded-full bg-zinc-50 dark:bg-zinc-900 border border-black/10 dark:border-zinc-700 text-xs font-bold text-zinc-800 dark:text-zinc-200">
                ✦ {o}
              </span>
            ))}
          </div>
          {/* 다른 오행도 둘러보기 (보조 스위처) */}
          <div className="pt-3 border-t border-black/10 dark:border-zinc-800/80 space-y-2">
            <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
              {detected ? "다른 오행 기운 오브제도 함께 둘러보기" : "보완하고 싶은 오행 기운 선택"}
            </p>
            <div className="grid grid-cols-5 gap-2">
              {(["목", "화", "토", "금", "수"] as ElementKey[]).map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setSelected(el)}
                  className={`py-2 rounded-xl border text-xs sm:text-sm font-black transition-all ${
                    selected === el
                      ? ELEMENT_META[el].pill + " ring-2 ring-amber-400/40"
                      : "border-black/10 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {el} {detected === el ? "★" : ""}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 덕지 스토어 연동 추천 오브제 즉시 구매 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-amber-700 dark:text-amber-300" />
              {selected} 기운 보완 추천 스토어 오브제
            </h2>
            <Link href="/store/goods/" className="text-xs font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1 hover:underline">
              전체 굿즈샵 보기 <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {shownProducts.length === 0 ? (
            <div className="rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              추천 오브제를 불러오는 중입니다…{" "}
              <Link href="/store/goods/" className="text-amber-700 dark:text-amber-300 underline font-bold">
                덕지 굿즈샵 바로가기
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {shownProducts.map((p) => (
                <Link
                  key={p.id}
                  href={`/store/goods/?id=${p.id}`}
                  className="group rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 overflow-hidden hover:border-amber-400/70 transition-all"
                >
                  <div className="aspect-square bg-white dark:bg-zinc-950 flex items-center justify-center overflow-hidden">
                    {p.imageUrls?.[0] ? (
                      <img src={p.imageUrls[0]} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <ShoppingBag className="w-8 h-8 text-zinc-700" />
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">{selected} 기운 추천 · {p.series || "DUCKJI"}</div>
                    <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white truncate">{p.name}</h3>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                        {p.priceDp !== null ? `${p.priceDp.toLocaleString()} DP` : "가격 공개 예정"}
                      </span>
                      <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-amber-400 text-zinc-950">
                        바로 구매 →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* 덕룸 + 심층 사주 크로스셀 배너 */}
          <div className="rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-black text-zinc-900 dark:text-white">내 개운 오브제, 나만의 덕룸에도 꾸며보세요</div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                회원가입 후 구매·소장한 굿즈와 개운 오브제를 개인별 덕룸 공간에 배치하고 친구에게 자랑할 수 있어요.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/community/duckroom/"
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs"
              >
                내 덕룸 꾸미기 →
              </Link>
              <Link
                href="/play/saju-deep/"
                className="px-4 py-2 rounded-xl border border-black/10 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-bold text-xs"
              >
                심층 사주로 용신 정확히 찾기
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
