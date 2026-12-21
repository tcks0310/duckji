"use client"

import * as React from "react"
import { useCallback, useState } from "react"
import {
  DuckjiStorkWalk,
  type StorkGameOverResult,
  type StorkScoreSubmitResponse,
} from "@/components/games/stork-walk"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function StorkWalkClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const handleScoreSubmit = useCallback(
    async (result: StorkGameOverResult): Promise<StorkScoreSubmitResponse> => {
      const dist = Number(result.distance)
      if (!Number.isFinite(dist) || dist <= 0) {
        return { ok: true, awarded: false, dp: 0 }
      }
      const detail = [`${dist.toFixed(1)}m`, result.title, result.characterName]
        .filter(Boolean)
        .join(" · ")
      const ok = await submitGameScore("stork-walk", {
        score: Math.max(1, Math.round(dist)),
        detail,
      })
      if (ok) {
        setRefreshKey((k) => k + 1)
        return {
          ok: true,
          awarded: false,
          dp: 0,
          message: `${dist.toFixed(1)}m 기록이 리더보드에 등록되었어요!`,
        }
      }
      return {
        ok: true,
        awarded: false,
        dp: 0,
      }
    },
    []
  )

  return (
    <>
      <div
        className="rounded-2xl overflow-hidden border border-zinc-800/90 shadow-2xl"
        style={{ "--duckji-stork-height": "clamp(600px, calc(100dvh - 140px), 840px)" } as React.CSSProperties}
      >
        <DuckjiStorkWalk
          src="/game-files/stork-walk/index.html"
          onScoreSubmit={handleScoreSubmit}
        />
      </div>
      <GameLeaderboard gameId="stork-walk" refreshKey={refreshKey} />
    </>
  )
}
