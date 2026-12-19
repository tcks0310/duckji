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

export interface ClassesBusinessConfig {
  minPrice: number
  maxPrice: number
  platformFeeRate: number
  platformFeePercent: number
  instructorNetPercent: number
  minSpaceFeePerSession: number
  withholdingRate: number
  allowExternalVenue: boolean
  cleanupBufferMinutes: number
  defaultDeadlineHoursBefore: number
}

export interface RefundPolicyConfig {
  threeDaysBeforeRate: number
  twoToOneDayBeforeRate: number
  sameDayOrNoShowRate: number
  canceledOrMinUnderRate: number
  summaryTitle: string
  rules: { label: string; rateText: string; detail: string }[]
  sellerNotice: string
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

export interface ModuCourse {
  id: string
  title: string
  subtitle: string
  category: ClassCategory
  spaceId: string
  spaceName: string
  spaceAddress: string
  classDate: string
  startTime: string
  endTime: string
  classTime: string
  durationMinutes: number
  price: number
  minStudents: number
  maxStudents: number
  currentStudents: number
  recruitmentDeadline: string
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
  accountNumberMasked: string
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

export interface ModuEnrollment {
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
  studentPhone: string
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
  type: string
  title: string
  message: string
  createdAt: string
}

export interface CreateCoursePayload {
  title: string
  subtitle: string
  category: ClassCategory
  spaceId: string
  classDate: string
  startTime: string
  endTime: string
  price: number
  minStudents: number
  maxStudents: number
  recruitmentDeadline?: string
  instructorName: string
  instructorBio: string
  instructorPhone: string
  businessType: BusinessType
  businessNumber?: string
  curriculum: string[]
  description: string
  materialsIncluded: string
  thumbnailUrl?: string
  bankName: string
  accountNumber: string
  accountHolder: string
  accountPassword?: string
}
