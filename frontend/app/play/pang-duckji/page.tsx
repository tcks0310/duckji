import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import PangDuckjiGame from "@/components/games/pang-duckji/PangDuckjiGame"

export const metadata: Metadata = {
  title: "덕지 악당 팡팡 — 30초 콤보 어택",
  description:
    "3×3 황금 구멍 보드에서 악당과 보스를 잡는 30초 콤보 어택 미니게임! 덕지·덕순 함정을 피해 피버 타임 최고 기록에 도전하세요.",
  alternates: { canonical: "https://www.duckji.com/play/pang-duckji/" },
  openGraph: {
    type: "website",
    title: "덕지 악당 팡팡 — 30초 콤보 어택 | DUCKJI",
    description:
      "3×3 황금 구멍 보드에서 악당과 보스를 잡는 30초 콤보 어택 미니게임!",
    url: "https://www.duckji.com/play/pang-duckji/",
    images: [{ url: "https://www.duckji.com/games/wonder-duckji/assets/duckji.png", alt: "덕지 악당 팡팡" }],
  },
}

export default function PangDuckjiPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="pang-duckji" />
      <main className="flex-1 w-full max-w-[960px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <PangDuckjiGame assetBasePath="/games/wonder-duckji/assets" />
      </main>
      <Footer />
    </div>
  )
}
