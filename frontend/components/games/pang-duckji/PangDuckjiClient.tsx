"use client"

import * as React from "react"
import { useCallback, useState } from "react"
import PangDuckjiGame, { type PangDuckjiResult } from "@/components/games/pang-duckji/PangDuckjiGame"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function PangDuckjiClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const handleGameEnd = useCallback((result: PangDuckjiResult) => {
    if (!Number.isFinite(result.score) || result.score <= 0) return
    const detail = [
      result.grade ? `${result.grade}등급` : "",
      result.maxCombo > 0 ? `최대 ${result.maxCombo}콤보` : "",
    ]
      .filter(Boolean)
      .join(" · ")
    submitGameScore("pang-duckji", { score: result.score, detail }).then((ok) => {
      if (ok) setRefreshKey((k) => k + 1)
    })
  }, [])

  return (
    <>
      <PangDuckjiGame assetBasePath="/game-files/wonder-duckji/assets" onGameEnd={handleGameEnd} />
      <GameLeaderboard gameId="pang-duckji" refreshKey={refreshKey} />
    </>
  )
}
