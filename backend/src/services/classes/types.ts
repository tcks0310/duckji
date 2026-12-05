// 모강(모두의 강의) (/api/classes) 타입 및 정책·설정값 정의
// - 수강료: 1인 최소 5,000원(강사가 직접 설정, 100원 단위), 상한은 설정값(기본 500,000원)
// - 플랫폼 수수료: 12%(부가세 포함, PG 수수료는 플랫폼 부담), 강사 정산: 수수료 12%를 뺀 금액(88%)

export const MIN_CLASS_PRICE = 5000
export const PLATFORM_FEE_RATE = 0.12 // 12%
export const INSTRUCTOR_NET_RATE = 0.88 // 88%
export const CLEANUP_BUFFER_MINUTES = 30 // 앞뒤 정리 시간 30분

export type ClassCategory =
  | "craft"      // 원데이 공예·조향
  | "subculture" // 디지털 드로잉·일러스트
  | "business"   // 비즈니스·AI·세미나
  | "lifestyle"  // 플라워·베이킹·라이프
  | "media"      // 크리에이터·스피치
  | "kids"       // 키즈·패밀리 클래스

export type BusinessType = "individual" | "business"
export type CourseStatus = "pending" | "open" | "closed" | "completed" | "rejected" | "canceled"
export type SettlementStatus = "accumulating" | "confirmed" | "paid"
export type EnrollmentStatus = "pending" | "paid" | "canceled" | "failed"
export type PayMethodType = "CARD" | "TRANSFER"

// 사업 결정 대기 항목 (값을 임의로 확정하지 않고 설정값으로만 관리)
export interface ClassesBusinessConfig {
  minPrice: number
  maxPrice: number
  platformFeeRate: number
  platformFeePercent: number
  instructorNetPercent: number
  minSpaceFeePerSession: number // 회차당 최소 공간 이용료 (기본 0 = 사용 안 함)
  withholdingRate: number       // 개인 강사 원천징수율 (기본 0)
  allowExternalVenue: boolean   // 강사 본인 장소에서 개설 허용 (기본 false)
  cleanupBufferMinutes: number  // 같은 공간 시간대 중복 방지 정리 시간 (기본 30분)
  defaultDeadlineHoursBefore: number // 모집 마감 기본값 (수업 시작 24시간 전)
}

export function getClassesBusinessConfig(): ClassesBusinessConfig {
  const maxPriceEnv = Number(process.env.CLASSES_MAX_PRICE)
  const minSpaceFeeEnv = Number(process.env.CLASSES_MIN_SPACE_FEE_PER_SESSION)
  const withholdingEnv = Number(process.env.CLASSES_WITHHOLDING_RATE)
  return {
    minPrice: MIN_CLASS_PRICE,
    maxPrice: Number.isSafeInteger(maxPriceEnv) && maxPriceEnv >= MIN_CLASS_PRICE ? maxPriceEnv : 500_000,
    platformFeeRate: PLATFORM_FEE_RATE,
    platformFeePercent: 12,
    instructorNetPercent: 88,
    minSpaceFeePerSession: Number.isFinite(minSpaceFeeEnv) && minSpaceFeeEnv >= 0 ? Math.round(minSpaceFeeEnv) : 0,
    withholdingRate: Number.isFinite(withholdingEnv) && withholdingEnv >= 0 && withholdingEnv < 1 ? withholdingEnv : 0,
    allowExternalVenue: process.env.CLASSES_ALLOW_EXTERNAL_VENUE === "true",
    cleanupBufferMinutes: CLEANUP_BUFFER_MINUTES,
    defaultDeadlineHoursBefore: 24,
  }
}

// 환불 규정 설정값 (P2.3)
export interface RefundPolicyConfig {
  threeDaysBeforeRate: number
  twoToOneDayBeforeRate: number
  sameDayOrNoShowRate: number
  canceledOrMinUnderRate: number
  summaryTitle: string
  rules: { label: string; rateText: string; detail: string }[]
  sellerNotice: string
}

export function getRefundPolicyConfig(): RefundPolicyConfig {
  return {
    threeDaysBeforeRate: 1.0,
    twoToOneDayBeforeRate: 0.5,
    sameDayOrNoShowRate: 0,
    canceledOrMinUnderRate: 1.0,
    summaryTitle: "수강 취소 및 환불 규정",
    rules: [
      {
        label: "수업 3일 전까지 취소",
        rateText: "결제 금액 100% 환불",
        detail: "수업 시작일 기준 3일 전 자정까지 취소 시 전액 환불됩니다.",
      },
      {
        label: "수업 2일 전 ~ 전날 취소",
        rateText: "결제 금액 50% 환불",
        detail: "수업 준비 및 공간 배정이 확정되는 기간으로 결제 금액의 50%가 환불됩니다.",
      },
      {
        label: "수업 당일 취소 및 불참",
        rateText: "환불 불가 (0%)",
        detail: "수업 당일 취소 또는 사전 연락 없는 불참(노쇼) 시 환불되지 않습니다.",
      },
      {
        label: "폐강 · 강사 사정 취소",
        rateText: "결제 금액 100% 환불",
        detail: "최소 인원 미달로 인한 자동 폐강 또는 강사 사정으로 인한 수업 취소 시 PG 결제가 전액 취소·환불됩니다.",
      },
    ],
    sellerNotice: "주식회사 시야는 통신판매중개자이며 수업의 당사자는 강사입니다.",
  }
}

export interface GangdongSpace {
  id: string
  name: string
  floor: string
  address: string
  capacity: number
  area: string
  hourlyGuide: string
  amenities: string[]
  recommendedFor: string
  imageUrl: string
  badge: string
  isActive: boolean
}

export const DEFAULT_STUDIO_IMAGE = "/images/classes/default-studio.svg"
export const DEFAULT_CLASS_IMAGE = "/images/classes/default-class.svg"

// P1.1: '651호 크리에이티브 스튜디오'만 활성화(isActive: true)하고,
// 확인되지 않은 나머지 3개 공간은 isActive: false로 숨기며 미확인 시설 설명을 제거함.
export const GANGDONG_SPACES: GangdongSpace[] = [
  {
    id: "river-651",
    name: "651호 크리에이티브 스튜디오",
    floor: "강동아이파크더리버 오피스 6F 651호",
    address: "서울특별시 강동구 고덕비즈밸리로 51, 강동아이파크더리버 651호",
    capacity: 16,
    area: "전용 스튜디오",
    hourlyGuide: "별도 선납 대관료 없음 (수강료 결제액에서 수수료 12%를 뺀 금액을 정산)",
    amenities: ["강의용 테이블·의자", "화이트보드", "무선 Wi-Fi", "냉난방"],
    recommendedFor: "원데이 공예, 디지털 드로잉, 조향 클래스, 소규모 세미나 및 워크숍",
    imageUrl: DEFAULT_STUDIO_IMAGE,
    badge: "651호 스튜디오",
    isActive: true,
  },
  {
    id: "river-3f-atrium",
    name: "3F 아트리움",
    floor: "강동아이파크더리버 3F",
    address: "서울특별시 강동구 고덕비즈밸리로 51, 강동아이파크더리버",
    capacity: 20,
    area: "준비 중",
    hourlyGuide: "오픈 준비 중",
    amenities: [],
    recommendedFor: "",
    imageUrl: DEFAULT_STUDIO_IMAGE,
    badge: "준비 중",
    isActive: false,
  },
  {
    id: "river-seminar",
    name: "리버뷰 세미나룸",
    floor: "강동아이파크더리버",
    address: "서울특별시 강동구 고덕비즈밸리로 51, 강동아이파크더리버",
    capacity: 20,
    area: "준비 중",
    hourlyGuide: "오픈 준비 중",
    amenities: [],
    recommendedFor: "",
    imageUrl: DEFAULT_STUDIO_IMAGE,
    badge: "준비 중",
    isActive: false,
  },
  {
    id: "river-4f-media",
    name: "4F 미디어·보컬 스튜디오",
    floor: "강동아이파크더리버 4F",
    address: "서울특별시 강동구 고덕비즈밸리로 51, 강동아이파크더리버",
    capacity: 12,
    area: "준비 중",
    hourlyGuide: "오픈 준비 중",
    amenities: [],
    recommendedFor: "",
    imageUrl: DEFAULT_STUDIO_IMAGE,
    badge: "준비 중",
    isActive: false,
  },
]

export const getActiveSpaces = (): GangdongSpace[] => GANGDONG_SPACES.filter((s) => s.isActive)

export function calculateFeeBreakdown(grossAmount: number, businessType: BusinessType = "individual") {
  const cfg = getClassesBusinessConfig()
  const safeGross = Math.max(0, Math.round(grossAmount))
  const platformFee = Math.round(safeGross * cfg.platformFeeRate)
  const spaceFee = cfg.minSpaceFeePerSession > 0 ? cfg.minSpaceFeePerSession : 0
  const feeAmount = Math.max(platformFee, spaceFee)
  const beforeTax = Math.max(0, safeGross - feeAmount)
  const withholdingTax =
    businessType === "individual" && cfg.withholdingRate > 0
      ? Math.round(beforeTax * cfg.withholdingRate)
      : 0
  const netAmount = Math.max(0, beforeTax - withholdingTax)
  return {
    grossAmount: safeGross,
    feeRate: cfg.platformFeeRate,
    feePercent: cfg.platformFeePercent,
    feeAmount,
    withholdingTax,
    spaceFee,
    netAmount,
  }
}

// 정산 일정 계산 (P2.4):
// - 확정(confirmed): 수업 종료 3일 후
// - 지급 예정일(scheduledPayoutDate): 확정 후 첫 수요일 (YYYY-MM-DD)
export function computeSettlementSchedule(classDate: string, endTime = "16:00"): {
  classEndIso: string
  confirmedAtIso: string
  scheduledPayoutDate: string
  isClassEnded: boolean
  isConfirmedTimePassed: boolean
} {
  const safeTime = /^\d{2}:\d{2}$/.test(endTime) ? endTime : "16:00"
  const endMs = Date.parse(`${classDate}T${safeTime}:00+09:00`)
  const validEndMs = Number.isFinite(endMs) ? endMs : Date.now() + 86400_000
  const confirmedMs = validEndMs + 3 * 24 * 3600_000

  // KST 기준 확정일 계산 후 첫 수요일(요일 = 3) 산출
  const kstConfirmed = new Date(confirmedMs + 9 * 3600_000)
  const dayOfWeek = kstConfirmed.getUTCDay() // 0(일) ~ 6(토), 3 = 수요일
  const daysUntilWednesday = (3 - dayOfWeek + 7) % 7
  const payoutKst = new Date(kstConfirmed.getTime() + daysUntilWednesday * 24 * 3600_000)
  const scheduledPayoutDate = payoutKst.toISOString().slice(0, 10)

  const now = Date.now()
  return {
    classEndIso: new Date(validEndMs).toISOString(),
    confirmedAtIso: new Date(confirmedMs).toISOString(),
    scheduledPayoutDate,
    isClassEnded: now >= validEndMs,
    isConfirmedTimePassed: now >= confirmedMs,
  }
}

// 모집 마감 기본값: 수업 시작 24시간 전
export function computeDefaultRecruitmentDeadline(classDate: string, startTime = "14:00"): string {
  const safeTime = /^\d{2}:\d{2}$/.test(startTime) ? startTime : "14:00"
  const startMs = Date.parse(`${classDate}T${safeTime}:00+09:00`)
  if (!Number.isFinite(startMs)) {
    return new Date(Date.now() + 24 * 3600_000).toISOString()
  }
  return new Date(startMs - 24 * 3600_000).toISOString()
}

export interface InstructorProfile {
  memberId: string
  instructorName: string
  instructorBio: string
  businessType: BusinessType
  businessNumber?: string
  bankName: string
  accountLast4: string
  accountNumberMasked: string
  accountHolderMasked: string
  createdAt: string
  updatedAt: string
}

export interface CourseSession {
  id: string
  courseId: string
  spaceId: string
  sessionDate: string
  startTime: string
  endTime: string
  durationMinutes: number
  minStudents: number
  maxStudents: number
  currentStudents: number
  recruitmentDeadline: string
  status: "open" | "closed" | "completed" | "canceled"
  cancelReason?: string
  settlementStatus: SettlementStatus
  confirmedAt?: string
  scheduledPayoutDate: string
  paidAt?: string
}

export interface Course {
  id: string
  title: string
  subtitle: string
  category: ClassCategory
  spaceId: string
  spaceName: string
  spaceAddress: string
  classDate: string       // YYYY-MM-DD
  startTime: string       // HH:MM
  endTime: string         // HH:MM
  classTime: string       // 예: 14:00 ~ 16:00 (120분)
  durationMinutes: number
  price: number           // 수강료 (최소 5,000원, 100원 단위)
  minStudents: number     // 최소 개설 인원 (미달 시 마감 시점 자동 폐강)
  maxStudents: number
  currentStudents: number
  recruitmentDeadline: string // ISO 시각 (기본 수업 24시간 전)
  instructorId: string
  instructorName: string
  instructorBio: string
  businessType: BusinessType
  curriculum: string[]
  description: string
  materialsIncluded: string
  thumbnailUrl: string
  bankName: string
  accountLast4: string
  accountNumberMasked: string // 화면에는 은행명 + 뒤 4자리(****1234)만 노출
  accountHolderMasked: string
  status: CourseStatus
  rejectionReason?: string
  grossSales: number
  platformFee: number
  withholdingTax: number
  netPayout: number
  settlementStatus: SettlementStatus
  confirmedAt?: string
  scheduledPayoutDate: string
  settledAt?: string
  sessions?: CourseSession[]
  createdAt: string
  updatedAt: string
}

export interface Enrollment {
  id: string
  courseId: string
  sessionId: string
  courseTitle: string
  spaceName: string
  classDate: string
  startTime: string
  endTime: string
  classTime: string
  memberId: string
  studentName: string
  studentPhone: string // 강사에게만 수업 종료 전까지 표시, 종료 후 가림
  studentEmail: string
  quantity: number
  unitPrice: number
  totalAmount: number
  feeAmount: number
  withholdingAmount: number
  instructorNetAmount: number
  payMethod: PayMethodType
  paymentId: string
  status: EnrollmentStatus
  refundAmount?: number
  refundReason?: string
  notes?: string
  createdAt: string
}

export interface ClassNotification {
  id: string
  recipientMemberId: string
  courseId: string
  sessionId?: string
  type: "course_approved" | "course_rejected" | "course_auto_canceled" | "enrollment_paid" | "enrollment_refunded" | "settlement_paid"
  title: string
  message: string
  createdAt: string
}
