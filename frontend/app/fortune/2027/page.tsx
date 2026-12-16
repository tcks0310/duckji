import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Flame, Lock, Sparkles } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"

export const metadata: Metadata = {
  title: "2027 정미년(丁未年) 운세 — 무료 총운 & 월별 정밀풀이",
  description:
    "2027 정미년(붉은 양의 해) 무료 총운과 월별·분기별 재물·연애·이직 정밀풀이. 회원가입 시 무료 총운 카카오톡 알림을 받아보세요.",
  alternates: { canonical: "https://www.duckji.com/fortune/2027/" },
}

export default function Fortune2027Page() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="fortune-2027" />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-300 border border-rose-400/35">
            <Flame className="w-3.5 h-3.5" />
            2027 丁未年 · 붉은 양의 해
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">2027년 정미년 운세</h1>
          <p className="text-sm text-zinc-300 break-keep">
            불(丁火)과 토(未土)의 기운이 만나는 2027 정미년, 내 사주 원국과의 합·충·용신 작용을 분석해 무료 총운과 1~12월 정밀 타이밍을 알려드립니다.
          </p>
        </header>

        <section className="rounded-2xl border border-rose-400/35 bg-zinc-950/85 p-6 space-y-4 shadow-xl">
          <span className="text-xs font-extrabold text-rose-300">🔥 2027 정미년 핵심 키워드 (무료 총운)</span>
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-1">
              <div className="font-black text-amber-300">01. 판이 바뀌는 전환기</div>
              <p className="text-xs text-zinc-400 leading-relaxed">오래 미뤄둔 이직·창업·관계 정리에 결정적 분기점이 찾아옵니다.</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-1">
              <div className="font-black text-rose-300">02. 열(火)과 실속(土)의 균형</div>
              <p className="text-xs text-zinc-400 leading-relaxed">뜨거운 추진력을 실제 현금·성과로 묶어내는 전략이 핵심입니다.</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-1">
              <div className="font-black text-sky-300">03. 상반기 준비 · 하반기 수확</div>
              <p className="text-xs text-zinc-400 leading-relaxed">나의 용신 계절에 맞춰 승부수를 던지는 월을 정확히 짚어야 합니다.</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
            <Lock className="w-4 h-4" />
            내 사주 기준 2027년 1월~12월 월별 정밀풀이 & 길흉일
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed break-keep">
            심층 사주풀이에서 내 원국을 분석하시면 2027 정미년 세운 풀이와 함께 10년 대운 흐름까지 바로 확인하실 수 있습니다.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/saju/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-extrabold text-sm"
            >
              <Sparkles className="w-4 h-4" />
              심층 사주풀이에서 2027 세운 보기
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pay/?tab=saju&product=saju_deep"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-400/40 bg-zinc-950 hover:bg-zinc-900 text-amber-300 font-bold text-sm"
            >
              회원가 19,800원 바로 해금하기
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
