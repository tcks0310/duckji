"use client"

import * as React from "react"
import { useCallback, useState, type CSSProperties } from "react"
import DuckguriGame from "@/components/games/duckguri/DuckguriGame"
import type { GameOverPayload } from "@/components/games/duckguri/types"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function DuckguriClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const handleGameOver = useCallback((payload: GameOverPayload) => {
    if (!Number.isFinite(payload.score) || payload.score <= 0) return
    const detail = payload.stage > 0 ? `Stage ${payload.stage}` : ""
    submitGameScore("duckguri", { score: payload.score, detail }).then((ok) => {
      if (ok) setRefreshKey((k) => k + 1)
    })
  }, [])

  return (
    <>
      <div className="rounded-2xl overflow-hidden border border-zinc-800/90 shadow-2xl">
        <DuckguriGame
          assetBasePath="/images/duckguri"
          overlayMode="container"
          style={{ "--dg-game-height": "min(78dvh, 720px)" } as CSSProperties}
          onGameOver={handleGameOver}
        />
      </div>
      <GameLeaderboard gameId="duckguri" refreshKey={refreshKey} />
    </>
  )
}
