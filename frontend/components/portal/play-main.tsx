"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { SITE_MENU } from "@/lib/site-menu"
import { SAJU_DAILY } from "@/lib/saju-ai"
import { fetchQuizCatalog, type QuizCatalog } from "@/lib/rewards"

// 운세·놀이 대분류 메인 (/play/) — 덕지 통일 브랜드 토큰(#0d0a14 + #D4AF37) 및 무료/유료 경계 명확화
const PRICING_BADGES: Record<string, { label: string; meta: string; detail: string; isPaid?: boolean }> = {
  "saju-mbti": {
    label: "기본 무료 · 궁합 유료",
    meta: "약 1분(20문항) · 로그인 없이 가능",
    detail: "기본 결과 무료 · 2인 멀티 궁합 회원 4,900원 / 비회원 6,900원",
    isPaid: true,
  },
  "saju-main": {
    label: "원국·CH 01~02 무료 · 심층 유료",
    meta: "약 2분 · 비회원 체험 가능",
    detail: "심층 사주 회원 19,800원 / 삼합 올인원 회원 34,800원",
    isPaid: true,
  },
  "fortune-daily": {
    label: "오늘의 운세 무료 · 심층 유료",
    meta: "30초 · 로그인 없이 가능 (카톡 알림은 회원)",
    detail: "기본 무료 + 카톡 알림 · 심층 미니 패스 회원 2,900원",
  },
  "fortune-2027": {
    label: "2027 총운 무료 · 월별 유료",
    meta: "약 1분 · 로그인 없이 가능",
    detail: "총운 무료 · 월별 정밀 세운 미니 패스 회원 2,900원",
  },
  "fortune-objet": {
    label: "용신 매칭 무료 · 오브제 구매",
    meta: "즉시 확인 · 로그인 없이 둘러보기",
    detail: "내 부족 오행 자동 매칭 · 개운 오브제 개별 구매",
  },
}

export function PlayMain() {
  const [quiz, setQuiz] = useState<QuizCatalog | null | undefined>(undefined)
  useEffect(() => {
    fetchQuizCatalog().then(setQuiz)
  }, [])

  const items = SITE_MENU.find((g) => g.id === "play")?.items ?? []
  const versions = (quiz?.topics ?? []).flatMap((t) => t.versions.map((v) => ({ ...v, topicTitle: t.title })))
  const maxDp = versions.reduce((n, v) => n + v.maxRewardDp, 0)
  const hasQuizData = versions.length > 0

  return (
    <div className="min-h-screen bg-[#0d0a14] text-zinc-100">
      <SubPageHeader groupId="play" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 space-y-16 sm:space-y-20">
        {/* 상단 히어로 + 오늘의 운세 */}
        <section className="grid lg:grid-cols-[minmax(0,1fr)_420px] gap-10 lg:gap-14 items-start">
          <div className="space-y-5 lg:pt-4">
            <p className="text-xs font-extrabold tracking-[0.14em] uppercase text-[#f4d692]">DUCKJI · DUCKSOON FORTUNE</p>
            <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.2] break-keep">
              내 성향의 뼈대부터
              <br />
              인생의 타이밍까지
            </h1>
            <p className="text-base sm:text-lg text-zinc-200 leading-relaxed max-w-2xl break-keep">
              개인정보 입력 없이 1분 만에 보는 심층 MBTI부터 정통 만세력 기반 실전 사주풀이·2027 운세·맞춤 개운 오브제까지 한곳에서 확인하세요.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/saju-mbti/"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-[14px] bg-gradient-to-r from-[#f4d692] to-[#D4AF37] hover:brightness-105 text-[#161004] font-extrabold shadow-[0_10px_24px_rgba(212,175,55,0.28)] transition"
              >
                심층 MBTI 무료 시작
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/saju/"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-[14px] bg-white/10 hover:bg-white/15 border border-[#D4AF37]/40 text-white font-bold transition"
              >
                심층 사주풀이 보기
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/fortune/daily/"
                className="inline-flex items-center h-12 px-5 rounded-[14px] border border-zinc-700 hover:border-zinc-500 text-zinc-100 font-semibold transition"
              >
                오늘의 운세
              </Link>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-6 mt-2 border-t border-white/10 max-w-xl">
              <Stat label="핵심 운세 메뉴" value={`${items.length}종`} />
              <Stat label="오늘의 운세" value={`${SAJU_DAILY.length}가지`} />
              {hasQuizData && (
                <Stat label="퀴즈 리워드" value={`최대 ${maxDp.toLocaleString()} DP`} small />
              )}
            </dl>
          </div>

          <aside className="rounded-2xl border border-[#D4AF37]/25 bg-[#15101f] p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-bold text-white">오늘의 운세</h2>
              <span className="text-xs text-[#f4d692]">매일 무료 업데이트</span>
            </div>
            <ol className="divide-y divide-white/10 border-y border-white/10">
              {SAJU_DAILY.map((t) => (
                <li key={t.id}>
                  <Link href="/fortune/daily/" className="flex items-center gap-3 py-3 group">
                    <span className="w-9 h-9 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center text-lg shrink-0">{t.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate group-hover:text-[#f4d692] transition-colors">{t.label}</p>
                      <p className="text-xs text-zinc-300 truncate">{t.ask}</p>
                    </div>
                    <span className="text-xs text-[#f4d692] shrink-0">{t.tag}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="text-xs text-zinc-300 leading-relaxed">
              회원가입 시 매일 무료 오늘의 운세 알림과 유료 사주·궁합 회원 할인가가 즉시 적용됩니다.
            </p>
          </aside>
        </section>

        {/* 운세·놀이 5대 메뉴 (무료/유료 경계 명확 표기) */}
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white">덕지 운세 전체</h2>
            <p className="text-sm text-zinc-300">모든 서비스는 기본 무료 체험 후 원하는 심층 분석만 선택 결제할 수 있습니다.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const Icon = item.icon
              const pricing = PRICING_BADGES[item.id]
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group rounded-2xl border border-white/12 bg-[#15101f] p-6 flex flex-col justify-between gap-4 hover:border-[#D4AF37]/60 transition-colors"
                >
                  <div className="flex gap-4">
                    <span className="w-11 h-11 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#f4d692] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white group-hover:text-[#f4d692] transition-colors">{item.label}</h3>
                        {pricing && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#D4AF37]/15 text-[#f4d692] border border-[#D4AF37]/35">
                            {pricing.label}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-300 leading-relaxed break-keep">{item.desc}</p>
                      {pricing && (
                        <p className="text-[11.5px] font-semibold text-zinc-400">⏱ {pricing.meta}</p>
                      )}
                    </div>
                  </div>
                  {pricing && (
                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-zinc-300">
                      <span className="break-keep">{pricing.detail}</span>
                      <ArrowRight className="w-4 h-4 text-[#D4AF37] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        </section>

        {/* 덕력 퀴즈 — 실데이터가 있을 때만 표시 (빈 0개 통계·준비 중 문구 숨김) */}
        {hasQuizData && (
          <section className="space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-white">덕력 퀴즈</h2>
                <p className="text-sm text-zinc-300">회원은 퀴즈마다 처음 한 번 DP를 받을 수 있어요.</p>
              </div>
              <Link href="/play/quiz/" className="text-sm text-[#f4d692] hover:underline inline-flex items-center gap-1 shrink-0">
                퀴즈 전체
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {versions.slice(0, 4).map((v) => (
                <Link
                  key={v.id}
                  href={`/play/quiz/?v=${v.id}`}
                  className="group rounded-2xl border border-white/12 bg-[#15101f] p-5 hover:border-[#D4AF37]/60 transition-colors flex flex-col"
                >
                  <p className="text-xs text-[#f4d692] truncate">{v.topicTitle}</p>
                  <p className="mt-1 text-base font-semibold text-white leading-snug line-clamp-2 group-hover:underline underline-offset-4">{v.title}</p>
                  <p className="mt-auto pt-4 text-xs text-zinc-300">
                    {v.mine ? `푼 퀴즈 · ${v.mine.correct}/${v.mine.total} 정답` : `${v.questionCount}문제 · 최대 ${v.maxRewardDp.toLocaleString()} DP`}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 하단 연결 */}
        <section className="grid md:grid-cols-3 gap-6 border-t border-white/10 pt-10 text-sm">
          <Connect title="심층 MBTI 무료 검사" body="20문항 1분 빠른 검사 또는 50문항 정밀 검사로 내 성향 좌표를 무료로 확인하세요." href="/saju-mbti/" label="심층 MBTI 바로가기" />
          <Connect title="심층 사주 & 삼합 올인원" body="만세력 원국과 CH 01~02 무료 체험 후 재물·연애·대운·관상·손금까지 확장할 수 있어요." href="/saju/" label="심층 사주풀이 가기" />
          <Connect title="개운 오브제 스토어" body="사주에서 부족한 오행(용신)에 맞춘 개운 오브제를 추천받고 바로 구매할 수 있어요." href="/fortune/objet/" label="개운 오브제 보기" />
        </section>
      </main>

      <Footer />
    </div>
  )
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-zinc-300">{label}</dt>
      <dd className={`mt-1 font-bold text-white tabular-nums ${small ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"}`}>{value}</dd>
    </div>
  )
}

function Connect({ title, body, href, label }: { title: string; body: string; href: string; label: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#15101f]/70 p-5 space-y-2">
      <h3 className="font-bold text-white">{title}</h3>
      <p className="text-zinc-300 leading-relaxed break-keep">{body}</p>
      <Link href={href} className="inline-flex items-center gap-1 text-[#f4d692] font-semibold hover:underline underline-offset-4 pt-1">
        {label}
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  )
}
