import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import WonderDuckjiGame from "@/components/games/wonder-duckji/WonderDuckjiGame"

export const metadata: Metadata = {
  title: "원더 덕지 — 여덟 황금알 대모험",
  description:
    "덕지와 덕순 요정이 함께 여덟 황금알을 찾아 떠나는 8스테이지 액션 러닝 미니게임! 오토런·클래식 모드 및 8비트 BGM 지원.",
  alternates: { canonical: "https://www.duckji.com/play/wonder-duckji/" },
  openGraph: {
    type: "website",
    title: "원더 덕지 — 여덟 황금알 대모험 | DUCKJI",
    description:
      "덕지와 덕순 요정이 함께 여덟 황금알을 찾아 떠나는 8스테이지 액션 러닝 미니게임!",
    url: "https://www.duckji.com/play/wonder-duckji/",
    images: [{ url: "https://www.duckji.com/games/wonder-duckji/assets/duckji.png", alt: "원더 덕지" }],
  },
}

export default function WonderDuckjiPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="wonder-duckji" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <WonderDuckjiGame imgBasePath="/games/wonder-duckji/assets" />
      </main>
      <Footer />
    </div>
  )
}
