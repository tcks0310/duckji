import { Hono } from "hono"
import { getOptionalMember, type MemberEnv } from "../../shared/auth/require-member"
import { db } from "../../shared/db/require-database"
import { getMemberCard, getMemberCards } from "./shared-tables"

// DUCKJI E-CARD 12회전 랭킹·대시보드 API (/api/galleries/ecard/*)
// 기존 gallery Lambda + RDS PostgreSQL을 재사용하여 별도 인프라 없이 즉시 동작

export const ecardRoute = new Hono<MemberEnv>()

let schemaReady: Promise<void> | null = null
async function ensureEcardSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db().query(`
        CREATE TABLE IF NOT EXISTS gallery.ecard_scores (
          id BIGSERIAL PRIMARY KEY,
          member_id TEXT,
          player_name TEXT NOT NULL,
          final_points INT NOT NULL,
          rounds_played INT NOT NULL DEFAULT 12,
          wins INT NOT NULL DEFAULT 0,
          draws INT NOT NULL DEFAULT 0,
          losses INT NOT NULL DEFAULT 0,
          dragon_kills INT NOT NULL DEFAULT 0,
          cleared BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ecard_scores_points ON gallery.ecard_scores (final_points DESC, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ecard_scores_created ON gallery.ecard_scores (created_at DESC);
      `)
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

type ScoreRow = {
  id: string | number
  member_id: string | null
  player_name: string
  final_points: number
  rounds_played: number
  wins: number
  draws: number
  losses: number
  dragon_kills: number
  cleared: boolean
  created_at: Date
}

async function formatRows(rows: ScoreRow[]) {
  const memberIds = rows.map((r) => r.member_id).filter((id): id is string => Boolean(id))
  const cards = memberIds.length ? await getMemberCards(memberIds) : new Map()
  return rows.map((r, idx) => {
    const card = r.member_id ? cards.get(r.member_id) : null
    return {
      rank: idx + 1,
      id: Number(r.id),
      memberId: r.member_id,
      playerName: card?.name || r.player_name,
      avatarUrl: card?.avatarUrl ?? null,
      finalPoints: Number(r.final_points),
      roundsPlayed: Number(r.rounds_played),
      wins: Number(r.wins),
      draws: Number(r.draws),
      losses: Number(r.losses),
      dragonKills: Number(r.dragon_kills),
      cleared: Boolean(r.cleared),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }
  })
}

// GET /api/galleries/ecard/leaderboard?scope=all|today
ecardRoute.get("/leaderboard", async (c) => {
  await ensureEcardSchema()
  const scope = c.req.query("scope") === "today" ? "today" : "all"
  const member = getOptionalMember(c)

  const where =
    scope === "today"
      ? `WHERE (created_at AT TIME ZONE 'Asia/Seoul')::date = (NOW() AT TIME ZONE 'Asia/Seoul')::date`
      : ""

  const [{ rows: topRows }, { rows: statRows }] = await Promise.all([
    db().query<ScoreRow>(
      `SELECT * FROM gallery.ecard_scores ${where}
       ORDER BY final_points DESC, dragon_kills DESC, created_at ASC
       LIMIT 20`
    ),
    db().query<{ total_runs: number; cleared_runs: number; top_points: number; avg_points: number }>(
      `SELECT
         COUNT(*)::int AS total_runs,
         COUNT(*) FILTER (WHERE cleared)::int AS cleared_runs,
         COALESCE(MAX(final_points), 0)::int AS top_points,
         COALESCE(ROUND(AVG(final_points)), 0)::int AS avg_points
       FROM gallery.ecard_scores ${where}`
    ),
  ])

  let myBest: { finalPoints: number; rank: number; cleared: boolean } | null = null
  if (member) {
    const { rows: mine } = await db().query<{ final_points: number; cleared: boolean }>(
      `SELECT final_points, cleared FROM gallery.ecard_scores
       WHERE member_id = $1 ${scope === "today" ? "AND (created_at AT TIME ZONE 'Asia/Seoul')::date = (NOW() AT TIME ZONE 'Asia/Seoul')::date" : ""}
       ORDER BY final_points DESC, created_at ASC
       LIMIT 1`,
      [member.id]
    )
    if (mine[0]) {
      const { rows: rankRows } = await db().query<{ r: number }>(
        `SELECT (COUNT(*) + 1)::int AS r FROM gallery.ecard_scores
         WHERE final_points > $1 ${scope === "today" ? "AND (created_at AT TIME ZONE 'Asia/Seoul')::date = (NOW() AT TIME ZONE 'Asia/Seoul')::date" : ""}`,
        [mine[0].final_points]
      )
      myBest = {
        finalPoints: Number(mine[0].final_points),
        rank: Number(rankRows[0]?.r ?? 1),
        cleared: Boolean(mine[0].cleared),
      }
    }
  }

  return c.json({
    ok: true,
    scope,
    stats: {
      totalRuns: Number(statRows[0]?.total_runs ?? 0),
      clearedRuns: Number(statRows[0]?.cleared_runs ?? 0),
      topPoints: Number(statRows[0]?.top_points ?? 0),
      avgPoints: Number(statRows[0]?.avg_points ?? 0),
    },
    myBest,
    entries: await formatRows(topRows),
  })
})

// POST /api/galleries/ecard/scores — 12회전 완료(또는 게임 종료) 기록 저장
ecardRoute.post("/scores", async (c) => {
  await ensureEcardSchema()
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "요청 데이터가 올바르지 않습니다." }, 400)

  const member = getOptionalMember(c)
  let playerName = typeof body.playerName === "string" ? body.playerName.trim().slice(0, 24) : ""
  if (member) {
    const card = await getMemberCard(member.id)
    playerName = (card?.name || member.name || playerName || "덕지 회원").slice(0, 24)
  }
  if (!playerName) playerName = "익명 도전자"

  const finalPoints = Math.max(0, Math.min(50_000_000, Math.trunc(Number(body.finalPoints) || 0)))
  const roundsPlayed = Math.max(1, Math.min(12, Math.trunc(Number(body.roundsPlayed) || 12)))
  const wins = Math.max(0, Math.min(12, Math.trunc(Number(body.wins) || 0)))
  const draws = Math.max(0, Math.min(12, Math.trunc(Number(body.draws) || 0)))
  const losses = Math.max(0, Math.min(12, Math.trunc(Number(body.losses) || 0)))
  const dragonKills = Math.max(0, Math.min(12, Math.trunc(Number(body.dragonKills) || 0)))
  const cleared = body.cleared === true

  const { rows } = await db().query<ScoreRow>(
    `INSERT INTO gallery.ecard_scores
       (member_id, player_name, final_points, rounds_played, wins, draws, losses, dragon_kills, cleared)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [member?.id ?? null, playerName, finalPoints, roundsPlayed, wins, draws, losses, dragonKills, cleared]
  )

  const { rows: rankRows } = await db().query<{ r: number }>(
    `SELECT (COUNT(*) + 1)::int AS r FROM gallery.ecard_scores WHERE final_points > $1`,
    [finalPoints]
  )

  return c.json({
    ok: true,
    entry: {
      id: Number(rows[0].id),
      rank: Number(rankRows[0]?.r ?? 1),
      playerName: rows[0].player_name,
      finalPoints: Number(rows[0].final_points),
      cleared: Boolean(rows[0].cleared),
    },
  })
})
