"use client"

import * as React from "react"
import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Trophy } from "lucide-react"
import { GameLeaderboard, MINI_GAME_META, type MiniGameId } from "@/components/games/game-leaderboard"

const GAME_TABS: MiniGameId[] = ["ticketing", "duckjiduckji", "duckguri", "wonder-duckji", "pang-duckji", "ecard", "saju-dice", "quiz"]

export function ArcadeLeaderboardHub() {
  const [active, setActive] = useState<MiniGameId>("wonder-duckji")
  const meta = MINI_GAME_META[active]

  return (
    <section className="space-y-4 pt-4 border-t border-zinc-800/80">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-300" />
          <h2 className="text-lg sm:text-xl font-black text-white">게임별 실시간 리더보드</h2>
        </div>
        <Link
          href={meta.href}
          className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200"
        >
          {meta.label} 도전하기 <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {GAME_TABS.map((id) => {
          const m = MINI_GAME_META[id]
          const isOn = active === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                isOn
                  ? "bg-amber-400 text-zinc-950 shadow-lg"
                  : "bg-zinc-900/90 text-zinc-300 border border-zinc-800 hover:border-zinc-600 hover:text-white"
              }`}
            >
              {m.label}
            </button>
          )
        })}
      </div>

      <GameLeaderboard gameId={active} compact />
    </section>
  )
}
