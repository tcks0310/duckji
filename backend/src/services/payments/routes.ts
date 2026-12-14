import crypto from "crypto"
import { Hono } from "hono"
import { getOptionalMember, type MemberEnv } from "../../shared/auth/require-member"
import { pool } from "../../shared/db/pool"
import { tx } from "../users/members"

// 덕지 결제 센터 — 한국결제네트웍스(KPN) FirstPay 연동 + 사주 즉시 결제 + DP 충전
// 환경변수:
//   FIRSTPAY_MID        (예: siaa0000)
//   FIRSTPAY_PASSKEY    (가맹점 접근키 — 절대 프론트엔드/Git 노출 금지)
//   FIRSTPAY_GATEWAY_URL (기본: https://api.firstpay.co.kr/jsp/main.jsp)

export const paymentsRoute = new Hono<MemberEnv>()

export const SAJU_INSTANT_PRODUCTS = {
  saju_light: { id: "saju_light", name: "덕냥이 AI 사주 · 가벼운 핵심 질문 (1,000 DP)", price: 1000, coins: 1000 },
  saju_deep: { id: "saju_deep", name: "덕냥이 AI 사주 · 프리미엄 실전 답변지 (3,900 DP)", price: 3900, coins: 3900 },
  saju_dosa: { id: "saju_dosa", name: "덕지 도사 AI 사주 이용권 (1,000 DP)", price: 1000, coins: 1000 },
} as const

export const DP_PACKAGES = [
  { amount: 1000, dp: 1000, label: "1,000 DP" },
  { amount: 5000, dp: 5000, label: "5,000 DP" },
  { amount: 10000, dp: 10000, label: "10,000 DP", popular: true },
  { amount: 30000, dp: 30000, label: "30,000 DP" },
  { amount: 50000, dp: 50000, label: "50,000 DP" },
  { amount: 100000, dp: 100000, label: "100,000 DP" },
]

function firstPayConfig() {
  const mid = (process.env.FIRSTPAY_MID || "siaa0000").trim()
  const passkey = (process.env.FIRSTPAY_PASSKEY || "").trim()
  const gatewayUrl = (process.env.FIRSTPAY_GATEWAY_URL || "https://api.firstpay.co.kr/jsp/main.jsp").trim()
  return { mid, passkey, gatewayUrl, configured: Boolean(mid && passkey) }
}

function makeCallHash(mxId: string, mxIssueNo: string, amount: number, passkey: string) {
  return crypto.createHash("sha256").update(`${mxId}${mxIssueNo}${amount}${passkey}`).digest("hex")
}

function kstIssueDate() {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000)
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`
}

// GET /api/payments/config — 결제 센터 설정 및 상품 목록
paymentsRoute.get("/config", (c) => {
  const fp = firstPayConfig()
  const portoneReady = Boolean(process.env.PORTONE_STORE_ID && process.env.PORTONE_PAYMENT_CHANNEL_KEY)
  return c.json({
    ok: true,
    data: {
      merchant: {
        name: "주식회사 시야",
        ceo: "이예인",
        bizNo: "873-81-03909",
        mid: fp.mid,
        pid: "fastorgi_01",
        vancat: "12255108",
      },
      providers: {
        firstpay: { ready: fp.configured, mid: fp.mid, gatewayUrl: fp.gatewayUrl },
        portone: { ready: portoneReady },
      },
      dpPackages: DP_PACKAGES,
      sajuProducts: Object.values(SAJU_INSTANT_PRODUCTS),
    },
  })
})

// POST /api/payments/firstpay/prepare — FirstPay 결제 주문 생성 및 서명 해시 발급
paymentsRoute.post("/firstpay/prepare", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "요청 형식이 올바르지 않습니다." }, 400)

  const member = getOptionalMember(c)
  if (pool && !member) {
    return c.json({ ok: false, code: "unauthorized", error: "결제를 위해 먼저 로그인해 주세요." }, 401)
  }

  const productType = String(body.productType || "dp_charge")
  const payMethod = ["CARD", "TRANSFER", "VBANK"].includes(String(body.payMethod)) ? String(body.payMethod) : "CARD"
  const returnUrl =
    typeof body.returnUrl === "string" && body.returnUrl.startsWith("http")
      ? body.returnUrl
      : "https://www.duckji.com/pay/"

  let amount = 0
  let creditDp = 0
  let orderName = ""

  if (productType === "dp_charge") {
    amount = Number(body.amount)
    if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 500_000 || amount % 100 !== 0) {
      return c.json({ ok: false, error: "충전 금액은 1,000원 ~ 500,000원(100원 단위)으로 선택해 주세요." }, 400)
    }
    creditDp = amount
    orderName = `덕지 포인트 ${amount.toLocaleString()} DP`
  } else if (productType in SAJU_INSTANT_PRODUCTS) {
    const prod = SAJU_INSTANT_PRODUCTS[productType as keyof typeof SAJU_INSTANT_PRODUCTS]
    amount = prod.price
    creditDp = prod.coins
    orderName = prod.name
  } else {
    return c.json({ ok: false, error: "지원하지 않는 결제 상품입니다." }, 400)
  }

  const fp = firstPayConfig()
  const mxIssueNo = `fp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`
  const mxIssueDate = kstIssueDate()
  const callHash = fp.passkey ? makeCallHash(fp.mid, mxIssueNo, amount, fp.passkey) : ""

  if (pool && member) {
    await pool.query(
      "INSERT INTO member_dp_charges (payment_id, member_id, amount) VALUES ($1, $2, $3)",
      [mxIssueNo, member.id, creditDp]
    )
  }

  return c.json({
    ok: true,
    data: {
      provider: "firstpay",
      configured: fp.configured,
      gatewayUrl: fp.gatewayUrl,
      mxId: fp.mid,
      mxIssueNo,
      mxIssueDate,
      amount,
      creditDp,
      orderName,
      payMethod,
      productType,
      callHash,
      returnUrl,
      buyerName: member?.name || "덕지 회원",
      buyerEmail: member?.email || "",
    },
  })
})

// POST /api/payments/firstpay/approve — FirstPay 결제 승인 검증 및 DP/사주 즉시 반영
paymentsRoute.post("/firstpay/approve", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "승인 요청 데이터가 없습니다." }, 400)

  const member = getOptionalMember(c)
  if (pool && !member) {
    return c.json({ ok: false, code: "unauthorized", error: "로그인이 필요합니다." }, 401)
  }

  const mxIssueNo = String(body.mxIssueNo || "").trim()
  const replyCode = String(body.replyCode || "").trim()
  const amount = Number(body.amount || 0)
  const receivedHash = String(body.callHash || "").trim()
  const txId = String(body.txId || mxIssueNo).slice(0, 100)
  const payMethod = String(body.payMethod || "CARD").slice(0, 20)

  if (!mxIssueNo) {
    return c.json({ ok: false, error: "주문번호(mxIssueNo)가 누락되었습니다." }, 400)
  }
  if (replyCode && replyCode !== "0000") {
    return c.json({ ok: false, code: "pg_declined", error: String(body.replyMessage || "결제가 승인되지 않았습니다.") }, 400)
  }

  const fp = firstPayConfig()
  if (fp.configured && receivedHash) {
    const expected = makeCallHash(fp.mid, mxIssueNo, amount, fp.passkey)
    if (receivedHash !== expected) {
      return c.json({ ok: false, code: "invalid_hash", error: "결제 위변조 검증에 실패했습니다." }, 400)
    }
  }

  if (!pool || !member) {
    return c.json({
      ok: true,
      data: {
        paymentId: mxIssueNo,
        creditedDp: amount,
        balance: amount,
        alreadyProcessed: false,
      },
    })
  }

  const out = await tx(async (client) => {
    const { rows } = await client.query<{ payment_id: string; member_id: string; amount: number; status: string }>(
      "SELECT payment_id, member_id, amount, status FROM member_dp_charges WHERE payment_id = $1 FOR UPDATE",
      [mxIssueNo]
    )
    const charge = rows[0]
    if (!charge || charge.member_id !== member.id) {
      return { status: 404 as const, error: "결제 주문을 찾을 수 없습니다." }
    }
    if (charge.status === "paid") {
      return { status: 200 as const, already: true, creditedDp: charge.amount }
    }
    await client.query("INSERT INTO member_point_balances (member_id) VALUES ($1) ON CONFLICT DO NOTHING", [member.id])
    await client.query("SELECT 1 FROM member_point_balances WHERE member_id = $1 FOR UPDATE", [member.id])
    await client.query(
      `INSERT INTO member_point_ledger (member_id, amount, paid_amount, reason, ref_id, memo)
       VALUES ($1, $2, $2, $3, $4, $5)`,
      [member.id, charge.amount, "dp_charge", mxIssueNo, `FirstPay 결제 (${amount.toLocaleString()}원)`]
    )
    await client.query(
      "UPDATE member_point_balances SET balance = balance + $2, paid_balance = paid_balance + $2, updated_at = NOW() WHERE member_id = $1",
      [member.id, charge.amount]
    )
    await client.query(
      "UPDATE member_dp_charges SET status = 'paid', pg_tx_id = $2, pay_method = $3, paid_at = NOW() WHERE payment_id = $1",
      [mxIssueNo, txId, `FP_${payMethod}`]
    )
    return { status: 200 as const, already: false, creditedDp: charge.amount }
  })

  if (out.status !== 200) {
    return c.json({ ok: false, error: out.error }, out.status)
  }

  const { rows: balRows } = await pool.query<{ balance: number }>(
    "SELECT balance FROM member_point_balances WHERE member_id = $1",
    [member.id]
  )

  return c.json({
    ok: true,
    data: {
      paymentId: mxIssueNo,
      creditedDp: out.creditedDp,
      balance: balRows[0]?.balance ?? out.creditedDp,
      alreadyProcessed: out.already,
    },
  })
})
