import { createHmac, timingSafeEqual } from "crypto"
import { Hono, type Context } from "hono"
import { getCookie } from "hono/cookie"
import { ADMIN_SESSION_COOKIE, isAdminConfigured, isValidAdminSession } from "../../shared/auth/admin-session"
import { getOptionalMember, requireMember, type MemberEnv } from "../../shared/auth/require-member"
import { config } from "../../shared/config"
import { imageStore, mountImageUploads } from "../../shared/uploads/image-uploads"
import { ClassError, checkAndProcessLifecycle, coursesRepo, isPortOneConfigured } from "./repository"
import {
  getClassesBusinessConfig,
  getRefundPolicyConfig,
  type CourseStatus,
  type PayMethodType,
  type SettlementStatus,
} from "./types"
import { validateCourseCreate, validateEnrollment } from "./validation"

export const classesRoute = new Hono<MemberEnv>()

const readJson = (c: Context) => c.req.json<Record<string, unknown>>().catch(() => null)
const badBody = { success: false, errors: ["JSON 본문이 필요합니다."] }
const notFound = { success: false, error: "Not Found" }

const isClassesAdmin = (c: Context): boolean => {
  if (isValidAdminSession(getCookie(c, ADMIN_SESSION_COOKIE))) return true
  // 로컬 개발 환경에서 ADMIN_PASSWORD 미설정 시 로그인한 회원으로 관리자 승인 테스트 가능
  if (!config.isProduction && !isAdminConfigured() && getOptionalMember(c) !== null) return true
  return false
}

const requireClassesAdmin = async (c: Context, next: () => Promise<void>) => {
  if (!isClassesAdmin(c)) {
    return c.json({ success: false, error: "관리자 권한이 필요합니다." }, 401)
  }
  await next()
}

const fail = (c: Context, e: unknown) => {
  if (e instanceof ClassError) {
    return c.json({ success: false, error: e.message, errors: [e.message] }, e.status)
  }
  throw e
}

// 강사 클래스 대표 이미지 업로드 (최대 8MB, 로그인 필수) (P1.3)
const classImageStore = imageStore({
  prefix: "classes",
  maxBytes: 8 * 1024 * 1024,
})

mountImageUploads(classesRoute, classImageStore, {
  ticketPath: "/uploads",
  localUploadPath: "/uploads/local/",
  localServePath: "/uploads/files/",
  serviceBasePath: "/api/classes",
  guard: requireMember,
})

// 플랫폼 설정·결제 준비 상태·환불 규정 조회 (P0.3, P2.3)
classesRoute.get("/config", async (c) => {
  const spaces = await coursesRepo.listSpaces(false)
  const paymentReady = isPortOneConfigured()
  return c.json({
    success: true,
    paymentReady,
    portone: paymentReady
      ? {
          storeId: process.env.PORTONE_STORE_ID!,
          channelKey: process.env.PORTONE_CHANNEL_KEY!,
        }
      : null,
    activeSpaceCount: spaces.length,
    businessConfig: getClassesBusinessConfig(),
    refundPolicy: getRefundPolicyConfig(),
  })
})

// 대여 공간 목록 (P1.1: 활성화된 '651호 크리에이티브 스튜디오'만 반환)
classesRoute.get("/spaces", async (c) => {
  const spaces = await coursesRepo.listSpaces(false)
  return c.json({
    success: true,
    spaces,
    activeSpaceCount: spaces.length,
    policy: getClassesBusinessConfig(),
    refundPolicy: getRefundPolicyConfig(),
  })
})

// 공개 클래스 목록 (관리자 승인 완료 'open', 'closed', 'completed'만 노출)
classesRoute.get("/courses", async (c) => {
  const category = c.req.query("category")
  const spaceId = c.req.query("spaceId")
  const q = c.req.query("q")
  const courses = await coursesRepo.listPublic({ category, spaceId, q })
  return c.json({ success: true, courses })
})

// 내가 개설한 클래스 목록 및 알림 (강사 본인만, 로그인 필수) (P0.2)
classesRoute.get("/courses/mine", requireMember, async (c) => {
  const memberId = c.get("member").id
  const [courses, notifications] = await Promise.all([
    coursesRepo.listByInstructor(memberId),
    coursesRepo.listNotificationsByMember(memberId),
  ])
  return c.json({ success: true, courses, notifications })
})

// 클래스 상세 조회
classesRoute.get("/courses/:id", async (c) => {
  const course = await coursesRepo.get(c.req.param("id"))
  if (!course) return c.json(notFound, 404)
  return c.json({
    success: true,
    course,
    paymentReady: isPortOneConfigured(),
    portone: isPortOneConfigured()
      ? {
          storeId: process.env.PORTONE_STORE_ID!,
          channelKey: process.env.PORTONE_CHANNEL_KEY!,
        }
      : null,
    refundPolicy: getRefundPolicyConfig(),
  })
})

// 클래스 개설 신청 (로그인 필수, status: 'pending'으로 저장) (P0.2, P2.1)
classesRoute.post("/courses", requireMember, async (c) => {
  const body = await readJson(c)
  if (!body) return c.json(badBody, 400)
  const result = validateCourseCreate(body)
  if (!result.ok) {
    return c.json({ success: false, error: result.errors[0], errors: result.errors }, 400)
  }
  try {
    const course = await coursesRepo.create(result.value, c.get("member").id)
    return c.json({ success: true, course }, 201)
  } catch (e) {
    return fail(c, e)
  }
})

// 강사 정산 입금 계좌 변경 (본인만 + 비밀번호 재확인 필수) (P0.4)
classesRoute.patch("/courses/:id/account", requireMember, async (c) => {
  const body = await readJson(c)
  if (!body) return c.json(badBody, 400)
  const bankName = typeof body.bankName === "string" ? body.bankName.trim() : ""
  const accountNumber = typeof body.accountNumber === "string" ? body.accountNumber.trim() : ""
  const accountHolder = typeof body.accountHolder === "string" ? body.accountHolder.trim() : ""
  const password = typeof body.password === "string" ? body.password : ""

  if (!bankName || !accountNumber || !accountHolder || !password) {
    return c.json(
      { success: false, error: "은행명, 계좌번호, 예금주, 본인 확인용 비밀번호를 모두 입력해 주세요." },
      400
    )
  }
  try {
    const updated = await coursesRepo.updateAccount(
      c.req.param("id"),
      c.get("member").id,
      bankName,
      accountNumber,
      accountHolder,
      password
    )
    return updated ? c.json({ success: true, course: updated }) : c.json(notFound, 404)
  } catch (e) {
    return fail(c, e)
  }
})

// PortOne V2 결제창 오픈 전 주문 준비 (잔여석 확인 및 서버 계산 금액·paymentId 발급) (P0.3)
classesRoute.post("/courses/:id/prepare-payment", requireMember, async (c) => {
  const body = await readJson(c)
  if (!body) return c.json(badBody, 400)
  const quantity = Number(body.quantity) || 1
  const payMethod: PayMethodType = body.payMethod === "TRANSFER" ? "TRANSFER" : "CARD"
  try {
    const intent = await coursesRepo.preparePaymentIntent(
      c.req.param("id"),
      c.get("member").id,
      quantity,
      payMethod
    )
    return c.json({ success: true, ...intent })
  } catch (e) {
    return fail(c, e)
  }
})

// 수강 신청 확정 (프론트는 paymentId만 보내고, 백엔드가 PortOne API로 상태·금액 검증) (P0.3)
classesRoute.post("/courses/:id/enroll", requireMember, async (c) => {
  const body = await readJson(c)
  if (!body) return c.json(badBody, 400)
  const result = validateEnrollment(body)
  if (!result.ok) {
    return c.json({ success: false, error: result.errors[0], errors: result.errors }, 400)
  }
  try {
    const out = await coursesRepo.enrollWithPortOne(c.req.param("id"), result.value, c.get("member").id)
    return c.json({ success: true, ...out }, 201)
  } catch (e) {
    return fail(c, e)
  }
})

// PortOne V2 웹훅 엔드포인트 (결제 취소·실패 실시간 반영) (P0.3)
classesRoute.post("/payments/webhook", async (c) => {
  const webhookSecret = process.env.PORTONE_WEBHOOK_SECRET?.trim()
  if (!webhookSecret) {
    return c.json({ success: false, error: "PORTONE_WEBHOOK_SECRET is not configured" }, 503)
  }

  const rawBody = await c.req.text()
  const headerSecret = c.req.header("x-portone-webhook-secret") || c.req.header("webhook-secret") || ""
  const webhookId = c.req.header("webhook-id") || ""
  const webhookTimestamp = c.req.header("webhook-timestamp") || ""
  const webhookSignature = c.req.header("webhook-signature") || ""

  let verified = false
  if (headerSecret && headerSecret.length === webhookSecret.length) {
    verified = timingSafeEqual(Buffer.from(headerSecret), Buffer.from(webhookSecret))
  } else if (webhookId && webhookTimestamp && webhookSignature) {
    const toSign = `${webhookId}.${webhookTimestamp}.${rawBody}`
    const expectedSig = createHmac("sha256", webhookSecret).update(toSign).digest("base64")
    if (webhookSignature.includes(expectedSig)) verified = true
  }

  if (!verified) {
    return c.json({ success: false, error: "Invalid webhook signature" }, 401)
  }

  let payload: Record<string, any> = {}
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return c.json(badBody, 400)
  }

  const type = String(payload.type || "")
  const paymentId = String(payload.data?.paymentId || payload.paymentId || "")
  const status = String(payload.data?.status || payload.status || "").toUpperCase()

  if (!paymentId) {
    return c.json({ success: false, error: "paymentId missing" }, 400)
  }

  if (type === "Transaction.Cancelled" || status === "CANCELLED") {
    await coursesRepo.handlePaymentWebhook(paymentId, "CANCELLED", "PortOne 웹훅 결제 취소")
  } else if (type === "Transaction.Failed" || status === "FAILED") {
    await coursesRepo.handlePaymentWebhook(paymentId, "FAILED", "PortOne 웹훅 결제 실패")
  }

  return c.json({ success: true })
})

// 강사·관리자용 수강생 명단 조회 (연락처는 해당 클래스 강사에게만 수업 종료 전까지 노출) (P0.4)
classesRoute.get("/courses/:id/enrollments", async (c) => {
  const member = getOptionalMember(c)
  const admin = isClassesAdmin(c)
  try {
    const enrollments = await coursesRepo.listEnrollmentsByCourse(
      c.req.param("id"),
      member?.id || null,
      admin
    )
    return c.json({ success: true, enrollments })
  } catch (e) {
    return fail(c, e)
  }
})

// 내 수강 내역 및 알림 (본인만, 로그인 필수) (P0.2)
classesRoute.get("/enrollments/mine", requireMember, async (c) => {
  const memberId = c.get("member").id
  const [enrollments, notifications] = await Promise.all([
    coursesRepo.listEnrollmentsByMember(memberId),
    coursesRepo.listNotificationsByMember(memberId),
  ])
  return c.json({ success: true, enrollments, notifications })
})

// 수강 취소 및 환불 (환불 규정 적용) (P2.3)
classesRoute.post("/enrollments/:id/cancel", requireMember, async (c) => {
  try {
    const out = await coursesRepo.cancelEnrollment(c.req.param("id"), c.get("member").id)
    return c.json({ success: true, ...out })
  } catch (e) {
    return fail(c, e)
  }
})

// ================================================================ 관리자 (/api/classes/admin/...)
const admin = new Hono()
admin.use("*", requireClassesAdmin)

admin.get("/courses", async (c) => {
  const courses = await coursesRepo.listAllAdmin()
  return c.json({ success: true, courses })
})

admin.post("/courses/:id/status", async (c) => {
  const body = await readJson(c)
  const status = body?.status as CourseStatus | undefined
  if (!status || !["pending", "open", "closed", "completed", "rejected", "canceled"].includes(status)) {
    return c.json({ success: false, error: "올바른 상태값이 아닙니다." }, 400)
  }
  const reason = typeof body?.reason === "string" ? body.reason.trim() : undefined
  const course = await coursesRepo.setStatusAdmin(c.req.param("id"), status, reason)
  return course ? c.json({ success: true, course }) : c.json(notFound, 404)
})

admin.post("/courses/:id/settlement", async (c) => {
  const body = await readJson(c)
  const settlementStatus = body?.settlementStatus as SettlementStatus | undefined
  if (!settlementStatus || !["accumulating", "confirmed", "paid"].includes(settlementStatus)) {
    return c.json({ success: false, error: "올바른 정산 상태값이 아닙니다." }, 400)
  }
  const course = await coursesRepo.setSettlementStatusAdmin(c.req.param("id"), settlementStatus)
  return course ? c.json({ success: true, course }) : c.json(notFound, 404)
})

admin.post("/lifecycle/run", async (c) => {
  await checkAndProcessLifecycle()
  return c.json({ success: true })
})

classesRoute.route("/admin", admin)
