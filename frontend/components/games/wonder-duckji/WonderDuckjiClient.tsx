"use client"

import * as React from "react"
import { useCallback, useState } from "react"
import WonderDuckjiGame from "@/components/games/wonder-duckji/WonderDuckjiGame"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function WonderDuckjiClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const handleScore = useCallback((score: number, stage: number) => {
    if (!Number.isFinite(score) || score <= 0) return
    submitGameScore("wonder-duckji", {
      score,
      detail: stage > 0 ? `Stage ${stage}` : "",
    }).then((ok) => {
      if (ok) setRefreshKey((k) => k + 1)
    })
  }, [])

  return (
    <>
      <WonderDuckjiGame
        imgBasePath="/game-files/wonder-duckji/assets"
        onScoreSubmit={handleScore}
        onRunEnd={(res) => handleScore(res.score, res.stage)}
      />
      <GameLeaderboard gameId="wonder-duckji" refreshKey={refreshKey} />
    </>
  )
}
