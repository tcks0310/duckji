"use client"

import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { Award, Flame, RefreshCw, Trophy, Zap } from "lucide-react"
import { apiFetch } from "@/lib/api"
import DuckjiECardGame, { type ECardGameSummary } from "@/components/play/duckji-ecard-game"

interface LeaderboardEntry {
  rank: number
  id: number
  memberId: string | null
  playerName: string
  avatarUrl: string | null
  finalPoints: number
  roundsPlayed: number
  wins: number
  draws: number
  losses: number
  dragonKills: number
  cleared: boolean
  createdAt: string
}

interface LeaderboardResponse {
  ok: boolean
  scope: "all" | "today"
  stats: {
    totalRuns: number
    clearedRuns: number
    topPoints: number
    avgPoints: number
  }
  myBest: { finalPoints: number; rank: number; cleared: boolean } | null
  entries: LeaderboardEntry[]
}

const formatTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return ""
  }
}

export function ECardArenaWithRanking() {
  const [scope, setScope] = useState<"all" | "today">("all")
  const [data, setData] = useState<LeaderboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [guestName, setGuestName] = useState("")
  const [lastRecord, setLastRecord] = useState<{
    summary: ECardGameSummary
    rank: number | null
    playerName: string
    saved: boolean
    error?: string
  } | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("duckji_ecard_guest_name")
      if (saved) setGuestName(saved)
    } catch {}
  }, [])

  const loadLeaderboard = useCallback(async (targetScope: "all" | "today") => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/galleries/ecard/leaderboard?scope=${targetScope}`, { cache: "no-store" })
      const json = (await res.json().catch(() => null)) as LeaderboardResponse | null
      if (res.ok && json?.ok) {
        setData(json)
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadLeaderboard(scope)
  }, [scope, loadLeaderboard])

  const submitScore = useCallback(
    async (summary: ECardGameSummary, customName?: string) => {
      const nameToSend = (customName ?? guestName).trim()
      if (nameToSend) {
        try {
          window.localStorage.setItem("duckji_ecard_guest_name", nameToSend)
        } catch {}
      }
      try {
        const res = await apiFetch("/api/galleries/ecard/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: nameToSend || undefined,
            finalPoints: summary.finalPoints,
            roundsPlayed: summary.roundsPlayed,
            wins: summary.wins,
            draws: summary.draws,
            losses: summary.losses,
            dragonKills: summary.dragonKills,
            cleared: summary.cleared,
          }),
        })
        const json = await res.json().catch(() => null)
        if (res.ok && json?.ok && json.entry) {
          setLastRecord({
            summary,
            rank: json.entry.rank,
            playerName: json.entry.playerName,
            saved: true,
          })
          loadLeaderboard(scope)
          return
        }
        setLastRecord({
          summary,
          rank: null,
          playerName: nameToSend || "도전자",
          saved: false,
          error: json?.error || "랭킹 서버에 기록을 저장하지 못했습니다.",
        })
      } catch {
        setLastRecord({
          summary,
          rank: null,
          playerName: nameToSend || "도전자",
          saved: false,
          error: "네트워크 오류로 랭킹 저장에 실패했습니다.",
        })
      }
    },
    [guestName, loadLeaderboard, scope]
  )

  const stats = data?.stats ?? { totalRuns: 0, clearedRuns: 0, topPoints: 0, avgPoints: 0 }
  const entries = data?.entries ?? []

  return (
    <div className="space-y-8">
      <DuckjiECardGame initialPoints={1000} onGameFinished={(summary) => void submitScore(summary)} />

      {/* 방금 끝난 12회전 최종 결과 배너 */}
      {lastRecord && (
        <section className="max-w-[1060px] mx-auto rounded-2xl border border-amber-400/45 bg-gradient-to-r from-[#2c0c14]/95 via-[#1c070c]/95 to-[#2c0c14]/95 p-4 sm:p-5 shadow-xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm sm:text-base">
              <Trophy className="w-5 h-5" />
              <span>
                {lastRecord.summary.cleared ? "12회전 완주 결과" : `${lastRecord.summary.roundsPlayed}회전 종료 결과`} ·{" "}
                {lastRecord.summary.finalPoints.toLocaleString()} P
              </span>
            </div>
            {lastRecord.saved && lastRecord.rank !== null && (
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400 text-zinc-950">
                전체 {lastRecord.rank}위 등록 완료 ({lastRecord.playerName})
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
            <span>전적: {lastRecord.summary.wins}승 {lastRecord.summary.draws}무 {lastRecord.summary.losses}패</span>
            <span>⚡ 5배 격파: {lastRecord.summary.dragonKills}회</span>
            <span>최고 보유 포인트: {lastRecord.summary.peakPoints.toLocaleString()} P</span>
            {lastRecord.error && <span className="text-rose-400">{lastRecord.error}</span>}
          </div>
        </section>
      )}

      {/* 랭킹 대시보드 */}
      <section className="max-w-[1060px] mx-auto rounded-3xl border border-amber-400/25 bg-[#16060a]/90 p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-amber-300 flex items-center gap-2">
              <Trophy className="w-5 h-5" />
              <span>DUCKJI E-CARD 랭킹 대시보드</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              매 게임은 1,000 P로 시작하며, 12회전이 끝나면 최종 포인트가 랭킹에 자동 기록됩니다.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-zinc-950/90 border border-zinc-800 p-1">
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  scope === "all" ? "bg-amber-400 text-zinc-950" : "text-zinc-400 hover:text-white"
                }`}
              >
                전체 랭킹
              </button>
              <button
                type="button"
                onClick={() => setScope("today")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 ${
                  scope === "today" ? "bg-amber-400 text-zinc-950" : "text-zinc-400 hover:text-white"
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                오늘의 랭킹
              </button>
            </div>
            <button
              type="button"
              onClick={() => loadLeaderboard(scope)}
              disabled={loading}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              새로고침
            </button>
          </div>
        </div>

        {/* 요약 KPI 4칸 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-amber-400/20 bg-zinc-950/70 p-3.5">
            <div className="text-[11px] font-bold text-zinc-400">최고 기록</div>
            <div className="mt-1 text-xl font-black text-amber-300">
              {stats.topPoints.toLocaleString()} P
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="text-[11px] font-bold text-zinc-400">총 도전 수</div>
            <div className="mt-1 text-xl font-black text-white">
              {stats.totalRuns.toLocaleString()}회
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="text-[11px] font-bold text-zinc-400">12회전 완주</div>
            <div className="mt-1 text-xl font-black text-emerald-300">
              {stats.clearedRuns.toLocaleString()}회
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="text-[11px] font-bold text-zinc-400">내 최고 기록</div>
            <div className="mt-1 text-xl font-black text-sky-300">
              {data?.myBest ? `${data.myBest.finalPoints.toLocaleString()} P` : "-"}
            </div>
            {data?.myBest && (
              <div className="text-[11px] text-zinc-500 mt-0.5">{data.myBest.rank}위</div>
            )}
          </div>
        </div>

        {/* 비회원 닉네임 설정 (로그인 회원은 덕지 닉네임 자동 적용) */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 bg-zinc-950/60 border border-zinc-800/80 rounded-xl px-3.5 py-2.5">
          <Award className="w-4 h-4 text-amber-300 shrink-0" />
          <span>로그인 회원은 덕지 닉네임으로 자동 등록됩니다. 비회원 표기명:</span>
          <input
            type="text"
            value={guestName}
            onChange={(e) => {
              setGuestName(e.target.value.slice(0, 20))
              try {
                window.localStorage.setItem("duckji_ecard_guest_name", e.target.value.slice(0, 20))
              } catch {}
            }}
            placeholder="익명 도전자"
            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-xs font-semibold w-36 focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* 랭킹 표 */}
        <div className="overflow-x-auto rounded-2xl border border-zinc-800/80">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 font-bold">
                <th className="py-3 px-3.5 w-16">순위</th>
                <th className="py-3 px-3.5">도전자</th>
                <th className="py-3 px-3.5 text-right">최종 포인트</th>
                <th className="py-3 px-3.5 text-center">전적</th>
                <th className="py-3 px-3.5 text-center">5배 격파</th>
                <th className="py-3 px-3.5 text-center">상태</th>
                <th className="py-3 px-3.5 text-right">기록 일시</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 bg-zinc-950/40">
              {loading && entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    랭킹을 불러오는 중...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    아직 등록된 12회전 기록이 없습니다. 첫 번째 랭커에 도전해 보세요!
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const medal = entry.rank === 1 ? "🥇" : entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : `${entry.rank}`
                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-3.5 font-extrabold text-amber-300">{medal}</td>
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2">
                          {entry.avatarUrl ? (
                            <img src={entry.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover bg-zinc-900 shrink-0" />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black grid place-items-center shrink-0">
                              {entry.playerName.slice(0, 1)}
                            </div>
                          )}
                          <span className="font-bold text-white truncate max-w-[140px]">{entry.playerName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right font-black text-amber-300 whitespace-nowrap">
                        {entry.finalPoints.toLocaleString()} P
                      </td>
                      <td className="py-3 px-3.5 text-center text-zinc-300 whitespace-nowrap">
                        {entry.wins}승 {entry.draws}무 {entry.losses}패
                      </td>
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        {entry.dragonKills > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                            <Zap className="w-3 h-3" />
                            {entry.dragonKills}회
                          </span>
                        ) : (
                          <span className="text-zinc-600">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        {entry.cleared ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            12회 완주
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-400">
                            {entry.roundsPlayed}회 종료
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right text-zinc-500 whitespace-nowrap">
                        {formatTime(entry.createdAt)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
