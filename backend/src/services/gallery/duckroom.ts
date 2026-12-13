import { Hono } from "hono"
import { getOptionalMember, requireMember, type MemberEnv } from "../../shared/auth/require-member"
import { db } from "../../shared/db/require-database"
import { getMemberCard } from "./shared-tables"

// 덕룸 v4 회원별 개인 진열장·꾸미기 저장소 (/api/galleries/duckroom/*)
// 회원(member_id)별로 완전히 분리된 JSONB 상태를 PostgreSQL에 영구 저장합니다.

export const duckroomRoute = new Hono<MemberEnv>()

let schemaReady: Promise<void> | null = null
async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db().query(`
        CREATE TABLE IF NOT EXISTS gallery.duckrooms (
          member_id TEXT PRIMARY KEY,
          state JSONB NOT NULL DEFAULT '{}'::jsonb,
          visit_today INT NOT NULL DEFAULT 0,
          visit_total INT NOT NULL DEFAULT 0,
          visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `)
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

// 회원이 덕지 스토어에서 실제 구매한 상품 id 목록 조회 (store 스키마가 없으면 빈 배열)
async function getPurchasedStoreProductIds(memberId: string): Promise<number[]> {
  try {
    const { rows } = await db().query<{ product_id: number }>(
      `SELECT DISTINCT oi.product_id
       FROM store.orders o
       JOIN store.order_items oi ON oi.order_id = o.id
       WHERE o.member_id = $1 AND o.status NOT IN ('canceled', 'refunded')`,
      [memberId]
    )
    return rows.map((r) => Number(r.product_id)).filter((n) => Number.isFinite(n) && n > 0)
  } catch {
    return []
  }
}

// GET /api/galleries/duckroom/me — 로그인한 회원 본인의 덕룸 조회
duckroomRoute.get("/me", requireMember, async (c) => {
  await ensureSchema()
  const member = c.get("member")
  const [roomRes, card, purchasedProductIds] = await Promise.all([
    db().query<{ state: Record<string, unknown>; visit_today: number; visit_total: number; updated_at: Date }>(
      `SELECT state, visit_today, visit_total, updated_at FROM gallery.duckrooms WHERE member_id = $1`,
      [member.id]
    ),
    getMemberCard(member.id).catch(() => null),
    getPurchasedStoreProductIds(member.id),
  ])

  const row = roomRes.rows[0]
  return c.json({
    success: true,
    member: {
      id: member.id,
      name: card?.name || member.name || "덕후",
      avatarUrl: card?.avatarUrl ?? null,
    },
    state: row?.state ?? {},
    visits: {
      today: Number(row?.visit_today ?? 1),
      total: Number(row?.visit_total ?? 1),
    },
    purchasedProductIds,
    updatedAt: row?.updated_at ? row.updated_at.toISOString() : null,
  })
})

// PUT /api/galleries/duckroom/me — 로그인한 회원 본인의 덕룸 상태 병합 저장
duckroomRoute.put("/me", requireMember, async (c) => {
  await ensureSchema()
  const member = c.get("member")
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body || typeof body !== "object") {
    return c.json({ success: false, error: "JSON 본문이 필요합니다." }, 400)
  }

  // 허용된 덕룸 상태 키만 병합 저장 (임의 필드 주입 방지)
  const ALLOWED_KEYS = [
    "showroom",
    "roomSkin",
    "hompySkin",
    "look",
    "bubbleStyle",
    "mood",
    "statusTitle",
    "statusText",
    "intro",
    "favorite",
    "bgmTrack",
    "owned",
    "miniatures",
    "diary",
    "photos",
    "guestbook",
    "ilchonReviews",
  ] as const

  const patch: Record<string, unknown> = {}
  for (const k of ALLOWED_KEYS) {
    if (body[k] !== undefined) patch[k] = body[k]
  }
  if (Object.keys(patch).length === 0) {
    return c.json({ success: true })
  }

  const serialized = JSON.stringify(patch)
  if (serialized.length > 2_500_000) {
    return c.json({ success: false, error: "저장 데이터 크기가 너무 큽니다." }, 413)
  }

  const { rows } = await db().query<{ state: Record<string, unknown>; updated_at: Date }>(
    `INSERT INTO gallery.duckrooms (member_id, state, visit_today, visit_total, updated_at)
     VALUES ($1, $2::jsonb, 1, 1, NOW())
     ON CONFLICT (member_id) DO UPDATE
       SET state = gallery.duckrooms.state || $2::jsonb,
           updated_at = NOW()
     RETURNING state, updated_at`,
    [member.id, serialized]
  )

  return c.json({
    success: true,
    state: rows[0]?.state ?? {},
    updatedAt: rows[0]?.updated_at?.toISOString() ?? null,
  })
})

// GET /api/galleries/duckroom/member/:memberId — 다른 회원의 덕룸 방문 조회(읽기 전용)
duckroomRoute.get("/member/:memberId", async (c) => {
  await ensureSchema()
  const targetId = c.req.param("memberId")
  if (!targetId) return c.json({ success: false, error: "회원 ID가 필요합니다." }, 400)

  const viewer = getOptionalMember(c)
  const isOwner = viewer?.id === targetId

  // 방문자 카운트 갱신 (본인이 아닐 때만)
  if (!isOwner) {
    await db()
      .query(
        `UPDATE gallery.duckrooms
         SET visit_today = CASE WHEN visit_date = CURRENT_DATE THEN visit_today + 1 ELSE 1 END,
             visit_total = visit_total + 1,
             visit_date = CURRENT_DATE
         WHERE member_id = $1`,
        [targetId]
      )
      .catch(() => {})
  }

  const [roomRes, card, purchasedProductIds] = await Promise.all([
    db().query<{ state: Record<string, unknown>; visit_today: number; visit_total: number }>(
      `SELECT state, visit_today, visit_total FROM gallery.duckrooms WHERE member_id = $1`,
      [targetId]
    ),
    getMemberCard(targetId).catch(() => null),
    getPurchasedStoreProductIds(targetId),
  ])

  const row = roomRes.rows[0]
  return c.json({
    success: true,
    isOwner,
    member: {
      id: targetId,
      name: card?.name || "덕후",
      avatarUrl: card?.avatarUrl ?? null,
    },
    state: row?.state ?? {},
    visits: {
      today: Number(row?.visit_today ?? 1),
      total: Number(row?.visit_total ?? 1),
    },
    purchasedProductIds,
  })
})
