import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "crypto"
import { mkdirSync } from "fs"
import { createRequire } from "module"
import { dirname, join } from "path"
import { pool } from "../../shared/db/pool"
import { hashPassword, verifyPassword } from "../users/password"
import { usersRepository } from "../users/repository"
import {
  DEFAULT_CLASS_IMAGE,
  GANGDONG_SPACES,
  calculateFeeBreakdown,
  computeDefaultRecruitmentDeadline,
  computeSettlementSchedule,
  getActiveSpaces,
  type BusinessType,
  type ClassNotification,
  type Course,
  type CourseSession,
  type CourseStatus,
  type Enrollment,
  type PayMethodType,
  type SettlementStatus,
} from "./types"
import { hasTimeOverlapWithBuffer, type CourseCreateInput, type EnrollInput } from "./validation"

export class ClassError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 503, message: string) {
    super(message)
  }
}

// ============================================================================
// 1. 계좌번호·예금주·연락처 AES-256-GCM 암호화 및 마스킹 (P0.4)
// ============================================================================
const FALLBACK_KEY = createHash("sha256")
  .update(process.env.CLASSES_DATA_KEY || process.env.MEMBER_SESSION_SECRET || "duckji-classes-local-dev-key-v1")
  .digest()

function getCipherKey(): Buffer {
  const hex = process.env.CLASSES_DATA_KEY || ""
  if (/^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, "hex")
  return FALLBACK_KEY
}

export function encryptSecret(plain: string): string {
  if (!plain) return ""
  const key = getCipherKey()
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`
}

export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return ""
  const parts = stored.split(".")
  if (parts.length !== 4 || parts[0] !== "v1") return ""
  try {
    const key = getCipherKey()
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parts[1], "base64url"))
    decipher.setAuthTag(Buffer.from(parts[2], "base64url"))
    return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8")
  } catch {
    return ""
  }
}

export function extractAccountLast4(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, "")
  return digits.slice(-4).padStart(4, "*")
}

export function formatMaskedAccount(last4: string): string {
  const clean = (last4 || "").replace(/\D/g, "").slice(-4)
  return clean ? `****${clean}` : "****"
}

export function maskHolderName(holder: string): string {
  const clean = (holder || "").trim()
  if (!clean) return "***"
  if (clean.length <= 2) return `${clean[0]}*`
  return `${clean[0]}${"*".repeat(clean.length - 2)}${clean[clean.length - 1]}`
}

export function maskPhoneNumber(phone: string): string {
  const clean = (phone || "").replace(/\D/g, "")
  if (clean.length < 7) return "010-****-****"
  return `${clean.slice(0, 3)}-****-${clean.slice(-4)}`
}

// ============================================================================
// 2. PortOne V2 결제 조회 및 환불(취소) 연동 (P0.3, P2.2)
// ============================================================================
export interface PortOneLookupResult {
  status: string
  totalAmount: number
  currency: string
  storeId?: string
  txId?: string
  methodType?: string
}

export function isPortOneConfigured(): boolean {
  return Boolean(
    process.env.PORTONE_STORE_ID?.trim() &&
      process.env.PORTONE_CHANNEL_KEY?.trim() &&
      process.env.PORTONE_API_SECRET?.trim()
  )
}

export async function lookupPortOnePayment(paymentId: string): Promise<PortOneLookupResult> {
  const secret = process.env.PORTONE_API_SECRET?.trim()
  if (!secret) {
    throw new ClassError(503, "결제 준비 중입니다. (PORTONE_API_SECRET 미설정)")
  }
  const res = await fetch(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `PortOne ${secret}` },
  })
  if (!res.ok) {
    throw new ClassError(400, "PortOne 결제 내역을 확인할 수 없습니다.")
  }
  const data = (await res.json()) as Record<string, any>
  return {
    status: String(data.status || ""),
    totalAmount: Number(data.amount?.total ?? -1),
    currency: String(data.currency || ""),
    storeId: typeof data.storeId === "string" ? data.storeId : undefined,
    txId: typeof data.transactionId === "string" ? data.transactionId : undefined,
    methodType: typeof data.method?.type === "string" ? data.method.type : undefined,
  }
}

export async function cancelPortOnePayment(paymentId: string, reason: string, amount?: number): Promise<boolean> {
  const secret = process.env.PORTONE_API_SECRET?.trim()
  if (!secret || !paymentId) return false
  try {
    const body: Record<string, unknown> = { reason }
    if (amount !== undefined && amount > 0) body.amount = amount
    const res = await fetch(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}/cancel`, {
      method: "POST",
      headers: {
        Authorization: `PortOne ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })
    return res.ok
  } catch {
    return false
  }
}

// ============================================================================
// 3. 데이터베이스 어댑터 (PostgreSQL DATABASE_URL + 로컬 내장 SQLite 영구 저장소)
// ============================================================================
type SqliteDb = {
  exec(sql: string): void
  prepare(sql: string): {
    all(...params: unknown[]): Record<string, any>[]
    get(...params: unknown[]): Record<string, any> | undefined
    run(...params: unknown[]): { changes: number }
  }
}

let sqliteInstance: SqliteDb | null = null
let pgReady: boolean | null = null

function getSqlite(): SqliteDb {
  if (sqliteInstance) return sqliteInstance
  const req = createRequire(import.meta.url)
  const { DatabaseSync } = req("node:sqlite") as { DatabaseSync: new (path: string) => SqliteDb }
  const dbUrl = process.env.DATABASE_URL?.trim() || ""
  const filePath = dbUrl.startsWith("sqlite://")
    ? join(process.cwd(), dbUrl.slice("sqlite://".length))
    : join(process.cwd(), ".data", "classes.sqlite")
  mkdirSync(dirname(filePath), { recursive: true })
  const db = new DatabaseSync(filePath)
  db.exec("PRAGMA journal_mode = WAL;")
  db.exec("PRAGMA foreign_keys = ON;")
  sqliteInstance = db
  return db
}

async function isPostgresAvailable(): Promise<boolean> {
  if (!pool) return false
  if (pgReady !== null) return pgReady
  try {
    await pool.query("SELECT 1")
    pgReady = true
    return true
  } catch {
    pgReady = false
    return false
  }
}

const SCHEMA_SQL_COMMON = `
  CREATE TABLE IF NOT EXISTS classes_instructors (
    member_id TEXT PRIMARY KEY,
    instructor_name TEXT NOT NULL,
    instructor_bio TEXT NOT NULL DEFAULT '',
    instructor_phone_enc TEXT NOT NULL DEFAULT '',
    business_type TEXT NOT NULL DEFAULT 'individual',
    business_number TEXT,
    bank_name TEXT NOT NULL,
    account_number_enc TEXT NOT NULL,
    account_last4 TEXT NOT NULL,
    account_holder_enc TEXT NOT NULL,
    account_password_hash TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_spaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    floor TEXT NOT NULL,
    address TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    area TEXT NOT NULL,
    hourly_guide TEXT NOT NULL,
    amenities_json TEXT NOT NULL,
    recommended_for TEXT NOT NULL,
    image_url TEXT NOT NULL,
    badge TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_courses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    category TEXT NOT NULL,
    space_id TEXT NOT NULL,
    space_name TEXT NOT NULL,
    space_address TEXT NOT NULL,
    class_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    class_time TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 120,
    price INTEGER NOT NULL,
    min_students INTEGER NOT NULL DEFAULT 1,
    max_students INTEGER NOT NULL,
    current_students INTEGER NOT NULL DEFAULT 0,
    recruitment_deadline TEXT NOT NULL,
    instructor_id TEXT NOT NULL,
    instructor_name TEXT NOT NULL,
    instructor_bio TEXT NOT NULL DEFAULT '',
    instructor_phone_enc TEXT NOT NULL DEFAULT '',
    business_type TEXT NOT NULL DEFAULT 'individual',
    business_number TEXT,
    curriculum_json TEXT NOT NULL DEFAULT '[]',
    description TEXT NOT NULL,
    materials_included TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    bank_name TEXT NOT NULL,
    account_number_enc TEXT NOT NULL,
    account_last4 TEXT NOT NULL,
    account_holder_enc TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    rejection_reason TEXT,
    gross_sales INTEGER NOT NULL DEFAULT 0,
    platform_fee INTEGER NOT NULL DEFAULT 0,
    withholding_tax INTEGER NOT NULL DEFAULT 0,
    net_payout INTEGER NOT NULL DEFAULT 0,
    settlement_status TEXT NOT NULL DEFAULT 'accumulating',
    confirmed_at TEXT,
    scheduled_payout_date TEXT NOT NULL,
    settled_at TEXT,
    is_seed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_course_sessions (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    space_id TEXT NOT NULL,
    session_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    min_students INTEGER NOT NULL,
    max_students INTEGER NOT NULL,
    current_students INTEGER NOT NULL DEFAULT 0,
    recruitment_deadline TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    cancel_reason TEXT,
    settlement_status TEXT NOT NULL DEFAULT 'accumulating',
    confirmed_at TEXT,
    scheduled_payout_date TEXT NOT NULL,
    paid_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_enrollments (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    course_title TEXT NOT NULL,
    space_name TEXT NOT NULL,
    class_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    class_time TEXT NOT NULL,
    member_id TEXT NOT NULL,
    student_name TEXT NOT NULL,
    student_phone_enc TEXT NOT NULL,
    student_email TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL,
    total_amount INTEGER NOT NULL,
    fee_amount INTEGER NOT NULL,
    withholding_amount INTEGER NOT NULL DEFAULT 0,
    instructor_net_amount INTEGER NOT NULL,
    pay_method TEXT NOT NULL DEFAULT 'CARD',
    payment_id TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'paid',
    refund_amount INTEGER,
    refund_reason TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_settlements (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    instructor_id TEXT NOT NULL,
    gross_sales INTEGER NOT NULL DEFAULT 0,
    platform_fee INTEGER NOT NULL DEFAULT 0,
    withholding_tax INTEGER NOT NULL DEFAULT 0,
    space_fee INTEGER NOT NULL DEFAULT 0,
    net_payout INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'accumulating',
    confirmed_at TEXT NOT NULL,
    scheduled_payout_date TEXT NOT NULL,
    paid_at TEXT,
    paid_by_admin TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_notifications (
    id TEXT PRIMARY KEY,
    recipient_member_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    session_id TEXT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classes_payment_intents (
    payment_id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    expected_amount INTEGER NOT NULL,
    pay_method TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ready',
    created_at TEXT NOT NULL
  );
`

let tablesInitialized = false

async function queryRows(sql: string, params: unknown[] = []): Promise<Record<string, any>[]> {
  if (await isPostgresAvailable()) {
    let idx = 0
    const pgSql = sql.replace(/\?/g, () => `$${++idx}`)
    const { rows } = await pool!.query(pgSql, params)
    return rows
  }
  const db = getSqlite()
  const trimmed = sql.trim().toUpperCase()
  if (trimmed.startsWith("SELECT")) {
    return db.prepare(sql).all(...params)
  }
  db.prepare(sql).run(...params)
  return []
}

async function ensureTables() {
  if (tablesInitialized) return
  if (await isPostgresAvailable()) {
    for (const stmt of SCHEMA_SQL_COMMON.split(";").map((s) => s.trim()).filter(Boolean)) {
      await pool!.query(stmt)
    }
  } else {
    getSqlite().exec(SCHEMA_SQL_COMMON)
  }

  // 공간 데이터 동기화 (P1.1: 651호만 is_active = 1, 나머지는 is_active = 0)
  const now = new Date().toISOString()
  for (const sp of GANGDONG_SPACES) {
    const existing = await queryRows("SELECT id FROM classes_spaces WHERE id = ?", [sp.id])
    if (existing.length === 0) {
      await queryRows(
        `INSERT INTO classes_spaces (
          id, name, floor, address, capacity, area, hourly_guide,
          amenities_json, recommended_for, image_url, badge, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sp.id,
          sp.name,
          sp.floor,
          sp.address,
          sp.capacity,
          sp.area,
          sp.hourlyGuide,
          JSON.stringify(sp.amenities),
          sp.recommendedFor,
          sp.imageUrl,
          sp.badge,
          sp.isActive ? 1 : 0,
          now,
          now,
        ]
      )
    } else {
      await queryRows(
        `UPDATE classes_spaces
         SET name = ?, floor = ?, address = ?, capacity = ?, area = ?, hourly_guide = ?,
             amenities_json = ?, recommended_for = ?, image_url = ?, badge = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
        [
          sp.name,
          sp.floor,
          sp.address,
          sp.capacity,
          sp.area,
          sp.hourlyGuide,
          JSON.stringify(sp.amenities),
          sp.recommendedFor,
          sp.imageUrl,
          sp.badge,
          sp.isActive ? 1 : 0,
          now,
          sp.id,
        ]
      )
    }
  }

  tablesInitialized = true
}

function rowToSession(r: Record<string, any>): CourseSession {
  return {
    id: String(r.id),
    courseId: String(r.course_id),
    spaceId: String(r.space_id),
    sessionDate: String(r.session_date),
    startTime: String(r.start_time),
    endTime: String(r.end_time),
    durationMinutes: Number(r.duration_minutes),
    minStudents: Number(r.min_students),
    maxStudents: Number(r.max_students),
    currentStudents: Number(r.current_students),
    recruitmentDeadline: String(r.recruitment_deadline),
    status: r.status as CourseSession["status"],
    cancelReason: r.cancel_reason ? String(r.cancel_reason) : undefined,
    settlementStatus: r.settlement_status as SettlementStatus,
    confirmedAt: r.confirmed_at ? String(r.confirmed_at) : undefined,
    scheduledPayoutDate: String(r.scheduled_payout_date),
    paidAt: r.paid_at ? String(r.paid_at) : undefined,
  }
}

function rowToCourse(r: Record<string, any>, sessions?: CourseSession[]): Course {
  let curriculum: string[] = []
  try {
    curriculum = typeof r.curriculum_json === "string" ? JSON.parse(r.curriculum_json) : []
  } catch {
    curriculum = []
  }
  const last4 = String(r.account_last4 || "")
  const decryptedHolder = decryptSecret(r.account_holder_enc)
  const schedule = computeSettlementSchedule(String(r.class_date), String(r.end_time || "16:00"))
  let settlementStatus = (r.settlement_status || "accumulating") as SettlementStatus
  if (settlementStatus === "accumulating" && schedule.isConfirmedTimePassed && Number(r.gross_sales) > 0) {
    settlementStatus = "confirmed"
  }

  return {
    id: String(r.id),
    title: String(r.title),
    subtitle: String(r.subtitle),
    category: r.category,
    spaceId: String(r.space_id),
    spaceName: String(r.space_name),
    spaceAddress: String(r.space_address),
    classDate: String(r.class_date),
    startTime: String(r.start_time || "14:00"),
    endTime: String(r.end_time || "16:00"),
    classTime: String(r.class_time),
    durationMinutes: Number(r.duration_minutes),
    price: Number(r.price),
    minStudents: Number(r.min_students || 1),
    maxStudents: Number(r.max_students),
    currentStudents: Number(r.current_students),
    recruitmentDeadline: String(r.recruitment_deadline || computeDefaultRecruitmentDeadline(String(r.class_date), String(r.start_time))),
    instructorId: String(r.instructor_id),
    instructorName: String(r.instructor_name),
    instructorBio: String(r.instructor_bio || ""),
    businessType: (r.business_type === "business" ? "business" : "individual") as BusinessType,
    curriculum,
    description: String(r.description),
    materialsIncluded: String(r.materials_included || ""),
    thumbnailUrl: String(r.thumbnail_url || DEFAULT_CLASS_IMAGE),
    bankName: String(r.bank_name),
    accountLast4: last4,
    accountNumberMasked: formatMaskedAccount(last4),
    accountHolderMasked: maskHolderName(decryptedHolder),
    status: r.status as CourseStatus,
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
    grossSales: Number(r.gross_sales || 0),
    platformFee: Number(r.platform_fee || 0),
    withholdingTax: Number(r.withholding_tax || 0),
    netPayout: Number(r.net_payout || 0),
    settlementStatus,
    confirmedAt: r.confirmed_at ? String(r.confirmed_at) : schedule.confirmedAtIso,
    scheduledPayoutDate: String(r.scheduled_payout_date || schedule.scheduledPayoutDate),
    settledAt: r.settled_at ? String(r.settled_at) : undefined,
    sessions,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }
}

// P0.4: 수강생 연락처는 해당 클래스 강사에게만 보이고, 수업 종료 후에는 가린다.
function rowToEnrollment(
  r: Record<string, any>,
  opts: { isCourseInstructor: boolean; isCourseEnded: boolean; isOwnStudent: boolean }
): Enrollment {
  const plainPhone = decryptSecret(r.student_phone_enc)
  let visiblePhone = maskPhoneNumber(plainPhone)
  if (opts.isCourseInstructor && !opts.isCourseEnded) {
    visiblePhone = plainPhone || visiblePhone
  } else if (opts.isOwnStudent && !opts.isCourseEnded) {
    visiblePhone = plainPhone || visiblePhone
  } else if (opts.isCourseEnded) {
    visiblePhone = `${maskPhoneNumber(plainPhone)} (수업 종료 보호)`
  }

  return {
    id: String(r.id),
    courseId: String(r.course_id),
    sessionId: String(r.session_id || ""),
    courseTitle: String(r.course_title),
    spaceName: String(r.space_name),
    classDate: String(r.class_date),
    startTime: String(r.start_time || "14:00"),
    endTime: String(r.end_time || "16:00"),
    classTime: String(r.class_time),
    memberId: String(r.member_id),
    studentName: String(r.student_name),
    studentPhone: visiblePhone,
    studentEmail: String(r.student_email || ""),
    quantity: Number(r.quantity),
    unitPrice: Number(r.unit_price),
    totalAmount: Number(r.total_amount),
    feeAmount: Number(r.fee_amount),
    withholdingAmount: Number(r.withholding_amount || 0),
    instructorNetAmount: Number(r.instructor_net_amount),
    payMethod: (r.pay_method === "TRANSFER" ? "TRANSFER" : "CARD") as PayMethodType,
    paymentId: String(r.payment_id || ""),
    status: r.status,
    refundAmount: r.refund_amount !== null && r.refund_amount !== undefined ? Number(r.refund_amount) : undefined,
    refundReason: r.refund_reason ? String(r.refund_reason) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: String(r.created_at),
  }
}

async function addNotification(input: {
  recipientMemberId: string
  courseId: string
  sessionId?: string
  type: ClassNotification["type"]
  title: string
  message: string
}) {
  const now = new Date().toISOString()
  await queryRows(
    `INSERT INTO classes_notifications (id, recipient_member_id, course_id, session_id, type, title, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `ntf-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`,
      input.recipientMemberId,
      input.courseId,
      input.sessionId || null,
      input.type,
      input.title,
      input.message,
      now,
    ]
  )
}

// ============================================================================
// 4. 최소 인원 미달 자동 폐강 & PortOne 전액 환불 + 정산 확정 전환 (P2.2, P2.4)
// ============================================================================
export async function checkAndProcessLifecycle() {
  await ensureTables()
  const nowIso = new Date().toISOString()
  const nowMs = Date.now()

  // 1) 모집 마감 시각이 지났는데 current_students < min_students 인 'open' 클래스 자동 폐강
  const openRows = await queryRows(`SELECT * FROM classes_courses WHERE status IN ('open', 'closed')`)
  for (const r of openRows) {
    const deadlineMs = Date.parse(String(r.recruitment_deadline || ""))
    const current = Number(r.current_students || 0)
    const minReq = Number(r.min_students || 1)
    if (Number.isFinite(deadlineMs) && nowMs >= deadlineMs && current < minReq) {
      const courseId = String(r.id)
      const reason = `모집 마감(${new Date(deadlineMs).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}) 기준 최소 인원(${minReq}명) 미달로 자동 폐강되었습니다.`
      await queryRows(
        `UPDATE classes_courses
         SET status = 'canceled', rejection_reason = ?, current_students = 0,
             gross_sales = 0, platform_fee = 0, withholding_tax = 0, net_payout = 0, updated_at = ?
         WHERE id = ?`,
        [reason, nowIso, courseId]
      )
      await queryRows(
        `UPDATE classes_course_sessions
         SET status = 'canceled', cancel_reason = ?, current_students = 0, updated_at = ?
         WHERE course_id = ?`,
        [reason, nowIso, courseId]
      )

      // 결제 완료된 수강생 전액 PortOne 결제 취소 및 알림 발송
      const paidEnrs = await queryRows(
        `SELECT * FROM classes_enrollments WHERE course_id = ? AND status = 'paid'`,
        [courseId]
      )
      for (const enr of paidEnrs) {
        const paymentId = String(enr.payment_id || "")
        if (paymentId) {
          await cancelPortOnePayment(paymentId, "최소 인원 미달 자동 폐강 전액 환불", Number(enr.total_amount))
        }
        await queryRows(
          `UPDATE classes_enrollments
           SET status = 'canceled', refund_amount = total_amount, refund_reason = '최소 인원 미달 자동 폐강 (100% 환불)', updated_at = ?
           WHERE id = ?`,
          [nowIso, String(enr.id)]
        )
        await addNotification({
          recipientMemberId: String(enr.member_id),
          courseId,
          type: "enrollment_refunded",
          title: `[자동 폐강 · 전액 환불] ${String(r.title)}`,
          message: `최소 개설 인원(${minReq}명) 미달로 수업이 폐강되어 결제 금액 ${Number(enr.total_amount).toLocaleString()}원이 전액 환불 처리되었습니다.`,
        })
      }

      // 강사에게도 자동 폐강 알림 발송
      await addNotification({
        recipientMemberId: String(r.instructor_id),
        courseId,
        type: "course_auto_canceled",
        title: `[모집 마감 인원 미달 폐강] ${String(r.title)}`,
        message: reason,
      })
    }

    // 2) 수업 종료 시각이 지났으면 status = 'completed' 전환, 종료 3일 후면 settlement_status = 'confirmed' 전환
    const schedule = computeSettlementSchedule(String(r.class_date), String(r.end_time || "16:00"))
    if (schedule.isClassEnded && r.status === "open") {
      await queryRows(`UPDATE classes_courses SET status = 'completed', updated_at = ? WHERE id = ?`, [nowIso, String(r.id)])
      await queryRows(`UPDATE classes_course_sessions SET status = 'completed', updated_at = ? WHERE course_id = ?`, [nowIso, String(r.id)])
    }
    if (schedule.isConfirmedTimePassed && r.settlement_status === "accumulating" && Number(r.gross_sales) > 0) {
      await queryRows(
        `UPDATE classes_courses SET settlement_status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?`,
        [schedule.confirmedAtIso, nowIso, String(r.id)]
      )
      await queryRows(
        `UPDATE classes_course_sessions SET settlement_status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE course_id = ?`,
        [schedule.confirmedAtIso, nowIso, String(r.id)]
      )
      await queryRows(
        `UPDATE classes_settlements SET status = 'confirmed', updated_at = ? WHERE course_id = ? AND status = 'accumulating'`,
        [nowIso, String(r.id)]
      )
    }
  }
}

// ============================================================================
// 5. Repository 메서드
// ============================================================================
export const coursesRepo = {
  async listSpaces(includeInactive = false) {
    await ensureTables()
    const rows = await queryRows(
      includeInactive
        ? `SELECT * FROM classes_spaces ORDER BY is_active DESC, id ASC`
        : `SELECT * FROM classes_spaces WHERE is_active = 1 ORDER BY id ASC`
    )
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      floor: String(r.floor),
      address: String(r.address),
      capacity: Number(r.capacity),
      area: String(r.area),
      hourlyGuide: String(r.hourly_guide),
      amenities: (() => {
        try {
          return JSON.parse(String(r.amenities_json || "[]"))
        } catch {
          return []
        }
      })(),
      recommendedFor: String(r.recommended_for || ""),
      imageUrl: String(r.image_url || "/images/classes/default-studio.svg"),
      badge: String(r.badge || ""),
      isActive: Boolean(r.is_active),
    }))
  },

  async listPublic(filters?: { category?: string; spaceId?: string; q?: string }) {
    await checkAndProcessLifecycle()
    const enableSeed = process.env.CLASSES_ENABLE_DEV_SEED === "true"
    const conds: string[] = ["status IN ('open', 'closed', 'completed')"]
    const params: unknown[] = []

    if (!enableSeed) {
      conds.push("is_seed = 0")
    }
    if (filters?.category && filters.category !== "all") {
      conds.push("category = ?")
      params.push(filters.category)
    }
    if (filters?.spaceId && filters.spaceId !== "all") {
      conds.push("space_id = ?")
      params.push(filters.spaceId)
    }
    if (filters?.q?.trim()) {
      const like = `%${filters.q.trim().toLowerCase()}%`
      conds.push("(LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR LOWER(instructor_name) LIKE ?)")
      params.push(like, like, like)
    }

    const rows = await queryRows(
      `SELECT * FROM classes_courses WHERE ${conds.join(" AND ")} ORDER BY class_date ASC, start_time ASC, created_at DESC`,
      params
    )
    return rows.map((r) => rowToCourse(r))
  },

  async listByInstructor(instructorId: string) {
    await checkAndProcessLifecycle()
    const rows = await queryRows(
      `SELECT * FROM classes_courses WHERE instructor_id = ? ORDER BY created_at DESC`,
      [instructorId]
    )
    const results: Course[] = []
    for (const r of rows) {
      const sRows = await queryRows(`SELECT * FROM classes_course_sessions WHERE course_id = ? ORDER BY session_date ASC`, [String(r.id)])
      results.push(rowToCourse(r, sRows.map(rowToSession)))
    }
    return results
  },

  async listAllAdmin() {
    await checkAndProcessLifecycle()
    const rows = await queryRows(`SELECT * FROM classes_courses ORDER BY created_at DESC`)
    const results: Course[] = []
    for (const r of rows) {
      const sRows = await queryRows(`SELECT * FROM classes_course_sessions WHERE course_id = ? ORDER BY session_date ASC`, [String(r.id)])
      results.push(rowToCourse(r, sRows.map(rowToSession)))
    }
    return results
  },

  async get(id: string) {
    await checkAndProcessLifecycle()
    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [id])
    if (!rows[0]) return null
    const sRows = await queryRows(`SELECT * FROM classes_course_sessions WHERE course_id = ? ORDER BY session_date ASC`, [id])
    return rowToCourse(rows[0], sRows.map(rowToSession))
  },

  async create(input: CourseCreateInput, memberId: string) {
    await checkAndProcessLifecycle()
    const activeSpaces = getActiveSpaces()
    const space = activeSpaces.find((s) => s.id === input.spaceId)
    if (!space) {
      throw new ClassError(400, "현재 운영 중인 대여 공간(651호 크리에이티브 스튜디오)만 선택할 수 있습니다.")
    }

    // P2.1: 같은 공간·같은 날짜에 앞뒤 정리 30분 포함 시간대 중복 개설 차단
    const sameDayRows = await queryRows(
      `SELECT id, title, start_time, end_time, status
       FROM classes_courses
       WHERE space_id = ? AND class_date = ? AND status NOT IN ('rejected', 'canceled')`,
      [space.id, input.classDate]
    )
    for (const ex of sameDayRows) {
      if (hasTimeOverlapWithBuffer(input.startTime, input.endTime, String(ex.start_time), String(ex.end_time))) {
        throw new ClassError(
          409,
          `해당 공간(${space.name})의 ${input.classDate} ${ex.start_time}~${ex.end_time} 수업과 시간이 겹칩니다. (앞뒤 정리 시간 30분 포함 중복 불가)`
        )
      }
    }

    const now = new Date().toISOString()
    const courseId = `cls-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`
    const sessionId = `ses-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`
    const settlementId = `stl-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`

    const deadlineIso = input.recruitmentDeadline || computeDefaultRecruitmentDeadline(input.classDate, input.startTime)
    const schedule = computeSettlementSchedule(input.classDate, input.endTime)

    const phoneEnc = encryptSecret(input.instructorPhone)
    const accountEnc = encryptSecret(input.accountNumber)
    const holderEnc = encryptSecret(input.accountHolder)
    const last4 = extractAccountLast4(input.accountNumber)
    const passwordHash = input.accountPassword ? await hashPassword(input.accountPassword) : null

    // 1. 강사(classes_instructors) 저장·갱신
    const existingInst = await queryRows(`SELECT member_id, account_password_hash FROM classes_instructors WHERE member_id = ?`, [memberId])
    if (existingInst.length === 0) {
      await queryRows(
        `INSERT INTO classes_instructors (
          member_id, instructor_name, instructor_bio, instructor_phone_enc,
          business_type, business_number, bank_name, account_number_enc,
          account_last4, account_holder_enc, account_password_hash, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          memberId,
          input.instructorName,
          input.instructorBio,
          phoneEnc,
          input.businessType,
          input.businessNumber || null,
          input.bankName,
          accountEnc,
          last4,
          holderEnc,
          passwordHash,
          now,
          now,
        ]
      )
    } else {
      await queryRows(
        `UPDATE classes_instructors
         SET instructor_name = ?, instructor_bio = ?, instructor_phone_enc = ?,
             business_type = ?, business_number = ?, bank_name = ?, account_number_enc = ?,
             account_last4 = ?, account_holder_enc = ?,
             account_password_hash = COALESCE(?, account_password_hash), updated_at = ?
         WHERE member_id = ?`,
        [
          input.instructorName,
          input.instructorBio,
          phoneEnc,
          input.businessType,
          input.businessNumber || null,
          input.bankName,
          accountEnc,
          last4,
          holderEnc,
          passwordHash,
          now,
          memberId,
        ]
      )
    }

    // 2. 클래스(classes_courses) 저장 — P0.2: 개설 신청은 반드시 status = 'pending'으로 저장
    await queryRows(
      `INSERT INTO classes_courses (
        id, title, subtitle, category, space_id, space_name, space_address,
        class_date, start_time, end_time, class_time, duration_minutes,
        price, min_students, max_students, current_students, recruitment_deadline,
        instructor_id, instructor_name, instructor_bio, instructor_phone_enc,
        business_type, business_number, curriculum_json, description,
        materials_included, thumbnail_url, bank_name, account_number_enc,
        account_last4, account_holder_enc, status,
        gross_sales, platform_fee, withholding_tax, net_payout,
        settlement_status, confirmed_at, scheduled_payout_date, is_seed,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, 0, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, 'pending',
        0, 0, 0, 0,
        'accumulating', ?, ?, 0,
        ?, ?
      )`,
      [
        courseId,
        input.title,
        input.subtitle,
        input.category,
        space.id,
        space.name,
        space.address,
        input.classDate,
        input.startTime,
        input.endTime,
        input.classTime,
        input.durationMinutes,
        input.price,
        input.minStudents,
        input.maxStudents,
        deadlineIso,
        memberId,
        input.instructorName,
        input.instructorBio,
        phoneEnc,
        input.businessType,
        input.businessNumber || null,
        JSON.stringify(input.curriculum),
        input.description,
        input.materialsIncluded,
        input.thumbnailUrl,
        input.bankName,
        accountEnc,
        last4,
        holderEnc,
        schedule.confirmedAtIso,
        schedule.scheduledPayoutDate,
        now,
        now,
      ]
    )

    // 3. 회차(classes_course_sessions) 저장
    await queryRows(
      `INSERT INTO classes_course_sessions (
        id, course_id, space_id, session_date, start_time, end_time, duration_minutes,
        min_students, max_students, current_students, recruitment_deadline,
        status, settlement_status, confirmed_at, scheduled_payout_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'open', 'accumulating', ?, ?, ?, ?)`,
      [
        sessionId,
        courseId,
        space.id,
        input.classDate,
        input.startTime,
        input.endTime,
        input.durationMinutes,
        input.minStudents,
        input.maxStudents,
        deadlineIso,
        schedule.confirmedAtIso,
        schedule.scheduledPayoutDate,
        now,
        now,
      ]
    )

    // 4. 정산(classes_settlements) 원장 초기 행 생성
    await queryRows(
      `INSERT INTO classes_settlements (
        id, course_id, session_id, instructor_id,
        gross_sales, platform_fee, withholding_tax, space_fee, net_payout,
        status, confirmed_at, scheduled_payout_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 0, 0, 0, 0, 0, 'accumulating', ?, ?, ?, ?)`,
      [
        settlementId,
        courseId,
        sessionId,
        memberId,
        schedule.confirmedAtIso,
        schedule.scheduledPayoutDate,
        now,
        now,
      ]
    )

    return (await this.get(courseId))!
  },

  // P0.4: 입금 계좌 변경은 본인만 할 수 있고 비밀번호 재확인을 거친다.
  async updateAccount(
    courseId: string,
    memberId: string,
    bankName: string,
    accountNumber: string,
    accountHolder: string,
    password: string
  ) {
    await ensureTables()
    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [courseId])
    const courseRow = rows[0]
    if (!courseRow) throw new ClassError(404, "클래스를 찾을 수 없습니다.")
    if (String(courseRow.instructor_id) !== memberId) {
      throw new ClassError(403, "개설 강사 본인만 입금 계좌를 변경할 수 있습니다.")
    }
    if (!password || !password.trim()) {
      throw new ClassError(401, "본인 확인을 위해 비밀번호를 입력해 주세요.")
    }

    // 1) 이메일 가입 회원의 로그인 비밀번호 확인 또는 2) 강사 계좌 비밀번호 확인
    const memberHash = await usersRepository.getPasswordHash(memberId)
    const instRows = await queryRows(`SELECT account_password_hash FROM classes_instructors WHERE member_id = ?`, [memberId])
    const instHash = instRows[0]?.account_password_hash ? String(instRows[0].account_password_hash) : null

    let verified = false
    if (memberHash && (await verifyPassword(password, memberHash))) {
      verified = true
    } else if (instHash && (await verifyPassword(password, instHash))) {
      verified = true
    }
    if (!verified) {
      throw new ClassError(401, "비밀번호가 일치하지 않습니다. 로그인 비밀번호(또는 개설 시 설정한 계좌 비밀번호)를 확인해 주세요.")
    }

    const digits = accountNumber.replace(/\D/g, "")
    if (digits.length < 8 || digits.length > 20) {
      throw new ClassError(400, "계좌번호(숫자 8~20자리)를 정확히 입력해 주세요.")
    }
    const now = new Date().toISOString()
    const accountEnc = encryptSecret(digits)
    const holderEnc = encryptSecret(accountHolder.trim())
    const last4 = extractAccountLast4(digits)

    await queryRows(
      `UPDATE classes_courses
       SET bank_name = ?, account_number_enc = ?, account_last4 = ?, account_holder_enc = ?, updated_at = ?
       WHERE id = ? AND instructor_id = ?`,
      [bankName.trim(), accountEnc, last4, holderEnc, now, courseId, memberId]
    )
    await queryRows(
      `UPDATE classes_instructors
       SET bank_name = ?, account_number_enc = ?, account_last4 = ?, account_holder_enc = ?, updated_at = ?
       WHERE member_id = ?`,
      [bankName.trim(), accountEnc, last4, holderEnc, now, memberId]
    )
    return this.get(courseId)
  },

  async setStatusAdmin(id: string, status: CourseStatus, rejectionReason?: string) {
    await ensureTables()
    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [id])
    if (!rows[0]) return null
    const now = new Date().toISOString()
    await queryRows(
      `UPDATE classes_courses SET status = ?, rejection_reason = ?, updated_at = ? WHERE id = ?`,
      [status, rejectionReason || null, now, id]
    )
    if (status === "open" || status === "rejected" || status === "canceled") {
      await addNotification({
        recipientMemberId: String(rows[0].instructor_id),
        courseId: id,
        type: status === "open" ? "course_approved" : status === "rejected" ? "course_rejected" : "course_auto_canceled",
        title:
          status === "open"
            ? `[개설 승인 완료] ${String(rows[0].title)}`
            : status === "rejected"
            ? `[개설 반려 안내] ${String(rows[0].title)}`
            : `[클래스 폐강 안내] ${String(rows[0].title)}`,
        message:
          status === "open"
            ? "관리자 승인이 완료되어 클래스 목록에 공개되었습니다."
            : rejectionReason || "클래스 상태가 변경되었습니다.",
      })
    }
    return this.get(id)
  },

  async setSettlementStatusAdmin(id: string, settlementStatus: SettlementStatus, adminId = "admin") {
    await ensureTables()
    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [id])
    if (!rows[0]) return null
    const now = new Date().toISOString()
    const settledAt = settlementStatus === "paid" ? now : null
    await queryRows(
      `UPDATE classes_courses SET settlement_status = ?, settled_at = ?, updated_at = ? WHERE id = ?`,
      [settlementStatus, settledAt, now, id]
    )
    await queryRows(
      `UPDATE classes_course_sessions SET settlement_status = ?, paid_at = ?, updated_at = ? WHERE course_id = ?`,
      [settlementStatus, settledAt, now, id]
    )
    await queryRows(
      `UPDATE classes_settlements SET status = ?, paid_at = ?, paid_by_admin = ?, updated_at = ? WHERE course_id = ?`,
      [settlementStatus, settledAt, settlementStatus === "paid" ? adminId : null, now, id]
    )
    if (settlementStatus === "paid") {
      await addNotification({
        recipientMemberId: String(rows[0].instructor_id),
        courseId: id,
        type: "settlement_paid",
        title: `[정산 지급 완료] ${String(rows[0].title)}`,
        message: `수수료 12%를 제외한 정산 금액(${Number(rows[0].net_payout).toLocaleString()}원)이 지급 완료 기록되었습니다.`,
      })
    }
    return this.get(id)
  },

  // 결제창 호출 전 서버에서 잔여석·모집마감·결제금액 검증 및 paymentId 발급 (P0.3)
  async preparePaymentIntent(courseId: string, memberId: string, quantity: number, payMethod: PayMethodType) {
    await checkAndProcessLifecycle()
    if (!isPortOneConfigured()) {
      throw new ClassError(503, "결제 준비 중입니다. PortOne 결제 키가 설정된 후 결제할 수 있습니다.")
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 16) {
      throw new ClassError(400, "신청 인원은 1명 이상이어야 합니다.")
    }
    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [courseId])
    const r = rows[0]
    if (!r) throw new ClassError(404, "클래스를 찾을 수 없습니다.")
    if (r.status !== "open") {
      throw new ClassError(409, "현재 모집 중인 클래스가 아닙니다.")
    }
    const deadlineMs = Date.parse(String(r.recruitment_deadline || ""))
    if (Number.isFinite(deadlineMs) && Date.now() >= deadlineMs) {
      throw new ClassError(409, "모집 마감 시간이 지나 신청할 수 없습니다.")
    }
    const seatsLeft = Number(r.max_students) - Number(r.current_students)
    if (quantity > seatsLeft) {
      throw new ClassError(409, `잔여 좌석(${seatsLeft}석)이 부족합니다.`)
    }

    const sRows = await queryRows(`SELECT id FROM classes_course_sessions WHERE course_id = ? LIMIT 1`, [courseId])
    const sessionId = sRows[0] ? String(sRows[0].id) : `ses-${courseId}`
    const expectedAmount = Number(r.price) * quantity
    const paymentId = `cls-pay-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()

    await queryRows(
      `INSERT INTO classes_payment_intents (payment_id, course_id, session_id, member_id, quantity, expected_amount, pay_method, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ready', ?)`,
      [paymentId, courseId, sessionId, memberId, quantity, expectedAmount, payMethod, now]
    )

    return {
      paymentId,
      courseId,
      orderName: `[모강] ${String(r.title)} (${quantity}명)`,
      totalAmount: expectedAmount,
      payMethod,
      storeId: process.env.PORTONE_STORE_ID!,
      channelKey: process.env.PORTONE_CHANNEL_KEY!,
    }
  },

  // P0.3: 프론트는 paymentId만 보내고, 백엔드가 PortOne API로 상태(PAID)와 금액(수강료 * 인원)을 직접 대조한 뒤에만 'paid' 처리
  async enrollWithPortOne(courseId: string, input: EnrollInput, memberId: string) {
    await checkAndProcessLifecycle()
    if (!isPortOneConfigured()) {
      throw new ClassError(503, "결제 준비 중입니다.")
    }

    // 중복 paymentId 확인
    const dup = await queryRows(`SELECT id FROM classes_enrollments WHERE payment_id = ?`, [input.paymentId])
    if (dup.length > 0) {
      throw new ClassError(409, "이미 처리된 결제 건입니다.")
    }

    const rows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [courseId])
    const r = rows[0]
    if (!r) throw new ClassError(404, "클래스를 찾을 수 없습니다.")
    if (r.status !== "open") {
      throw new ClassError(409, "현재 수강 신청이 마감된 클래스입니다.")
    }

    const seatsLeft = Number(r.max_students) - Number(r.current_students)
    if (input.quantity > seatsLeft) {
      await cancelPortOnePayment(input.paymentId, "정원 초과로 인한 자동 결제 취소")
      throw new ClassError(409, `잔여 좌석(${seatsLeft}석)이 부족하여 결제가 취소되었습니다.`)
    }

    // 서버가 직접 계산한 결제 금액 (수강료 × 인원)
    const serverExpectedAmount = Number(r.price) * input.quantity

    // PortOne V2 API로 실제 결제 건 조회
    const portone = await lookupPortOnePayment(input.paymentId)
    const configuredStoreId = process.env.PORTONE_STORE_ID?.trim()
    if (configuredStoreId && portone.storeId && portone.storeId !== configuredStoreId) {
      throw new ClassError(400, "상점 정보가 일치하지 않는 결제 건입니다.")
    }
    if (portone.status !== "PAID") {
      throw new ClassError(400, `결제가 완료되지 않은 상태입니다. (상태: ${portone.status || "미결제"})`)
    }
    if (portone.totalAmount !== serverExpectedAmount) {
      await cancelPortOnePayment(input.paymentId, "결제 금액 불일치(변조 의심) 자동 취소")
      throw new ClassError(
        400,
        `결제 금액(${portone.totalAmount.toLocaleString()}원)이 서버 계산 금액(${serverExpectedAmount.toLocaleString()}원)과 일치하지 않아 거절되었습니다.`
      )
    }

    const sRows = await queryRows(`SELECT id FROM classes_course_sessions WHERE course_id = ? LIMIT 1`, [courseId])
    const sessionId = sRows[0] ? String(sRows[0].id) : `ses-${courseId}`
    const enrollmentId = `enr-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`
    const businessType = (r.business_type === "business" ? "business" : "individual") as BusinessType
    const breakdown = calculateFeeBreakdown(serverExpectedAmount, businessType)
    const now = new Date().toISOString()
    const phoneEnc = encryptSecret(input.studentPhone)

    await queryRows(
      `INSERT INTO classes_enrollments (
        id, course_id, session_id, course_title, space_name, class_date, start_time, end_time, class_time,
        member_id, student_name, student_phone_enc, student_email,
        quantity, unit_price, total_amount, fee_amount, withholding_amount, instructor_net_amount,
        pay_method, payment_id, status, notes, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, 'paid', ?, ?, ?
      )`,
      [
        enrollmentId,
        courseId,
        sessionId,
        String(r.title),
        String(r.space_name),
        String(r.class_date),
        String(r.start_time || "14:00"),
        String(r.end_time || "16:00"),
        String(r.class_time),
        memberId,
        input.studentName,
        phoneEnc,
        input.studentEmail,
        input.quantity,
        Number(r.price),
        breakdown.grossAmount,
        breakdown.feeAmount,
        breakdown.withholdingTax,
        breakdown.netAmount,
        input.payMethod,
        input.paymentId,
        input.notes || null,
        now,
        now,
      ]
    )

    const nextStudents = Number(r.current_students) + input.quantity
    const nextStatus: CourseStatus = nextStudents >= Number(r.max_students) ? "closed" : "open"

    await queryRows(
      `UPDATE classes_courses
       SET current_students = current_students + ?,
           gross_sales = gross_sales + ?,
           platform_fee = platform_fee + ?,
           withholding_tax = withholding_tax + ?,
           net_payout = net_payout + ?,
           status = ?,
           updated_at = ?
       WHERE id = ?`,
      [
        input.quantity,
        breakdown.grossAmount,
        breakdown.feeAmount,
        breakdown.withholdingTax,
        breakdown.netAmount,
        nextStatus,
        now,
        courseId,
      ]
    )

    await queryRows(
      `UPDATE classes_course_sessions
       SET current_students = current_students + ?,
           status = ?,
           updated_at = ?
       WHERE id = ?`,
      [input.quantity, nextStatus === "closed" ? "closed" : "open", now, sessionId]
    )

    await queryRows(
      `UPDATE classes_settlements
       SET gross_sales = gross_sales + ?,
           platform_fee = platform_fee + ?,
           withholding_tax = withholding_tax + ?,
           net_payout = net_payout + ?,
           updated_at = ?
       WHERE course_id = ?`,
      [breakdown.grossAmount, breakdown.feeAmount, breakdown.withholdingTax, breakdown.netAmount, now, courseId]
    )

    await queryRows(`UPDATE classes_payment_intents SET status = 'paid' WHERE payment_id = ?`, [input.paymentId])

    const enrRows = await queryRows(`SELECT * FROM classes_enrollments WHERE id = ?`, [enrollmentId])
    return {
      enrollment: rowToEnrollment(enrRows[0], {
        isCourseInstructor: false,
        isCourseEnded: false,
        isOwnStudent: true,
      }),
      breakdown,
    }
  },

  // PortOne 웹훅 결제 취소·실패 반영 (P0.3)
  async handlePaymentWebhook(paymentId: string, status: "CANCELLED" | "FAILED", reason = "PortOne 웹훅 상태 반영") {
    await ensureTables()
    const enrRows = await queryRows(`SELECT * FROM classes_enrollments WHERE payment_id = ?`, [paymentId])
    const enr = enrRows[0]
    if (!enr || enr.status === "canceled" || enr.status === "failed") return false

    const nextStatus = status === "CANCELLED" ? "canceled" : "failed"
    const now = new Date().toISOString()

    await queryRows(
      `UPDATE classes_enrollments
       SET status = ?, refund_amount = total_amount, refund_reason = ?, updated_at = ?
       WHERE id = ?`,
      [nextStatus, reason, now, String(enr.id)]
    )

    await queryRows(
      `UPDATE classes_courses
       SET current_students = MAX(0, current_students - ?),
           gross_sales = MAX(0, gross_sales - ?),
           platform_fee = MAX(0, platform_fee - ?),
           withholding_tax = MAX(0, withholding_tax - ?),
           net_payout = MAX(0, net_payout - ?),
           status = CASE WHEN status = 'closed' THEN 'open' ELSE status END,
           updated_at = ?
       WHERE id = ?`,
      [
        Number(enr.quantity),
        Number(enr.total_amount),
        Number(enr.fee_amount),
        Number(enr.withholding_amount || 0),
        Number(enr.instructor_net_amount),
        now,
        String(enr.course_id),
      ]
    )

    await queryRows(
      `UPDATE classes_course_sessions
       SET current_students = MAX(0, current_students - ?),
           status = CASE WHEN status = 'closed' THEN 'open' ELSE status END,
           updated_at = ?
       WHERE course_id = ?`,
      [Number(enr.quantity), now, String(enr.course_id)]
    )

    return true
  },

  // 수강생 직접 취소 (P2.3 환불 규정 적용: 3일 전 100%, 2일 전~전날 50%, 당일 0%)
  async cancelEnrollment(enrollmentId: string, memberId: string) {
    await ensureTables()
    const enrRows = await queryRows(`SELECT * FROM classes_enrollments WHERE id = ?`, [enrollmentId])
    const enr = enrRows[0]
    if (!enr || String(enr.member_id) !== memberId) {
      throw new ClassError(404, "수강 신청 내역을 찾을 수 없습니다.")
    }
    if (enr.status !== "paid") {
      throw new ClassError(409, "이미 취소되었거나 환불된 내역입니다.")
    }

    // 수업일 기준 남은 일수 계산 (KST 날짜 비교)
    const kstNow = new Date(Date.now() + 9 * 3600_000)
    const todayStr = kstNow.toISOString().slice(0, 10)
    const classDateStr = String(enr.class_date)
    const diffDays = Math.floor((Date.parse(`${classDateStr}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86400_000)

    if (diffDays <= 0) {
      throw new ClassError(409, "수업 당일 및 수업 시작 이후에는 환불 규정에 따라 취소·환불이 불가합니다. (환불 0%)")
    }

    const refundRate = diffDays >= 3 ? 1.0 : 0.5
    const totalAmount = Number(enr.total_amount)
    const refundAmount = Math.round(totalAmount * refundRate)
    const refundReason =
      refundRate === 1.0
        ? "수업 3일 전 취소 (100% 환불)"
        : "수업 2일 전~전날 취소 (50% 환불)"

    if (enr.payment_id) {
      await cancelPortOnePayment(String(enr.payment_id), refundReason, refundAmount)
    }

    const now = new Date().toISOString()
    const reduceGross = Math.round(Number(enr.total_amount) * refundRate)
    const reduceFee = Math.round(Number(enr.fee_amount) * refundRate)
    const reduceWithholding = Math.round(Number(enr.withholding_amount || 0) * refundRate)
    const reduceNet = Math.round(Number(enr.instructor_net_amount) * refundRate)

    await queryRows(
      `UPDATE classes_enrollments
       SET status = 'canceled', refund_amount = ?, refund_reason = ?, updated_at = ?
       WHERE id = ?`,
      [refundAmount, refundReason, now, enrollmentId]
    )

    await queryRows(
      `UPDATE classes_courses
       SET current_students = MAX(0, current_students - ?),
           gross_sales = MAX(0, gross_sales - ?),
           platform_fee = MAX(0, platform_fee - ?),
           withholding_tax = MAX(0, withholding_tax - ?),
           net_payout = MAX(0, net_payout - ?),
           status = CASE WHEN status = 'closed' THEN 'open' ELSE status END,
           updated_at = ?
       WHERE id = ?`,
      [
        Number(enr.quantity),
        reduceGross,
        reduceFee,
        reduceWithholding,
        reduceNet,
        now,
        String(enr.course_id),
      ]
    )

    return { refundAmount, refundRate, refundReason }
  },

  async listEnrollmentsByMember(memberId: string) {
    await checkAndProcessLifecycle()
    const rows = await queryRows(
      `SELECT * FROM classes_enrollments WHERE member_id = ? ORDER BY created_at DESC`,
      [memberId]
    )
    return rows.map((r) => {
      const schedule = computeSettlementSchedule(String(r.class_date), String(r.end_time || "16:00"))
      return rowToEnrollment(r, {
        isCourseInstructor: false,
        isCourseEnded: schedule.isClassEnded,
        isOwnStudent: true,
      })
    })
  },

  // P0.4: 수강생 연락처는 해당 클래스 강사에게만 보이고, 수업 종료 후에는 가린다.
  async listEnrollmentsByCourse(courseId: string, viewerMemberId: string | null, viewerIsAdmin: boolean) {
    await checkAndProcessLifecycle()
    const cRows = await queryRows(`SELECT * FROM classes_courses WHERE id = ?`, [courseId])
    const course = cRows[0]
    if (!course) throw new ClassError(404, "클래스를 찾을 수 없습니다.")

    const isCourseInstructor = Boolean(viewerMemberId && String(course.instructor_id) === viewerMemberId)
    if (!isCourseInstructor && !viewerIsAdmin) {
      throw new ClassError(403, "해당 클래스의 개설 강사 또는 관리자만 수강생 명단을 조회할 수 있습니다.")
    }

    const schedule = computeSettlementSchedule(String(course.class_date), String(course.end_time || "16:00"))
    const isCourseEnded = course.status === "completed" || schedule.isClassEnded

    const rows = await queryRows(
      `SELECT * FROM classes_enrollments WHERE course_id = ? ORDER BY created_at DESC`,
      [courseId]
    )
    return rows.map((r) =>
      rowToEnrollment(r, {
        isCourseInstructor, // 강사 본인에게만 수업 종료 전 연락처 전체 노출 (관리자도 마스킹된 번호만 봄)
        isCourseEnded,
        isOwnStudent: false,
      })
    )
  },

  async listNotificationsByMember(memberId: string): Promise<ClassNotification[]> {
    await ensureTables()
    const rows = await queryRows(
      `SELECT * FROM classes_notifications WHERE recipient_member_id = ? ORDER BY created_at DESC LIMIT 30`,
      [memberId]
    )
    return rows.map((r) => ({
      id: String(r.id),
      recipientMemberId: String(r.recipient_member_id),
      courseId: String(r.course_id),
      sessionId: r.session_id ? String(r.session_id) : undefined,
      type: r.type as ClassNotification["type"],
      title: String(r.title),
      message: String(r.message),
      createdAt: String(r.created_at),
    }))
  },
}
