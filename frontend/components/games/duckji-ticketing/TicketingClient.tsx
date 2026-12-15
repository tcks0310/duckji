"use client"

import * as React from "react"
import { useCallback, useState } from "react"
import { DuckjiTicketingGame, type TicketResult } from "@/components/games/duckji-ticketing"
import { GameLeaderboard, submitGameScore } from "@/components/games/game-leaderboard"

export function TicketingClient() {
  const [refreshKey, setRefreshKey] = useState(0)

  const handleTicketIssued = useCallback((result: TicketResult) => {
    if (!Number.isFinite(result.score) || result.score <= 0) return
    const sec = result.totalMs > 0 ? `${(result.totalMs / 1000).toFixed(2)}초` : ""
    const detail = [result.grade ? `${result.grade}등급` : "", sec, result.seatLabel || ""]
      .filter(Boolean)
      .join(" · ")
    submitGameScore("ticketing", { score: result.score, detail }).then((ok) => {
      if (ok) setRefreshKey((k) => k + 1)
    })
  }, [])

  return (
    <>
      <div className="rounded-2xl overflow-hidden border border-zinc-800/90 shadow-2xl">
        <DuckjiTicketingGame
          initialConcertId="world-tour"
          onTicketIssued={handleTicketIssued}
        />
      </div>
      <GameLeaderboard gameId="ticketing" refreshKey={refreshKey} />
    </>
  )
}
