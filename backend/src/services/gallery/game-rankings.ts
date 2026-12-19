import { Hono } from "hono"
import { getOptionalMember, type MemberEnv } from "../../shared/auth/require-member"
import { db } from "../../shared/db/require-database"
import { getMemberCard, getMemberCards } from "./shared-tables"

// 덕지 미니게임 통합 리더보드 API (/api/galleries/games/*)
// 지원 게임: ticketing, wonder-duckji, pang-duckji, duckjiduckji, duckguri, saju-dice, quiz (+ ecard 조회 호환)

export const gameRankingsRoute = new Hono<MemberEnv>()

const WRITABLE_GAMES = new Set(["stork-walk", "ticketing", "wonder-duckji", "pang-duckji", "duckjiduckji", "duckguri", "saju-dice", "quiz"])
const READABLE_GAMES = new Set(["stork-walk", "ticketing", "wonder-duckji", "pang-duckji", "duckjiduckji", "duckguri", "saju-dice", "quiz", "ecard"])

let schemaReady: Promise<void> | null = null
async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db().query(`
        CREATE TABLE IF NOT EXISTS gallery.game_scores (
          id BIGSERIAL PRIMARY KEY,
          game_id TEXT NOT NULL,
          member_id TEXT,
          player_name TEXT NOT NULL,
          score INT NOT NULL,
          detail TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_game_scores_rank ON gallery.game_scores (game_id, score DESC, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_game_scores_created ON gallery.game_scores (game_id, created_at DESC);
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
  game_id: string
  member_id: string | null
  player_name: string
  score: number
  detail: string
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
      score: Number(r.score),
      detail: r.detail || "",
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }
  })
}

// GET /api/galleries/games/:gameId/leaderboard?scope=all|today&limit=20
gameRankingsRoute.get("/:gameId/leaderboard", async (c) => {
  const gameId = c.req.param("gameId")
  if (!READABLE_GAMES.has(gameId)) {
    return c.json({ success: false, error: "지원하지 않는 게임입니다." }, 400)
  }
  const scope = c.req.query("scope") === "today" ? "today" : "all"
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 20, 1), 50)
  const member = getOptionalMember(c)
  const todayCond = `(created_at AT TIME ZONE 'Asia/Seoul')::date = (NOW() AT TIME ZONE 'Asia/Seoul')::date`

  // E-카드는 기존 gallery.ecard_scores 테이블에서 통합 포맷으로 조회
  if (gameId === "ecard") {
    const where = scope === "today" ? `WHERE ${todayCond}` : ""
    try {
      const [{ rows: topRows }, { rows: statRows }] = await Promise.all([
        db().query(
          `SELECT id, 'ecard'::text AS game_id, member_id, player_name, final_points AS score,
                  CONCAT(wins, '승 ', draws, '무 ', losses, '패', CASE WHEN dragon_kills > 0 THEN CONCAT(' · 덕용 ', dragon_kills, '회') ELSE '' END) AS detail,
                  created_at
           FROM gallery.ecard_scores ${where}
           ORDER BY final_points DESC, created_at DESC
           LIMIT $1`,
          [limit]
        ),
        db().query(
          `SELECT COUNT(*)::int AS total_runs, COALESCE(MAX(final_points), 0)::int AS top_score
           FROM gallery.ecard_scores ${where}`
        ),
      ])
      const rankings = await formatRows(topRows as ScoreRow[])
      return c.json({
        success: true,
        gameId,
        scope,
        rankings,
        stats: {
          totalRuns: Number(statRows[0]?.total_runs ?? 0),
          topScore: Number(statRows[0]?.top_score ?? 0),
        },
        myBest: null,
      })
    } catch {
      return c.json({ success: true, gameId, scope, rankings: [], stats: { totalRuns: 0, topScore: 0 }, myBest: null })
    }
  }

  await ensureSchema()
  const where = scope === "today" ? `WHERE game_id = $1 AND ${todayCond}` : `WHERE game_id = $1`

  const [{ rows: topRows }, { rows: statRows }] = await Promise.all([
    db().query<ScoreRow>(
      `SELECT * FROM gallery.game_scores ${where} ORDER BY score DESC, created_at DESC LIMIT $2`,
      [gameId, limit]
    ),
    db().query<{ total_runs: number; top_score: number }>(
      `SELECT COUNT(*)::int AS total_runs, COALESCE(MAX(score), 0)::int AS top_score
       FROM gallery.game_scores ${where}`,
      [gameId]
    ),
  ])

  let myBest: { score: number; detail: string; createdAt: string } | null = null
  if (member) {
    const { rows: mine } = await db().query<ScoreRow>(
      `SELECT * FROM gallery.game_scores ${where} AND member_id = $2 ORDER BY score DESC, created_at DESC LIMIT 1`,
      [gameId, member.id]
    )
    if (mine[0]) {
      myBest = {
        score: Number(mine[0].score),
        detail: mine[0].detail || "",
        createdAt: mine[0].created_at instanceof Date ? mine[0].created_at.toISOString() : String(mine[0].created_at),
      }
    }
  }

  return c.json({
    success: true,
    gameId,
    scope,
    rankings: await formatRows(topRows),
    stats: {
      totalRuns: Number(statRows[0]?.total_runs ?? 0),
      topScore: Number(statRows[0]?.top_score ?? 0),
    },
    myBest,
  })
})

// POST /api/galleries/games/:gameId/scores
gameRankingsRoute.post("/:gameId/scores", async (c) => {
  const gameId = c.req.param("gameId")
  if (!WRITABLE_GAMES.has(gameId)) {
    return c.json({ success: false, error: "지원하지 않는 게임입니다." }, 400)
  }
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ success: false, error: "JSON 본문이 필요합니다." }, 400)

  const score = Math.trunc(Number(body.score))
  if (!Number.isFinite(score) || score < 0 || score > 10_000_000) {
    return c.json({ success: false, error: "올바른 점수가 아닙니다." }, 400)
  }
  const detail = String(body.detail ?? "").trim().slice(0, 80)
  const member = getOptionalMember(c)
  let playerName = String(body.playerName ?? "").trim().slice(0, 24) || "익명 덕후"
  if (member) {
    const card = await getMemberCard(member.id).catch(() => null)
    playerName = card?.name || member.name || playerName
  }

  await ensureSchema()
  const { rows } = await db().query<ScoreRow>(
    `INSERT INTO gallery.game_scores (game_id, member_id, player_name, score, detail)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [gameId, member?.id ?? null, playerName, score, detail]
  )
  const [formatted] = await formatRows(rows)
  return c.json({ success: true, entry: formatted }, 201)
})
