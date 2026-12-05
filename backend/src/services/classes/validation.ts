import {
  CLEANUP_BUFFER_MINUTES,
  DEFAULT_CLASS_IMAGE,
  getActiveSpaces,
  getClassesBusinessConfig,
  type BusinessType,
  type ClassCategory,
  type PayMethodType,
} from "./types"

const CATEGORIES: ClassCategory[] = ["craft", "subculture", "business", "lifestyle", "media", "kids"]
const BANNED_THUMBNAILS = ["solo-leveling-card.png", "demon-slayer-final.png", "jujutsu-kaisen.jpg"]
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/
const PHONE_DIGITS_RE = /^01[016789]\d{7,8}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "")

export function normalizeKoreanPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const digits = raw.replace(/\D/g, "")
  if (!PHONE_DIGITS_RE.test(digits)) return null
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
}

export function timeToMinutes(hhmm: string): number | null {
  const m = hhmm.trim().match(TIME_RE)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

// 앞뒤 정리 시간(기본 30분) 포함 시간대 중복 여부 검사 (P2.1)
export function hasTimeOverlapWithBuffer(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
  bufferMinutes = CLEANUP_BUFFER_MINUTES
): boolean {
  const sA = timeToMinutes(startA)
  const eA = timeToMinutes(endA)
  const sB = timeToMinutes(startB)
  const eB = timeToMinutes(endB)
  if (sA === null || eA === null || sB === null || eB === null) return false
  return sA < eB + bufferMinutes && eA + bufferMinutes > sB
}

export interface CourseCreateInput {
  title: string
  subtitle: string
  category: ClassCategory
  spaceId: string
  classDate: string
  startTime: string
  endTime: string
  classTime: string
  durationMinutes: number
  price: number
  minStudents: number
  maxStudents: number
  recruitmentDeadline?: string
  instructorName: string
  instructorBio: string // P1.4: 비어 있으면 빈 문자열 유지 ("이름 + 강사" 자동 추가 금지)
  instructorPhone: string
  businessType: BusinessType
  businessNumber?: string
  curriculum: string[]
  description: string
  materialsIncluded: string
  thumbnailUrl: string
  bankName: string
  accountNumber: string
  accountHolder: string
  accountPassword?: string
}

export function validateCourseCreate(
  body: Record<string, unknown>
): { ok: true; value: CourseCreateInput } | { ok: false; errors: string[] } {
  const cfg = getClassesBusinessConfig()
  const activeSpaces = getActiveSpaces()
  const errors: string[] = []

  const title = str(body.title, 120)
  const subtitle = str(body.subtitle, 250)
  const category = str(body.category, 30) as ClassCategory
  const spaceId = str(body.spaceId, 60)
  const classDate = str(body.classDate, 20)

  // 시작·종료 시간 파싱 (startTime/endTime 우선, 없으면 classTime에서 추출)
  let startTime = str(body.startTime, 10)
  let endTime = str(body.endTime, 10)
  const rawClassTime = str(body.classTime, 60)
  if ((!startTime || !endTime) && rawClassTime) {
    const m = rawClassTime.match(/([01]\d|2[0-3]):([0-5]\d)\s*[~-]\s*([01]\d|2[0-3]):([0-5]\d)/)
    if (m) {
      startTime = `${m[1]}:${m[2]}`
      endTime = `${m[3]}:${m[4]}`
    }
  }

  const price = Number(body.price)
  const maxStudents = Number(body.maxStudents)
  const minStudents = body.minStudents !== undefined ? Number(body.minStudents) : 1
  const recruitmentDeadline = str(body.recruitmentDeadline, 40) || undefined
  const instructorName = str(body.instructorName, 60)
  const instructorBio = str(body.instructorBio, 500) // 자동 접미사 추가 없음
  const normalizedPhone = normalizeKoreanPhone(body.instructorPhone)
  const businessType: BusinessType = body.businessType === "business" ? "business" : "individual"
  const businessNumber = str(body.businessNumber, 30) || undefined
  const description = str(body.description, 10000)
  const materialsIncluded = str(body.materialsIncluded, 300)
  const rawThumb = str(body.thumbnailUrl, 500)
  const thumbnailUrl =
    !rawThumb || BANNED_THUMBNAILS.some((b) => rawThumb.includes(b)) ? DEFAULT_CLASS_IMAGE : rawThumb
  const bankName = str(body.bankName, 50)
  const accountNumberDigits = str(body.accountNumber, 50).replace(/\D/g, "")
  const accountHolder = str(body.accountHolder, 60)
  const accountPassword = str(body.accountPassword, 100) || undefined
  const curriculum = Array.isArray(body.curriculum)
    ? body.curriculum.map((x) => str(x, 300)).filter(Boolean).slice(0, 12)
    : []

  const selectedSpace = activeSpaces.find((s) => s.id === spaceId)

  if (!title) errors.push("클래스 제목을 입력해 주세요.")
  if (!subtitle) errors.push("한 줄 요약을 입력해 주세요.")
  if (!CATEGORIES.includes(category)) errors.push("클래스 카테고리를 선택해 주세요.")
  if (!selectedSpace) {
    errors.push("현재 운영 중인 대여 공간(651호 크리에이티브 스튜디오)을 선택해 주세요.")
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(classDate)) {
    errors.push("수강 날짜(YYYY-MM-DD)를 선택해 주세요.")
  }

  const startMins = timeToMinutes(startTime)
  const endMins = timeToMinutes(endTime)
  if (startMins === null || endMins === null) {
    errors.push("진행 시작 시간과 종료 시간을 선택해 주세요.")
  } else if (endMins <= startMins) {
    errors.push("종료 시간은 시작 시간보다 뒤여야 합니다.")
  } else if (endMins - startMins < 30) {
    errors.push("수업 진행 시간은 최소 30분 이상이어야 합니다.")
  }

  if (
    !Number.isSafeInteger(price) ||
    price < cfg.minPrice ||
    price > cfg.maxPrice ||
    price % 100 !== 0
  ) {
    errors.push(
      `수강료는 최소 ${cfg.minPrice.toLocaleString()}원 이상 ${cfg.maxPrice.toLocaleString()}원 이하의 100원 단위 정수로 입력해 주세요.`
    )
  }

  const maxCap = selectedSpace ? selectedSpace.capacity : 16
  if (!Number.isSafeInteger(maxStudents) || maxStudents < 1 || maxStudents > maxCap) {
    errors.push(`모집 정원은 1명 이상 ${maxCap}명(선택 공간 수용 인원) 이하로 설정해 주세요.`)
  }
  if (!Number.isSafeInteger(minStudents) || minStudents < 1 || (Number.isSafeInteger(maxStudents) && minStudents > maxStudents)) {
    errors.push("최소 개설 인원은 1명 이상 모집 정원 이하로 설정해 주세요.")
  }

  if (!instructorName) errors.push("강사 활동명을 입력해 주세요.")
  if (!normalizedPhone) errors.push("강사 휴대폰 번호 형식을 확인해 주세요. (예: 010-1234-5678)")
  if (!description) errors.push("클래스 상세 소개를 입력해 주세요.")
  if (!bankName) errors.push("정산받을 은행명을 선택해 주세요.")
  if (accountNumberDigits.length < 8 || accountNumberDigits.length > 20) {
    errors.push("정산받을 계좌번호(숫자 8~20자리)를 정확히 입력해 주세요.")
  }
  if (!accountHolder) errors.push("정산 계좌의 예금주명을 입력해 주세요.")

  if (errors.length) return { ok: false, errors }

  const durationMinutes = endMins! - startMins!
  const classTime = `${startTime} ~ ${endTime} (${durationMinutes}분)`

  return {
    ok: true,
    value: {
      title,
      subtitle,
      category,
      spaceId: selectedSpace!.id,
      classDate,
      startTime,
      endTime,
      classTime,
      durationMinutes,
      price,
      minStudents,
      maxStudents,
      recruitmentDeadline,
      instructorName,
      instructorBio,
      instructorPhone: normalizedPhone!,
      businessType,
      businessNumber,
      curriculum: curriculum.length ? curriculum : ["1단계: 이론 및 기초 실습", "2단계: 작품 제작 및 마무리"],
      description,
      materialsIncluded,
      thumbnailUrl,
      bankName,
      accountNumber: accountNumberDigits,
      accountHolder,
      accountPassword,
    },
  }
}

export interface EnrollInput {
  paymentId: string
  studentName: string
  studentPhone: string
  studentEmail: string
  quantity: number
  payMethod: PayMethodType
  notes?: string
}

export function validateEnrollment(
  body: Record<string, unknown>
): { ok: true; value: EnrollInput } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const paymentId = str(body.paymentId, 100)
  const studentName = str(body.studentName, 60)
  const normalizedPhone = normalizeKoreanPhone(body.studentPhone)
  const studentEmail = str(body.studentEmail, 120)
  const quantity = Number(body.quantity)
  const payMethodRaw = str(body.payMethod, 20)
  const payMethod: PayMethodType = payMethodRaw === "TRANSFER" ? "TRANSFER" : "CARD"
  const notes = str(body.notes, 300) || undefined

  if (!paymentId || !/^cls-pay-[A-Za-z0-9_-]{6,80}$/.test(paymentId)) {
    errors.push("유효한 결제 식별자(paymentId)가 필요합니다.")
  }
  if (!studentName) errors.push("수강생 이름을 입력해 주세요.")
  if (!normalizedPhone) errors.push("휴대폰 번호 형식을 확인해 주세요. (예: 010-1234-5678)")
  if (studentEmail && !EMAIL_RE.test(studentEmail)) {
    errors.push("이메일 형식을 확인해 주세요.")
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 16) {
    errors.push("신청 인원은 1명 이상 16명 이하의 정수여야 합니다.")
  }

  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    value: {
      paymentId,
      studentName,
      studentPhone: normalizedPhone!,
      studentEmail,
      quantity,
      payMethod,
      notes,
    },
  }
}
