import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { ECardArenaWithRanking } from "@/components/play/ecard-arena-with-ranking"

export const metadata: Metadata = {
  title: "덕지 E-카드 (천상계 vs 지하계)",
  description: "천상계와 지하계 12장의 캐릭터 카드로 겨루는 심리전 미니게임! 덕용으로 다크 디워르를 잡으면 5배 보너스.",
  alternates: { canonical: "https://www.duckji.com/play/ecard/" },
}

export default function ECardPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="ecard" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-3 sm:px-6 pt-6 pb-20">
        <ECardArenaWithRanking />
      </main>
      <Footer />
    </div>
  )
}
