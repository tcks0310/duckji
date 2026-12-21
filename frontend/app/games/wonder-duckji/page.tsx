import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { WonderDuckjiClient } from "@/components/games/wonder-duckji/WonderDuckjiClient"

export const metadata: Metadata = {
  title: "덕지 팡팡 — 여덟 황금알 대모험",
  description:
    "덕지와 덕순 요정이 함께 여덟 황금알을 찾아 떠나는 8스테이지 액션 러닝 미니게임! 오토런·클래식 모드 및 8비트 BGM 지원.",
  alternates: { canonical: "https://www.duckji.com/games/wonder-duckji/" },
  openGraph: {
    type: "website",
    title: "덕지 팡팡 — 여덟 황금알 대모험 | DUCKJI",
    description:
      "덕지와 덕순 요정이 함께 여덟 황금알을 찾아 떠나는 8스테이지 액션 러닝 미니게임!",
    url: "https://www.duckji.com/games/wonder-duckji/",
    images: [{ url: "https://www.duckji.com/game-files/wonder-duckji/assets/duckji.png", alt: "덕지 팡팡" }],
  },
}

export default function WonderDuckjiPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="play" itemId="wonder-duckji" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <WonderDuckjiClient />
      </main>
      <Footer />
    </div>
  )
}
