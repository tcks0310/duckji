"use client"

import * as React from "react"
import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Send, Compass, MessageSquare, Gamepad2, Gift, Coffee, RefreshCw } from "lucide-react"
import {
  calcSajuFromSolar,
  analyzeSaju,
  buildTopicInsight,
  CHEONGAN_KOR,
  JIJI_KOR,
  type Gender,
} from "@/lib/ducknyang-saju-engine"

type Mood = "smile" | "serious" | "angry" | "comfort" | "wink" | "thirsty"

interface DialogueTurn {
  mood: Mood
  speaker: string
  text: string
  followups: string[]
  isCliffhanger?: boolean
  secretReveal?: string
  ecosystemLink?: {
    tag: string
    title: string
    href: string
    cta: string
  }
}

const MOOD_META: Record<Mood, { label: string; badge: string; bgPos: string; useCliffhanger?: boolean }> = {
  smile: { label: "미소", badge: "길운 · 긍정", bgPos: "0% 0%" },
  serious: { label: "정색", badge: "주의 · 경고", bgPos: "50% 0%" },
  angry: { label: "화남", badge: "팩폭 · 장난 차단", bgPos: "100% 0%" },
  comfort: { label: "위로", badge: "공감 · 힐링", bgPos: "0% 100%" },
  wink: { label: "윙크", badge: "연애 · 데이트", bgPos: "50% 100%" },
  thirsty: { label: "목마름(결제)", badge: "조공 클리프행어", bgPos: "100% 100%", useCliffhanger: true },
}

const QUICK_CHIPS = [
  "💰 돈",
  "💼 회사 이직할까?",
  "💘 데이트 · 연애운",
  "😮‍💨 요즘 너무 힘들어",
  "🎮 심심해 놀고 싶어",
  "🥤 조공 결제 연출 보기",
]

function isNonsenseInput(raw: string): boolean {
  const s = raw.replace(/\s+/g, "")
  if (!s) return true
  if (/^[ㄱ-ㅎㅏ-ㅣ0-9.,!?~@#$%^&*()_+\-=]+$/.test(s)) return true
  if (/^(테스트|test|asdf|qwer|하이|안녕|ㅎㅇ|ㅋㅋ|ㅎㅎ)+$/i.test(s)) return true
  return false
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export function DucksoonVnClient() {
  const [birthDate, setBirthDate] = useState("1995-05-15")
  const [gender, setGender] = useState<Gender>("F")
  const [input, setInput] = useState("")
  const [questionCount, setQuestionCount] = useState(0)
  const [affection, setAffection] = useState(20)
  const [cliffhangerPaid, setCliffhangerPaid] = useState(false)

  const sajuState = useMemo(() => {
    const parts = birthDate.split("-").map(Number)
    const y = parts[0] || 1995
    const m = parts[1] || 5
    const d = parts[2] || 15
    const saju = calcSajuFromSolar(y, m, d, -1)
    const analysis = analyzeSaju(saju, gender, y)
    const dayPillar = `${CHEONGAN_KOR[saju.day.stem]}${JIJI_KOR[saju.day.branch]}`
    const yong = analysis.yongsin || "수(水)"
    return { saju, analysis, dayPillar, yong }
  }, [birthDate, gender])

  const [turn, setTurn] = useState<DialogueTurn>(() => ({
    mood: "smile",
    speaker: "덕순이",
    text: `안녕! 내 아틀리에에 잘 왔어 ✨ 생년월일을 보니 너는 '${sajuState.dayPillar}' 일주에 '${sajuState.analysis.gyeok}(${sajuState.analysis.strength})' 기운을 타고났네. 말주변 없어도 괜찮아 — "돈", "힘들어", "데이트"처럼 단어 하나만 던져도 사주로 딱 풀어줄게!`,
    followups: ["💰 돈 들어오는 시기 알려줘", "💘 이번 주말 데이트·연애운은?", "😮‍💨 요즘 유독 힘든 이유"],
  }))

  const handleAsk = (rawQuestion: string) => {
    const q = rawQuestion.trim()
    if (!q) return
    setInput("")

    if (q.includes("조공 결제") || q.includes("클리프행어")) {
      setCliffhangerPaid(false)
      setTurn({
        mood: "thirsty",
        speaker: "덕순이",
        text: `잠깐만...! 네 원국(${sajuState.dayPillar} · 용신 ${sajuState.yong}) 보다가 올해 가장 큰 재물 타이밍이랑 조심해야 할 사람 하나가 딱 보였거든? 근데 기운을 너무 써서 목이 너무 마르네 🥤 차 한 잔만 사주면 정확한 달이랑 대처법까지 다 풀어줄게!`,
        followups: [],
        isCliffhanger: true,
        secretReveal: `고마워, 역시 통이 크네! 💖 올해는 네 용신(${sajuState.yong})이 살아나는 하반기 초입이 가장 큰 승부처고, 가까운 지인의 성급한 투자 제안만 하루 미루면 돈이 통장에 그대로 쌓여.`,
        ecosystemLink: {
          tag: "부족 오행 맞춤 처방",
          title: `내 용신(${sajuState.yong}) 채우는 개운 오브제`,
          href: "/play/objet/",
          cta: "보러가기 →",
        },
      })
      return
    }

    if (isNonsenseInput(q)) {
      setTurn({
        mood: "angry",
        speaker: "덕순이",
        text: `야! "${q}" 이러고 장난치면 내가 사주를 어떻게 봐줘 😤 말로 쓰기 귀찮으면 위에 있는 버튼 중에서 지금 가장 비슷한 고민 하나만 콕 눌러봐!`,
        followups: ["💰 돈", "💼 회사 이직할까?", "💘 데이트 · 연애운"],
      })
      return
    }

    const nextCount = questionCount + 1
    setQuestionCount(nextCount)
    setAffection((a) => Math.min(100, a + 5))

    const rawInsight = stripHtml(buildTopicInsight(q, sajuState.saju, sajuState.analysis))
    const shortInsight = rawInsight.length > 130 ? `${rawInsight.slice(0, 130)}...` : rawInsight

    if (nextCount === 2 && !cliffhangerPaid) {
      setTurn({
        mood: "thirsty",
        speaker: "덕순이",
        text: `"${q}"에 대해 만세력으로 훑어봤는데... ${shortInsight.slice(0, 68)}... 어라, 잠깐만! 제일 결정적인 시기가 보이는데 기운을 너무 빼서 목이 타네 🥤 차 한 잔만 사주면 핵심 타이밍까지 마저 알려줄게!`,
        followups: [],
        isCliffhanger: true,
        secretReveal: `캬~ 시원하다! 💖 이어서 알려줄게: ${shortInsight} 특히 ${sajuState.yong} 기운이 강해지는 시기에 과감하게 밀어붙이면 결과가 확 달라져!`,
        ecosystemLink: {
          tag: "부족 기운 보완",
          title: `내 사주 용신(${sajuState.yong}) 개운 오브제`,
          href: "/play/objet/",
          cta: "보러가기 →",
        },
      })
      return
    }

    if (/힘들|우울|막막|지침|외로|왜 이래|슬퍼/.test(q)) {
      setTurn({
        mood: "comfort",
        speaker: "덕순이",
        text: `요즘 많이 버거웠지...? 네 원국(${sajuState.analysis.gyeok} · ${sajuState.analysis.strength})은 혼자 속으로 참다가 배터리가 확 방전되는 구간이야. 네 잘못이 아니니까 너무 자책하지 마. ${shortInsight}`,
        followups: ["💬 같은 고민 게시판 가기", "🎮 머리 식히러 게임 한 판", "🥤 핵심 돌파 타이밍 듣기"],
        ecosystemLink: {
          tag: "주제 대화 · 공감 커뮤니티",
          title: "덕지 게시판에서 비슷한 고민 나누기",
          href: "/community/gallery/",
          cta: "게시판 →",
        },
      })
      return
    }

    if (/데이트|연애|남친|여친|썸|그 사람|결혼|사랑/.test(q)) {
      setTurn({
        mood: "wink",
        speaker: "덕순이",
        text: `어머, 인연 얘기구나? 😉 ${shortInsight} 이번 주말엔 네 용신(${sajuState.yong}) 기운이 살아나는 곳으로 데이트 나가면 분위기가 확 풀려! 딱 맞는 팝업 데이트 코스 찍어뒀어.`,
        followups: ["💰 재물운도 궁금해", "💼 일·진로 흐름은?", "🥤 그 사람 속마음 마저 듣기"],
        ecosystemLink: {
          tag: "데이트 코스 추천",
          title: "덕지순례 · 팝업 원데이 데이트 코스",
          href: "/popups/pilgrimage/",
          cta: "덕지순례 →",
        },
      })
      return
    }

    if (/심심|유흥|놀|게임|스트레스|재미/.test(q)) {
      setTurn({
        mood: "smile",
        speaker: "덕순이",
        text: `머리 식힐 땐 괜히 고민 붙잡고 있지 말고 나랑 한 판 놀자! 🎮 덕지 게임에서 점수 내고 DP 모아오면, 나중에 내가 간식 사달라고 할 때 공짜로 쓸 수 있잖아 😉`,
        followups: ["💰 돈 들어오는 달은?", "💘 주말 데이트 코스 추천", "🥤 조공 결제 연출 보기"],
        ecosystemLink: {
          tag: "유흥 · DP 적립",
          title: "덕지 미니게임 한 판 즐기기",
          href: "https://games.duckji.com/",
          cta: "게임 가기 →",
        },
      })
      return
    }

    if (/돈|재물|통장|투자|사업|빚|로또|계약|손해|조심/.test(q)) {
      setTurn({
        mood: "serious",
        speaker: "덕순이",
        text: `잠깐, 돈 얘기는 내가 정색하고 정확하게 짚어줄게. ${shortInsight} 기운이 과열될 때 충동 결제나 지인 부탁만 끊어내도 통장에 남는 돈이 확 달라져.`,
        followups: ["💘 연애·귀인 흐름은?", "🎮 게임으로 DP 모으기", "🥤 조공 결제 연출 보기"],
        ecosystemLink: {
          tag: "재물 기운 보완",
          title: `부족한 ${sajuState.yong} 채우는 개운 오브제`,
          href: "/play/objet/",
          cta: "오브제 →",
        },
      })
      return
    }

    setTurn({
      mood: "smile",
      speaker: "덕순이",
      text: `좋은 질문이야! ${sajuState.dayPillar} 일주 기준으로 풀어보면, ${shortInsight} 지금 흐름은 네가 주도권을 쥘수록 더 크게 풀리는 판이니까 자신감 가져도 돼 ✨`,
      followups: ["💰 돈·재물 주의할 점은?", "💘 주말 데이트 추천", "🥤 조공 결제 연출 보기"],
      ecosystemLink: {
        tag: "덕지 게시판 · 주제 대화",
        title: "덕지 커뮤니티에서 같은 사주·MBTI 후기 보기",
        href: "/community/gallery/",
        cta: "게시판 →",
      },
    })
  }

  const handleDemoGift = () => {
    setCliffhangerPaid(true)
    setAffection((a) => Math.min(100, a + 15))
    setTurn((prev) => ({
      ...prev,
      mood: "smile",
      isCliffhanger: false,
      text: prev.secretReveal || `고마워! 💖 차 한 잔 마시니까 기운이 확 돌아왔어. 올해는 용신(${sajuState.yong}) 기운이 열리는 하반기에 가장 큰 기회가 오니까 미리 준비해 둬!`,
      followups: ["💘 데이트 코스 추천해 줘", "🎮 게임으로 DP 모으기", "😮‍💨 요즘 힘든 이유"],
    }))
  }

  const handleDeclineGift = () => {
    setTurn({
      mood: "angry",
      speaker: "덕순이",
      text: `흥, 치사해~ 😤 알겠어, 오늘은 무료 요약만 살짝 알려줄게! 다음엔 꼭 맛있는 거 사와야 해? 게임에서 DP 벌어와도 받아줄게!`,
      followups: ["🎮 게임으로 DP 모아오기", "💘 주말 데이트 코스 보기", "💰 돈 얘기 다시 물어보기"],
      ecosystemLink: {
        tag: "무료로 DP 모으기",
        title: "덕지 미니게임 한 판하고 DP 챙기기",
        href: "https://games.duckji.com/",
        cta: "게임 가기 →",
      },
    })
  }

  const meta = MOOD_META[turn.mood]

  return (
    <div className="min-h-screen bg-[#0d0a14] text-zinc-100 pb-14">
      {/* 상단 심플 헤더 */}
      <header className="sticky top-0 z-30 bg-[#0d0a14]/95 border-b border-[#D4AF37]/25">
        <div className="max-w-[460px] mx-auto px-3 py-2.5 flex items-center justify-between gap-2">
          <Link href="/play/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f4d692] hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            <span>운세·놀이</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D4AF37]/15 text-[#f4d692] border border-[#D4AF37]/40">
              파트너 시연용 시안
            </span>
            <span className="text-[11px] font-bold text-pink-300">♥ {affection}</span>
          </div>
        </div>
      </header>

      <main className="max-w-[460px] mx-auto px-3 pt-3 space-y-3.5">
        {/* 기획 설명서 9:16 전체 애니메이션 일러스트 프레임 그대로 구현 (이미지 전용 · 영상 모션 없음) */}
        <section className="relative w-full aspect-[9/16] rounded-[24px] overflow-hidden border border-[#D4AF37]/45 bg-[#0b0812] shadow-[0_24px_60px_rgba(0,0,0,0.7)]">
          {/* 풀-프레임 애니 일러스트 */}
          <img
            src={meta.useCliffhanger ? "/images/ducksoon-vn/vn-cliffhanger.jpg" : "/images/ducksoon-vn/vn-hero.jpg"}
            alt={`덕순이 미연시 일러스트 (${meta.label})`}
            className="absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-300"
          />

          {/* 상단 상태 배지 + 현재 감정 스냅샷(미소 외 표정일 때 우측 상단에 선명한 표정 컷 표시) */}
          <div className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-black/70 border border-[#D4AF37]/50 text-[#f4d692]">
              ✨ {meta.label} · {meta.badge}
            </span>
            {!meta.useCliffhanger && turn.mood !== "smile" && (
              <div className="flex flex-col items-center gap-1">
                <div
                  role="img"
                  aria-label={`덕순이 ${meta.label} 표정`}
                  className="w-20 h-20 rounded-2xl border-2 border-[#D4AF37]/80 shadow-lg bg-[#0d0a14]"
                  style={{
                    backgroundImage: "url('/images/ducksoon-vn/vn-emotions.jpg')",
                    backgroundSize: "300% 200%",
                    backgroundPosition: meta.bgPos,
                    backgroundRepeat: "no-repeat",
                  }}
                />
                <span className="px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-bold text-[#f4d692] border border-[#D4AF37]/40">
                  {meta.label} 컷
                </span>
              </div>
            )}
          </div>

          {/* 하단 반투명 오버레이: 선택지 3개(알약형) + 금테 대화창 (기획서 이미지 레이아웃 동일) */}
          <div className="absolute inset-x-0 bottom-0 z-20 px-3.5 pb-3.5 pt-20 bg-gradient-to-t from-[#0b0812] via-[#0b0812]/80 to-transparent flex flex-col gap-2">
            {/* 조공형 결제 연출 버튼 (목마름 상태) */}
            {turn.isCliffhanger ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleDemoGift}
                  className="w-full h-11 rounded-full bg-gradient-to-r from-[#f4d692] to-[#D4AF37] text-[#161004] font-black text-xs sm:text-[13px] flex items-center justify-center gap-1.5 shadow-lg"
                >
                  <Coffee className="w-4 h-4" />
                  차 한 잔 사주고 마저 듣기 (1,000 DP · 체험)
                </button>
                <Link
                  href="/play/saju-deep/"
                  className="w-full h-10 rounded-full bg-[#151220]/90 border border-[#D4AF37]/65 text-[#f4d692] font-bold text-xs flex items-center justify-center hover:bg-[#D4AF37]/20 transition"
                >
                  🎁 심층 사주 전체 열기 (회원 19,800원)
                </Link>
                <button
                  type="button"
                  onClick={handleDeclineGift}
                  className="w-full h-10 rounded-full bg-[#151220]/85 border border-white/25 text-zinc-200 font-semibold text-xs hover:bg-white/10 transition"
                >
                  😅 다음에 사줄게 (무료 요약만 보기)
                </button>
              </div>
            ) : (
              /* 3개 알약형 선택지 버튼 (기획서 시안과 동일한 3단 알약형) */
              <div className="flex flex-col gap-2">
                {turn.followups.slice(0, 3).map((fq) => (
                  <button
                    key={fq}
                    type="button"
                    onClick={() => handleAsk(fq)}
                    className="w-full h-10 px-4 rounded-full bg-[#161322]/88 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-zinc-100 text-xs sm:text-[13px] font-bold text-center truncate shadow-md transition"
                  >
                    {fq}
                  </button>
                ))}
              </div>
            )}

            {/* 하단 금테 비주얼 노벨 대화창 */}
            <div className="mt-1 rounded-2xl border-[1.5px] border-[#D4AF37]/75 bg-[#0e0b16]/94 px-4 py-3.5 shadow-xl">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11.5px] font-black tracking-wide text-[#f4d692]">
                  ✦ {turn.speaker}
                </span>
                {turn.ecosystemLink && !turn.isCliffhanger && (
                  <Link
                    href={turn.ecosystemLink.href}
                    className="px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#161004] text-[10.5px] font-black"
                  >
                    {turn.ecosystemLink.title} {turn.ecosystemLink.cta}
                  </Link>
                )}
              </div>
              <p className="text-[13px] sm:text-[13.5px] leading-[1.6] text-zinc-100 break-keep">
                {turn.text}
              </p>
              {turn.isCliffhanger && (
                <p className="mt-1.5 text-[10.5px] text-zinc-400">
                  ※ 실제 적용 시 1,000 DP 차감 · 추가 심층 답변 1회 제공
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 자유 질문 입력창 */}
        <section className="rounded-2xl border border-white/12 bg-[#15101f] p-3.5 space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleAsk(input)
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='단어 하나도 OK! 예: "돈", "힘들어", "데이트", "ㅁㄴㅇㄹ"'
              className="flex-1 min-w-0 h-10 rounded-xl bg-black/45 border border-white/15 px-3 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              className="h-10 px-3.5 rounded-xl bg-gradient-to-r from-[#f4d692] to-[#D4AF37] text-[#161004] font-black text-xs sm:text-sm inline-flex items-center gap-1 shrink-0"
            >
              <Send className="w-3.5 h-3.5" /> 전송
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleAsk(c)}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/5 hover:bg-[#D4AF37]/20 border border-white/10 hover:border-[#D4AF37]/45 text-zinc-200 transition"
              >
                {c}
              </button>
            ))}
          </div>
        </section>

        {/* 파트너 시연용 컨트롤: 생년월일 + 6종 표정 전환 */}
        <section className="rounded-2xl border border-white/10 bg-[#15101f] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-[#f4d692]">명식</span>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setGender((g) => (g === "F" ? "M" : "F"))}
                className="px-2 py-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#f4d692] font-bold"
              >
                {gender === "F" ? "여" : "남"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuestionCount(0)
                setCliffhangerPaid(false)
                setTurn({
                  mood: "smile",
                  speaker: "덕순이",
                  text: `명식 업데이트 완료! ${sajuState.dayPillar} 일주에 용신은 ${sajuState.yong}이네 ✨ 궁금한 걸 편하게 물어봐!`,
                  followups: ["💰 돈 들어오는 시기", "💘 이번 주말 데이트·연애운", "🥤 조공 결제 연출 보기"],
                })
              }}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white"
            >
              <RefreshCw className="w-3 h-3" /> 초기화
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(MOOD_META) as Mood[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (m === "thirsty") handleAsk("🥤 조공 결제 연출 보기")
                  else setTurn((prev) => ({ ...prev, mood: m, isCliffhanger: false }))
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                  turn.mood === m
                    ? "bg-[#D4AF37] text-[#161004] border-[#f4d692]"
                    : "bg-white/5 text-zinc-200 border-white/10 hover:border-[#D4AF37]/50"
                }`}
              >
                {MOOD_META[m].label}
              </button>
            ))}
          </div>
        </section>

        {/* 덕지 4대 서비스 생태계 연결 */}
        <section className="grid grid-cols-2 gap-2">
          <EcoMini icon={<Compass className="w-3.5 h-3.5" />} label="데이트" target="덕지순례" href="/popups/pilgrimage/" />
          <EcoMini icon={<MessageSquare className="w-3.5 h-3.5" />} label="주제 대화" target="덕지 게시판" href="/community/gallery/" />
          <EcoMini icon={<Gamepad2 className="w-3.5 h-3.5" />} label="유흥 · DP" target="덕지 게임" href="https://games.duckji.com/" />
          <EcoMini icon={<Gift className="w-3.5 h-3.5" />} label="선물 · 개운" target="오브제 · 덕룸" href="/play/objet/" />
        </section>
      </main>
    </div>
  )
}

function EcoMini({
  icon,
  label,
  target,
  href,
}: {
  icon: React.ReactNode
  label: string
  target: string
  href: string
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-white/10 bg-[#15101f] p-2.5 hover:border-[#D4AF37]/50 transition flex items-center justify-between gap-2"
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#f4d692]">
        {icon} {label}
      </span>
      <span className="text-[11.5px] font-extrabold text-white">{target} →</span>
    </Link>
  )
}
