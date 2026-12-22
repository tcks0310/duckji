"use client"

import * as React from "react"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Bell, Calendar, CheckCircle2, Crown, Lock, Sparkles } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { fetchMyUnlocks } from "@/lib/fortune-pay"
import { fetchFortuneAlert, stopFortuneAlert } from "@/lib/fortune-alerts"
import { FortunePaySheet, useFortuneKpnReturn } from "@/components/fortune/fortune-pay-sheet"

// 이 화면을 여는 운세 상품
const OPENS_PAGE = ["fortune_mini", "saju_deep", "saju_samhap", "saju_samhap_upgrade"]

const DAILY_SUMMARIES = [
  {
    headline: "서두르기보다 흐름을 읽고 한 박자 쉬어갈 때 뜻밖의 귀인과 기회가 들어오는 날입니다.",
    color: "골드 · 딥블루",
    time: "오후 2시 ~ 5시",
    keyword: "정리 · 타이밍 · 귀인",
    caution: "오전 중 성급한 확답이나 충동 지출은 하루만 미뤄두세요.",
    element: "수",
    am: "오전에는 밀린 업무·메시지를 정리할수록 머리가 맑아지고 실수가 줄어듭니다.",
    pm: "오후 2시 이후 반가운 연락이나 제안이 들어오기 좋은 흐름입니다. 먼저 안부를 건네도 좋습니다.",
    love: "상대방의 짧은 말투에 의미를 과하게 부여하지 않으면 관계가 훨씬 편안해집니다.",
    money: "작은 고정 지출을 점검하면 이달 전체 현금 흐름이 눈에 띄게 안정됩니다.",
  },
  {
    headline: "미뤄두었던 결정을 실행에 옮기기 좋은 날, 작은 한 걸음이 큰 판을 바꿉니다.",
    color: "에메랄드 · 아이보리",
    time: "오전 10시 ~ 오후 1시",
    keyword: "결단 · 추진 · 돌파",
    caution: "주변 시선을 의식해 내 기준을 흔들지 마세요.",
    element: "목",
    am: "가장 중요한 일 1가지를 오전에 끝내면 하루 전체의 운기가 상승합니다.",
    pm: "협업이나 미팅에서 주도권을 잡기 좋습니다. 핵심 결론부터 간결하게 말하세요.",
    love: "솔직한 칭찬 한 마디가 어색한 공기를 단번에 녹여줍니다.",
    money: "정보를 먼저 확보한 쪽이 유리합니다. 계약·구매 전 조건 2가지만 더 비교하세요.",
  },
  {
    headline: "사람 사이에 온기가 돌고, 내 매력이 자연스럽게 드러나는 인기 상승의 날입니다.",
    color: "로즈골드 · 버건디",
    time: "오후 5시 ~ 8시",
    keyword: "인연 · 표현 · 주목",
    caution: "감정이 앞선 약속은 나중에 부담이 될 수 있으니 여지를 남겨두세요.",
    element: "화",
    am: "가벼운 산책이나 밝은 옷차림이 오늘의 기운을 확 끌어올립니다.",
    pm: "발표·면접·SNS·대면 미팅에서 좋은 인상을 남기기 최적의 타이밍입니다.",
    love: "썸이나 연인 사이에 설레는 대화가 오가기 쉽습니다. 먼저 가벼운 약속을 제안해 보세요.",
    money: "나를 위한 작은 투자(외모·도구·배움)가 더 큰 보상으로 돌아오는 날입니다.",
  },
  {
    headline: "흔들리지 않는 중심이 재물과 신뢰를 끌어당기는 단단한 안정의 날입니다.",
    color: "샌드베이지 · 앰버",
    time: "오후 1시 ~ 4시",
    keyword: "축적 · 신뢰 · 안정",
    caution: "완벽주의 때문에 시작을 늦추지 말고 70% 완성도로 먼저 공유하세요.",
    element: "토",
    am: "숫자·계약·일정표를 다시 확인하면 놓칠 뻔한 실속을 챙길 수 있습니다.",
    pm: "오랜 인연이나 기존 거래처에서 반가운 소식이 들려올 가능성이 높습니다.",
    love: "화려한 이벤트보다 진심 어린 배려와 일관된 연락이 점수를 크게 높입니다.",
    money: "큰돈이 나갈 유혹을 한 번만 참으면 다음 주 더 좋은 기회가 찾아옵니다.",
  },
  {
    headline: "복잡한 머릿속이 선명하게 정리되며, 핵심만 정확히 꿰뚫는 집중력의 날입니다.",
    color: "실버 · 화이트",
    time: "오전 9시 ~ 12시",
    keyword: "집중 · 성과 · 정리",
    caution: "말이 지나치게 직설적으로 들리지 않게 끝에 부드러운 한 마디를 덧붙이세요.",
    element: "금",
    am: "집중력이 최고조에 달합니다. 어려운 기획·문서·공부를 오전에 몰아치세요.",
    pm: "불필요한 관계나 일정을 깔끔하게 덜어낼수록 운의 통로가 넓어집니다.",
    love: "속마음을 돌려 말하기보다 원하는 바를 담백하게 표현할 때 오해가 풀립니다.",
    money: "실속 있는 선택이 빛을 발합니다. 가성비와 장기 가치를 함께 따져보세요.",
  },
]

function hashSeed(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0
  }
  return h
}

export function DailyFortuneClient() {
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

  const todayIso = useMemo(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  }, [])
  const todayLabel = useMemo(
    () => new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" }),
    []
  )

  useEffect(() => {
    try {
      const savedBirth = JSON.parse(localStorage.getItem("duckji_saju_last_input") || "{}")
      if (savedBirth?.birth) setBirth(String(savedBirth.birth))
      const loggedIn = Boolean(localStorage.getItem("dukji_user"))
      setIsMember(loggedIn)
      if (localStorage.getItem("duckji_daily_alimtalk") === "1") setAlimSaved(true)
      if (loggedIn)
        fetchFortuneAlert("daily").then((on) => {
          if (on === null) return
          setAlimSaved(on)
          if (on) localStorage.setItem("duckji_daily_alimtalk", "1")
          else localStorage.removeItem("duckji_daily_alimtalk")
        })

      // 회원 열람권 + 이 브라우저의 비회원 열람권 (서버가 결제를 확인한 것만)
      fetchMyUnlocks().then((list) => setUnlocked(list.some((u) => OPENS_PAGE.includes(u.product))))
    } catch {}
  }, [])

  const fortune = useMemo(() => {
    const seed = hashSeed(`${todayIso}|${birth || "guest"}`)
    return DAILY_SUMMARIES[seed % DAILY_SUMMARIES.length]
  }, [todayIso, birth])

  const score = useMemo(() => {
    const seed = hashSeed(`score|${todayIso}|${birth || "guest"}`)
    return 76 + (seed % 21) // 76 ~ 96점
  }, [todayIso, birth])

  const handleSaveBirth = (v: string) => {
    setBirth(v)
    try {
      const prev = JSON.parse(localStorage.getItem("duckji_saju_last_input") || "{}")
      localStorage.setItem("duckji_saju_last_input", JSON.stringify({ ...prev, birth: v }))
    } catch {}
  }

  const handleAlimOptIn = async () => {
    if (!isMember) {
      window.location.href = "/login/?next=%2Fplay%2Fdaily%2F"
      return
    }
    setAlimBusy(true)
    try {
      const res = await apiFetch("/api/fortune/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "daily_alimtalk",
          title: `오늘의 운세 알림 신청 (${birth || "생년월일 미입력"})`,
          summary: "매일 오전 8시 무료 오늘의 운세 알림 수신 신청",
          yongsin: fortune.element,
          payload: { birth, subscribedAt: todayIso },
        }),
      })
      if (res.ok) {
        localStorage.setItem("duckji_daily_alimtalk", "1")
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
      if (await stopFortuneAlert("daily")) {
        localStorage.removeItem("duckji_daily_alimtalk")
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
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-400/35">
          <Calendar className="w-3.5 h-3.5" />
          {todayLabel} · DAILY FORTUNE
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">오늘의 운세</h1>
        <p className="text-sm text-zinc-700 dark:text-zinc-300 break-keep">
          생년월일을 입력하면 <b>오늘의 무료 총운</b>이 즉시 계산됩니다. 회원가입 시 매일 아침{" "}
          <b>덕지 무료 알림</b>으로 보내드리며, 링크로 들어와 시간대별 심층 추가풀이까지 이어볼 수 있어요.
        </p>
      </header>

      {/* 생년월일 입력 바 */}
      <section className="rounded-2xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-4 sm:p-5 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <label htmlFor="dailyBirth" className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            내 생년월일 (양력 · 입력 즉시 오늘의 맞춤 운세 반영)
          </label>
          <input
            id="dailyBirth"
            type="date"
            value={birth}
            onChange={(e) => handleSaveBirth(e.target.value)}
            className="w-full max-w-xs px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="text-right">
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">오늘의 종합 운세 지수</div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300">{score}점</div>
        </div>
      </section>

      {/* 무료 오늘의 총운 */}
      <section className="rounded-2xl border border-amber-400/40 bg-white/90 dark:bg-zinc-950/90 p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
            ☀️ {birth ? `${birth} 생` : "오늘의"} 무료 총운 요약
          </span>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/30">
            100% 무료 공개
          </span>
        </div>
        <p className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white leading-relaxed break-keep">“{fortune.headline}”</p>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-3">
            <div className="text-zinc-500 dark:text-zinc-400">오늘의 행운색</div>
            <div className="mt-1 font-extrabold text-amber-700 dark:text-amber-300">{fortune.color}</div>
          </div>
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-3">
            <div className="text-zinc-500 dark:text-zinc-400">행운의 시간대</div>
            <div className="mt-1 font-extrabold text-zinc-900 dark:text-white">{fortune.time}</div>
          </div>
          <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-3">
            <div className="text-zinc-500 dark:text-zinc-400">오늘의 키워드</div>
            <div className="mt-1 font-extrabold text-sky-700 dark:text-sky-300">{fortune.keyword}</div>
          </div>
        </div>
        <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          <b>⚠️ 오늘 피해야 할 실수:</b> {fortune.caution}
        </div>
      </section>

      {/* 무료 알림 신청 카드 */}
      <section className="rounded-2xl border border-yellow-400/35 bg-gradient-to-r from-yellow-500/10 via-white dark:via-zinc-900/80 to-white dark:to-zinc-950 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-yellow-700 dark:text-yellow-300">
            <Bell className="w-4 h-4" />
            회원 전용 · 매일 아침 무료 덕지 알림
          </div>
          <p className="text-sm font-bold text-zinc-900 dark:text-white break-keep">
            회원가입해 두시면 매일 아침 8시에 오늘의 운세 알림을 덕지 알림함과 앱 푸시로 보내드려요.
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            알림 링크를 눌러 들어오면 시간대별 재물·연애 심층 추가풀이까지 원클릭으로 이어볼 수 있습니다.
          </p>
        </div>
        {alimSaved ? (
          <div className="flex flex-col items-end gap-1">
            <div className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">
              <CheckCircle2 className="w-4 h-4" />
              매일 무료 알림 신청 완료
            </div>
            {isMember && (
              <button
                type="button"
                disabled={alimBusy}
                onClick={handleAlimStop}
                className="text-xs text-zinc-500 dark:text-zinc-400 underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                알림 그만 받기
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={alimBusy}
            onClick={handleAlimOptIn}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEE500] hover:bg-[#f5dc00] text-[#191919] font-black text-sm transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {isMember ? (alimBusy ? "신청 중..." : "무료 알림 신청하기") : "10초 가입하고 알림 받기"}
          </button>
        )}
      </section>

      {/* 유료 심층 추가풀이 (해금 여부에 따라 확실히 구분) */}
      <section
        className={`rounded-2xl border p-6 space-y-4 relative overflow-hidden ${
          unlocked
            ? "border-amber-400 bg-gradient-to-br from-amber-50 dark:from-amber-950/35 via-white dark:via-zinc-950 to-white dark:to-zinc-950 shadow-[0_0_24px_rgba(245,195,106,0.16)]"
            : "border-black/10 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70"
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-sm">
            {unlocked ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            {unlocked ? "👑 PREMIUM · 오늘의 시간대별·재물·연애 심층 풀이" : "시간대별 · 재물 · 연애 심층 추가풀이"}
          </div>
          {unlocked && (
            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-zinc-950">
              심층 사주 해금 회원 무료 열람
            </span>
          )}
        </div>

        <div className="relative">
          <div className={`grid sm:grid-cols-2 gap-3 text-sm ${unlocked ? "" : "blur-[5px] select-none pointer-events-none opacity-45"}`}>
            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-sky-700 dark:text-sky-300">🌅 오전 흐름</div>
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{fortune.am}</p>
            </div>
            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-amber-700 dark:text-amber-300">🌇 오후·저녁 흐름</div>
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{fortune.pm}</p>
            </div>
            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-rose-600 dark:text-rose-300">💘 오늘의 연애·대인</div>
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{fortune.love}</p>
            </div>
            <div className="rounded-xl border border-black/10 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 p-4 space-y-1">
              <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">💰 오늘의 재물·실속</div>
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{fortune.money}</p>
            </div>
          </div>

          {!unlocked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 bg-white/70 dark:bg-zinc-950/70 rounded-xl gap-3">
              <p className="text-sm sm:text-base font-black text-zinc-900 dark:text-white break-keep">
                오전·오후 시간대별 흐름 + 오늘의 재물·연애 맞춤 풀이를 바로 열어보세요
              </p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 break-keep">
                심층 사주풀이(CH 03~08)를 해금하시면 오늘의 심층 추가풀이도 매일 무제한으로 함께 열립니다.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPayProduct("fortune_mini")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs sm:text-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  미니 패스 2,900원으로 바로 열기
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
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-black/10 dark:border-zinc-800/80 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">
            오늘 나에게 필요한 보완 기운: <b className="text-amber-700 dark:text-amber-300">{fortune.element} 기운</b>
          </span>
          <Link href="/play/objet/" className="font-extrabold text-emerald-700 dark:text-emerald-300 hover:underline">
            오늘의 개운 오브제 보러가기 →
          </Link>
        </div>
      </section>
      <FortunePaySheet
        product={payProduct}
        returnPath="/play/daily/"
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
