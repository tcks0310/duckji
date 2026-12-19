"use client"

import React, { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  ArrowLeft,
  UserCheck,
  Sparkles,
  AlertCircle,
  Info,
} from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import {
  categoryLabel,
  classesService,
  DEFAULT_CLASS_IMAGE,
  DEFAULT_REFUND_POLICY,
  validatePhoneInput,
} from "@/lib/classes-service"
import { getSessionMember, goToLogin, type MogangMember } from "@/lib/auth"
import type { ModuCourse, ModuEnrollment, PayMethodType, RefundPolicyConfig } from "@/types/classes"

export function ClassDetailView({ initialId }: { initialId?: string }) {
  const searchParams = useSearchParams()
  const id = initialId || searchParams.get("id") || ""

  const [course, setCourse] = useState<ModuCourse | null>(null)
  const [paymentReady, setPaymentReady] = useState(false)
  const [refundPolicy, setRefundPolicy] = useState<RefundPolicyConfig>(DEFAULT_REFUND_POLICY)
  const [loading, setLoading] = useState(true)
  const [member, setMember] = useState<MogangMember | null>(null)

  const [studentName, setStudentName] = useState("")
  const [studentPhone, setStudentPhone] = useState("")
  const [studentEmail, setStudentEmail] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [payMethod, setPayMethod] = useState<PayMethodType>("CARD")
  const [notes, setNotes] = useState("")
  const [agreedTerms, setAgreedTerms] = useState(false)

  const [paying, setPaying] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [completedEnrollment, setCompletedEnrollment] = useState<ModuEnrollment | null>(null)

  const formSectionRef = useRef<HTMLDivElement | null>(null)
  const modalRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    getSessionMember().then((m) => {
      setMember(m)
      if (m) {
        setStudentName((prev) => prev || m.name || "")
        setStudentEmail((prev) => prev || m.email || "")
      }
    })
  }, [])

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }
    classesService
      .getCourseDetail(id)
      .then((res) => {
        setCourse(res.course)
        setPaymentReady(res.paymentReady)
        setRefundPolicy(res.refundPolicy)
      })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!completedEnrollment) return
    modalRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCompletedEnrollment(null)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [completedEnrollment])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
        강의 정보를 불러오는 중입니다...
      </div>
    )
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-[#1f2937]">
        <MogangHeader activeTab="browse" />
        <main className="max-w-xl mx-auto px-4 pt-20 text-center space-y-4">
          <h1 className="text-2xl font-black text-gray-900">요청하신 강의를 찾을 수 없습니다</h1>
          <p className="text-base text-gray-600">
            주소가 올바르지 않거나 모집이 종료된 강의입니다.
          </p>
          <Link
            href="/browse/"
            className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 text-white font-bold text-base ${FOCUS_RING}`}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden /> 클래스 목록으로 돌아가기
          </Link>
        </main>
        <MogangFooter />
      </div>
    )
  }

  const remaining = Math.max(0, course.maxStudents - course.currentStudents)
  const isSoldOut = remaining === 0 || course.status !== "open"
  const totalAmount = course.price * quantity

  const handlePayAndEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!member) {
      setErrorMsg("수강 신청 및 결제는 로그인 후 이용할 수 있습니다.")
      return
    }
    if (!paymentReady) {
      setErrorMsg("현재 결제 준비 중입니다.")
      return
    }
    if (!studentName.trim()) {
      setErrorMsg("수강생 성함을 입력해 주세요.")
      return
    }
    const phoneErr = validatePhoneInput(studentPhone)
    if (phoneErr) {
      setErrorMsg(phoneErr)
      return
    }
    if (!agreedTerms) {
      setErrorMsg("환불 규정 및 개인정보 제공에 동의해 주세요.")
      return
    }

    setPaying(true)
    try {
      const result = await classesService.requestPortOneAndEnroll(course.id, {
        studentName: studentName.trim(),
        studentPhone: studentPhone.trim(),
        studentEmail: studentEmail.trim(),
        quantity,
        payMethod,
        notes: notes.trim() || undefined,
      })

      setCompletedEnrollment(result.enrollment)
      const refreshed = await classesService.getCourseDetail(course.id)
      if (refreshed.course) setCourse(refreshed.course)
    } catch (err: any) {
      setErrorMsg(err?.message || "수강 결제 처리 중 오류가 발생했습니다.")
    } finally {
      setPaying(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] pb-24 lg:pb-0 overflow-x-hidden">
      <MogangHeader activeTab="browse" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-6 space-y-8">
        <Link
          href="/browse/"
          className={`inline-flex items-center gap-1.5 text-sm font-bold text-gray-600 hover:text-teal-700 transition-colors ${FOCUS_RING}`}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden /> 전체 클래스 목록으로
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* 좌측: 강의 상세 정보 */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border border-gray-200 bg-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={course.thumbnailUrl || DEFAULT_CLASS_IMAGE}
                alt={course.title}
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-gray-950/85 via-gray-900/30 to-transparent"
              />
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-white/95 text-teal-800 shadow-sm">
                  {categoryLabel(course.category)}
                </span>
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-gray-900/85 text-white">
                  {course.spaceName}
                </span>
              </div>
              <div className="absolute bottom-4 left-4 right-4 space-y-1">
                <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight drop-shadow">
                  {course.title}
                </h1>
                <p className="text-sm sm:text-base text-gray-100">{course.subtitle}</p>
              </div>
            </div>

            {/* 핵심 요약 배지 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-white border border-gray-200 shadow-sm min-w-0">
                <div className="text-sm text-gray-600 flex items-center gap-1">
                  <Calendar className="w-4 h-4 text-teal-700" aria-hidden /> 강의 일자
                </div>
                <div className="text-base font-bold text-gray-900 mt-1">{course.classDate}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-gray-200 shadow-sm min-w-0">
                <div className="text-sm text-gray-600 flex items-center gap-1">
                  <Clock className="w-4 h-4 text-teal-700" aria-hidden /> 진행 시간
                </div>
                <div className="text-base font-bold text-gray-900 mt-1">
                  {course.startTime && course.endTime
                    ? `${course.startTime} ~ ${course.endTime}`
                    : course.classTime}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-gray-200 shadow-sm min-w-0">
                <div className="text-sm text-gray-600 flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-teal-700" aria-hidden /> 강의실
                </div>
                <div className="text-base font-bold text-gray-900 mt-1 truncate">
                  {course.spaceName}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-gray-200 shadow-sm min-w-0">
                <div className="text-sm text-gray-600 flex items-center gap-1">
                  <Users className="w-4 h-4 text-teal-700" aria-hidden /> 모집 현황
                </div>
                <div className="text-base font-bold text-teal-800 mt-1">
                  {course.currentStudents}/{course.maxStudents}명 (최소 {course.minStudents}명)
                </div>
              </div>
            </div>

            {/* 강의 소개 & 커리큘럼 */}
            <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-6">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-gray-900">강의 소개</h2>
                <p className="text-base text-gray-700 leading-relaxed whitespace-pre-line">
                  {course.description}
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-gray-200">
                <h3 className="text-base font-bold text-gray-900">상세 커리큘럼</h3>
                <ul className="space-y-2">
                  {course.curriculum.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-base text-gray-800"
                    >
                      <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <div className="text-sm text-gray-600">포함 사항 / 준비물</div>
                  <div className="text-base font-semibold text-gray-900 mt-1">
                    {course.materialsIncluded}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                  <div className="text-sm text-gray-600">진행 장소 상세 주소</div>
                  <div className="text-base font-semibold text-gray-900 mt-1">
                    {course.spaceAddress} ({course.spaceName})
                  </div>
                </div>
              </div>
            </div>

            {/* 판매자(강사) 정보 및 통신판매중개 고지 */}
            <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                  <UserCheck className="w-6 h-6" aria-hidden />
                </div>
                <div>
                  <div className="text-sm text-teal-700 font-bold">강사(판매자) 정보</div>
                  <div className="text-lg font-bold text-gray-900">{course.instructorName}</div>
                  {course.instructorBio && (
                    <div className="text-sm text-gray-600 mt-0.5">{course.instructorBio}</div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-700 flex items-start gap-2">
                <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden />
                <span>{refundPolicy.sellerNotice}</span>
              </div>
            </div>

            {/* 수강 취소 및 환불 규정 */}
            <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-gray-900">{refundPolicy.summaryTitle}</h2>
              <div className="space-y-2.5">
                {refundPolicy.rules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-gray-900">{rule.label}</div>
                      <div className="text-sm text-gray-600 mt-0.5">{rule.detail}</div>
                    </div>
                    <span className="text-sm font-extrabold text-teal-800 whitespace-nowrap">
                      {rule.rateText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 우측: 수강 신청 및 PG사 안전결제 패널 */}
          <div ref={formSectionRef} className="lg:col-span-5 lg:sticky lg:top-28 min-w-0">
            <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-md space-y-5">
              <div className="flex items-baseline justify-between pb-4 border-b border-gray-200 gap-2">
                <div>
                  <span className="text-sm text-gray-600 block">1인 수강료</span>
                  <span className="text-2xl font-black text-gray-900 whitespace-nowrap">
                    {course.price.toLocaleString()}원
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-teal-800 text-white whitespace-nowrap">
                  잔여 {remaining}석
                </span>
              </div>

              {completedEnrollment && (
                <div
                  ref={modalRef}
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="enroll-complete-title"
                  className="p-5 rounded-xl bg-teal-50 border border-teal-300 space-y-3"
                >
                  <div className="flex items-center gap-2 text-teal-900 font-bold text-base">
                    <Sparkles className="w-5 h-5" aria-hidden />
                    <span id="enroll-complete-title">수강 결제가 완료되었습니다!</span>
                  </div>
                  <div className="text-sm text-gray-800 space-y-1">
                    <div>예약 번호: <span className="font-mono">{completedEnrollment.id}</span></div>
                    <div>결제 금액: <strong className="whitespace-nowrap">{completedEnrollment.totalAmount.toLocaleString()}원</strong></div>
                    <div>강의 장소: {completedEnrollment.spaceName}</div>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <Link
                      href="/my/"
                      className={`inline-flex items-center gap-1 text-sm font-bold text-teal-800 underline ${FOCUS_RING}`}
                    >
                      내 강의·정산에서 확인하기 →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCompletedEnrollment(null)}
                      className={`text-sm text-gray-600 hover:text-gray-900 ml-auto ${FOCUS_RING}`}
                    >
                      닫기 (Esc)
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!member ? (
                <div className="p-5 rounded-xl bg-gray-50 border border-gray-200 text-center space-y-3">
                  <p className="text-base font-bold text-gray-900">
                    수강 신청은 로그인 후 이용할 수 있습니다
                  </p>
                  <p className="text-sm text-gray-600">
                    덕지 계정으로도 그대로 로그인해 수강 내역 확인 및 환불 신청을 할 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => goToLogin(`/class/?id=${encodeURIComponent(course.id)}`)}
                    className={`w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
                  >
                    로그인하고 수강 신청하기
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePayAndEnroll} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <label htmlFor="enroll-name" className="text-sm font-bold text-gray-800 block">
                      신청자 성함 <span className="text-teal-700">*</span>
                    </label>
                    <input
                      id="enroll-name"
                      type="text"
                      required
                      aria-required="true"
                      autoComplete="name"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="실명을 입력해 주세요"
                      className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="enroll-phone" className="text-sm font-bold text-gray-800 block">
                      휴대폰 번호 <span className="text-teal-700">*</span>
                    </label>
                    <input
                      id="enroll-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      required
                      aria-required="true"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      placeholder="010-0000-0000"
                      className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="enroll-email" className="text-sm font-bold text-gray-800 block">
                      이메일 (선택)
                    </label>
                    <input
                      id="enroll-email"
                      type="email"
                      autoComplete="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="영수증 안내 받을 이메일"
                      className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="enroll-notes" className="text-sm font-bold text-gray-800 block">
                      강사 전달 메모 (선택)
                    </label>
                    <input
                      id="enroll-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="궁금한 점이나 요청 사항"
                      className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                    <span className="text-sm font-bold text-gray-800">신청 인원</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="인원 줄이기"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className={`w-11 h-11 rounded-xl bg-white border border-gray-300 text-gray-900 font-bold hover:bg-gray-100 flex items-center justify-center ${FOCUS_RING}`}
                      >
                        −
                      </button>
                      <span className="text-base font-bold text-gray-900 w-10 text-center" aria-live="polite">
                        {quantity}명
                      </span>
                      <button
                        type="button"
                        aria-label="인원 늘리기"
                        onClick={() => setQuantity(Math.min(Math.max(1, remaining), quantity + 1))}
                        className={`w-11 h-11 rounded-xl bg-white border border-gray-300 text-gray-900 font-bold hover:bg-gray-100 flex items-center justify-center ${FOCUS_RING}`}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* 결제 수단 */}
                  <div className="space-y-1.5">
                    <span className="text-sm font-bold text-gray-800 block">결제 수단 (PG사 안전결제)</span>
                    <div
                      role="radiogroup"
                      aria-label="결제 수단 선택"
                      className="grid grid-cols-2 gap-2"
                    >
                      {[
                        { id: "CARD", label: "신용·체크카드" },
                        { id: "TRANSFER", label: "실시간 계좌이체" },
                      ].map((m) => {
                        const checked = payMethod === m.id
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            onClick={() => setPayMethod(m.id as PayMethodType)}
                            className={`py-3 px-3 rounded-xl text-sm font-bold border transition-all ${FOCUS_RING} ${
                              checked
                                ? "bg-teal-50 border-teal-700 text-teal-900"
                                : "bg-white border-gray-300 text-gray-700 hover:border-gray-400"
                            }`}
                          >
                            {m.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* 총 결제 금액 */}
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-700">총 결제 금액</span>
                    <span className="text-xl font-black text-teal-800 whitespace-nowrap">
                      {totalAmount.toLocaleString()}원
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 min-h-[44px] py-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      className={`mt-1 w-4 h-4 accent-teal-700 shrink-0 ${FOCUS_RING}`}
                    />
                    <span className="text-sm text-gray-700 leading-relaxed">
                      수강 취소·환불 규정 및 강사에게 수강 확인용 연락처를 제공하는 것에 동의합니다. (수업 종료 후 연락처 자동 가림 처리)
                    </span>
                  </label>

                  {!paymentReady ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-4 rounded-xl bg-gray-200 border border-gray-300 text-gray-600 font-bold text-base cursor-not-allowed"
                    >
                      결제 준비 중 (PG 연동 키 설정 대기)
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={isSoldOut || paying}
                      className={`w-full py-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white font-bold text-base flex items-center justify-center gap-2 transition-all ${FOCUS_RING}`}
                    >
                      <CreditCard className="w-5 h-5" aria-hidden />
                      {isSoldOut
                        ? "모집이 마감되었습니다"
                        : paying
                        ? "PG사 안전결제 확인 중..."
                        : `${totalAmount.toLocaleString()}원 결제하기`}
                    </button>
                  )}

                  <div className="flex items-center justify-center gap-1.5 text-sm text-gray-600">
                    <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden />
                    <span>PG사 안전결제 적용</span>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* 모바일 하단 고정 바 */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
        <div className="min-w-0">
          <div className="text-sm text-gray-600">1인 수강료</div>
          <div className="text-lg font-black text-gray-900 whitespace-nowrap">
            {course.price.toLocaleString()}원
          </div>
        </div>
        <button
          type="button"
          onClick={() => formSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
          className={`px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm whitespace-nowrap ${FOCUS_RING}`}
        >
          {course.price.toLocaleString()}원 · 수강 신청
        </button>
      </div>

      <MogangFooter />
    </div>
  )
}

export default function ClassDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          강의 상세 정보를 불러오는 중입니다...
        </div>
      }
    >
      <ClassDetailView />
    </Suspense>
  )
}
