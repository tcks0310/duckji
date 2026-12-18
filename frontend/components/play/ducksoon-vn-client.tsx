"use client"

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Send, Sparkles, Compass, MessageSquare, Gamepad2, Gift, Coffee, RefreshCw } from "lucide-react"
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
    desc: string
    href: string
    cta: string
    kind: "date" | "board" | "game" | "objet"
  }
}

const MOOD_META: Record<
  Mood,
  {
    label: string
    badge: string
    bgPos: string
    animClass: string
    aura: string
    useCliffhangerCg?: boolean
  }
> = {
  smile: {
    label: "미소",
    badge: "길운 · 긍정",
    bgPos: "0% 0%",
    animClass: "vn-anim-smile",
    aura: "radial-gradient(circle at 50% 42%, rgba(212,175,55,0.28), transparent 65%)",
  },
  serious: {
    label: "정색",
    badge: "주의 · 경고",
    bgPos: "50% 0%",
    animClass: "vn-anim-serious",
    aura: "radial-gradient(circle at 50% 42%, rgba(99,102,241,0.24), transparent 65%)",
  },
  angry: {
    label: "화남·팩폭",
    badge: "경고 · 장난 차단",
    bgPos: "100% 0%",
    animClass: "vn-anim-angry",
    aura: "radial-gradient(circle at 50% 42%, rgba(239,68,68,0.26), transparent 65%)",
  },
  comfort: {
    label: "위로",
    badge: "공감 · 힐링",
    bgPos: "0% 100%",
    animClass: "vn-anim-comfort",
    aura: "radial-gradient(circle at 50% 42%, rgba(251,191,36,0.22), transparent 65%)",
  },
  wink: {
    label: "윙크",
    badge: "연애 · 데이트",
    bgPos: "50% 100%",
    animClass: "vn-anim-wink",
    aura: "radial-gradient(circle at 50% 42%, rgba(244,114,182,0.26), transparent 65%)",
  },
  thirsty: {
    label: "목마름(결제)",
    badge: "조공 클리프행어",
    bgPos: "100% 100%",
    animClass: "vn-anim-thirsty",
    aura: "radial-gradient(circle at 50% 42%, rgba(245,158,11,0.32), transparent 68%)",
    useCliffhangerCg: true,
  },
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
    text: `안녕! 내 아틀리에에 잘 왔어 ✨ 생년월일을 보니 너는 '${sajuState.dayPillar}' 일주에 '${sajuState.analysis.gyeok}(${sajuState.analysis.strength})' 기운을 타고났네. 말주변 없어도 괜찮아 — "돈", "힘들어", "데이트"처럼 단어 하나만 던져도 내가 사주로 딱 풀어줄게!`,
    followups: ["💰 돈 들어오는 시기 알려줘", "💘 이번 주말 데이트·연애운은?", "😮‍💨 요즘 유독 힘든 이유"],
  }))

  // 타자기 효과
  const [shownText, setShownText] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    setShownText("")
    setIsTyping(true)
    let idx = 0
    const full = turn.text
    timerRef.current = window.setInterval(() => {
      idx += 2
      if (idx >= full.length) {
        setShownText(full)
        setIsTyping(false)
        if (timerRef.current) window.clearInterval(timerRef.current)
      } else {
        setShownText(full.slice(0, idx))
      }
    }, 22)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [turn])

  const skipTyping = () => {
    if (!isTyping) return
    if (timerRef.current) window.clearInterval(timerRef.current)
    setShownText(turn.text)
    setIsTyping(false)
  }

  const handleAsk = (rawQuestion: string) => {
    const q = rawQuestion.trim()
    if (!q) return
    setInput("")

    // 0. 파트너 데모용 클리프행어 즉시 체험
    if (q.includes("조공 결제") || q.includes("클리프행어")) {
      setCliffhangerPaid(false)
      setTurn({
        mood: "thirsty",
        speaker: "덕순이",
        text: `잠깐만...! 네 원국(${sajuState.dayPillar} · 용신 ${sajuState.yong}) 보다가 올해 가장 큰 재물 타이밍이랑 진짜 조심해야 할 사람 하나가 딱 보였거든? 근데 기운을 너무 써서 목이 너무 마르네 🥤 차 한 잔만 사주면 정확한 달이랑 대처법까지 마저 다 풀어줄게!`,
        followups: [],
        isCliffhanger: true,
        secretReveal: `고마워, 역시 통이 크네! 💖 자, 아까 아껴둔 핵심 팩트야: 올해는 네 용신(${sajuState.yong})이 살아나는 하반기 초입이 가장 큰 승부처고, 가까운 지인의 성급한 투자·동업 제안만 하루 미루면 돈이 그대로 통장에 쌓여. 부족한 ${sajuState.yong} 기운은 개운 오브제로 채워두면 완벽해!`,
        ecosystemLink: {
          tag: "부족 오행 맞춤 처방",
          title: `내 용신(${sajuState.yong}) 채우는 개운 오브제 & 덕룸`,
          desc: "덕순이가 추천한 개운 아이템을 구경하고 나만의 덕룸에 진열해 보세요.",
          href: "/fortune/objet/",
          cta: "개운 오브제 보러가기 →",
          kind: "objet",
        },
      })
      return
    }

    // 1단계: 무의미/장난 입력 필터링 (angry 표정 + 원클릭 구제 칩)
    if (isNonsenseInput(q)) {
      setTurn({
        mood: "angry",
        speaker: "덕순이",
        text: `야! "${q}" 이러고 장난치면 내가 사주를 어떻게 봐줘 😤 말로 쓰기 귀찮으면 아래 버튼 중에서 지금 가장 비슷한 고민 하나만 콕 눌러봐!`,
        followups: ["💰 돈", "💼 회사 이직할까?", "💘 데이트 · 연애운"],
      })
      return
    }

    const nextCount = questionCount + 1
    setQuestionCount(nextCount)
    setAffection((a) => Math.min(100, a + 5))

    const rawInsight = stripHtml(buildTopicInsight(q, sajuState.saju, sajuState.analysis))
    const shortInsight = rawInsight.length > 155 ? `${rawInsight.slice(0, 155)}...` : rawInsight

    // 2번째 질문에서 자연스럽게 클리프행어 1회 연출
    if (nextCount === 2 && !cliffhangerPaid) {
      setTurn({
        mood: "thirsty",
        speaker: "덕순이",
        text: `오, "${q}"에 대해 방금 만세력으로 훑어봤는데... ${shortInsight.slice(0, 82)}... 어라, 잠깐만! 제일 결정적인 시기가 딱 보이는데 기운을 너무 빼서 목이 타네 🥤 차 한 잔만 사주면 핵심 타이밍까지 마저 알려줄게!`,
        followups: [],
        isCliffhanger: true,
        secretReveal: `캬~ 시원하다! 역시 센스 최고야 💖 이어서 알려줄게: ${shortInsight} 특히 ${sajuState.yong} 기운이 강해지는 시기에 과감하게 밀어붙이면 결과가 확 달라져!`,
        ecosystemLink: {
          tag: "부족 기운 보완",
          title: `내 사주 용신(${sajuState.yong}) 개운 오브제`,
          desc: "사주에서 부족한 기운을 채워주는 맞춤 오브제를 확인해 보세요.",
          href: "/fortune/objet/",
          cta: "개운 오브제 보기 →",
          kind: "objet",
        },
      })
      return
    }

    // 2단계: 짧은 단어·감정 자동 의도 매핑 + 덕지 4대 생태계 자연 연결
    if (/힘들|우울|막막|지침|외로|왜 이래|슬퍼/.test(q)) {
      setTurn({
        mood: "comfort",
        speaker: "덕순이",
        text: `요즘 많이 버거웠지...? 네 원국(${sajuState.analysis.gyeok} · ${sajuState.analysis.strength})을 보면 혼자 속으로 꾹 참다가 배터리가 확 방전되는 구간이야. 네 잘못이 아니라 기운이 잠깐 숨 고르는 때니까 너무 자책하지 마. ${shortInsight}`,
        followups: ["💬 같은 고민 사람들 얘기 보기", "🎮 머리 식히러 게임 한 판", "🥤 핵심 돌파 타이밍 듣기"],
        ecosystemLink: {
          tag: "주제 대화 · 공감 커뮤니티",
          title: "덕지 게시판에서 비슷한 고민 나누기",
          desc: "비슷한 성향의 유저들과 속마음·후기를 편하게 나눠보세요.",
          href: "/community/gallery/",
          cta: "덕지 게시판 가기 →",
          kind: "board",
        },
      })
      return
    }

    if (/데이트|연애|남친|여친|썸|그 사람|결혼|사랑/.test(q)) {
      setTurn({
        mood: "wink",
        speaker: "덕순이",
        text: `어머, 인연 얘기구나? 😉 ${shortInsight} 이번 주말엔 가만히 있지 말고 네 용신(${sajuState.yong}) 기운이 살아나는 곳으로 데이트 나가면 분위기가 확 풀려! 내가 딱 맞는 팝업 데이트 코스 찍어뒀어.`,
        followups: ["💰 재물운도 궁금해", "💼 일·진로 흐름은?", "🥤 그 사람 속마음 마저 듣기"],
        ecosystemLink: {
          tag: "데이트 코스 추천",
          title: "덕지순례 · 팝업 원데이 데이트 코스",
          desc: "이번 주말 가기 좋은 성수·홍대 팝업 동선과 현장 스탬프를 확인하세요.",
          href: "/popups/pilgrimage/",
          cta: "덕지순례 데이트 가기 →",
          kind: "date",
        },
      })
      return
    }

    if (/심심|유흥|놀|게임|스트레스|재미/.test(q)) {
      setTurn({
        mood: "smile",
        speaker: "덕순이",
        text: `머리 식힐 땐 괜히 고민 붙잡고 있지 말고 나랑 한 판 놀자! 🎮 덕지 미니게임에서 점수 내고 DP 모아오면, 나중에 내가 간식 사달라고 할 때 공짜로 쓸 수 있잖아 😉`,
        followups: ["💰 돈 들어오는 달은?", "💘 주말 데이트 코스 추천", "🥤 조공 결제 연출 보기"],
        ecosystemLink: {
          tag: "유흥 · 스트레스 해소 + DP 적립",
          title: "덕지 미니게임 (티켓팅 · 덕지덕지 · 덕구리)",
          desc: "가볍게 한 판 즐기고 모은 DP로 사주·굿즈까지 바로 이용해 보세요.",
          href: "/games/",
          cta: "덕지 게임 하러가기 →",
          kind: "game",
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
          desc: "돈 새는 구멍을 막고 재물 흐름을 정돈하는 맞춤 오브제를 추천해요.",
          href: "/fortune/objet/",
          cta: "개운 오브제 보기 →",
          kind: "objet",
        },
      })
      return
    }

    // 기본 긍정/직업/종합 답변
    setTurn({
      mood: "smile",
      speaker: "덕순이",
      text: `좋은 질문이야! ${sajuState.dayPillar} 일주 기준으로 풀어보면, ${shortInsight} 지금 흐름은 네가 주도권을 쥘수록 더 크게 풀리는 판이니까 자신감 가져도 돼 ✨`,
      followups: ["💰 돈·재물 주의할 점은?", "💘 주말 데이트 추천", "💬 게시판에서 주제 나누기"],
      ecosystemLink: {
        tag: "덕지 게시판 · 주제 대화",
        title: "덕지 커뮤니티에서 같은 사주·MBTI 후기 보기",
        desc: "다른 유저들의 후기와 관심사 이야기를 함께 구경해 보세요.",
        href: "/community/gallery/",
        cta: "덕지 게시판 가기 →",
        kind: "board",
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
        desc: "게임으로 DP를 모으면 유료 사주와 간식 선물에도 사용할 수 있어요.",
        href: "/games/",
        cta: "덕지 게임 하러가기 →",
        kind: "game",
      },
    })
  }

  const meta = MOOD_META[turn.mood]

  return (
    <div className="min-h-screen bg-[#0d0a14] text-zinc-100 pb-16">
      <style>{`
        @keyframes vnBreathe {
          0%, 100% { transform: translateY(0px) scale(1.01); }
          50% { transform: translateY(-6px) scale(1.03); }
        }
        @keyframes vnZoomSerious {
          0% { transform: scale(1.02); filter: contrast(1.02); }
          50% { transform: scale(1.07); filter: contrast(1.08); }
          100% { transform: scale(1.02); filter: contrast(1.02); }
        }
        @keyframes vnShakeAngry {
          0%, 100% { transform: translateX(0) rotate(0deg) scale(1.03); }
          15% { transform: translateX(-6px) rotate(-1.2deg) scale(1.05); }
          30% { transform: translateX(6px) rotate(1.2deg) scale(1.05); }
          45% { transform: translateX(-4px) rotate(-0.8deg) scale(1.04); }
          60% { transform: translateX(4px) rotate(0.8deg) scale(1.04); }
        }
        @keyframes vnWinkBounce {
          0%, 100% { transform: translateY(0) rotate(0deg) scale(1.02); }
          35% { transform: translateY(-8px) rotate(1.2deg) scale(1.05); }
          70% { transform: translateY(-2px) rotate(-0.8deg) scale(1.03); }
        }
        @keyframes vnSlump {
          0%, 100% { transform: translateY(0px) scale(1.02); }
          50% { transform: translateY(6px) scale(1.0); }
        }
        @keyframes vnFloatParticle {
          0% { transform: translateY(0) scale(0.8); opacity: 0; }
          30% { opacity: 0.9; }
          100% { transform: translateY(-54px) scale(1.25); opacity: 0; }
        }
        .vn-anim-smile { animation: vnBreathe 3.8s ease-in-out infinite; }
        .vn-anim-comfort { animation: vnBreathe 4.6s ease-in-out infinite; }
        .vn-anim-serious { animation: vnZoomSerious 5s ease-in-out infinite; }
        .vn-anim-angry { animation: vnShakeAngry 0.85s ease-in-out 2, vnBreathe 3.6s ease-in-out 1.7s infinite; }
        .vn-anim-wink { animation: vnWinkBounce 2.6s ease-in-out infinite; }
        .vn-anim-thirsty { animation: vnSlump 3.2s ease-in-out infinite; }
        .vn-spark { animation: vnFloatParticle 3.2s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .vn-anim-smile, .vn-anim-comfort, .vn-anim-serious, .vn-anim-angry, .vn-anim-wink, .vn-anim-thirsty, .vn-spark {
            animation: none !important;
          }
        }
      `}</style>

      {/* 상단 바 */}
      <header className="sticky top-0 z-30 bg-[#0d0a14]/90 backdrop-blur-md border-b border-[#D4AF37]/25">
        <div className="max-w-2xl mx-auto px-3 py-2.5 flex items-center justify-between gap-2">
          <Link href="/play/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f4d692] hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            <span>운세·놀이</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#D4AF37]/15 text-[#f4d692] border border-[#D4AF37]/40">
              PROTOTYPE · 파트너 시연용
            </span>
            <span className="text-[11px] font-bold text-pink-300">♥ 호감도 {affection}</span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-3 pt-4 space-y-4">
        {/* 파트너 시연용 컨트롤 바: 생년월일 + 표정 즉시 테스트 */}
        <section className="rounded-2xl border border-white/10 bg-[#15101f] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-extrabold text-[#f4d692]">내 명식</span>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setGender((g) => (g === "F" ? "M" : "F"))}
                className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#f4d692] font-bold"
              >
                {gender === "F" ? "여" : "남"}
              </button>
              <span className="text-[11px] text-zinc-300">
                {sajuState.dayPillar}일주 · 용신 {sajuState.yong}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuestionCount(0)
                setCliffhangerPaid(false)
                setTurn({
                  mood: "smile",
                  speaker: "덕순이",
                  text: `명식 업데이트 완료! ${sajuState.dayPillar} 일주에 용신은 ${sajuState.yong}이네 ✨ 지금 가장 궁금한 고민을 편하게 물어봐!`,
                  followups: ["💰 돈 들어오는 시기", "💘 이번 주말 데이트·연애운", "🥤 조공 결제 연출 보기"],
                })
              }}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 초기화
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-zinc-400 mr-1">표정 미리보기:</span>
            {(Object.keys(MOOD_META) as Mood[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (m === "thirsty") {
                    handleAsk("🥤 조공 결제 연출 보기")
                  } else {
                    setTurn((prev) => ({ ...prev, mood: m, isCliffhanger: false }))
                  }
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

        {/* 미연시 메인 스테이지 */}
        <section className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/35 bg-[#0a0811] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
          {/* 캐릭터 영상형 모션 영역 */}
          <div className="relative h-[370px] sm:h-[430px] overflow-hidden bg-[#0b0812]">
            <div className="absolute inset-0 pointer-events-none z-10" style={{ background: meta.aura }} />

            {/* 움직이는 스탠딩 캐릭터 (6종 표정 스프라이트 또는 조공 전용 CG) */}
            {meta.useCliffhangerCg ? (
              <img
                src="/images/ducksoon-vn/vn-cliffhanger.jpg"
                alt="목마른 덕순이 조공 연출"
                className={`w-full h-full object-cover object-center ${meta.animClass}`}
              />
            ) : (
              <div
                role="img"
                aria-label={`덕순이 ${meta.label} 표정`}
                className={`w-full h-full ${meta.animClass}`}
                style={{
                  backgroundImage: "url('/images/ducksoon-vn/vn-emotions.jpg')",
                  backgroundSize: "300% 200%",
                  backgroundPosition: meta.bgPos,
                  backgroundRepeat: "no-repeat",
                }}
              />
            )}

            {/* 미세 빛 입자 오버레이 (영상적 생동감) */}
            <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
              <span className="vn-spark absolute left-[18%] bottom-[28%] w-2 h-2 rounded-full bg-[#f4d692]" style={{ animationDelay: "0s" }} />
              <span className="vn-spark absolute left-[76%] bottom-[34%] w-1.5 h-1.5 rounded-full bg-[#fde68a]" style={{ animationDelay: "1.1s" }} />
              <span className="vn-spark absolute left-[52%] bottom-[22%] w-2 h-2 rounded-full bg-[#D4AF37]" style={{ animationDelay: "2.2s" }} />
            </div>

            {/* 상단 상태 배지 */}
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-black/65 backdrop-blur-md border border-[#D4AF37]/45 text-[#f4d692]">
                ✨ {meta.label} · {meta.badge}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-black/60 text-zinc-200 border border-white/15">
                자체 만세력 엔진 · 비용 0원
              </span>
            </div>

            {/* 하단 그라데이션 페이드 */}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0d0a14] via-[#0d0a14]/75 to-transparent z-10" />
          </div>

          {/* 미연시 대화창 */}
          <div
            onClick={skipTyping}
            className="relative z-20 -mt-12 mx-3 mb-3 rounded-2xl border border-[#D4AF37]/45 bg-[#120d1c]/95 backdrop-blur-md p-4 sm:p-5 shadow-xl cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#f4d692] to-[#D4AF37] text-[#161004] text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" /> {turn.speaker}
              </span>
              {isTyping && <span className="text-[11px] text-zinc-400">터치하면 전체 보기</span>}
            </div>

            <p className="text-[14.5px] sm:text-[15.5px] leading-[1.7] text-zinc-100 font-medium break-keep min-h-[72px]">
              {shownText}
              {isTyping && <span className="inline-block w-1.5 h-4 ml-0.5 bg-[#f4d692] align-middle animate-pulse" />}
            </p>

            {/* 조공형 클리프행어 결제 유도 블록 */}
            {turn.isCliffhanger && !isTyping && (
              <div className="mt-4 pt-3.5 border-t border-[#D4AF37]/25 space-y-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDemoGift()
                  }}
                  className="w-full h-12 rounded-[14px] bg-gradient-to-r from-[#f4d692] to-[#D4AF37] text-[#161004] font-black text-sm flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(212,175,55,0.35)] hover:brightness-105 transition"
                >
                  <Coffee className="w-4 h-4" />
                  차 한 잔 사주고 핵심 답변 마저 듣기 (1,000 DP · 체험 해제)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/pay/?tab=saju&product=saju_deep&next=/saju/"
                    onClick={(e) => e.stopPropagation()}
                    className="h-10 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#f4d692] text-xs font-extrabold flex items-center justify-center hover:bg-[#D4AF37]/20 transition"
                  >
                    🎁 심층 사주 전체 (19,800원)
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeclineGift()
                    }}
                    className="h-10 rounded-xl border border-white/15 bg-white/5 text-zinc-300 text-xs font-bold hover:bg-white/10 transition"
                  >
                    😅 다음에 사줄게 (무료 요약)
                  </button>
                </div>
                <p className="text-[11px] text-zinc-400 text-center">
                  ※ 실제 서비스 적용 시 1,000 DP 차감 · 추가 심층 사주 답변 1회 제공 (현재 시연 모드 무료 체험)
                </p>
              </div>
            )}

            {/* 꼬리 질문 버튼 3개 (말주변 없는 유저용) */}
            {!turn.isCliffhanger && turn.followups.length > 0 && !isTyping && (
              <div className="mt-3.5 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                {turn.followups.map((fq) => (
                  <button
                    key={fq}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleAsk(fq)
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/8 hover:bg-[#D4AF37]/20 border border-white/15 hover:border-[#D4AF37]/50 text-zinc-100 transition"
                  >
                    {fq}
                  </button>
                ))}
              </div>
            )}

            {/* 덕지 생태계 자연 연결 카드 */}
            {turn.ecosystemLink && !turn.isCliffhanger && !isTyping && (
              <Link
                href={turn.ecosystemLink.href}
                onClick={(e) => e.stopPropagation()}
                className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 p-3 hover:bg-[#D4AF37]/15 transition"
              >
                <div className="min-w-0">
                  <span className="text-[10.5px] font-extrabold text-[#f4d692]">{turn.ecosystemLink.tag}</span>
                  <p className="text-xs sm:text-sm font-bold text-white truncate">{turn.ecosystemLink.title}</p>
                  <p className="text-[11px] text-zinc-300 truncate">{turn.ecosystemLink.desc}</p>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#161004] text-[11.5px] font-black">
                  {turn.ecosystemLink.cta}
                </span>
              </Link>
            )}
          </div>
        </section>

        {/* 자유 질문 입력창 + 원클릭 고민 칩 */}
        <section className="rounded-2xl border border-white/12 bg-[#15101f] p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleAsk(c)}
                className="px-2.5 py-1.5 rounded-full text-xs font-bold bg-white/5 hover:bg-[#D4AF37]/20 border border-white/10 hover:border-[#D4AF37]/45 text-zinc-200 transition"
              >
                {c}
              </button>
            ))}
          </div>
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
              placeholder='단어 하나도 OK! 예: "돈", "힘들어", "데이트", "ㅁㄴㅇㄹ"(장난 테스트)'
              className="flex-1 min-w-0 h-11 rounded-xl bg-black/45 border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-gradient-to-r from-[#f4d692] to-[#D4AF37] text-[#161004] font-black text-sm inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" /> 보내기
            </button>
          </form>
        </section>

        {/* 덕지 4대 서비스 생태계 연결 요약 (파트너 설명용) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <EcoMini icon={<Compass className="w-4 h-4" />} label="데이트" target="덕지순례" href="/popups/pilgrimage/" />
          <EcoMini icon={<MessageSquare className="w-4 h-4" />} label="주제 대화" target="덕지 게시판" href="/community/gallery/" />
          <EcoMini icon={<Gamepad2 className="w-4 h-4" />} label="유흥 · DP" target="덕지 게임" href="/games/" />
          <EcoMini icon={<Gift className="w-4 h-4" />} label="선물 · 개운" target="오브제 · 덕룸" href="/fortune/objet/" />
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
      className="rounded-xl border border-white/10 bg-[#15101f] p-3 hover:border-[#D4AF37]/50 transition flex flex-col gap-1"
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#f4d692]">
        {icon} {label}
      </span>
      <span className="text-xs font-extrabold text-white">{target} →</span>
    </Link>
  )
}
