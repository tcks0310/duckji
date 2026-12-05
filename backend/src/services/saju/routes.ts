import crypto from "crypto"
import { Hono } from "hono"
import { getOptionalMember, type MemberEnv } from "../../shared/auth/require-member"
import { pool } from "../../shared/db/pool"
import {
  analyzeSaju,
  buildCards,
  calcSajuFromSolar,
  generateConsultationReply,
  getBaseDateContext,
  lunarToSolar,
  todayKstYmd,
  type Gender,
  type Pillar,
  type SajuAnalysis,
  type SajuPillars,
} from "./engine"

export const sajuRoute = new Hono<MemberEnv>()

const err = (c: any, status: number, code: string, message: string) =>
  c.json({ ok: false, error: { code, message } }, status)

const isValidPillar = (p: any): p is Pillar =>
  Boolean(
    p &&
      typeof p === "object" &&
      Number.isInteger(p.stem) &&
      p.stem >= 0 &&
      p.stem <= 9 &&
      Number.isInteger(p.branch) &&
      p.branch >= 0 &&
      p.branch <= 11
  )

// 3초 내 동일 질문 중복 클릭 방지
const recentConsults = new Map<string, number>()

// POST /api/saju/analyze — 8글자 + 명리 분석 + 9칸 카드 데이터 (§3.1)
sajuRoute.post("/analyze", async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body || typeof body !== "object") {
    return err(c, 400, "invalid_birth", "요청 형식이 올바르지 않습니다.")
  }

  const mode = body.mode === "manual" ? "manual" : "birth"
  const gender: Gender = body.gender === "M" ? "M" : "F"
  const baseDate =
    typeof body.baseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.baseDate)
      ? body.baseDate
      : todayKstYmd()

  let saju: SajuPillars
  let birthYear: number

  if (mode === "birth") {
    const b = body.birth
    if (!b || typeof b !== "object" || typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) {
      return err(c, 400, "invalid_birth", "생년월일을 YYYY-MM-DD 형식으로 입력해 주세요.")
    }
    const calendar = b.calendar === "lunar" || b.calendar === "leap" ? b.calendar : "solar"
    const timeIndex = Number(b.timeIndex ?? -1)
    if (!Number.isInteger(timeIndex) || timeIndex < -1 || timeIndex > 11) {
      return err(c, 400, "invalid_birth", "태어난 시간 값이 올바르지 않습니다.")
    }

    const [y, m, d] = b.date.split("-").map(Number)
    if (!y || !m || !d || y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
      return err(c, 400, "invalid_birth", "지원하는 생년월일 범위를 확인해 주세요.")
    }

    let sy = y
    let sm = m
    let sd = d
    let solarLabel = `양력 ${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")} 기준`

    if (calendar === "lunar" || calendar === "leap") {
      const conv = lunarToSolar(y, m, d, calendar === "leap")
      if (!conv) {
        return err(c, 400, "invalid_birth", "음력 변환은 1930~2040년만 지원해요.")
      }
      sy = conv.y
      sm = conv.m
      sd = conv.d
      solarLabel = `음력(${calendar === "leap" ? "윤" : "평"}) ${y}.${m}.${d} → 양력 ${conv.iso}`
    }

    saju = calcSajuFromSolar(sy, sm, sd, timeIndex)
    saju.solar = { y: sy, m: sm, d: sd, label: solarLabel }
    birthYear = y
  } else {
    const raw = body.saju
    if (!raw || !isValidPillar(raw.year) || !isValidPillar(raw.month) || !isValidPillar(raw.day)) {
      return err(c, 400, "invalid_birth", "년·월·일주 천간/지지 값이 올바르지 않습니다.")
    }
    const hour = raw.hour === null || raw.hour === undefined ? null : isValidPillar(raw.hour) ? raw.hour : undefined
    if (hour === undefined) {
      return err(c, 400, "invalid_birth", "시주 천간/지지 값이 올바르지 않습니다.")
    }
    saju = {
      year: { stem: raw.year.stem, branch: raw.year.branch },
      month: { stem: raw.month.stem, branch: raw.month.branch },
      day: { stem: raw.day.stem, branch: raw.day.branch },
      hour: hour ? { stem: hour.stem, branch: hour.branch } : null,
    }
    birthYear = Number.isInteger(body.birthYear) ? body.birthYear : 1981
  }

  const analysis = analyzeSaju(saju, gender, birthYear, { baseDate })
  const cards = buildCards(saju, analysis, gender, baseDate)
  const ctx = getBaseDateContext(baseDate)

  return c.json({
    ok: true,
    data: {
      saju,
      daeun: analysis.daeun,
      analysis,
      cards,
      baseDate: ctx.baseDate,
    },
  })
})

// POST /api/saju/consult — 유료 추가 질문 (코인/DP 차감 + 실전 답변지 §3.2)
sajuRoute.post("/consult", async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body || typeof body !== "object") {
    return err(c, 400, "invalid_request", "요청 형식이 올바르지 않습니다.")
  }

  const question = typeof body.question === "string" ? body.question.trim() : ""
  if (!question || question.length > 500) {
    return err(c, 422, "invalid_question", "질문은 1자 이상 500자 이하로 입력해 주세요.")
  }

  const tier = body.tier === "deep" ? "deep" : body.tier === "light" ? "light" : null
  if (!tier) {
    return err(c, 400, "invalid_tier", "질문 유형(light / deep)이 올바르지 않습니다.")
  }

  const expectedCoins = tier === "deep" ? 39 : 10
  if (body.coins !== undefined && Number(body.coins) !== expectedCoins) {
    return err(c, 400, "invalid_coins", `요청 코인이 올바르지 않습니다. (${expectedCoins} 코인 필요)`)
  }

  const saju = body.saju as SajuPillars | undefined
  if (!saju || !isValidPillar(saju.year) || !isValidPillar(saju.month) || !isValidPillar(saju.day)) {
    return err(c, 400, "invalid_birth", "사주 명식 정보가 올바르지 않습니다.")
  }

  const gender: Gender = body.gender === "M" ? "M" : "F"
  const baseDate =
    typeof body.baseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.baseDate)
      ? body.baseDate
      : todayKstYmd()

  // 위변조 방지를 위해 서버에서 동일 엔진으로 analysis 재산출 (클라이언트 analysis가 있으면 fallback 없이 서버 기준 사용)
  const birthYear =
    Number.isInteger(body.birthYear)
      ? body.birthYear
      : saju.solarYear || Number(todayKstYmd().slice(0, 4)) - ((body.analysis?.daeun?.nowAge ?? 35) - 1)
  const analysis: SajuAnalysis = analyzeSaju(saju, gender, birthYear, { baseDate })

  const member = getOptionalMember(c)
  const answerId = `cons_${baseDate.replace(/-/g, "")}_${crypto.randomBytes(4).toString("hex")}`

  // 중복 요청 차단 (3초)
  const dedupKey = `${member?.id || "anon"}:${tier}:${question}`
  const lastAt = recentConsults.get(dedupKey)
  if (lastAt && Date.now() - lastAt < 3000) {
    return err(c, 429, "duplicate_request", "잠시만 기다려 주세요. 방금 요청을 처리하고 있어요.")
  }
  recentConsults.set(dedupKey, Date.now())
  if (recentConsults.size > 1000) recentConsults.clear()

  let coinsAfter = 0
  let chargedInDb = false

  if (pool) {
    if (!member) {
      return err(c, 401, "unauthorized", "로그인이 필요해요. 로그인 후 덕냥이 교수님께 질문해 보세요!")
    }
    try {
      const { rows } = await pool.query<{ balance: number }>(
        "SELECT dp_spend($1, $2, $3, $4, $5) AS balance",
        [member.id, expectedCoins, "saju_ask", answerId, `덕냥이 사주 (${tier === "deep" ? "프리미엄 39" : "핵심 10"})`]
      )
      coinsAfter = rows[0]?.balance ?? 0
      chargedInDb = true
    } catch (e) {
      const msg = (e as Error).message ?? ""
      if (msg.startsWith("DP_INSUFFICIENT")) {
        return err(c, 402, "insufficient_coins", `코인이 부족해요 (필요: ${expectedCoins}코인)`)
      }
      return err(c, 500, "internal_error", "포인트 차감 중 오류가 발생했습니다.")
    }
  } else {
    // 로컬 개발(DB 미연결) 시에도 정상 응답 확인 가능
    coinsAfter = Math.max(0, 50 - expectedCoins)
  }

  try {
    const answerHtml = generateConsultationReply(question, tier === "deep", saju, analysis, gender, baseDate)
    return c.json({
      ok: true,
      data: {
        tier,
        answerHtml,
        coinsCharged: expectedCoins,
        coinsAfter,
        answerId,
      },
    })
  } catch {
    if (chargedInDb && pool && member) {
      await pool
        .query("SELECT dp_refund($1, $2, $3, $4, $5)", [
          member.id,
          "saju_ask",
          "saju_refund",
          answerId,
          "덕냥이 사주 답변 생성 실패 자동 환불",
        ])
        .catch(() => {})
    }
    return err(c, 502, "llm_failed", "답변 생성에 실패해 차감된 코인을 돌려드렸어요. 잠시 후 다시 시도해 주세요.")
  }
})

// GET /api/saju/coins — 회원 포인트(코인) 잔액 조회 (§3.3)
sajuRoute.get("/coins", async (c) => {
  const member = getOptionalMember(c)
  if (!member) {
    return err(c, 401, "unauthorized", "로그인이 필요합니다.")
  }
  if (!pool) {
    return c.json({ ok: true, data: { coins: 50 } })
  }
  try {
    const { rows } = await pool.query<{ points: number }>("SELECT COALESCE(points, 0)::int AS points FROM dukji_users WHERE id = $1", [
      member.id,
    ])
    return c.json({ ok: true, data: { coins: rows[0]?.points ?? 0 } })
  } catch {
    return err(c, 500, "internal_error", "코인 잔액을 불러오지 못했습니다.")
  }
})
