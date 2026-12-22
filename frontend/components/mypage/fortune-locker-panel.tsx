"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Bookmark, Crown, Gamepad2, Home, Sparkles } from "lucide-react"
import { apiFetch } from "@/lib/api"

// 운세 서비스(/api/fortune) 열람권
interface UnlockItem {
  orderId: string
  product: string
  amount: number
  isMemberPrice: boolean
  unlockToken: string
  paidAt: string
}

interface RecordItem {
  id: number
  kind: string
  title: string
  summary: string
  yongsin: string
  payload_json?: { code?: string; mbti?: string; birth?: string }
  created_at: string
}

const PRODUCT_META: Record<string, { label: string; href: (token: string) => string }> = {
  fortune_mini: {
    label: "오늘의 심층 운세 + 2027 핵심 월별 미니 패스",
    href: (tok) => `/play/daily/?unlock=${encodeURIComponent(tok)}`,
  },
  mbti_compat: {
    label: "심층 MBTI 멀티 궁합 & 베스트 매칭",
    href: (tok) => `/play/mbti/?unlock=${encodeURIComponent(tok)}`,
  },
  saju_deep: {
    label: "심층 사주풀이 (CH 03~08 전체 해금)",
    href: (tok) => `/play/saju-deep/?unlock=${encodeURIComponent(tok)}&pkg=saju_deep`,
  },
  saju_samhap: {
    label: "삼합 올인원 패키지 (사주 + 관상 + 손금)",
    href: (tok) => `/play/saju-deep/?unlock=${encodeURIComponent(tok)}&pkg=saju_samhap`,
  },
  saju_samhap_upgrade: {
    label: "삼합 올인원 차액 업그레이드 (관상 + 손금 종합)",
    href: (tok) => `/play/saju-deep/?unlock=${encodeURIComponent(tok)}&pkg=saju_samhap`,
  },
  saju_extra_person: {
    label: "소중한 사람 1인 추가 심층 감정권 (50% 할인)",
    href: (tok) => `/play/saju-deep/?unlock=${encodeURIComponent(tok)}&pkg=saju_deep`,
  },
}

const fmtDate = (v: string) => {
  try {
    return new Date(v).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" })
  } catch {
    return v
  }
}

export function FortuneLockerPanel() {
  const [unlocks, setUnlocks] = useState<UnlockItem[]>([])
  const [records, setRecords] = useState<RecordItem[]>([])
  const [loading, setLoading] = useState(true)
  const [claimMsg, setClaimMsg] = useState("")

  useEffect(() => {
    const run = async () => {
      try {
        const claimToken = new URLSearchParams(window.location.search).get("claim") || ""
        if (claimToken) {
          const cRes = await apiFetch("/api/fortune/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ unlockToken: claimToken }),
          })
            .then((r) => r.json())
            .catch(() => null)
          if (cRes?.success && cRes.claimed) {
            setClaimMsg(
              cRes.bonusDp > 0
                ? `🎉 비회원 결제 내역이 계정에 평생 보관되었으며, 사후 가입 리워드 +${Number(cRes.bonusDp).toLocaleString()} DP가 즉시 지급되었습니다!`
                : "✓ 비회원 결제 내역이 내 계정에 평생 보관되었습니다!"
            )
          }
        }
      } catch {}

      const [uRes, rRes] = await Promise.all([
        apiFetch("/api/fortune/unlocks", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => null),
        apiFetch("/api/fortune/records", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => null),
      ])
      if (uRes?.success && Array.isArray(uRes.unlocks)) setUnlocks(uRes.unlocks)
      if (rRes?.success && Array.isArray(rRes.records)) setRecords(rRes.records)
      setLoading(false)
    }
    run()
  }, [])

  return (
    <div className="space-y-8">
      {claimMsg && (
        <div className="rounded-xl border border-amber-400/60 bg-amber-500/15 px-4 py-3 text-sm font-extrabold text-amber-700 dark:text-amber-200">
          {claimMsg}
        </div>
      )}
      {/* 회원 전용 4대 혜택 바로가기 허브 */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/play/saju-deep/"
          className="rounded-xl border border-amber-400/30 bg-zinc-50/70 dark:bg-zinc-900/70 hover:border-amber-400 p-4 space-y-1.5 transition-all"
        >
          <Sparkles className="w-5 h-5 text-amber-700 dark:text-amber-300" />
          <div className="text-sm font-black text-zinc-900 dark:text-white">운세·MBTI</div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">결과 DB 평생 보관</div>
        </Link>
        <Link
          href="/play/"
          className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 hover:border-sky-400/60 p-4 space-y-1.5 transition-all"
        >
          <Gamepad2 className="w-5 h-5 text-sky-700 dark:text-sky-300" />
          <div className="text-sm font-black text-zinc-900 dark:text-white">게임 기록</div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">리더보드 & 랭킹</div>
        </Link>
        <Link
          href="/mypage/liked/"
          className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 hover:border-rose-400/60 p-4 space-y-1.5 transition-all"
        >
          <Bookmark className="w-5 h-5 text-rose-600 dark:text-rose-300" />
          <div className="text-sm font-black text-zinc-900 dark:text-white">일정 북마크</div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">찜한 팝업·일정</div>
        </Link>
        <Link
          href="/community/duckroom/"
          className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 hover:border-emerald-400/60 p-4 space-y-1.5 transition-all"
        >
          <Home className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
          <div className="text-sm font-black text-zinc-900 dark:text-white">내 덕룸</div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">나만의 공간 꾸미기</div>
        </Link>
      </section>

      {/* 결제 완료 해금 상품 (평생 열람) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-700 dark:text-amber-300" />
            해금된 유료 리포트 (평생 보관)
          </h3>
          <Link href="/mypage/charge/" className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline">
            상품 보기 →
          </Link>
        </div>

        {loading ? (
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-6 text-sm text-zinc-500 dark:text-zinc-400">
            보관함을 불러오는 중입니다...
          </div>
        ) : unlocks.length === 0 ? (
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-6 text-sm text-zinc-500 dark:text-zinc-400 space-y-3">
            <p>아직 결제해 해금한 유료 운세·MBTI 리포트가 없어요.</p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/play/mbti/"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-400 text-zinc-950 font-extrabold text-xs"
              >
                심층 MBTI 무료 테스트 →
              </Link>
              <Link
                href="/play/saju-deep/"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-black/10 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-xs"
              >
                심층 사주 무료 맛보기 →
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {unlocks.map((u) => {
              const meta = PRODUCT_META[u.product] || {
                label: u.product,
                href: () => "/play/saju-deep/",
              }
              return (
                <div
                  key={u.orderId}
                  className="rounded-xl border border-amber-400/45 bg-gradient-to-r from-amber-500/10 to-white dark:to-zinc-950 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950">
                        PREMIUM
                      </span>
                      <span className="text-sm font-black text-zinc-900 dark:text-white">{meta.label}</span>
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      결제일 {fmtDate(u.paidAt)} · {u.amount.toLocaleString()}원 · 주문번호 {u.orderId}
                    </div>
                  </div>
                  <Link
                    href={meta.href(u.unlockToken)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs"
                  >
                    결과 바로 열기
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* DB 저장된 운세·MBTI 분석 기록 */}
      <section className="space-y-3">
        <h3 className="text-base font-black text-zinc-900 dark:text-white">내 운세·MBTI 저장 기록</h3>
        {loading ? (
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-6 text-sm text-zinc-500 dark:text-zinc-400">불러오는 중...</div>
        ) : records.length === 0 ? (
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-6 text-sm text-zinc-500 dark:text-zinc-400">
            로그인 상태로 심층 MBTI나 심층 사주풀이를 완료하면 결과가 이곳에 자동으로 영구 저장됩니다.
          </div>
        ) : (
          <div className="divide-y divide-black/10 dark:divide-zinc-800 border-y border-black/10 dark:border-zinc-800">
            {records.map((rec) => {
              const mbtiCode = rec.payload_json?.code || rec.payload_json?.mbti || ""
              const href =
                rec.kind === "mbti"
                  ? `/play/mbti/${mbtiCode ? `?mycode=${encodeURIComponent(mbtiCode)}` : ""}`
                  : rec.kind === "daily_alimtalk"
                    ? "/play/daily/"
                    : rec.kind === "fortune_2027_alimtalk"
                      ? "/play/2027/"
                      : "/play/saju-deep/"
              return (
                <div key={rec.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-zinc-900 dark:text-white">{rec.title}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {rec.summary} {rec.yongsin ? `· 살리는 기운(${rec.yongsin})` : ""} · {fmtDate(rec.created_at)}
                    </div>
                  </div>
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-amber-700 dark:text-amber-300 font-bold text-xs"
                  >
                    결과 바로 보기
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
