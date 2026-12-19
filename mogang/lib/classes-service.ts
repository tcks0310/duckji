import { apiFetch } from "@/lib/api"
import { loadPortOne } from "@/lib/auth"
import type {
  ClassCategory,
  ClassNotification,
  ClassesBusinessConfig,
  CourseStatus,
  CreateCoursePayload,
  GangdongSpace,
  ModuCourse,
  ModuEnrollment,
  PayMethodType,
  RefundPolicyConfig,
  SettlementStatus,
} from "@/types/classes"

export const MIN_CLASS_PRICE = 5000
export const MAX_CLASS_PRICE = 500_000
export const PLATFORM_FEE_RATE = 0.12 // 수수료 12%
export const INSTRUCTOR_NET_RATE = 0.88 // 수수료 12%를 뺀 금액(88%)
export const DEFAULT_STUDIO_IMAGE = "/images/classes/default-studio.svg"
export const DEFAULT_CLASS_IMAGE = "/images/classes/default-class.svg"

export const CLASS_CATEGORIES: { id: ClassCategory | "all"; label: string; desc: string }[] = [
  { id: "all", label: "전체 클래스", desc: "강동·고덕 지역 전체 클래스" },
  { id: "subculture", label: "디지털 드로잉·일러스트", desc: "아이패드 드로잉, 캐릭터 일러스트" },
  { id: "craft", label: "원데이 공예·조향", desc: "향수 조향, 핸드메이드 공예" },
  { id: "business", label: "AI·비즈니스·세미나", desc: "실무 세미나, 소규모 강연, 독서모임" },
  { id: "kids", label: "키즈·패밀리 체험", desc: "주말 가족 체험, 창작 클래스" },
  { id: "lifestyle", label: "플라워·베이킹·라이프", desc: "원데이 플라워, 취미·라이프" },
  { id: "media", label: "크리에이터·스피치", desc: "스피치, 크리에이터 워크숍" },
]

export const KOREAN_BANKS = [
  "국민은행",
  "신한은행",
  "우리은행",
  "하나은행",
  "NH농협은행",
  "기업은행",
  "카카오뱅크",
  "토스뱅크",
  "케이뱅크",
  "SC제일은행",
  "부산은행",
  "새마을금고",
  "우체국",
] as const

export const TIME_OPTIONS: string[] = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
  "18:00", "18:30", "19:00", "19:30", "20:00", "20:30",
  "21:00", "21:30", "22:00",
]

export const GANGDONG_SPACES: GangdongSpace[] = [
  {
    id: "river-651",
    name: "크리에이티브 스튜디오",
    floor: "서울 강동·고덕 오피스 6F",
    address: "서울특별시 강동구 고덕비즈밸리로 51",
    capacity: 16,
    area: "전용 스튜디오",
    hourlyGuide: "별도 선납 대관료 없음 (수강료 결제액에서 수수료 12%를 뺀 금액을 정산)",
    amenities: ["강의용 테이블·의자", "화이트보드", "무선 Wi-Fi", "냉난방"],
    recommendedFor: "원데이 공예, 디지털 드로잉, 조향 클래스, 소규모 세미나 및 워크숍",
    imageUrl: DEFAULT_STUDIO_IMAGE,
    badge: "강동·고덕 스튜디오",
    isActive: true,
  },
]

export const DEFAULT_REFUND_POLICY: RefundPolicyConfig = {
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

export function calculateSettlement(grossAmount: number) {
  const safeGross = Math.max(0, Math.round(grossAmount))
  const feeAmount = Math.round(safeGross * PLATFORM_FEE_RATE)
  const netAmount = safeGross - feeAmount
  return {
    grossAmount: safeGross,
    feeRate: PLATFORM_FEE_RATE,
    feePercent: 12,
    netPercent: 88,
    feeAmount,
    netAmount,
  }
}

export function validatePriceInput(price: number, maxPrice = MAX_CLASS_PRICE): string | null {
  if (!Number.isSafeInteger(price)) return "수강료는 정수로 입력해 주세요."
  if (price < MIN_CLASS_PRICE) return `수강료는 최소 ${MIN_CLASS_PRICE.toLocaleString()}원 이상이어야 합니다.`
  if (price > maxPrice) return `수강료는 최대 ${maxPrice.toLocaleString()}원 이하로 설정해 주세요.`
  if (price % 100 !== 0) return "수강료는 100원 단위로 입력해 주세요."
  return null
}

export function validateCapacityInput(students: number, maxCapacity: number): string | null {
  if (!Number.isSafeInteger(students)) return "인원은 정수로 입력해 주세요."
  if (students < 1 || students > maxCapacity) {
    return `인원은 1명 이상 ${maxCapacity}명(선택 공간 수용 인원) 이하만 설정할 수 있습니다.`
  }
  return null
}

export function validatePhoneInput(phone: string): string | null {
  const digits = phone.replace(/\D/g, "")
  if (!/^01[016789]\d{7,8}$/.test(digits)) {
    return "휴대폰 번호 형식을 확인해 주세요. (예: 010-1234-5678)"
  }
  return null
}

export function validateTimeRange(startTime: string, endTime: string): { ok: true; durationMinutes: number } | { ok: false; error: string } {
  const toMins = (t: string) => {
    const m = t.match(/^([01]\d|2[0-3]):([0-5]\d)$/)
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
  }
  const s = toMins(startTime)
  const e = toMins(endTime)
  if (s === null || e === null) return { ok: false, error: "시작 시간과 종료 시간을 선택해 주세요." }
  if (e <= s) return { ok: false, error: "종료 시간은 시작 시간보다 뒤여야 합니다." }
  if (e - s < 30) return { ok: false, error: "수업 진행 시간은 최소 30분 이상이어야 합니다." }
  return { ok: true, durationMinutes: e - s }
}

export const categoryLabel = (c: ClassCategory | string) =>
  CLASS_CATEGORIES.find((x) => x.id === c)?.label || "클래스"

export const courseDetailHref = (id: string) => `/class/?id=${encodeURIComponent(id)}`

// 강사 대표 이미지 업로드 (/api/classes/uploads)
export async function uploadClassThumbnail(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("이미지 파일만 업로드할 수 있습니다.")
  const res = await apiFetch("/api/classes/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: file.type, size: file.size }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error("로그인이 필요합니다.")
  if (!res.ok || !data.success) throw new Error(data.error || "이미지를 업로드하지 못했습니다.")
  const upload = data.upload as {
    uploadUrl: string
    method: "PUT"
    headers: Record<string, string>
    publicUrl: string
    withCredentials?: boolean
  }
  const put = await fetch(upload.uploadUrl, {
    method: upload.method,
    headers: upload.headers,
    body: file,
    credentials: upload.withCredentials ? "include" : "omit",
  })
  if (!put.ok) throw new Error("이미지 파일 전송에 실패했습니다.")
  return upload.publicUrl
}

export interface ClassesPlatformConfig {
  paymentReady: boolean
  portone: { storeId: string; channelKey: string } | null
  activeSpaceCount: number
  businessConfig: ClassesBusinessConfig
  refundPolicy: RefundPolicyConfig
}

class ClassesService {
  async getConfig(): Promise<ClassesPlatformConfig> {
    const res = await apiFetch("/api/classes/config", { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) {
      return {
        paymentReady: false,
        portone: null,
        activeSpaceCount: GANGDONG_SPACES.length,
        businessConfig: {
          minPrice: MIN_CLASS_PRICE,
          maxPrice: MAX_CLASS_PRICE,
          platformFeeRate: PLATFORM_FEE_RATE,
          platformFeePercent: 12,
          instructorNetPercent: 88,
          minSpaceFeePerSession: 0,
          withholdingRate: 0,
          allowExternalVenue: false,
          cleanupBufferMinutes: 30,
          defaultDeadlineHoursBefore: 24,
        },
        refundPolicy: DEFAULT_REFUND_POLICY,
      }
    }
    return {
      paymentReady: Boolean(data.paymentReady),
      portone: data.portone || null,
      activeSpaceCount: Number(data.activeSpaceCount || 1),
      businessConfig: data.businessConfig,
      refundPolicy: data.refundPolicy || DEFAULT_REFUND_POLICY,
    }
  }

  async getSpaces(): Promise<GangdongSpace[]> {
    const res = await apiFetch("/api/classes/spaces", { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (res.ok && Array.isArray(data.spaces)) {
      return data.spaces.filter((s: GangdongSpace) => s.isActive !== false)
    }
    return GANGDONG_SPACES
  }

  async getCourses(filters?: { category?: string; spaceId?: string; q?: string }): Promise<ModuCourse[]> {
    const qs = new URLSearchParams()
    if (filters?.category && filters.category !== "all") qs.set("category", filters.category)
    if (filters?.spaceId && filters.spaceId !== "all") qs.set("spaceId", filters.spaceId)
    if (filters?.q) qs.set("q", filters.q)
    const qStr = qs.toString() ? `?${qs.toString()}` : ""
    const res = await apiFetch(`/api/classes/courses${qStr}`, { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "클래스 목록을 불러오지 못했습니다.")
    return Array.isArray(data.courses) ? data.courses : []
  }

  async getCourseDetail(id: string): Promise<{
    course: ModuCourse | null
    paymentReady: boolean
    portone: { storeId: string; channelKey: string } | null
    refundPolicy: RefundPolicyConfig
  }> {
    const res = await apiFetch(`/api/classes/courses/${encodeURIComponent(id)}`, { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.course) {
      return { course: null, paymentReady: false, portone: null, refundPolicy: DEFAULT_REFUND_POLICY }
    }
    return {
      course: data.course,
      paymentReady: Boolean(data.paymentReady),
      portone: data.portone || null,
      refundPolicy: data.refundPolicy || DEFAULT_REFUND_POLICY,
    }
  }

  async getCourseById(id: string): Promise<ModuCourse | null> {
    const d = await this.getCourseDetail(id)
    return d.course
  }

  async getMyCourses(): Promise<{ courses: ModuCourse[]; notifications: ClassNotification[] }> {
    const res = await apiFetch("/api/classes/courses/mine", { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) throw new Error("로그인이 필요합니다.")
    if (!res.ok) throw new Error(data.error || "내 클래스 목록을 불러오지 못했습니다.")
    return {
      courses: Array.isArray(data.courses) ? data.courses : [],
      notifications: Array.isArray(data.notifications) ? data.notifications : [],
    }
  }

  async createCourse(payload: CreateCoursePayload): Promise<ModuCourse> {
    const res = await apiFetch("/api/classes/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) throw new Error("로그인이 필요합니다.")
    if (!res.ok || !data.course) {
      throw new Error(data.error || data.errors?.[0] || "강의 개설 신청을 처리하지 못했습니다.")
    }
    return data.course
  }

  async updateCourseAccount(
    courseId: string,
    bankName: string,
    accountNumber: string,
    accountHolder: string,
    password: string
  ): Promise<ModuCourse> {
    const res = await apiFetch(`/api/classes/courses/${encodeURIComponent(courseId)}/account`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bankName, accountNumber, accountHolder, password }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.course) {
      throw new Error(data.error || "입금 계좌 정보를 변경하지 못했습니다.")
    }
    return data.course
  }

  async requestPortOneAndEnroll(
    courseId: string,
    input: {
      studentName: string
      studentPhone: string
      studentEmail: string
      quantity: number
      payMethod: PayMethodType
      notes?: string
    }
  ): Promise<{ enrollment: ModuEnrollment }> {
    const prepRes = await apiFetch(`/api/classes/courses/${encodeURIComponent(courseId)}/prepare-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: input.quantity, payMethod: input.payMethod }),
    })
    const prep = await prepRes.json().catch(() => ({}))
    if (prepRes.status === 401) throw new Error("로그인이 필요합니다.")
    if (!prepRes.ok || !prep.success) {
      throw new Error(prep.error || "결제를 준비하지 못했습니다.")
    }

    const PortOne = await loadPortOne()
    const payRes = await PortOne.requestPayment({
      storeId: prep.storeId,
      channelKey: prep.channelKey,
      paymentId: prep.paymentId,
      orderName: prep.orderName,
      totalAmount: prep.totalAmount,
      currency: "CURRENCY_KRW",
      payMethod: input.payMethod,
      customer: {
        fullName: input.studentName,
        phoneNumber: input.studentPhone,
        email: input.studentEmail || undefined,
      },
      redirectUrl: `${window.location.origin}/class/?id=${encodeURIComponent(courseId)}`,
    })

    if (payRes?.code) {
      throw new Error(payRes.message || "결제가 취소되었거나 실패했습니다.")
    }

    const verifyRes = await apiFetch(`/api/classes/courses/${encodeURIComponent(courseId)}/enroll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentId: prep.paymentId,
        studentName: input.studentName,
        studentPhone: input.studentPhone,
        studentEmail: input.studentEmail,
        quantity: input.quantity,
        payMethod: input.payMethod,
        notes: input.notes,
      }),
    })
    const verifyData = await verifyRes.json().catch(() => ({}))
    if (!verifyRes.ok || !verifyData.enrollment) {
      throw new Error(verifyData.error || verifyData.errors?.[0] || "결제 검증에 실패했습니다.")
    }
    return { enrollment: verifyData.enrollment }
  }

  async getMyEnrollments(): Promise<ModuEnrollment[]> {
    const res = await apiFetch("/api/classes/enrollments/mine", { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) throw new Error("로그인이 필요합니다.")
    if (!res.ok) throw new Error(data.error || "수강 신청 내역을 불러오지 못했습니다.")
    return Array.isArray(data.enrollments) ? data.enrollments : []
  }

  async cancelEnrollment(enrollmentId: string): Promise<{ refundAmount: number; refundReason: string }> {
    const res = await apiFetch(`/api/classes/enrollments/${encodeURIComponent(enrollmentId)}/cancel`, {
      method: "POST",
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) {
      throw new Error(data.error || "수강 취소를 처리하지 못했습니다.")
    }
    return { refundAmount: Number(data.refundAmount || 0), refundReason: String(data.refundReason || "") }
  }

  async getCourseEnrollments(courseId: string): Promise<ModuEnrollment[]> {
    const res = await apiFetch(`/api/classes/courses/${encodeURIComponent(courseId)}/enrollments`, { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "수강생 명단을 불러오지 못했습니다.")
    return Array.isArray(data.enrollments) ? data.enrollments : []
  }

  async adminListCourses(): Promise<ModuCourse[]> {
    const res = await apiFetch("/api/classes/admin/courses", { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) throw new Error("관리자 권한이 필요합니다.")
    if (!res.ok) throw new Error(data.error || "관리자 목록을 불러오지 못했습니다.")
    return Array.isArray(data.courses) ? data.courses : []
  }

  async adminSetStatus(courseId: string, status: CourseStatus, reason?: string): Promise<void> {
    const res = await apiFetch(`/api/classes/admin/courses/${encodeURIComponent(courseId)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reason }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "클래스 상태를 변경하지 못했습니다.")
  }

  async adminSetSettlement(courseId: string, settlementStatus: SettlementStatus): Promise<void> {
    const res = await apiFetch(`/api/classes/admin/courses/${encodeURIComponent(courseId)}/settlement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settlementStatus }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "정산 상태를 변경하지 못했습니다.")
  }
}

export const classesService = new ClassesService()
