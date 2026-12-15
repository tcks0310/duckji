import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Gamepad2 } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { ArcadeLeaderboardHub } from "@/components/games/arcade-leaderboard-hub"
import { SITE_MENU } from "@/lib/site-menu"

export const metadata: Metadata = {
  title: "덕지 미니게임",
  description:
    "덕지 광클 티켓팅, 덕지덕지, 덕구리, 원더 덕지, 덕지 악당, 덕지 E-카드, 12지지 천운 주사위, 덕력 퀴즈까지! 덕지 오리지널 미니게임을 무료로 즐겨보세요.",
  alternates: { canonical: "https://www.duckji.com/games/" },
  openGraph: {
    type: "website",
    title: "덕지 미니게임 | DUCKJI",
    description:
      "덕지 광클 티켓팅, 덕지덕지, 덕구리, 원더 덕지, 덕지 악당, 덕지 E-카드, 12지지 천운 주사위, 덕력 퀴즈까지! 덕지 오리지널 미니게임 모음.",
    url: "https://www.duckji.com/games/",
    images: [{ url: "https://www.duckji.com/games/wonder-duckji/assets/duckji.png", alt: "덕지 미니게임" }],
  },
}

export default function MiniGamesPage() {
  const items = SITE_MENU.find((g) => g.id === "minigame")?.items ?? []

  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="minigame" />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-8">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-300 border border-rose-400/35">
            <Gamepad2 className="w-3.5 h-3.5" />
            DUCKJI ARCADE
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">덕지 미니게임</h1>
          <p className="text-sm text-zinc-300">
            덕지와 덕순이, 천상계·지하계 캐릭터들과 함께 즐기는 덕지 오리지널 미니게임 모음입니다.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`group rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${
                  item.highlighted
                    ? "border-amber-400/50 bg-gradient-to-br from-amber-500/15 via-zinc-900/90 to-rose-500/10 shadow-[0_0_24px_rgba(251,191,36,0.14)]"
                    : "border-zinc-800 bg-zinc-900/75 hover:border-zinc-600"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-10 h-10 rounded-xl border grid place-items-center ${item.iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-white group-hover:text-amber-300 transition-colors">
                      {item.label}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                  <span>플레이하기</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            )
          })}
        </div>

        <ArcadeLeaderboardHub />
      </main>
      <Footer />
    </div>
  )
}
