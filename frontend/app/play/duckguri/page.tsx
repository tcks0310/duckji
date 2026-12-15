import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { DuckguriClient } from "@/components/games/duckguri/DuckguriClient"

export const metadata: Metadata = {
  title: "덕구리 — 클래식 아케이드 어드벤처",
  description:
    "덕지·덕순이와 함께 사다리를 오르고 함정을 피해 스테이지를 돌파하는 덕지 오리지널 클래식 아케이드 미니게임!",
  alternates: { canonical: "https://www.duckji.com/play/duckguri/" },
  openGraph: {
    type: "website",
    title: "덕구리 — 클래식 아케이드 어드벤처 | DUCKJI",
    description:
      "덕지·덕순이와 함께 사다리를 오르고 함정을 피해 스테이지를 돌파하는 덕지 오리지널 클래식 아케이드 미니게임!",
    url: "https://www.duckji.com/play/duckguri/",
    images: [{ url: "https://www.duckji.com/images/duckguri/duckji.png", alt: "덕구리" }],
  },
}

export default function DuckguriPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="duckguri" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <DuckguriClient />
      </main>
      <Footer />
    </div>
  )
}
