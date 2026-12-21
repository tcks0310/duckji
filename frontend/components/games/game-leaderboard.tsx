"use client"

import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { Crown, Medal, RefreshCw, Trophy } from "lucide-react"
import { apiFetch } from "@/lib/api"

export type MiniGameId = "stork-walk" | "ticketing" | "wonder-duckji" | "pang-duckji" | "duckjiduckji" | "duckguri" | "ecard" | "saju-dice" | "quiz"

export interface GameRankingRow {
  rank: number
  id: number
  memberId: string | null
  playerName: string
  avatarUrl: string | null
  score: number
  detail: string
  createdAt: string
}

export interface GameLeaderboardData {
  gameId: MiniGameId
  scope: "all" | "today"
  rankings: GameRankingRow[]
  stats: { totalRuns: number; topScore: number }
  myBest: { score: number; detail: string; createdAt: string } | null
}

export const MINI_GAME_META: Record<
  MiniGameId,
  { label: string; unit: string; href: string; accent: string }
> = {
  "stork-walk": { label: "덕지 황새 걷기", unit: "m", href: "/games/stork-walk/", accent: "text-amber-300" },
  ticketing: { label: "덕지 광클 티켓팅", unit: "점", href: "/games/ticketing/", accent: "text-pink-300" },
  "wonder-duckji": { label: "덕지 팡팡", unit: "점", href: "/games/wonder-duckji/", accent: "text-amber-300" },
  "pang-duckji": { label: "덕지 악당", unit: "점", href: "/games/pang-duckji/", accent: "text-rose-300" },
  duckjiduckji: { label: "덕지덕지", unit: "점", href: "/games/duckjiduckji/", accent: "text-cyan-300" },
  duckguri: { label: "덕구리", unit: "점", href: "/games/duckguri/", accent: "text-emerald-300" },
  ecard: { label: "덕지 E-카드", unit: "P", href: "/games/ecard/", accent: "text-amber-300" },
  "saju-dice": { label: "12지지 천운 주사위", unit: "점", href: "/games/saju-dice/", accent: "text-emerald-300" },
  quiz: { label: "덕력 퀴즈", unit: "점", href: "/play/quiz/", accent: "text-violet-300" },
}

export async function submitGameScore(
  gameId: Exclude<MiniGameId, "ecard">,
  payload: { score: number; detail?: string; playerName?: string }
): Promise<boolean> {
  try {
    let playerName = payload.playerName
    if (!playerName && typeof window !== "undefined") {
      try {
        const u = JSON.parse(localStorage.getItem("dukji_user") || "null")
        if (u?.name || u?.nickname) playerName = u.name || u.nickname
      } catch {
        // ignore
      }
    }
    const res = await apiFetch(`/api/galleries/games/${gameId}/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        score: Math.max(0, Math.round(payload.score)),
        detail: payload.detail || "",
        playerName: playerName || "익명 덕후",
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

function fmtDate(iso: string) {
  try {
    const d = new Date(iso)
    return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
  } catch {
    return ""
  }
}

export function GameLeaderboard({
  gameId,
  refreshKey = 0,
  title,
  limit = 20,
  compact = false,
}: {
  gameId: MiniGameId
  refreshKey?: number
  title?: string
  limit?: number
  compact?: boolean
}) {
  const meta = MINI_GAME_META[gameId]
  const [scope, setScope] = useState<"all" | "today">("all")
  const [data, setData] = useState<GameLeaderboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    apiFetch(`/api/galleries/games/${gameId}/leaderboard?scope=${scope}&limit=${limit}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) setData(d)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [gameId, scope, limit])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  return (
    <section
      aria-label={`${meta.label} 리더보드`}
      className={`rounded-3xl border border-zinc-800/90 bg-zinc-950/90 shadow-2xl overflow-hidden ${compact ? "" : "mt-6"}`}
    >
      {/* 헤더 */}
      <div className="px-5 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-white">
              {title || `${meta.label} 리더보드`}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {data
                ? `총 ${data.stats.totalRuns.toLocaleString()}회 도전 · 최고 ${data.stats.topScore.toLocaleString()}${meta.unit}`
                : "실시간 랭킹 불러오는 중..."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              scope === "all" ? "bg-amber-400 text-zinc-950" : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            전체 랭킹
          </button>
          <button
            type="button"
            onClick={() => setScope("today")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              scope === "today" ? "bg-amber-400 text-zinc-950" : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            오늘 랭킹
          </button>
          <button
            type="button"
            onClick={load}
            aria-label="랭킹 새로고침"
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 내 최고 기록 */}
      {data?.myBest && (
        <div className="px-5 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center justify-between text-xs">
          <span className="font-bold text-emerald-300">내 최고 기록</span>
          <span className="font-black text-white tabular-nums">
            {data.myBest.score.toLocaleString()}
            {meta.unit}
            {data.myBest.detail ? <span className="ml-2 font-normal text-zinc-300">({data.myBest.detail})</span> : null}
          </span>
        </div>
      )}

      {/* 순위 목록 */}
      <div className="divide-y divide-zinc-800/70">
        {loading && !data ? (
          <div className="p-8 text-center text-xs text-zinc-500">랭킹을 불러오는 중...</div>
        ) : !data || data.rankings.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <p className="text-sm font-bold text-zinc-300">
              {scope === "today" ? "오늘 첫 번째 기록의 주인공이 되어보세요!" : "아직 등록된 기록이 없어요!"}
            </p>
            <p className="text-xs text-zinc-500">게임을 플레이하면 자동으로 점수가 리더보드에 기록됩니다.</p>
          </div>
        ) : (
          data.rankings.map((r) => (
            <div
              key={`${r.id}-${r.rank}`}
              className={`px-4 sm:px-5 py-3 flex items-center gap-3 ${
                r.rank === 1
                  ? "bg-amber-400/[0.06]"
                  : r.rank === 2
                    ? "bg-zinc-200/[0.03]"
                    : r.rank === 3
                      ? "bg-orange-400/[0.04]"
                      : ""
              }`}
            >
              <div className="w-8 shrink-0 flex items-center justify-center">
                {r.rank === 1 ? (
                  <Crown className="w-5 h-5 text-amber-300" />
                ) : r.rank === 2 ? (
                  <Medal className="w-4 h-4 text-zinc-300" />
                ) : r.rank === 3 ? (
                  <Medal className="w-4 h-4 text-amber-600" />
                ) : (
                  <span className="text-xs font-extrabold text-zinc-500 tabular-nums">{r.rank}</span>
                )}
              </div>

              <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0 flex items-center justify-center text-xs font-bold text-zinc-300">
                {r.avatarUrl ? (
                  <img src={r.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  r.playerName.slice(0, 1)
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-white truncate">{r.playerName}</span>
                  {r.detail && (
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-semibold text-zinc-300 truncate max-w-[180px]">
                      {r.detail}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-500 flex items-center gap-2">
                  <span>{fmtDate(r.createdAt)}</span>
                  {r.detail && <span className="sm:hidden truncate">{r.detail}</span>}
                </div>
              </div>

              <div className={`text-sm sm:text-base font-black tabular-nums shrink-0 ${r.rank <= 3 ? "text-amber-300" : "text-zinc-100"}`}>
                {r.score.toLocaleString()}
                <span className="text-xs font-bold text-zinc-400 ml-0.5">{meta.unit}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
