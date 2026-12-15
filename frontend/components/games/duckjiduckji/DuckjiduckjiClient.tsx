"use client"

import * as React from "react"
import { useCallback, useState, type CSSProperties } from "react"
import DuckjiduckjiGame from "@/components/games/duckjiduckji/DuckjiduckjiGame"
import type { GameCompletePayload, GameOverPayload } from "@/components/games/duckjiduckji/types"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function DuckjiduckjiClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const recordScore = useCallback((score: number, stage: number, cleared = false) => {
    if (!Number.isFinite(score) || score <= 0) return
    const detail = cleared ? "전 스테이지 클리어" : stage > 0 ? `Stage ${stage}` : ""
    submitGameScore("duckjiduckji", { score, detail }).then((ok) => {
      if (ok) setRefreshKey((k) => k + 1)
    })
  }, [])

  const handleGameOver = useCallback(
    (payload: GameOverPayload) => {
      recordScore(payload.score, payload.stage, false)
    },
    [recordScore]
  )

  const handleGameComplete = useCallback(
    (payload: GameCompletePayload) => {
      recordScore(payload.score, 0, true)
    },
    [recordScore]
  )

  return (
    <>
      <div className="rounded-2xl overflow-hidden border border-zinc-800/90 shadow-2xl">
        <DuckjiduckjiGame
          assetBasePath="/images/duckjiduckji"
          overlayMode="container"
          style={{ "--dd-game-height": "min(78dvh, 720px)" } as CSSProperties}
          onGameOver={handleGameOver}
          onGameComplete={handleGameComplete}
        />
      </div>
      <GameLeaderboard gameId="duckjiduckji" refreshKey={refreshKey} />
    </>
  )
}
