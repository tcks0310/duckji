"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { Trophy, X } from "lucide-react"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function SajuDiceClient() {
  const [open, setOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  // iframe(saju-dice.html)에서 postMessage로 점수를 보내면 자동 기록
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "duckji-saju-dice-score" && typeof e.data.score === "number" && e.data.score > 0) {
        submitGameScore("saju-dice", {
          score: e.data.score,
          detail: typeof e.data.detail === "string" ? e.data.detail : "",
        }).then((ok) => {
          if (ok) setRefreshKey((k) => k + 1)
        })
      }
    }
    window.addEventListener("message", onMsg)
    return () => window.removeEventListener("message", onMsg)
  }, [])

  return (
    <>
      <SajuAppFrame
        activeId="saju-dice"
        src="/saju-apps/saju-dice.html"
        title="12지지 천운 주사위 (윷놀이)"
      />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-5 z-[70] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-extrabold shadow-2xl border border-amber-200/60 transition-transform active:scale-95"
      >
        <Trophy className="w-4 h-4" />
        주사위 랭킹
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[85dvh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="랭킹 닫기"
              className="absolute top-3.5 right-3.5 z-10 p-1.5 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <GameLeaderboard gameId="saju-dice" refreshKey={refreshKey} compact />
          </div>
        </div>
      )}
    </>
  )
}
