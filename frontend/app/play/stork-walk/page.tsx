import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { StorkWalkClient } from "@/components/games/stork-walk/StorkWalkClient"

export const metadata: Metadata = {
  title: "덕지 황새 걷기 — 천상계 균형 잡기 미니게임",
  description:
    "아주 긴 황새 다리로 뒤뚱뒤뚱! ±48° 균형을 잡고 천상계까지 가장 멀리 걸어가는 덕지 아케이드 미니게임.",
  alternates: { canonical: "https://www.duckji.com/play/stork-walk/" },
  openGraph: {
    type: "website",
    title: "덕지 황새 걷기 | DUCKJI",
    description:
      "아주 긴 황새 다리로 뒤뚱뒤뚱! ±48° 균형을 잡고 천상계까지 가장 멀리 걸어가는 덕지 아케이드 미니게임.",
    url: "https://www.duckji.com/play/stork-walk/",
    images: [{ url: "https://www.duckji.com/images/games/stork-walk/title.png", alt: "덕지 황새 걷기" }],
  },
}

export default function StorkWalkPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="stork-walk" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <StorkWalkClient />
      </main>
      <Footer />
    </div>
  )
}
