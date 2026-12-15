import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { DuckjiduckjiClient } from "@/components/games/duckjiduckji/DuckjiduckjiClient"

export const metadata: Metadata = {
  title: "덕지덕지 — 아케이드 액션 미니게임",
  description:
    "덕지·덕순이와 함께 보스를 물리치고 스테이지를 클리어하는 덕지 오리지널 아케이드 액션 미니게임!",
  alternates: { canonical: "https://www.duckji.com/play/duckjiduckji/" },
  openGraph: {
    type: "website",
    title: "덕지덕지 — 아케이드 액션 미니게임 | DUCKJI",
    description:
      "덕지·덕순이와 함께 보스를 물리치고 스테이지를 클리어하는 덕지 오리지널 아케이드 액션 미니게임!",
    url: "https://www.duckji.com/play/duckjiduckji/",
    images: [{ url: "https://www.duckji.com/images/duckjiduckji/duckji.png", alt: "덕지덕지" }],
  },
}

export default function DuckjiduckjiPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="duckjiduckji" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <DuckjiduckjiClient />
      </main>
      <Footer />
    </div>
  )
}
