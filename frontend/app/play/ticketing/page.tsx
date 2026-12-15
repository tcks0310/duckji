import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { TicketingClient } from "@/components/games/duckji-ticketing/TicketingClient"

export const metadata: Metadata = {
  title: "덕지 광클 티켓팅 — 30초 실전 티켓팅",
  description:
    "오픈 0.1초 광클부터 대기열·포도알 좌석·보안문자까지, 30초 실전 티켓팅 미니게임! S~F 등급 랭킹에 도전하세요.",
  alternates: { canonical: "https://www.duckji.com/play/ticketing/" },
  openGraph: {
    type: "website",
    title: "덕지 광클 티켓팅 — 30초 실전 티켓팅 | DUCKJI",
    description:
      "오픈 0.1초 광클부터 대기열·포도알 좌석·보안문자까지, 30초 실전 티켓팅 미니게임!",
    url: "https://www.duckji.com/play/ticketing/",
    images: [{ url: "https://www.duckji.com/images/ticketing/duckji.png", alt: "덕지 광클 티켓팅" }],
  },
}

export default function TicketingPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" itemId="ticketing" />
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-2 sm:px-6 pt-4 pb-20">
        <TicketingClient />
      </main>
      <Footer />
    </div>
  )
}
