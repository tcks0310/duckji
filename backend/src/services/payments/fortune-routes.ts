import { Hono } from "hono"
import { getOptionalMember, type MemberEnv } from "../../shared/auth/require-member"
import { pool } from "../../shared/db/pool"
import { tx } from "../users/members"
import { generatePaidChapters } from "./server_chapter_generator.cjs"

const UNLOCK_TOKEN_RE = /^ft_[a-f0-9]{24}$/
const ALLOWED_RECORD_KINDS = new Set(["saju", "samhap", "mbti", "daily", "fortune2027", "gwansang"])
const SAJU_CHAPTER_PRODUCTS = new Set(["tiktok_saju", "test_100", "saju_deep", "saju_samhap", "saju_samhap_upgrade", "saju_extra_person"])

export const fortuneRoutes = new Hono<MemberEnv>()

// GET /fortune/unlocks — 회원 보유 해금 목록 또는 비회원 토큰 검증
fortuneRoutes.get("/unlocks", async (c) => {
  if (!pool) return c.json({ ok: true, unlocks: [] })
  const member = getOptionalMember(c)
  const token = String(c.req.query("token") || "").trim()

  if (token) {
    if (!UNLOCK_TOKEN_RE.test(token)) {
      return c.json({ ok: true, unlocks: [] })
    }
    const { rows } = await pool.query<{
      order_id: string
      member_id: string | null
      product_code: string
      amount: number
      is_member_price: boolean
      unlock_token: string
      payload_json: unknown
      paid_at: string | null
    }>(
      `SELECT order_id, member_id, product_code, amount, is_member_price, unlock_token, payload_json, paid_at
       FROM fortune_unlocks WHERE unlock_token = $1 AND status = 'paid' LIMIT 1`,
      [token]
    )
    const row = rows[0]
    // 회원 귀속 주문은 해당 회원 본인 로그인 상태에서만 열람 허용 (로그아웃한 비회원에게 열람 노출 방지)
    if (!row || (row.member_id && (!member || member.id !== row.member_id))) {
      return c.json({ ok: true, unlocks: [] })
    }
    return c.json({ ok: true, unlocks: [row] })
  }
  if (!member) return c.json({ ok: true, unlocks: [] })
  const { rows } = await pool.query(
    `SELECT order_id, product_code, amount, is_member_price, unlock_token, payload_json, paid_at
     FROM fortune_unlocks WHERE member_id = $1 AND status = 'paid' ORDER BY paid_at DESC LIMIT 50`,
    [member.id]
  )
  return c.json({ ok: true, unlocks: rows })
})

// POST /fortune/claim — 비회원 결제 토큰을 로그인한 회원 계정에 귀속 + 최초 사후가입 3,000 DP 지급
fortuneRoutes.post("/claim", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const token = String(body?.unlockToken || body?.token || "").trim()
  if (!UNLOCK_TOKEN_RE.test(token)) {
    return c.json({ ok: false, error: "유효한 unlockToken이 필요합니다." }, 400)
  }
  if (!pool) return c.json({ ok: true, claimed: true, bonusDp: 0 })

  const out = await tx(async (client) => {
    const { rows: curRows } = await client.query<{
      order_id: string
      product_code: string
      unlock_token: string
      member_id: string | null
    }>(
      `SELECT order_id, product_code, unlock_token, member_id
       FROM fortune_unlocks WHERE unlock_token = $1 AND status = 'paid' FOR UPDATE`,
      [token]
    )
    const row = curRows[0]
    if (!row) return { claimed: false, bonusDp: 0, unlock: null }
    if (row.member_id && row.member_id !== member.id) {
      return { claimed: false, bonusDp: 0, unlock: null }
    }

    const wasGuest = row.member_id === null
    if (wasGuest) {
      await client.query("UPDATE fortune_unlocks SET member_id = $1 WHERE order_id = $2", [member.id, row.order_id])
    }

    let bonusDp = 0
    if (wasGuest) {
      const refId = `claim_bonus_${row.order_id}`
      const { rows: dup } = await client.query(
        "SELECT 1 FROM member_point_ledger WHERE member_id = $1 AND ref_id = $2 LIMIT 1",
        [member.id, refId]
      )
      if (dup.length === 0) {
        bonusDp = 3000
        await client.query("INSERT INTO member_point_balances (member_id) VALUES ($1) ON CONFLICT DO NOTHING", [member.id])
        await client.query(
          "UPDATE member_point_balances SET balance = balance + $2, updated_at = NOW() WHERE member_id = $1",
          [member.id, bonusDp]
        )
        await client.query(
          `INSERT INTO member_point_ledger (member_id, amount, paid_amount, reason, ref_id, memo)
           VALUES ($1, $2, 0, 'guest_claim_bonus', $3, '비회원 결제 후 회원가입 리워드 (+3,000 DP)')`,
          [member.id, bonusDp, refId]
        )
      }
    }
    return {
      claimed: true,
      bonusDp,
      unlock: { order_id: row.order_id, product_code: row.product_code, unlock_token: row.unlock_token },
    }
  })
  return c.json({ ok: true, ...out })
})

// GET /fortune/records — 회원 저장 운세/MBTI 결과 목록
fortuneRoutes.get("/records", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  if (!pool) return c.json({ ok: true, records: [] })
  const { rows } = await pool.query(
    `SELECT id, kind, title, summary, yongsin, weak_element, payload_json, created_at
     FROM fortune_records WHERE member_id = $1 ORDER BY created_at DESC LIMIT 30`,
    [member.id]
  )
  return c.json({ ok: true, records: rows })
})

// POST /fortune/records — 회원 운세/MBTI 결과 DB 영구 저장
fortuneRoutes.post("/records", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "저장할 데이터가 없습니다." }, 400)
  const kind = String(body.kind || "").trim().slice(0, 32)
  const title = String(body.title || "").trim().slice(0, 120)
  const summary = String(body.summary || "").trim().slice(0, 500)
  const yongsin = String(body.yongsin || "").trim().slice(0, 20)
  const weakElement = String(body.weakElement || "").trim().slice(0, 20)
  if (!kind || !title || !ALLOWED_RECORD_KINDS.has(kind)) {
    return c.json({ ok: false, error: "올바른 kind와 title이 필요합니다." }, 400)
  }
  const payloadStr = JSON.stringify(body.payload || {})
  if (payloadStr.length > 16384) {
    return c.json({ ok: false, error: "저장 데이터 크기가 허용 범위를 초과했습니다." }, 400)
  }
  if (!pool) return c.json({ ok: true, id: 0 })
  const { rows } = await pool.query(
    `INSERT INTO fortune_records (member_id, kind, title, summary, yongsin, weak_element, payload_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, kind, title, summary, yongsin, weak_element, created_at`,
    [member.id, kind, title, summary, yongsin, weakElement, payloadStr]
  )
  return c.json({ ok: true, record: rows[0] })
})

// POST /fortune/saju-chapters — 결제 검증 후 서버 전용 유료 CH03~CH08 생성·반환 (클라이언트 HTML에 유료 본문 0건)
fortuneRoutes.post("/saju-chapters", async (c) => {
  c.header("Cache-Control", "no-store")
  const member = getOptionalMember(c)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body || typeof body.saju !== "object" || !body.saju) {
    return c.json({ ok: false, error: "사주 입력 정보(saju)가 필요합니다." }, 400)
  }

  const token = String(body.unlockToken || body.orderToken || "").trim()
  let verifiedProduct: string | null = null

  if (pool) {
    if (token && UNLOCK_TOKEN_RE.test(token)) {
      const { rows } = await pool.query<{ product_code: string; member_id: string | null }>(
        `SELECT product_code, member_id FROM fortune_unlocks
         WHERE unlock_token = $1 AND status = 'paid' LIMIT 1`,
        [token]
      )
      const row = rows[0]
      if (row && SAJU_CHAPTER_PRODUCTS.has(row.product_code)) {
        if (!row.member_id || (member && member.id === row.member_id)) {
          verifiedProduct = row.product_code
        }
      }
    }
    if (!verifiedProduct && member) {
      const { rows } = await pool.query<{ product_code: string }>(
        `SELECT product_code FROM fortune_unlocks
         WHERE member_id = $1 AND status = 'paid'
           AND product_code = ANY($2::text[])
         ORDER BY paid_at DESC LIMIT 1`,
        [member.id, Array.from(SAJU_CHAPTER_PRODUCTS)]
      )
      if (rows[0]) verifiedProduct = rows[0].product_code
    }
  }

  if (!verifiedProduct) {
    return c.json({ ok: false, error: "유료 사주 결제가 확인되지 않았습니다. 결제 후 열람해 주세요." }, 403)
  }

  const raw = body.saju as Record<string, unknown>
  const birthDate = String(raw.birthDate || "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return c.json({ ok: false, error: "생년월일을 YYYY-MM-DD 형식으로 넣어 주세요." }, 400)
  }
  const calRaw = String(raw.calendar || "solar")
  const calendar = calRaw === "lunar" || calRaw === "leap" ? calRaw : "solar"
  const timeIdxNum = Number(raw.timeIdx)
  const timeIdx = Number.isFinite(timeIdxNum) && timeIdxNum >= -1 && timeIdxNum <= 11 ? Math.trunc(timeIdxNum) : -1
  const gender = raw.gender === "M" ? "M" : "F"
  const name = String(raw.name || "").trim().slice(0, 12)
  const focus = String(raw.focus || "").trim().slice(0, 20)

  const out = generatePaidChapters({ birthDate, calendar, timeIdx, gender, name, focus })
  if (!out || !out.ok || !Array.isArray(out.chapters) || out.chapters.length !== 6) {
    return c.json({ ok: false, error: out?.error || "유료 감정서 생성에 실패했습니다." }, 400)
  }

  return c.json({
    ok: true,
    sku: verifiedProduct,
    chapters: out.chapters,
    summary: out.summary,
    generatedAt: new Date().toISOString(),
  })
})

// POST /fortune/creator-grant — 크리에이터 전용 가입 경로(?creator=1) 가입 회원에게 9,900 DP 1회 자동 지급
fortuneRoutes.post("/creator-grant", async (c) => {
  c.header("Cache-Control", "no-store")
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  if (!pool) return c.json({ ok: true, granted: false, alreadyGranted: false, amount: 0 })

  const amount = 9900
  const refId = "creator_welcome_9900"
  const out = await tx(async (client) => {
    await client.query("INSERT INTO member_point_balances (member_id) VALUES ($1) ON CONFLICT DO NOTHING", [member.id])
    await client.query("SELECT 1 FROM member_point_balances WHERE member_id = $1 FOR UPDATE", [member.id])
    const { rows: dup } = await client.query(
      "SELECT 1 FROM member_point_ledger WHERE member_id = $1 AND ref_id = $2 LIMIT 1",
      [member.id, refId]
    )
    if (dup.length > 0) {
      return { granted: false, alreadyGranted: true, amount: 0 }
    }
    await client.query(
      "UPDATE member_point_balances SET balance = balance + $2, updated_at = NOW() WHERE member_id = $1",
      [member.id, amount]
    )
    await client.query(
      `INSERT INTO member_point_ledger (member_id, amount, paid_amount, reason, ref_id, memo)
       VALUES ($1, $2, 0, 'creator_welcome_dp', $3, '틱톡 크리에이터 전용 체험 지원금 (+9,900 DP)')`,
      [member.id, amount, refId]
    )
    return { granted: true, alreadyGranted: false, amount }
  })
  return c.json({ ok: true, ...out })
})
