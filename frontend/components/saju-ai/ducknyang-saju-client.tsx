"use client"

import * as React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { useMemberPoints, loadPoints } from "@/lib/member-points"
import {
  BRANCH_MAIN_STEM,
  CARD_META,
  CHEONGAN_HANJA,
  CHEONGAN_KOR,
  GRID_ORDER,
  JIJANGGAN,
  JIJI_HANJA,
  JIJI_KOR,
  STEMS,
  fetchSajuCoins,
  get12Sinsal,
  get12Unseong,
  getBaseDateContext,
  getTenGod,
  requestSajuAnalyze,
  requestSajuConsult,
  todayKstYmd,
  type AnalyzedCard,
  type Gender,
  type SajuAnalysis,
  type SajuPillars,
} from "@/lib/ducknyang-saju"

const SHARE_URL = "https://www.duckji.com/play/ducknyang-saju/"

const TIME_OPTIONS = [
  { value: -1, label: "시간 모름" },
  { value: 0, label: "자시 (23:30~01:29)" },
  { value: 1, label: "축시 (01:30~03:29)" },
  { value: 2, label: "인시 (03:30~05:29)" },
  { value: 3, label: "묘시 (05:30~07:29)" },
  { value: 4, label: "진시 (07:30~09:29)" },
  { value: 5, label: "사시 (09:30~11:29)" },
  { value: 6, label: "오시 (11:30~13:29)" },
  { value: 7, label: "미시 (13:30~15:29)" },
  { value: 8, label: "신시 (15:30~17:29)" },
  { value: 9, label: "유시 (17:30~19:29)" },
  { value: 10, label: "술시 (19:30~21:29)" },
  { value: 11, label: "해시 (21:30~23:29)" },
]

const STEM_COLOR = [
  "text-emerald-400", "text-emerald-400",
  "text-rose-400", "text-rose-400",
  "text-amber-400", "text-amber-400",
  "text-slate-200", "text-slate-200",
  "text-sky-400", "text-sky-400",
]
const BRANCH_COLOR = [
  "text-sky-400", "text-amber-400", "text-emerald-400", "text-emerald-400",
  "text-amber-400", "text-rose-400", "text-rose-400", "text-amber-400",
  "text-slate-200", "text-slate-200", "text-amber-400", "text-sky-400",
]

type ChatMessage = {
  id: string
  role: "user" | "bot"
  html?: string
  text?: string
  vip?: boolean
}

type ModalState =
  | null
  | { type: "card"; card: AnalyzedCard }
  | { type: "final_locked" }
  | { type: "final"; card: AnalyzedCard }
  | { type: "share"; text: string }

export function DucknyangSajuClient() {
  const router = useRouter()
  const { balance: memberBalance } = useMemberPoints()

  const [mode, setMode] = useState<"birth" | "manual">("birth")
  const [calType, setCalType] = useState<"solar" | "lunar" | "leap">("lunar")
  const [gender, setGender] = useState<Gender>("F")
  const [birthDate, setBirthDate] = useState("1981-07-13")
  const [timeIdx, setTimeIdx] = useState<number>(11)
  const [manual, setManual] = useState<{
    yearS: number; yearB: number; monthS: number; monthB: number
    dayS: number; dayB: number; hourS: number; hourB: number
  }>({ yearS: 7, yearB: 9, monthS: 1, monthB: 7, dayS: 4, dayB: 0, hourS: 7, hourB: 9 })

  const [saju, setSaju] = useState<SajuPillars | null>(null)
  const [analysis, setAnalysis] = useState<SajuAnalysis | null>(null)
  const [cards, setCards] = useState<AnalyzedCard[]>([])
  const [baseDate, setBaseDate] = useState<string>(todayKstYmd())
  const [solarHint, setSolarHint] = useState("")
  const [loading, setLoading] = useState(false)

  const [opened, setOpened] = useState<number[]>([])
  const [finalForceUnlocked, setFinalForceUnlocked] = useState(false)

  const [coins, setCoins] = useState<number | null>(null)
  const [chatTier, setChatTier] = useState<"light" | "deep">("light")
  const [chatInput, setChatInput] = useState("")
  const [chatLog, setChatLog] = useState<ChatMessage[]>([])
  const [chatBusy, setChatBusy] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const [modal, setModal] = useState<ModalState>(null)
  const [toast, setToast] = useState("")

  const showToast = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(""), 2400)
    return () => clearTimeout(t)
  }, [toast])

  // 코인 잔액 동기화 (회원 DP 연동)
  useEffect(() => {
    if (typeof memberBalance === "number") {
      setCoins(memberBalance)
    } else {
      fetchSajuCoins().then((c) => {
        if (typeof c === "number") setCoins(c)
      })
    }
  }, [memberBalance])

  const loadProgress = () => {
    const list: number[] = []
    try {
      for (let i = 0; i < 8; i++) {
        if (localStorage.getItem(`dy_open_${i}`) === "1") list.push(i)
      }
      setFinalForceUnlocked(localStorage.getItem("dy_final_unlock") === "1")
    } catch {}
    setOpened(list)
  }

  const resetOpenProgress = () => {
    try {
      for (let i = 0; i < 8; i++) localStorage.removeItem(`dy_open_${i}`)
      localStorage.removeItem("dy_final_unlock")
    } catch {}
    setOpened([])
    setFinalForceUnlocked(false)
    setChatLog([])
  }

  const syncManualFromSaju = (s: SajuPillars) => {
    setManual({
      yearS: s.year.stem,
      yearB: s.year.branch,
      monthS: s.month.stem,
      monthB: s.month.branch,
      dayS: s.day.stem,
      dayB: s.day.branch,
      hourS: s.hour ? s.hour.stem : -1,
      hourB: s.hour ? s.hour.branch : -1,
    })
  }

  const runAnalyzeBirth = useCallback(
    async (cType: "solar" | "lunar" | "leap", bDate: string, tIdx: number, g: Gender) => {
      setLoading(true)
      const res = await requestSajuAnalyze({
        mode: "birth",
        birth: { calendar: cType, date: bDate, timeIndex: tIdx },
        gender: g,
        baseDate: todayKstYmd(),
      })
      setLoading(false)
      if (!res.ok) {
        showToast(res.message)
        return
      }
      setSaju(res.data.saju)
      setAnalysis(res.data.analysis)
      setCards(res.data.cards)
      setBaseDate(res.data.baseDate)
      setSolarHint(res.data.saju.solar?.label || "")
      syncManualFromSaju(res.data.saju)
      try {
        localStorage.setItem("dy_cal_type", cType)
        localStorage.setItem("dy_gender", g)
        localStorage.setItem("dy_birth", bDate)
        localStorage.setItem("dy_time_idx", String(tIdx))
        localStorage.removeItem("dy_manual_saju")
      } catch {}
    },
    [showToast]
  )

  const runAnalyzeManual = useCallback(
    async (s: SajuPillars, g: Gender, bYear: number) => {
      setLoading(true)
      const res = await requestSajuAnalyze({
        mode: "manual",
        saju: s,
        gender: g,
        birthYear: bYear,
        baseDate: todayKstYmd(),
      })
      setLoading(false)
      if (!res.ok) {
        showToast(res.message)
        return
      }
      setSaju(res.data.saju)
      setAnalysis(res.data.analysis)
      setCards(res.data.cards)
      setBaseDate(res.data.baseDate)
      setSolarHint("직접 선택한 8글자 명식 기준")
      syncManualFromSaju(res.data.saju)
      try {
        localStorage.setItem("dy_manual_saju", JSON.stringify(s))
        localStorage.setItem("dy_gender", g)
      } catch {}
    },
    [showToast]
  )

  // 초기 복원
  useEffect(() => {
    loadProgress()
    let initCal: "solar" | "lunar" | "leap" = "lunar"
    let initGender: Gender = "F"
    let initBirth = "1981-07-13"
    let initTime = 11
    let savedManualRaw: string | null = null
    try {
      const c = localStorage.getItem("dy_cal_type")
      if (c === "solar" || c === "lunar" || c === "leap") initCal = c
      const g = localStorage.getItem("dy_gender")
      if (g === "M" || g === "F") initGender = g
      initBirth = localStorage.getItem("dy_birth") || "1981-07-13"
      const t = localStorage.getItem("dy_time_idx")
      if (t !== null && !Number.isNaN(Number(t))) initTime = Number(t)
      savedManualRaw = localStorage.getItem("dy_manual_saju")
    } catch {}
    setCalType(initCal)
    setGender(initGender)
    setBirthDate(initBirth)
    setTimeIdx(initTime)

    // 결제 후 복귀 알림 (?paid=saju_light | saju_deep)
    const q = new URLSearchParams(window.location.search)
    const paid = q.get("paid")
    if (paid === "saju_light" || paid === "saju_deep") {
      setChatTier(paid === "saju_deep" ? "deep" : "light")
      loadPoints()
      showToast("결제가 완료되었어요! 아래에서 덕순이 교수님께 바로 질문해 보세요 🔮")
    }

    if (savedManualRaw) {
      try {
        const parsed = JSON.parse(savedManualRaw) as SajuPillars
        runAnalyzeManual(parsed, initGender, Number(initBirth.split("-")[0]) || 1981)
        return
      } catch {}
    }
    runAnalyzeBirth(initCal, initBirth, initTime, initGender)
  }, [runAnalyzeBirth, runAnalyzeManual, showToast])

  const baseCtx = useMemo(() => getBaseDateContext(baseDate), [baseDate])
  const isFinalUnlocked = opened.length >= 8 || finalForceUnlocked

  const handleGenderChange = (nextGender: Gender) => {
    setGender(nextGender)
    setChatLog([])
    try {
      localStorage.setItem("dy_gender", nextGender)
    } catch {}
    if (saju) {
      if (mode === "manual") {
        runAnalyzeManual(saju, nextGender, Number(birthDate.split("-")[0]) || 1981)
      } else {
        runAnalyzeBirth(calType, birthDate, timeIdx, nextGender)
      }
    }
  }

  const handleCalTypeChange = (nextCal: "solar" | "lunar" | "leap") => {
    setCalType(nextCal)
    setChatLog([])
    if (/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      runAnalyzeBirth(nextCal, birthDate, timeIdx, gender)
    }
  }

  const handleBirthDateChange = (nextDate: string) => {
    setBirthDate(nextDate)
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      const y = Number(nextDate.slice(0, 4))
      if (y >= 1900 && y <= 2100) {
        setChatLog([])
        runAnalyzeBirth(calType, nextDate, timeIdx, gender)
      }
    }
  }

  const handleTimeIdxChange = (nextTime: number) => {
    setTimeIdx(nextTime)
    setChatLog([])
    if (/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      runAnalyzeBirth(calType, birthDate, nextTime, gender)
    }
  }

  const handleCalcDate = () => {
    resetOpenProgress()
    runAnalyzeBirth(calType, birthDate, timeIdx, gender)
    showToast("새 명식 적용 완료! 1번부터 다시 열어보세요 ✨")
  }

  const handleApplyManual = () => {
    resetOpenProgress()
    const nextSaju: SajuPillars = {
      year: { stem: manual.yearS, branch: manual.yearB },
      month: { stem: manual.monthS, branch: manual.monthB },
      day: { stem: manual.dayS, branch: manual.dayB },
      hour: manual.hourS >= 0 && manual.hourB >= 0 ? { stem: manual.hourS, branch: manual.hourB } : null,
    }
    runAnalyzeManual(nextSaju, gender, Number(birthDate.split("-")[0]) || 1981)
    showToast("새 8글자 명식 적용 완료! 1번부터 다시 열어보세요 ✨")
  }

  const openCard = (idx: number) => {
    if (!opened.includes(idx)) {
      const next = [...opened, idx]
      setOpened(next)
      try {
        localStorage.setItem(`dy_open_${idx}`, "1")
      } catch {}
    }
    const card = cards[idx]
    if (card) setModal({ type: "card", card })
  }

  const openFinal = () => {
    if (!isFinalUnlocked) {
      setModal({ type: "final_locked" })
      return
    }
    const finalCard = cards[8]
    if (finalCard) setModal({ type: "final", card: finalCard })
  }

  const openShare = async () => {
    if (!saju || !analysis) return
    const s = STEMS[saju.day.stem]
    const pText =
      `${CHEONGAN_KOR[saju.year.stem]}${JIJI_KOR[saju.year.branch]}년 ${CHEONGAN_KOR[saju.month.stem]}${JIJI_KOR[saju.month.branch]}월 ${CHEONGAN_KOR[saju.day.stem]}${JIJI_KOR[saju.day.branch]}일` +
      (saju.hour ? ` ${CHEONGAN_KOR[saju.hour.stem]}${JIJI_KOR[saju.hour.branch]}시` : "")
    const text = `[실전 명리·타로·심리학 · 덕순이 교수님]\n원국: ${pText} (${analysis.gyeok}·${analysis.strength})\n용신/희신: ${analysis.yongsin} / ${analysis.heesin}\n내 물상: ${s.emoji} ${s.key}(${s.hanja}) - ${s.title}\n특수기운: ${analysis.sals.join(", ") || "오행균형"}\n한 줄 밈: "${s.cards[7].meme}"\n성공 치트키: ${s.final.fit}\n\n▶ 내 사주도 무료로 보기: ${SHARE_URL}`

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "덕순이의 AI 사주 풀이 · 운명 치트키 9", text, url: SHARE_URL })
        return
      } catch {}
    }
    setModal({ type: "share", text })
  }

  const handleSendChat = async () => {
    const q = chatInput.trim()
    if (!q) {
      showToast("궁금한 내용을 먼저 입력해 주세요.")
      return
    }
    if (!saju || !analysis || chatBusy) return

    const cost: 10 | 39 = chatTier === "deep" ? 39 : 10
    setChatBusy(true)
    try {
      // 질문 시점에 입력값(생년월일 또는 8글자 수동 선택)과 명식이 어긋나지 않도록 최신 명식 보장
      let activeSaju = saju
      let activeAnalysis = analysis
      let activeBaseDate = baseDate
      if (mode === "manual") {
        const currentManual: SajuPillars = {
          year: { stem: manual.yearS, branch: manual.yearB },
          month: { stem: manual.monthS, branch: manual.monthB },
          day: { stem: manual.dayS, branch: manual.dayB },
          hour: manual.hourS >= 0 && manual.hourB >= 0 ? { stem: manual.hourS, branch: manual.hourB } : null,
        }
        const changed =
          currentManual.year.stem !== saju.year.stem ||
          currentManual.year.branch !== saju.year.branch ||
          currentManual.month.stem !== saju.month.stem ||
          currentManual.month.branch !== saju.month.branch ||
          currentManual.day.stem !== saju.day.stem ||
          currentManual.day.branch !== saju.day.branch ||
          (currentManual.hour?.stem ?? -1) !== (saju.hour?.stem ?? -1) ||
          (currentManual.hour?.branch ?? -1) !== (saju.hour?.branch ?? -1)
        if (changed) {
          const synced = await requestSajuAnalyze({
            mode: "manual",
            saju: currentManual,
            gender,
            birthYear: Number(birthDate.split("-")[0]) || 1981,
            baseDate: todayKstYmd(),
          })
          if (synced.ok) {
            activeSaju = synced.data.saju
            activeAnalysis = synced.data.analysis
            activeBaseDate = synced.data.baseDate
            setSaju(synced.data.saju)
            setAnalysis(synced.data.analysis)
            setCards(synced.data.cards)
            setBaseDate(synced.data.baseDate)
          }
        }
      }

      const res = await requestSajuConsult({
        saju: activeSaju,
        analysis: activeAnalysis,
        question: q,
        tier: chatTier,
        coins: cost,
        gender,
        birthYear: Number(birthDate.split("-")[0]) || 1981,
        baseDate: activeBaseDate,
      })

      if (!res.ok) {
        if (res.code === "unauthorized") {
          showToast("로그인 후 이용하실 수 있어요! 로그인 화면으로 이동할게요.")
          router.push("/login/")
          return
        }
        if (res.code === "insufficient_coins") {
          showToast(`코인이 부족해요 (필요: ${cost}코인) — 마이페이지 DP 충전에서 충전할 수 있어요!`)
          return
        }
        showToast(res.message)
        return
      }

      if (res.source === "server") {
        setCoins(res.data.coinsAfter)
        loadPoints()
      }

      setChatLog((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: "user", text: q },
        { id: res.data.answerId, role: "bot", html: res.data.answerHtml, vip: chatTier === "deep" },
      ])
      setChatInput("")
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60)
    } finally {
      setChatBusy(false)
    }
  }

  const quickPrompts =
    gender === "F"
      ? [
          "남편(배우자) 속마음과 우리 궁합 흐름은?",
          "자녀운과 올해 돈 모이는 타이밍 알려줘",
          "직장 이직 vs 현재 자리, 뭐가 맞을까요?",
          "건강과 멘탈, 지금 가장 조심할 점은?",
        ]
      : [
          "직장 승진·이직·내 사업, 언제 터질까요?",
          "지금 만나는/다가올 인연(여자) 운은?",
          "올해 돈 버는 수단과 투자 타이밍 알려줘",
          "건강과 스트레스, 지금 가장 챙길 부분은?",
        ]

  const dayStemInfo = saju ? STEMS[saju.day.stem] : null

  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="ducknyang-saju" />

      <main className="flex-1 w-full max-w-[1080px] mx-auto px-3.5 sm:px-6 pt-5 pb-20">
        {/* Hero */}
        <header className="text-center pb-5">
          <div className="flex justify-center gap-2 flex-wrap mb-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold bg-purple-500/15 text-purple-300 border border-purple-400/35">
              ✨ 덕지·덕순 도사 실전사주풀이
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35">
              🎓 실전 명리 · 타로 · 심리학 전공
            </span>
          </div>
          <h1 className="text-[clamp(21px,4.5vw,31px)] font-extrabold tracking-tight leading-snug text-white mb-2">
            덕순이 교수님이 풀어드리는
            <br />
            프리미엄 실전 사주 · 운명 치트키 9
          </h1>
          <p className="text-[13.5px] text-zinc-300/90 max-w-2xl mx-auto break-keep">
            정통 명리·온도(조후)·대운 개고와 타로·심리 상담학이 만난 1:1 맞춤 풀이 · 바깥 8칸을 열고{" "}
            <b className="text-amber-300">[최종 9번]</b>을 확인하세요.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[375px_1fr] gap-5 items-start">
          {/* 왼쪽: 입력 & 만세력 원국 & 운의 흐름 & 본성 카드 */}
          <aside className="rounded-[18px] bg-[#161423]/92 border border-amber-400/20 p-4 shadow-2xl backdrop-blur-md space-y-3">
            {/* 입력 모드 탭 */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode("birth")}
                className={`py-2 rounded-[10px] border text-[12.5px] font-bold transition-colors ${
                  mode === "birth"
                    ? "bg-amber-400 text-[#111] border-amber-400"
                    : "bg-[#201d34] text-zinc-300 border-white/10 hover:text-white"
                }`}
              >
                📅 생년월일시 입력
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`py-2 rounded-[10px] border text-[12.5px] font-bold transition-colors ${
                  mode === "manual"
                    ? "bg-amber-400 text-[#111] border-amber-400"
                    : "bg-[#201d34] text-zinc-300 border-white/10 hover:text-white"
                }`}
              >
                ✍️ 8글자 직접 선택
              </button>
            </div>

            {/* 성별 선택 */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleGenderChange("F")}
                className={`py-1.5 rounded-[9px] border text-xs font-bold transition-colors ${
                  gender === "F"
                    ? "bg-amber-500/15 text-amber-300 border-amber-400"
                    : "bg-[#201d34] text-zinc-400 border-white/10"
                }`}
              >
                👩 여성
              </button>
              <button
                type="button"
                onClick={() => handleGenderChange("M")}
                className={`py-1.5 rounded-[9px] border text-xs font-bold transition-colors ${
                  gender === "M"
                    ? "bg-amber-500/15 text-amber-300 border-amber-400"
                    : "bg-[#201d34] text-zinc-400 border-white/10"
                }`}
              >
                👨 남성
              </button>
            </div>

            {mode === "birth" ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["solar", "양력"],
                      ["lunar", "음력(평달)"],
                      ["leap", "음력(윤달)"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleCalTypeChange(id)}
                      className={`py-1.5 rounded-[9px] border text-xs font-bold transition-colors ${
                        calType === id
                          ? "bg-purple-500/25 text-purple-200 border-purple-400"
                          : "bg-[#201d34] text-zinc-400 border-white/10"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => handleBirthDateChange(e.target.value)}
                    aria-label="생년월일"
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-[11px] border border-white/10 bg-[#201d34] text-white text-[13px] font-semibold [color-scheme:dark]"
                  />
                  <select
                    value={timeIdx}
                    onChange={(e) => handleTimeIdxChange(Number(e.target.value))}
                    aria-label="태어난 시간"
                    className="w-[132px] px-2 py-2 rounded-[11px] border border-white/10 bg-[#201d34] text-white text-xs font-semibold [color-scheme:dark]"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleCalcDate}
                  disabled={loading}
                  className="w-full py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {loading ? "명식 계산 중..." : "내 사주 · 대운 풀어보기"}
                </button>
                {solarHint && <p className="text-[11.5px] text-zinc-400 text-center">{solarHint}</p>}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {(
                    [
                      { label: "시주", sKey: "hourS", bKey: "hourB", allowNull: true },
                      { label: "일주(나)", sKey: "dayS", bKey: "dayB", highlight: true },
                      { label: "월주", sKey: "monthS", bKey: "monthB" },
                      { label: "연주", sKey: "yearS", bKey: "yearB" },
                    ] as const
                  ).map((col) => (
                    <div key={col.label} className="flex flex-col gap-1">
                      <span className={`text-[11px] font-bold ${"highlight" in col && col.highlight ? "text-amber-400" : "text-zinc-400"}`}>
                        {col.label}
                      </span>
                      <select
                        value={manual[col.sKey]}
                        onChange={(e) => setManual((m) => ({ ...m, [col.sKey]: Number(e.target.value) }))}
                        className="py-1.5 px-0.5 rounded-lg border border-white/10 bg-[#201d34] text-white text-[11.5px] text-center [color-scheme:dark]"
                      >
                        {"allowNull" in col && col.allowNull && <option value={-1}>모름</option>}
                        {CHEONGAN_KOR.map((k, i) => (
                          <option key={k} value={i}>
                            {k}({CHEONGAN_HANJA[i]})
                          </option>
                        ))}
                      </select>
                      <select
                        value={manual[col.bKey]}
                        onChange={(e) => setManual((m) => ({ ...m, [col.bKey]: Number(e.target.value) }))}
                        className="py-1.5 px-0.5 rounded-lg border border-white/10 bg-[#201d34] text-white text-[11.5px] text-center [color-scheme:dark]"
                      >
                        {"allowNull" in col && col.allowNull && <option value={-1}>모름</option>}
                        {JIJI_KOR.map((k, i) => (
                          <option key={k} value={i}>
                            {k}({JIJI_HANJA[i]})
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleApplyManual}
                  disabled={loading}
                  className="w-full py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                >
                  선택한 8글자로 풀이하기
                </button>
                <p className="text-[11.5px] text-zinc-400 text-center">만세력 글자를 직접 선택해 보실 수 있어요.</p>
              </div>
            )}

            {/* 사주 4기둥 */}
            {saju && analysis && (
              <>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: "시주", data: saju.hour, me: false },
                    { label: "일주(나)", data: saju.day, me: true },
                    { label: "월주", data: saju.month, me: false },
                    { label: "연주", data: saju.year, me: false },
                  ].map((c) => {
                    if (!c.data) {
                      return (
                        <div key={c.label} className="rounded-xl border border-white/10 bg-[#201d34] py-2 px-1 text-center">
                          <div className="text-[10px] font-bold text-zinc-400">{c.label}</div>
                          <div className="text-[17px] font-extrabold text-zinc-500 my-1">?</div>
                          <div className="text-[10.5px] text-zinc-400">미입력</div>
                        </div>
                      )
                    }
                    const ds = saju.day.stem
                    const tgTop = c.me ? "일간(나)" : getTenGod(ds, c.data.stem)
                    const tgBot = getTenGod(ds, BRANCH_MAIN_STEM[c.data.branch])
                    const un = get12Unseong(ds, c.data.branch)
                    const ssY = get12Sinsal(saju.year.branch, c.data.branch)
                    const ssD = get12Sinsal(saju.day.branch, c.data.branch)
                    const jjg = JIJANGGAN[c.data.branch].map((x) => CHEONGAN_KOR[x]).join("")
                    return (
                      <div
                        key={c.label}
                        className={`rounded-xl py-2 px-1 text-center border ${
                          c.me ? "border-amber-400 bg-amber-500/15" : "border-white/10 bg-[#201d34]"
                        }`}
                      >
                        <div className={`text-[10px] font-bold mb-0.5 ${c.me ? "text-amber-300" : "text-zinc-400"}`}>{c.label}</div>
                        <div className="text-[10px] font-bold text-zinc-300">{tgTop}</div>
                        <div className="text-[17px] font-extrabold leading-tight my-0.5">
                          <span className={STEM_COLOR[c.data.stem]}>{CHEONGAN_HANJA[c.data.stem]}</span>
                          <span className={BRANCH_COLOR[c.data.branch]}>{JIJI_HANJA[c.data.branch]}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-zinc-300">
                          {CHEONGAN_KOR[c.data.stem]}
                          {JIJI_KOR[c.data.branch]} · {tgBot}
                        </div>
                        <div className="text-[9.5px] text-zinc-400 mt-1 pt-1 border-t border-dashed border-white/10 leading-snug">
                          {un} · 년{ssY}/일{ssD}
                          <br />
                          지장간({jjg})
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* 운의 흐름 (대운/세운/월운/일운) */}
                <div className="rounded-[13px] border border-white/10 bg-[#201d34] p-2.5 space-y-2">
                  <div className="flex justify-between text-[11.5px] font-extrabold text-amber-300">
                    <span>⏳ 오늘({baseCtx.dateDot}) 기준 운의 흐름</span>
                    <span>
                      {analysis.daeun.nowAge}세 · {analysis.daeun.startAge}대운 ({analysis.daeun.forward ? "순행" : "역행"})
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div className="rounded-lg border border-white/10 bg-[#161423] py-1.5 px-1">
                      <div className="text-[10px] text-zinc-400">현재 대운</div>
                      <div className="text-[13px] font-extrabold text-white">
                        {CHEONGAN_KOR[analysis.nowDaeun.stem]}
                        {JIJI_KOR[analysis.nowDaeun.branch]}
                      </div>
                      <div className="text-[9.5px] text-amber-300">{analysis.nowDaeun.age}세~</div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#161423] py-1.5 px-1">
                      <div className="text-[10px] text-zinc-400">{baseCtx.nowYear} 세운</div>
                      <div className="text-[12px] font-extrabold text-white">{analysis.seun.label}</div>
                      <div className="text-[9.5px] text-amber-300">{getTenGod(saju.day.stem, analysis.seun.stem)}</div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#161423] py-1.5 px-1">
                      <div className="text-[10px] text-zinc-400">이달 월운</div>
                      <div className="text-[12px] font-extrabold text-white">{analysis.wolun.label}</div>
                      <div className="text-[9.5px] text-amber-300">{getTenGod(saju.day.stem, analysis.wolun.stem)}</div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-[#161423] py-1.5 px-1">
                      <div className="text-[10px] text-zinc-400">오늘 일운</div>
                      <div className="text-[12px] font-extrabold text-white">{analysis.ilun.label}</div>
                      <div className="text-[9.5px] text-amber-300">{getTenGod(saju.day.stem, analysis.ilun.stem)}</div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {analysis.daeun.list.map((d) => {
                      const isNow = d.age === analysis.nowDaeun.age && d.stem === analysis.nowDaeun.stem
                      return (
                        <div
                          key={d.age}
                          className={`shrink-0 px-2 py-1 rounded-lg text-[11px] text-center border ${
                            isNow
                              ? "border-amber-400 bg-amber-500/20 text-white font-extrabold"
                              : "border-white/10 bg-[#161423] text-zinc-400"
                          }`}
                        >
                          {d.age}세
                          <br />
                          {CHEONGAN_KOR[d.stem]}
                          {JIJI_KOR[d.branch]}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* 분석 태그 */}
                <div className="flex flex-wrap gap-1.5 justify-center">
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-amber-400/45 text-amber-300">
                    {analysis.gyeok} ({analysis.strength})
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-amber-400/45 text-amber-300">
                    용신 {analysis.yongsin}
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-white/10 text-zinc-200">
                    희신 {analysis.heesin}
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-white/10 text-zinc-300">
                    기신 {analysis.gisin}
                  </span>
                  {analysis.sals.map((s) => (
                    <span key={s} className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-purple-400/45 text-purple-300">
                      {s}
                    </span>
                  ))}
                  {analysis.relations.slice(0, 4).map((r) => (
                    <span key={r} className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#201d34] border border-purple-400/45 text-purple-300">
                      {r}
                    </span>
                  ))}
                </div>

                {/* 본성 카드 */}
                {dayStemInfo && (
                  <div className="rounded-[14px] bg-[#201d34] border border-white/10 p-3">
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <div className="w-[42px] h-[42px] rounded-[11px] bg-amber-500/15 grid place-items-center text-[22px] shrink-0">
                        {dayStemInfo.emoji}
                      </div>
                      <div>
                        <div className="text-[11.5px] text-amber-300 font-bold">
                          {dayStemInfo.key}일간({dayStemInfo.hanja}) · {dayStemInfo.title}
                        </div>
                        <h2 className="text-[14.5px] font-extrabold text-white">{dayStemInfo.nickname}</h2>
                      </div>
                    </div>
                    <p className="text-[12.5px] text-zinc-300 leading-relaxed">{dayStemInfo.desc}</p>
                  </div>
                )}

                {/* 진행 게이지 */}
                <div className="pt-2.5 border-t border-dashed border-white/10">
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span>9번 히든 팩트 오픈 게이지</span>
                    <span className="text-amber-300">{isFinalUnlocked ? "8 / 8 해금 완료!" : `${opened.length} / 8 완료`}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#201d34] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-purple-400 rounded-full transition-all duration-300"
                      style={{ width: `${(opened.length / 8) * 100}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </aside>

          {/* 오른쪽: 3x3 9칸 그리드 + 1:1 유료 상담 + 공유 */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between text-[13px] text-zinc-300">
              <span>2단계 · 1~8번을 열어 내 사주의 강점과 개운점 확인하기</span>
              <button
                type="button"
                onClick={() => {
                  resetOpenProgress()
                  showToast("열람 기록이 초기화되었어요.")
                }}
                className="text-xs text-zinc-400 hover:text-white underline"
              >
                초기화
              </button>
            </div>

            {/* 3x3 그리드 */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {GRID_ORDER.map((item) => {
                if (item === "FINAL") {
                  return (
                    <button
                      key="FINAL"
                      type="button"
                      onClick={openFinal}
                      className={`rounded-2xl p-3 min-h-[124px] flex flex-col justify-between text-left transition-all border-2 ${
                        isFinalUnlocked
                          ? "bg-gradient-to-br from-amber-500/35 to-purple-500/35 border-amber-400 shadow-[0_0_24px_rgba(229,169,59,0.35)]"
                          : "bg-gradient-to-br from-purple-500/20 to-amber-500/20 border-amber-300/70 shadow-[0_0_18px_rgba(255,209,102,0.18)]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-300">
                        <span>★ FINAL 9</span>
                        <span>{isFinalUnlocked ? "🔓 오픈" : `🔒 ${opened.length}/8`}</span>
                      </div>
                      <div className="text-2xl my-1">{isFinalUnlocked ? "💎" : "🔒"}</div>
                      <div>
                        <div className="text-[13.5px] font-extrabold text-amber-300 leading-tight">
                          {isFinalUnlocked ? "성공·돈버는 팩트" : "최종 9번 열기"}
                        </div>
                        <div className="text-[11px] text-zinc-300 line-clamp-2 mt-0.5">
                          {isFinalUnlocked ? "내 사주 맞춤 최종 해답" : "1~8번 열면 진짜 스위치 오픈"}
                        </div>
                      </div>
                    </button>
                  )
                }

                const meta = CARD_META[item]
                const isOpen = opened.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => openCard(item)}
                    className={`rounded-2xl p-3 min-h-[124px] flex flex-col justify-between text-left bg-[#161423]/92 hover:bg-[#1f1c32] transition-all border-[1.5px] shadow-xl ${
                      isOpen ? "border-emerald-400/60" : "border-white/10"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-zinc-400">
                      <span>0{meta.num}</span>
                      <span className="text-emerald-400">{isOpen ? "✓ 확인" : ""}</span>
                    </div>
                    <div className="text-2xl my-1">{meta.icon}</div>
                    <div>
                      <div className="text-[13.5px] font-extrabold text-white leading-tight">{meta.title}</div>
                      <div className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">{meta.hook}</div>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* 1:1 추가 고민 상담 + 즉시 결제 연동 */}
            <section className="rounded-[18px] bg-[#161423]/95 border-[1.5px] border-amber-400/35 p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-white">🔮 덕순이 교수님 1:1 추가 고민 상담</h3>
                <div className="flex items-center gap-2">
                  <Link
                    href="/mypage/charge/?tab=saju&next=/play/ducknyang-saju/"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/15 text-amber-300 border border-amber-400/40 hover:bg-amber-500/25 transition-colors"
                  >
                    🪙 {coins === null ? "로그인·충전" : `${coins.toLocaleString()} DP (+충전)`}
                  </Link>
                  <Link
                    href={`/mypage/charge/?tab=saju&product=${chatTier === "deep" ? "saju_deep" : "saju_light"}&next=/play/ducknyang-saju/`}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 hover:brightness-110 transition-all"
                  >
                    ⚡ 즉시 결제
                  </Link>
                </div>
              </div>

              {saju && analysis && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-amber-200/90 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-1.5">
                  <span className="font-bold text-amber-300">적용 명식</span>
                  <span>
                    {CHEONGAN_KOR[saju.year.stem]}{JIJI_KOR[saju.year.branch]}년{" "}
                    {CHEONGAN_KOR[saju.month.stem]}{JIJI_KOR[saju.month.branch]}월{" "}
                    {CHEONGAN_KOR[saju.day.stem]}{JIJI_KOR[saju.day.branch]}일
                    {saju.hour ? ` ${CHEONGAN_KOR[saju.hour.stem]}${JIJI_KOR[saju.hour.branch]}시` : ""}
                  </span>
                  <span className="text-zinc-400">·</span>
                  <span>{analysis.gyeok} ({analysis.strength})</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setChatTier("light")}
                  className={`p-3 rounded-[13px] border-[1.5px] text-left transition-colors ${
                    chatTier === "light" ? "border-amber-400 bg-amber-500/15" : "border-white/10 bg-[#201d34]"
                  }`}
                >
                  <div className="text-[12.5px] font-extrabold text-white">💬 가벼운 핵심 질문</div>
                  <div className="text-xs font-extrabold text-amber-300 mt-0.5">10 코인 (1,000원)</div>
                  <div className="text-[11px] text-zinc-400 mt-1 leading-snug">오늘 기준 O/X, 연락운, 선택 고민을 부담 없이 속 시원하게</div>
                </button>
                <button
                  type="button"
                  onClick={() => setChatTier("deep")}
                  className={`p-3 rounded-[13px] border-[1.5px] text-left transition-colors ${
                    chatTier === "deep" ? "border-amber-400 bg-amber-500/15" : "border-white/10 bg-[#201d34]"
                  }`}
                >
                  <div className="text-[12.5px] font-extrabold text-white">📜 프리미엄 실전 답변지</div>
                  <div className="text-xs font-extrabold text-amber-300 mt-0.5">39 코인 (약 3,900원)</div>
                  <div className="text-[11px] text-zinc-400 mt-1 leading-snug">누구에게도 말 못 할 고민을 명리·타로·심리학으로 뼈때리게</div>
                </button>
              </div>

              {/* 빠른 질문 칩 */}
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setChatInput(q)}
                    className="px-2.5 py-1.5 rounded-full border border-white/10 bg-[#201d34] hover:border-amber-400/50 text-zinc-100 text-[11.5px] font-semibold transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* 채팅 로그 */}
              {chatLog.length > 0 && (
                <div className="max-h-[380px] overflow-y-auto flex flex-col gap-2.5 pr-1">
                  {chatLog.map((m) =>
                    m.role === "user" ? (
                      <div key={m.id} className="self-end max-w-[85%] px-3.5 py-2.5 rounded-[14px] bg-amber-400 text-[#161423] text-[13.5px] font-bold">
                        {m.text}
                      </div>
                    ) : (
                      <div
                        key={m.id}
                        className={`self-start w-full px-3.5 py-3 rounded-[14px] text-[13.5px] leading-relaxed border ${
                          m.vip
                            ? "border-amber-400/50 bg-gradient-to-br from-amber-500/10 to-purple-500/10"
                            : "border-white/10 bg-[#201d34]"
                        }`}
                        dangerouslySetInnerHTML={{ __html: m.html || "" }}
                      />
                    )
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}

              {/* 입력창 */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                  placeholder="마음속에 담아둔 고민을 편하게 적어보세요..."
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-[11px] border border-white/10 bg-[#201d34] text-white text-[13px] font-semibold placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  disabled={chatBusy}
                  className="px-4 rounded-[11px] bg-amber-400 hover:bg-amber-300 text-[#161423] font-extrabold text-[13px] whitespace-nowrap disabled:opacity-60"
                >
                  {chatBusy ? "풀이 중..." : "질문하기"}
                </button>
              </div>
            </section>

            {/* 하단 액션 바 (§4.2 공유 URL + §4.3 prompt: 링크 웹 경로 교체) */}
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={openShare}
                className="flex-1 min-w-[140px] py-3 px-3.5 rounded-xl border border-white/15 bg-[#161423]/90 hover:bg-[#1f1c32] text-white text-[13px] font-bold"
              >
                📋 결과 요약 카드 보기 · 공유
              </button>
              <Link
                href="/play/saju-ai/"
                className="flex-1 min-w-[140px] py-3 px-3.5 rounded-xl border border-white/15 bg-[#161423]/90 hover:bg-[#1f1c32] text-white text-[13px] font-bold text-center"
              >
                💬 덕지 도사 AI 사주와 이어서 대화하기
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* 상세 모달 */}
      {modal && (
        <div
          onClick={(e) => e.target === e.currentTarget && setModal(null)}
          className="fixed inset-0 z-[1000] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
        >
          <div className="w-full max-w-[560px] max-h-[86vh] overflow-y-auto rounded-[22px] bg-[#161423] border border-amber-400/25 p-5 shadow-2xl space-y-3">
            {modal.type === "card" && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-amber-300 mb-1">{modal.card.badge}</div>
                    <h3 className="text-[19px] font-extrabold text-white leading-snug">{modal.card.heading}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="w-8 h-8 rounded-full border border-white/15 bg-[#201d34] text-white shrink-0"
                  >
                    ✕
                  </button>
                </div>

                {modal.card.fact && (
                  <div className="rounded-[14px] p-3.5 bg-gradient-to-br from-amber-500/15 to-purple-500/15 border border-amber-400/35">
                    <div className="text-xs font-extrabold text-amber-300 mb-1">🔍 내 사주 정밀 소름 팩트</div>
                    <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.fact}</p>
                  </div>
                )}
                {modal.card.nature && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-purple-300 mb-1">🌿 도사의 자연 물상 한 줄</div>
                    <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.nature}</p>
                  </div>
                )}
                {modal.card.good && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-emerald-400 mb-1">
                      {modal.card.kind === "personality" ? "✨ 타고난 매력 · 강점 (기분 좋은 팩트)" : "✨ 타고난 강점 · 좋은 기운"}
                    </div>
                    <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.good}</p>
                  </div>
                )}
                {modal.card.soft && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-amber-300 mb-1">🌿 요 부분만 보완 · 보충하면 완벽해요</div>
                    <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.soft}</p>
                  </div>
                )}
                {modal.card.luck && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-amber-300 mb-1">🍀 이렇게 보완 · 보충하면 대박!</div>
                    <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.luck}</p>
                  </div>
                )}
                {modal.card.meme && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-rose-400 mb-1">🤣 덕지·덕순 도사 한 줄 밈</div>
                    <p className="text-[13.8px] font-bold text-zinc-100">&ldquo;{modal.card.meme}&rdquo;</p>
                  </div>
                )}

                <div className="pt-1">
                  {opened.length >= 8 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const finalCard = cards[8]
                        if (finalCard) setModal({ type: "final", card: finalCard })
                      }}
                      className="w-full py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                    >
                      🔓 8개 완료! 가운데 [최종 9번] 열어보기
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      className="w-full py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                    >
                      확인 완료 ({opened.length}/8 · 다음 칸 열어보기)
                    </button>
                  )}
                </div>
              </>
            )}

            {modal.type === "final_locked" && analysis && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-amber-300 mb-1">🔒 최종 9번 잠금 중 ({opened.length}/8)</div>
                    <h3 className="text-[19px] font-extrabold text-white">왜 마지막 9번을 꼭 열어야 할까요?</h3>
                  </div>
                  <button type="button" onClick={() => setModal(null)} className="w-8 h-8 rounded-full border border-white/15 bg-[#201d34] text-white shrink-0">
                    ✕
                  </button>
                </div>
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-amber-300 mb-1">⚡ 1~8번은 재료, 9번이 진짜 스위치!</div>
                  <p className="text-[13.8px] leading-relaxed text-zinc-100">
                    앞의 8가지로 내 사주의 재료를 다 확인하셔야, <b>내 격국({analysis.gyeok})과 용신({analysis.yongsin})</b>이 합쳐졌을 때 내가 뭘 해야 성공하고 돈 버는지 결정적 팩트가 열립니다.
                  </p>
                </div>
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-purple-300 mb-1">📌 아직 안 열어본 칸</div>
                  <p className="text-[13.5px] text-zinc-200">
                    {CARD_META.filter((_, i) => !opened.includes(i))
                      .map((m) => `${m.num}.${m.title}`)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFinalForceUnlocked(true)
                      try {
                        localStorage.setItem("dy_final_unlock", "1")
                      } catch {}
                      if (cards[8]) setModal({ type: "final", card: cards[8] })
                    }}
                    className="flex-1 py-2.5 rounded-[11px] border border-white/15 bg-[#201d34] text-white text-[13px] font-bold"
                  >
                    미리 열어보기
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="flex-1 py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                  >
                    나머지 채우러 가기
                  </button>
                </div>
              </>
            )}

            {modal.type === "final" && analysis && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-amber-300 mb-1">{modal.card.badge}</div>
                    <h3 className="text-[19px] font-extrabold text-white">{modal.card.heading}</h3>
                  </div>
                  <button type="button" onClick={() => setModal(null)} className="w-8 h-8 rounded-full border border-white/15 bg-[#201d34] text-white shrink-0">
                    ✕
                  </button>
                </div>
                <div className="rounded-[14px] p-3.5 bg-gradient-to-br from-amber-500/15 to-purple-500/15 border border-amber-400/35">
                  <div className="text-xs font-extrabold text-amber-300 mb-1">📜 정통 명리·온도(조후)·대운 개고 종합 진단</div>
                  <p className="text-[13.8px] leading-relaxed text-zinc-100" dangerouslySetInnerHTML={{ __html: modal.card.factHtml || "" }} />
                </div>
                {analysis.relationDetails.length > 0 && (
                  <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                    <div className="text-xs font-extrabold text-purple-300 mb-1">⚡ 원국 합·충·형·파·해·암합의 실제 변화</div>
                    <p className="text-[13.5px] leading-relaxed text-zinc-100 whitespace-pre-line">{analysis.relationDetails.join("\n")}</p>
                  </div>
                )}
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-amber-300 mb-1">💰 내가 뭘 해야 돈을 버는가</div>
                  <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.money}</p>
                </div>
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-emerald-400 mb-1">🏆 내가 뭘 해야 성공하는가</div>
                  <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.success}</p>
                </div>
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-amber-300 mb-1">🎯 당장 써먹는 인생 치트키 3가지</div>
                  <p className="text-[13.8px] leading-relaxed text-zinc-100">{modal.card.fit}</p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openShare}
                    className="flex-1 py-2.5 rounded-[11px] border border-white/15 bg-[#201d34] text-white text-[13px] font-bold"
                  >
                    📋 결과 요약 보기
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="flex-1 py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                  >
                    닫기
                  </button>
                </div>
              </>
            )}

            {modal.type === "share" && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-amber-300 mb-1">📋 공유용 결과 요약</div>
                    <h3 className="text-[19px] font-extrabold text-white">복사해서 친구에게 공유해 보세요</h3>
                  </div>
                  <button type="button" onClick={() => setModal(null)} className="w-8 h-8 rounded-full border border-white/15 bg-[#201d34] text-white shrink-0">
                    ✕
                  </button>
                </div>
                <div className="rounded-[14px] p-3.5 bg-[#201d34] border border-white/10">
                  <div className="text-xs font-extrabold text-rose-400 mb-1.5">✨ 덕지·덕순 도사 AI사주</div>
                  <p className="text-[13px] leading-relaxed text-zinc-100 whitespace-pre-line select-text">{modal.text}</p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(modal.text)
                      showToast("결과 요약과 링크를 복사했어요! 📋")
                    }}
                    className="flex-1 py-2.5 rounded-[11px] bg-gradient-to-r from-[#ffd166] to-[#e5a93b] text-[#161423] text-[13px] font-extrabold"
                  >
                    📋 클립보드 복사
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="px-5 py-2.5 rounded-[11px] border border-white/15 bg-[#201d34] text-white text-[13px] font-bold"
                  >
                    닫기
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 토스트 */}
      {toast && (
        <div className="fixed left-1/2 bottom-8 -translate-x-1/2 z-[1200] px-4 py-2.5 rounded-full bg-white text-zinc-950 text-[13px] font-bold shadow-2xl whitespace-nowrap">
          {toast}
        </div>
      )}

      <Footer />
    </div>
  )
}
