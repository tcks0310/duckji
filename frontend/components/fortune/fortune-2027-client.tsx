"use client"

import * as React from "react"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Bell, CheckCircle2, Crown, Flame, Lock, Sparkles } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { fetchMyUnlocks } from "@/lib/fortune-pay"
import { fetchFortuneAlert, stopFortuneAlert } from "@/lib/fortune-alerts"
import { FortunePaySheet, useFortuneKpnReturn } from "@/components/fortune/fortune-pay-sheet"

// 이 화면을 여는 운세 상품
const OPENS_PAGE = ["fortune_mini", "saju_deep", "saju_samhap", "saju_samhap_upgrade"]

const MONTHS_2027 = [
  { m: 1, tag: "새 판 설계", free: true, text: "신년 계획을 3가지 핵심 목표로 압축하면 상반기 흐름을 완벽히 선점합니다." },
  { m: 2, tag: "인맥 확장", free: true, text: "뜻밖의 소개나 협업 제안이 들어오는 달입니다. 가벼운 미팅도 놓치지 마세요." },
  { m: 3, tag: "재물 기운 상승", free: false, text: "새로운 수익원이나 조건 협상에서 유리한 고지를 점합니다. 먼저 숫자를 제시하세요." },
  { m: 4, tag: "속도 조절", free: false, text: "주변 변수로 일정이 흔들릴 수 있으나, 기존 원칙을 지키면 오히려 신뢰를 얻습니다." },
  { m: 5, tag: "귀인 등장", free: false, text: "오래 막혀있던 문제를 단번에 풀어줄 조력자나 좋은 기회가 찾아옵니다." },
  { m: 6, tag: "상반기 결산", free: false, text: "상반기 성과를 문서·실적으로 정리하면 하반기 승진·계약의 발판이 됩니다." },
  { m: 7, tag: "열기 폭발", free: false, text: "丁未년 불의 기운이 정점에 달합니다. 과열된 감정 지출·다툼만 피하면 대길입니다." },
  { m: 8, tag: "방향 전환", free: false, text: "이직·사업 확장·이사 등 공간이나 포지션을 바꾸기 좋은 결정적 전환점입니다." },
  { m: 9, tag: "실속 수확", free: false, text: "그동안 뿌려둔 씨앗이 실제 현금과 눈에 보이는 결과로 돌아오기 시작합니다." },
  { m: 10, tag: "연애·파트너", free: false, text: "깊은 신뢰를 나누는 인연이 단단해지며, 중요한 약속이나 계약이 성사되기 쉽습니다." },
  { m: 11, tag: "리스크 차단", free: false, text: "큰 투자나 보증은 한 번 더 검증하세요. 지키는 전략이 가장 큰 수익입니다." },
  { m: 12, tag: "완성과 도약", free: false, text: "2027년의 성과가 안정적으로 자리 잡으며 2028년 더 큰 도약을 준비하는 달입니다." },
]

const ELEMENT_2027_ADVICE: Record<string, { title: string; summary: string; bestMonth: string }> = {
  목: {
    title: "목(木) 일간 · 불꽃을 피워 이름을 알리는 해",
    summary: "내 안의 아이디어와 실력이 바깥으로 크게 드러나며 인기·성과·프로젝트 기회가 쏟아집니다.",
    bestMonth: "3월 · 5월 · 10월",
  },
  화: {
    title: "화(火) 일간 · 동지와 함께 판을 키우는 해",
    summary: "비슷한 뜻을 가진 파트너와 시너지가 폭발하지만, 체력과 현금 관리의 밸런스가 핵심입니다.",
    bestMonth: "2월 · 6월 · 9월",
  },
  토: {
    title: "토(土) 일간 · 문서·부동산·기반이 단단해지는 해",
    summary: "윗사람과 귀인의 지원이 강해지고, 자격·계약·자산 기반을 탄탄하게 다지기 최적입니다.",
    bestMonth: "5월 · 8월 · 12월",
  },
  금: {
    title: "금(金) 일간 · 단련을 거쳐 한 단계 승급하는 해",
    summary: "초반 압박감이 오히려 나를 빛내는 보석으로 다듬어 줍니다. 하반기 커리어 점프가 뚜렷합니다.",
    bestMonth: "8월 · 9월 · 11월",
  },
  수: {
    title: "수(水) 일간 · 재물 기회와 실속을 거머쥐는 해",
    summary: "돈의 흐름이 매우 활발해지는 재성(財星)의 해입니다. 명확한 목표 2개에 집중할수록 크게 법니다.",
    bestMonth: "3월 · 9월 · 10월",
  },
}

export function Fortune2027Client() {
  const [birth, setBirth] = useState("")
  const [isMember, setIsMember] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [payProduct, setPayProduct] = useState<string | null>(null)
  const [payNotice, setPayNotice] = useState("")
  // 카드 결제 뒤 돌아왔을 때
  useFortuneKpnReturn((r) => {
    if (r.ok) {
      setPayNotice("")
      if (OPENS_PAGE.includes(r.unlock.product)) setUnlocked(true)
    } else setPayNotice(r.error)
  })
  const [alimSaved, setAlimSaved] = useState(false)
  const [alimBusy, setAlimBusy] = useState(false)

  useEffect(() => {
    try {
      const savedBirth = JSON.parse(localStorage.getItem("duckji_saju_last_input") || "{}")
      if (savedBirth?.birth) setBirth(String(savedBirth.birth))
      const loggedIn = Boolean(localStorage.getItem("dukji_user"))
      setIsMember(loggedIn)
      if (localStorage.getItem("duckji_2027_alimtalk") === "1") setAlimSaved(true)
      if (loggedIn)
        fetchFortuneAlert("2027").then((on) => {
          if (on === null) return
          setAlimSaved(on)
          if (on) localStorage.setItem("duckji_2027_alimtalk", "1")
          else localStorage.removeItem("duckji_2027_alimtalk")
        })

      // 회원 열람권 + 이 브라우저의 비회원 열람권 (서버가 결제를 확인한 것만)
      fetchMyUnlocks().then((list) => setUnlocked(list.some((u) => OPENS_PAGE.includes(u.product))))
    } catch {}
  }, [])

  const myEl = useMemo(() => {
    const keys = ["목", "화", "토", "금", "수"]
    if (!birth) return "수"
    let h = 0
    for (let i = 0; i < birth.length; i++) h = (h * 17 + birth.charCodeAt(i)) >>> 0
    return keys[h % keys.length]
  }, [birth])

  const advice = ELEMENT_2027_ADVICE[myEl] || ELEMENT_2027_ADVICE["수"]

  const handleSaveBirth = (v: string) => {
    setBirth(v)
    try {
      const prev = JSON.parse(localStorage.getItem("duckji_saju_last_input") || "{}")
      localStorage.setItem("duckji_saju_last_input", JSON.stringify({ ...prev, birth: v }))
    } catch {}
  }

  const handleAlimOptIn = async () => {
    if (!isMember) {
      window.location.href = "/login/?next=%2Fplay%2F2027%2F"
      return
    }
    setAlimBusy(true)
    try {
      const res = await apiFetch("/api/fortune/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "fortune_2027_alimtalk",
          title: `2027 정미년 월별 운세 알림 신청 (${birth || "생년월일 미입력"})`,
          summary: `${advice.title} · 황금 타이밍 ${advice.bestMonth}`,
          yongsin: myEl,
          payload: { birth, myEl },
        }),
      })
      if (res.ok) {
        localStorage.setItem("duckji_2027_alimtalk", "1")
        setAlimSaved(true)
      }
    } catch {
    } finally {
      setAlimBusy(false)
    }
  }

  const handleAlimStop = async () => {
    setAlimBusy(true)
    try {
      if (await stopFortuneAlert("2027")) {
        localStorage.removeItem("duckji_2027_alimtalk")
        setAlimSaved(false)
      }
    } catch {
    } finally {
      setAlimBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-400/35">
          <Flame className="w-3.5 h-3.5" />
          2027 丁未年 · 붉은 양의 해
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">2027년 정미년 운세</h1>
        <p className="text-sm text-zinc-700 dark:text-zinc-300 break-keep">
          불(丁火)과 토(未土)가 만나는 2027 정미년, 내 생년월일을 기준으로 무료 총운과 <b>1월~12월 월별 정밀 타이밍</b>을 미리 확인하세요.
        </p>
      </header>

      {/* 생년월일 입력 & 맞춤 2027 무료 총운 */}
      <section className="rounded-2xl border border-rose-400/35 bg-white/90 dark:bg-zinc-950/90 p-5 sm:p-6 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-[220px]">
            <label htmlFor="f2027Birth" className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              내 생년월일 (양력 · 2027 맞춤 총운 자동 반영)
            </label>
            <input
              id="f2027Birth"
              type="date"
              value={birth}
              onChange={(e) => handleSaveBirth(e.target.value)}
              className="w-full max-w-xs px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-black/10 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-rose-400"
            />
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-right">
            <div className="text-[11px] text-rose-600 dark:text-rose-200">2027 나의 황금 월</div>
            <div className="text-sm font-black text-amber-700 dark:text-amber-300">{advice.bestMonth}</div>
          </div>
        </div>

        <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-4 space-y-1.5">
          <div className="text-xs font-black text-rose-600 dark:text-rose-300">🔥 {advice.title} (무료 총운)</div>
          <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white leading-relaxed break-keep">{advice.summary}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">2027년 매월 1일 덕지 알림함과 앱 푸시로 이달의 운세 알림을 받아보실 수 있어요.</p>
          {alimSaved ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4" />
                2027 월별 알림 신청 완료
              </span>
              {isMember && (
                <button
                  type="button"
                  disabled={alimBusy}
                  onClick={handleAlimStop}
                  className="text-xs text-zinc-500 dark:text-zinc-400 underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  그만 받기
                </button>
              )}
            </span>
          ) : (
            <button
              type="button"
              disabled={alimBusy}
              onClick={handleAlimOptIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEE500] hover:bg-[#f5dc00] text-[#191919] font-black text-xs cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              {isMember ? "2027 무료 알림 신청" : "가입하고 2027 무료 알림 받기"}
            </button>
          )}
        </div>
      </section>

      {/* 1월~12월 월별 정밀 세운 */}
      <section className="rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-sm">
            {unlocked ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            2027 정미년 1월 ~ 12월 월별 정밀 타이밍
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {unlocked ? "✓ 심층 사주 해금 회원 · 12개월 전체 열람" : "1~2월 무료 공개 · 3~12월 심층 해금"}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {MONTHS_2027.map((item) => {
            const open = item.free || unlocked
            return (
              <div
                key={item.m}
                className={`rounded-xl border p-4 relative overflow-hidden ${
                  open
                    ? "border-amber-400/30 bg-white/90 dark:bg-zinc-950/90"
                    : "border-black/10 dark:border-zinc-800 bg-white/60 dark:bg-zinc-950/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-black text-zinc-900 dark:text-white">2027년 {item.m}월</span>
                  <span
                    className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                      open ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {open ? item.tag : "🔒 잠금"}
                  </span>
                </div>
                <p className={`text-xs leading-relaxed ${open ? "text-zinc-800 dark:text-zinc-200" : "text-zinc-500 dark:text-zinc-400 blur-[4.5px] select-none"}`}>
                  {item.text}
                </p>
              </div>
            )
          })}
        </div>

        {!unlocked && (
          <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-white dark:via-zinc-950 to-white dark:to-zinc-950 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-black text-zinc-900 dark:text-white">3월~12월 전체 월별 세운 + 심층 사주 8챕터 한 번에 해금</div>
              <div className="text-xs text-zinc-700 dark:text-zinc-300">
                회원가 <b className="text-amber-700 dark:text-amber-300">19,800원</b> (비회원 24,800원) · 삼합 올인원(사주+관상+손금) 회원가 34,800원
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPayProduct("fortune_mini")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs sm:text-sm"
              >
                <Sparkles className="w-4 h-4" />
                2,900원 미니 패스로 2027 열기
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPayProduct("saju_deep")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-400/50 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-amber-700 dark:text-amber-300 font-bold text-xs sm:text-sm"
              >
                심층 사주 전체 해금 (19,800원)
              </button>
            </div>
          </div>
        )}
      </section>
      <FortunePaySheet
        product={payProduct}
        returnPath="/play/2027/"
        onClose={() => setPayProduct(null)}
        onPaid={(u) => {
          setPayProduct(null)
          if (OPENS_PAGE.includes(u.product)) setUnlocked(true)
        }}
      />
      {payNotice && <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-300">{payNotice}</p>}
    </div>
  )
}
