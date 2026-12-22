import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { DailyFortuneClient } from "@/components/fortune/daily-fortune-client"

export const metadata: Metadata = {
  title: "오늘의 운세 — 무료 일일 운세 & 카카오톡 알림",
  description:
    "매일 아침 내 사주 원국 기반 무료 오늘의 운세를 확인하고, 회원가입 시 카카오톡 알림으로 무료 운세를 받아보세요.",
  alternates: { canonical: "https://www.duckji.com/play/daily/" },
}

export default function DailyFortunePage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="fortune-daily" />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-24">
        <DailyFortuneClient />
      </main>
      <Footer />
    </div>
  )
}
