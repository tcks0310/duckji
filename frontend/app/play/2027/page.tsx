import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { Fortune2027Client } from "@/components/fortune/fortune-2027-client"

export const metadata: Metadata = {
  title: "2027 정미년(丁未年) 운세 — 무료 총운 & 월별 정밀풀이",
  description:
    "2027 정미년(붉은 양의 해) 무료 총운과 월별·분기별 재물·연애·이직 정밀풀이. 회원가입 시 무료 총운 카카오톡 알림을 받아보세요.",
  alternates: { canonical: "https://www.duckji.com/play/2027/" },
}

export default function Fortune2027Page() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="fortune-2027" />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-24">
        <Fortune2027Client />
      </main>
      <Footer />
    </div>
  )
}
