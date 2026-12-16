import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Bell, Calendar, Lock, Sparkles } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"

export const metadata: Metadata = {
  title: "오늘의 운세 — 무료 일일 운세 & 카카오톡 알림",
  description:
    "매일 아침 내 사주 원국 기반 무료 오늘의 운세를 확인하고, 회원가입 시 카카오톡 알림으로 무료 운세를 받아보세요.",
  alternates: { canonical: "https://www.duckji.com/fortune/daily/" },
}

export default function DailyFortunePage() {
  const today = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" })
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="fortune-daily" />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-sky-500/15 text-sky-300 border border-sky-400/35">
            <Calendar className="w-3.5 h-3.5" />
            {today} · DAILY FORTUNE
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">오늘의 운세</h1>
          <p className="text-sm text-zinc-300 break-keep">
            회원가입 시 내 사주 원국에 맞춘 <b>무료 오늘의 운세</b>를 매일 카카오톡 알림으로 보내드립니다. 링크를 통해 시간대별·재물·연애 심층 추가풀이까지 바로 이어서 확인할 수 있어요.
          </p>
        </header>

        <section className="rounded-2xl border border-amber-400/40 bg-zinc-950/85 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-amber-300">☀️ 오늘의 무료 총운 요약</span>
            <span className="text-xs font-bold text-emerald-300">무료 공개</span>
          </div>
          <p className="text-base sm:text-lg font-bold text-white leading-relaxed break-keep">
            “서두르기보다 흐름을 읽고 한 박자 쉬어갈 때 뜻밖의 귀인과 기회가 들어오는 날입니다.”
          </p>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-zinc-400">오늘의 행운색</div>
              <div className="mt-1 font-extrabold text-amber-300">골드 · 딥블루</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-zinc-400">행운의 시간대</div>
              <div className="mt-1 font-extrabold text-white">오후 2시 ~ 5시</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-zinc-400">오늘의 키워드</div>
              <div className="mt-1 font-extrabold text-sky-300">정리 · 타이밍 · 귀인</div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
            <Lock className="w-4 h-4" />
            내 사주 맞춤 시간대별 · 재물 · 연애 심층 추가풀이
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed break-keep">
            먼저 <b>심층 사주풀이</b>에서 내 생년월일을 저장해 두시면, 매일 나의 일간·용신 기준으로 계산된 오늘의 운세가 자동 연동됩니다.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/saju/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-extrabold text-sm"
            >
              <Sparkles className="w-4 h-4" />
              심층 사주풀이에서 내 원국 저장하기
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-400/40 bg-zinc-950 hover:bg-zinc-900 text-amber-300 font-bold text-sm"
            >
              <Bell className="w-4 h-4" />
              회원가입하고 무료 카톡 알림 받기
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
