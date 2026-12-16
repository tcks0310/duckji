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
  fortune_mini: {
    id: "fortune_mini",
    name: "오늘의 심층 운세 + 2027 핵심 월별 미니 패스",
    price: 2900,
    guestPrice: 3900,
    coins: 2900,
  },
  mbti_compat: {
    id: "mbti_compat",
    name: "심층 MBTI 멀티 궁합 & 베스트 매칭",
    price: 4900,
    guestPrice: 6900,
    coins: 4900,
  },
  saju_deep: {
    id: "saju_deep",
    name: "심층 사주풀이 (CH 03~08 전체 해금)",
    price: 19800,
    guestPrice: 24800,
    coins: 19800,
  },
  saju_samhap: {
    id: "saju_samhap",
    name: "삼합 올인원 패키지 (사주+관상+손금 3중 종합)",
    price: 34800,
    guestPrice: 39800,
    coins: 34800,
  },
  saju_samhap_upgrade: {
    id: "saju_samhap_upgrade",
    name: "삼합 올인원 차액 업그레이드 (관상+손금 3중 종합 추가)",
    price: 15000,
    guestPrice: 15000,
    coins: 15000,
  },
  saju_extra_person: {
    id: "saju_extra_person",
    name: "소중한 사람 1인 추가 심층 감정권 (50% 할인가)",
    price: 9900,
    guestPrice: 14900,
    coins: 9900,
  },
  saju_light: {
    id: "saju_light",
    name: "덕순이 AI 사주 · 가벼운 핵심 질문 (1,000 DP)",
    price: 1000,
    guestPrice: 1000,
    coins: 1000,
  },
  saju_dosa: {
    id: "saju_dosa",
    name: "덕지 도사 AI 사주 이용권 (1,000 DP)",
    price: 1000,
    guestPrice: 1000,
    coins: 1000,
  },
} as const

let fortuneSchemaReady: Promise<void> | null = null
async function ensureFortuneTables() {
  if (!pool) return
  if (!fortuneSchemaReady) {
    fortuneSchemaReady = (async () => {
      await pool!.query(`
        CREATE TABLE IF NOT EXISTS fortune_unlocks (
          order_id TEXT PRIMARY KEY,
          member_id TEXT,
          product_code TEXT NOT NULL,
          amount INT NOT NULL,
          is_member_price BOOLEAN NOT NULL DEFAULT FALSE,
          unlock_token TEXT UNIQUE NOT NULL,
          payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          status TEXT NOT NULL DEFAULT 'pending',
          pg_tx_id TEXT,
          pay_method TEXT,
          paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_fortune_unlocks_member ON fortune_unlocks (member_id, status, created_at DESC);
        CREATE TABLE IF NOT EXISTS fortune_records (
          id BIGSERIAL PRIMARY KEY,
          member_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          title TEXT NOT NULL,
          summary TEXT NOT NULL DEFAULT '',
          yongsin TEXT NOT NULL DEFAULT '',
          weak_element TEXT NOT NULL DEFAULT '',
          payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_fortune_records_member ON fortune_records (member_id, created_at DESC);
      `)
    })().catch((err) => {
      fortuneSchemaReady = null
      throw err
    })
  }
  return fortuneSchemaReady
}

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
  const gatewayUrl = (process.env.FIRSTPAY_GATEWAY_URL || "https://pg.firstpay.co.kr/jsp/main.jsp").trim()
  const mobileGatewayUrl = (process.env.FIRSTPAY_MOBILE_GATEWAY_URL || "https://pg.firstpay.co.kr/jsp/mobile.jsp").trim()
  const approveUrl = (process.env.FIRSTPAY_APPROVE_URL || "https://ps.firstpay.co.kr/jsp/common/req.jsp").trim()
  const returnEndpoint = (
    process.env.FIRSTPAY_RETURN_ENDPOINT || "https://api.duckji.com/api/users/me/points/payments/firstpay/return"
  ).trim()
  return { mid, passkey, gatewayUrl, mobileGatewayUrl, approveUrl, returnEndpoint, configured: Boolean(mid && passkey) }
}

// FDK 공식 매뉴얼 기준:
// - 결제창 호출 CallHash: SHA256(MxID + MxIssueNO + Amount + keyData).toUpperCase()
// - FDTid 승인요청 FDHash: SHA256(MxID + MxIssueNO + keyData).toUpperCase()
function makeCallHash(mxId: string, mxIssueNo: string, amount: number, passkey: string) {
  return crypto.createHash("sha256").update(`${mxId}${mxIssueNo}${amount}${passkey}`).digest("hex").toUpperCase()
}

function makeApproveHash(mxId: string, mxIssueNo: string, passkey: string) {
  return crypto.createHash("sha256").update(`${mxId}${mxIssueNo}${passkey}`).digest("hex").toUpperCase()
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

  const productType = String(body.productType || "dp_charge")
  const member = getOptionalMember(c)
  const isFortuneProduct =
    productType === "fortune_mini" ||
    productType === "mbti_compat" ||
    productType === "saju_deep" ||
    productType === "saju_samhap" ||
    productType === "saju_samhap_upgrade" ||
    productType === "saju_extra_person"

  if (pool && !member && !isFortuneProduct) {
    return c.json({ ok: false, code: "unauthorized", error: "결제를 위해 먼저 로그인해 주세요." }, 401)
  }

  const payMethod = ["CARD", "TRANSFER", "VBANK", "DP"].includes(String(body.payMethod))
    ? String(body.payMethod)
    : "CARD"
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
    // 회원은 할인가, 비회원은 정가 적용 (서버 강제 검증)
    // 심층 사주(19,800원) 기결제 회원이 삼합 올인원(34,800원) 선택 시 차액 15,000원만 자동 적용!
    let finalPrice: number = member ? prod.price : prod.guestPrice
    let extraLabel = member ? " (회원가)" : " (비회원)"
    if (member && pool && (productType === "saju_samhap" || productType === "saju_samhap_upgrade")) {
      await ensureFortuneTables()
      const { rows: owned } = await pool.query<{ product_code: string }>(
        "SELECT product_code FROM fortune_unlocks WHERE member_id = $1 AND status = 'paid' AND product_code = 'saju_deep' LIMIT 1",
        [member.id]
      )
      if (owned.length > 0) {
        finalPrice = 15000
        extraLabel = " (차액 업그레이드)"
      }
    }
    amount = finalPrice
    creditDp = finalPrice
    orderName = `${prod.name}${extraLabel}`
  } else {
    return c.json({ ok: false, error: "지원하지 않는 결제 상품입니다." }, 400)
  }

  const fp = firstPayConfig()
  const mxIssueNo = `fp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`
  const mxIssueDate = kstIssueDate()
  const unlockToken = isFortuneProduct ? `ft_${crypto.randomBytes(12).toString("hex")}` : ""

  // 회원이 보유 DP로 운세 상품을 즉시 결제하는 경우
  if (isFortuneProduct && payMethod === "DP") {
    if (!member) return c.json({ ok: false, code: "unauthorized", error: "DP 결제는 로그인 후 이용할 수 있습니다." }, 401)
    if (pool) {
      await ensureFortuneTables()
      const dpOut = await tx(async (client) => {
        await client.query("INSERT INTO member_point_balances (member_id) VALUES ($1) ON CONFLICT DO NOTHING", [member.id])
        const { rows } = await client.query<{ balance: number }>(
          "SELECT balance FROM member_point_balances WHERE member_id = $1 FOR UPDATE",
          [member.id]
        )
        const curBal = rows[0]?.balance ?? 0
        if (curBal < amount) {
          return { ok: false as const, error: `보유 DP가 부족합니다. (필요 ${amount.toLocaleString()} DP / 보유 ${curBal.toLocaleString()} DP)` }
        }
        await client.query(
          "UPDATE member_point_balances SET balance = balance - $2, updated_at = NOW() WHERE member_id = $1",
          [member.id, amount]
        )
        await client.query(
          `INSERT INTO member_point_ledger (member_id, amount, paid_amount, reason, ref_id, memo)
           VALUES ($1, $2, 0, 'fortune_purchase', $3, $4)`,
          [member.id, -amount, mxIssueNo, orderName]
        )
        await client.query(
          `INSERT INTO fortune_unlocks (order_id, member_id, product_code, amount, is_member_price, unlock_token, payload_json, status, pay_method, paid_at)
           VALUES ($1, $2, $3, $4, TRUE, $5, $6::jsonb, 'paid', 'DP', NOW())`,
          [mxIssueNo, member.id, productType, amount, unlockToken, JSON.stringify(body.meta || {})]
        )
        return { ok: true as const, balance: curBal - amount }
      })
      if (!dpOut.ok) return c.json({ ok: false, error: dpOut.error }, 400)
      return c.json({
        ok: true,
        data: {
          provider: "dp",
          paid: true,
          mxIssueNo,
          productType,
          amount,
          unlockToken,
          balance: dpOut.balance,
        },
      })
    }
  }

  const callHash = fp.passkey ? makeCallHash(fp.mid, mxIssueNo, amount, fp.passkey) : ""

  if (pool) {
    if (isFortuneProduct) {
      await ensureFortuneTables()
      await pool.query(
        `INSERT INTO fortune_unlocks (order_id, member_id, product_code, amount, is_member_price, unlock_token, payload_json, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'pending')`,
        [mxIssueNo, member?.id ?? null, productType, amount, Boolean(member), unlockToken, JSON.stringify(body.meta || {})]
      )
    } else if (member) {
      await pool.query(
        "INSERT INTO member_dp_charges (payment_id, member_id, amount) VALUES ($1, $2, $3)",
        [mxIssueNo, member.id, creditDp]
      )
    }
  }

  return c.json({
    ok: true,
    data: {
      provider: "firstpay",
      configured: fp.configured,
      gatewayUrl: fp.gatewayUrl,
      mobileGatewayUrl: fp.mobileGatewayUrl,
      mxId: fp.mid,
      mxIssueNo,
      mxIssueDate,
      amount,
      creditDp,
      orderName,
      payMethod,
      productType,
      isMemberPrice: Boolean(member),
      unlockToken,
      callHash,
      returnUrl: `${fp.returnEndpoint}?mxIssueNo=${encodeURIComponent(mxIssueNo)}`,
      buyerName: member?.name || String(body.buyerName || "덕지 비회원"),
      buyerEmail: member?.email || String(body.buyerEmail || ""),
    },
  })
})

// ALL /api/users/me/points/payments/firstpay/return
// FDK FirstPay 인증 완료 후 POST(Code, Msg, FDTid) 수신 -> ps.firstpay.co.kr 서버 승인 -> DB 반영 -> www.duckji.com/pay/ 리다이렉트
paymentsRoute.all("/firstpay/return", async (c) => {
  const payPageBase = "https://www.duckji.com/pay/"
  const redirectWithError = (msg: string) =>
    c.redirect(`${payPageBase}?fpError=${encodeURIComponent(msg.slice(0, 180))}`, 302)

  let formBody: Record<string, string> = {}
  if (c.req.method === "POST") {
    try {
      const parsed = await c.req.parseBody()
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") formBody[k] = v
      }
    } catch {
      try {
        const raw = await c.req.text()
        const sp = new URLSearchParams(raw)
        sp.forEach((v, k) => {
          formBody[k] = v
        })
      } catch {}
    }
  }

  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = formBody[k] ?? c.req.query(k)
      if (typeof v === "string" && v.trim() !== "") return v.trim()
    }
    return ""
  }

  const mxIssueNo = pick("MxIssueNO", "mxIssueNo")
  const rtnCode = pick("Code", "ReplyCode", "code")
  const rtnMsg = pick("Msg", "ReplyMessage", "msg")
  const fdtid = pick("FDTid", "fdtid")

  if (!mxIssueNo) {
    return redirectWithError("주문번호가 확인되지 않았습니다.")
  }
  if (rtnCode && rtnCode !== "0000" && rtnCode !== "00") {
    return redirectWithError(rtnMsg || `결제가 취소되었거나 인증에 실패했습니다. (${rtnCode})`)
  }

  const fp = firstPayConfig()
  if (!fp.configured) {
    return redirectWithError("서버 결제 키가 설정되지 않았습니다.")
  }

  // DB에서 주문 정보 및 금액 조회
  type FortuneRow = {
    order_id: string
    member_id: string | null
    product_code: string
    amount: number
    unlock_token: string
    status: string
  }
  type DpRow = { payment_id: string; member_id: string; amount: number; status: string }

  let orderKind: "fortune" | "dp" | null = null
  let orderAmount = 0
  let fortuneRow: FortuneRow | null = null
  let dpRow: DpRow | null = null

  if (pool) {
    await ensureFortuneTables()
    const { rows: fRows } = await pool.query<FortuneRow>(
      "SELECT order_id, member_id, product_code, amount, unlock_token, status FROM fortune_unlocks WHERE order_id = $1",
      [mxIssueNo]
    )
    if (fRows[0]) {
      orderKind = "fortune"
      fortuneRow = fRows[0]
      orderAmount = fRows[0].amount
    } else {
      const { rows: dRows } = await pool.query<DpRow>(
        "SELECT payment_id, member_id, amount, status FROM member_dp_charges WHERE payment_id = $1",
        [mxIssueNo]
      )
      if (dRows[0]) {
        orderKind = "dp"
        dpRow = dRows[0]
        orderAmount = dRows[0].amount
      }
    }
  }

  if (!orderKind) {
    return redirectWithError("결제 주문 정보를 찾을 수 없습니다.")
  }

  // FDTid가 전달된 경우 KPN 승인 서버(ps.firstpay.co.kr/jsp/common/req.jsp)로 최종 승인 요청 (FDK send.php 표준)
  let approvedTxId = fdtid || mxIssueNo
  let approvedPayMethod = "CARD"

  if (fdtid) {
    const fdHash = makeApproveHash(fp.mid, mxIssueNo, fp.passkey)
    const params = new URLSearchParams()
    params.set("FDTid", fdtid)
    params.set("MxID", fp.mid)
    params.set("MxIssueNO", mxIssueNo)
    params.set("Amount", String(orderAmount))
    params.set("FDHash", fdHash)
    params.set("EncodeType", "U")
    params.set("SpecVer", "F100C000")

    try {
      const approveRes = await fetch(fp.approveUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "*/*" },
        body: params.toString(),
      })
      const rawText = (await approveRes.text()).trim()
      let resData: Record<string, string> | null = null
      try {
        resData = JSON.parse(rawText)
      } catch {
        try {
          resData = JSON.parse(decodeURIComponent(rawText.replace(/\+/g, " ")))
        } catch {}
      }
      if (!resData || resData.ReplyCode !== "0000") {
        const errMsg = resData?.ReplyMessage || `카드사 승인에 실패했습니다. (${resData?.ReplyCode || approveRes.status})`
        return redirectWithError(errMsg)
      }
      approvedTxId = String(resData.AuthNO || fdtid).slice(0, 100)
      approvedPayMethod = String(resData.PayMethod || "CARD").slice(0, 20)
    } catch {
      return redirectWithError("PG 승인 서버와 통신 중 오류가 발생했습니다. 잠시 후 다시 확인해 주세요.")
    }
  }

  // DB 승인 반영 (중복 안전)
  if (pool && orderKind === "fortune" && fortuneRow) {
    if (fortuneRow.status !== "paid") {
      await pool.query(
        "UPDATE fortune_unlocks SET status = 'paid', pg_tx_id = $2, pay_method = $3, paid_at = NOW() WHERE order_id = $1",
        [mxIssueNo, approvedTxId, `FP_${approvedPayMethod}`]
      )
    }
    const qs = new URLSearchParams({
      fpDone: "1",
      orderNo: mxIssueNo,
      product: fortuneRow.product_code,
      unlock: fortuneRow.unlock_token,
    })
    return c.redirect(`${payPageBase}?${qs.toString()}`, 302)
  }

  if (pool && orderKind === "dp" && dpRow) {
    await tx(async (client) => {
      const { rows } = await client.query<{ payment_id: string; member_id: string; amount: number; status: string }>(
        "SELECT payment_id, member_id, amount, status FROM member_dp_charges WHERE payment_id = $1 FOR UPDATE",
        [mxIssueNo]
      )
      const charge = rows[0]
      if (!charge || charge.status === "paid") return
      await client.query("INSERT INTO member_point_balances (member_id) VALUES ($1) ON CONFLICT DO NOTHING", [charge.member_id])
      await client.query("SELECT 1 FROM member_point_balances WHERE member_id = $1 FOR UPDATE", [charge.member_id])
      await client.query(
        `INSERT INTO member_point_ledger (member_id, amount, paid_amount, reason, ref_id, memo)
         VALUES ($1, $2, $2, 'dp_charge', $3, $4)`,
        [charge.member_id, charge.amount, mxIssueNo, `FirstPay 결제 (${charge.amount.toLocaleString()}원)`]
      )
      await client.query(
        "UPDATE member_point_balances SET balance = balance + $2, paid_balance = paid_balance + $2, updated_at = NOW() WHERE member_id = $1",
        [charge.member_id, charge.amount]
      )
      await client.query(
        "UPDATE member_dp_charges SET status = 'paid', pg_tx_id = $2, pay_method = $3, paid_at = NOW() WHERE payment_id = $1",
        [mxIssueNo, approvedTxId, `FP_${approvedPayMethod}`]
      )
    })
    const qs = new URLSearchParams({
      fpDone: "1",
      orderNo: mxIssueNo,
      creditedDp: String(dpRow.amount),
    })
    return c.redirect(`${payPageBase}?${qs.toString()}`, 302)
  }

  return c.redirect(`${payPageBase}?fpDone=1&orderNo=${encodeURIComponent(mxIssueNo)}`, 302)
})

// POST /api/payments/firstpay/approve — FirstPay 결제 승인 검증 및 DP/사주 즉시 반영
paymentsRoute.post("/firstpay/approve", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "승인 요청 데이터가 없습니다." }, 400)

  const member = getOptionalMember(c)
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

  // 운세 상품(mbti_compat / saju_deep / saju_samhap) 해금 승인 (회원 + 비회원 모두 지원)
  if (pool) {
    await ensureFortuneTables()
    const { rows: fRows } = await pool.query<{
      order_id: string
      member_id: string | null
      product_code: string
      amount: number
      unlock_token: string
      status: string
    }>("SELECT order_id, member_id, product_code, amount, unlock_token, status FROM fortune_unlocks WHERE order_id = $1", [
      mxIssueNo,
    ])
    if (fRows[0]) {
      const f = fRows[0]
      if (f.status !== "paid") {
        await pool.query(
          "UPDATE fortune_unlocks SET status = 'paid', pg_tx_id = $2, pay_method = $3, paid_at = NOW(), member_id = COALESCE(member_id, $4) WHERE order_id = $1",
          [mxIssueNo, txId, `FP_${payMethod}`, member?.id ?? null]
        )
      }
      return c.json({
        ok: true,
        data: {
          paymentId: mxIssueNo,
          productCode: f.product_code,
          unlockToken: f.unlock_token,
          amount: f.amount,
          creditedDp: 0,
          balance: 0,
          alreadyProcessed: f.status === "paid",
        },
      })
    }
  }

  if (pool && !member) {
    return c.json({ ok: false, code: "unauthorized", error: "로그인이 필요합니다." }, 401)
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

// GET /api/users/me/points/payments/fortune/unlocks — 회원 보유 해금 목록 또는 비회원 토큰 검증
paymentsRoute.get("/fortune/unlocks", async (c) => {
  if (!pool) return c.json({ ok: true, unlocks: [] })
  await ensureFortuneTables()
  const member = getOptionalMember(c)
  const token = String(c.req.query("token") || "").trim()

  if (token) {
    const { rows } = await pool.query(
      `SELECT order_id, product_code, amount, is_member_price, unlock_token, payload_json, paid_at
       FROM fortune_unlocks WHERE unlock_token = $1 AND status = 'paid' LIMIT 1`,
      [token]
    )
    return c.json({ ok: true, unlocks: rows })
  }
  if (!member) return c.json({ ok: true, unlocks: [] })
  const { rows } = await pool.query(
    `SELECT order_id, product_code, amount, is_member_price, unlock_token, payload_json, paid_at
     FROM fortune_unlocks WHERE member_id = $1 AND status = 'paid' ORDER BY paid_at DESC LIMIT 50`,
    [member.id]
  )
  return c.json({ ok: true, unlocks: rows })
})

// POST /api/users/me/points/payments/fortune/claim — 비회원 결제 토큰을 로그인한 회원 계정에 평생 귀속 + 최초 사후가입 3,000 DP 즉시 지급
paymentsRoute.post("/fortune/claim", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const token = String(body?.unlockToken || "").trim()
  if (!token) return c.json({ ok: false, error: "unlockToken이 필요합니다." }, 400)
  if (!pool) return c.json({ ok: true, claimed: true, bonusDp: 0 })
  await ensureFortuneTables()

  const out = await tx(async (client) => {
    const { rows: curRows } = await client.query<{ order_id: string; product_code: string; unlock_token: string; member_id: string | null }>(
      `SELECT order_id, product_code, unlock_token, member_id
       FROM fortune_unlocks WHERE unlock_token = $1 AND status = 'paid' FOR UPDATE`,
      [token]
    )
    const row = curRows[0]
    if (!row) return { claimed: false, bonusDp: 0, unlock: null }
    if (row.member_id && row.member_id !== member.id) return { claimed: false, bonusDp: 0, unlock: null }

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

// GET /api/users/me/points/payments/fortune/records — 회원 저장 운세/MBTI 결과 목록
paymentsRoute.get("/fortune/records", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  if (!pool) return c.json({ ok: true, records: [] })
  await ensureFortuneTables()
  const { rows } = await pool.query(
    `SELECT id, kind, title, summary, yongsin, weak_element, payload_json, created_at
     FROM fortune_records WHERE member_id = $1 ORDER BY created_at DESC LIMIT 30`,
    [member.id]
  )
  return c.json({ ok: true, records: rows })
})

// POST /api/users/me/points/payments/fortune/records — 회원 운세/MBTI 결과 DB 영구 저장
paymentsRoute.post("/fortune/records", async (c) => {
  const member = getOptionalMember(c)
  if (!member) return c.json({ ok: false, error: "로그인이 필요합니다." }, 401)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!body) return c.json({ ok: false, error: "저장할 데이터가 없습니다." }, 400)
  const kind = String(body.kind || "").slice(0, 32)
  const title = String(body.title || "").slice(0, 120)
  const summary = String(body.summary || "").slice(0, 500)
  const yongsin = String(body.yongsin || "").slice(0, 20)
  const weakElement = String(body.weakElement || "").slice(0, 20)
  if (!kind || !title) return c.json({ ok: false, error: "kind와 title이 필요합니다." }, 400)
  if (!pool) return c.json({ ok: true, id: 0 })
  await ensureFortuneTables()
  const { rows } = await pool.query(
    `INSERT INTO fortune_records (member_id, kind, title, summary, yongsin, weak_element, payload_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, kind, title, summary, yongsin, weak_element, created_at`,
    [member.id, kind, title, summary, yongsin, weakElement, JSON.stringify(body.payload || {})]
  )
  return c.json({ ok: true, record: rows[0] })
})
