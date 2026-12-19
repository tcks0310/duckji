"use client"

import React, { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Wallet,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  PlusCircle,
  Edit3,
  Ticket,
  Lock,
  Bell,
  X,
} from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import {
  KOREAN_BANKS,
  classesService,
  courseDetailHref,
} from "@/lib/classes-service"
import { getSessionMember, goToLogin, type MogangMember } from "@/lib/auth"
import type { ClassNotification, ModuCourse, ModuEnrollment } from "@/types/classes"

function MyClassesContent() {
  const searchParams = useSearchParams()
  const justOpened = searchParams.get("opened") === "1"

  const [member, setMember] = useState<MogangMember | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [tab, setTab] = useState<"instructor" | "student">(justOpened ? "instructor" : "student")
  const [myCourses, setMyCourses] = useState<ModuCourse[]>([])
  const [myEnrollments, setMyEnrollments] = useState<ModuEnrollment[]>([])
  const [notifications, setNotifications] = useState<ClassNotification[]>([])
  const [loading, setLoading] = useState(true)

  const [editingCourse, setEditingCourse] = useState<ModuCourse | null>(null)
  const [editBank, setEditBank] = useState("")
  const [editAccNum, setEditAccNum] = useState("")
  const [editHolder, setEditHolder] = useState("")
  const [editPassword, setEditPassword] = useState("")
  const [editError, setEditError] = useState<string | null>(null)
  const [savingAcc, setSavingAcc] = useState(false)

  const [rosterCourse, setRosterCourse] = useState<ModuCourse | null>(null)
  const [rosterList, setRosterList] = useState<ModuEnrollment[]>([])
  const [loadingRoster, setLoadingRoster] = useState(false)

  const editTriggerRef = useRef<HTMLButtonElement | null>(null)
  const editModalRef = useRef<HTMLDivElement | null>(null)
  const rosterModalRef = useRef<HTMLDivElement | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const m = await getSessionMember()
      setMember(m)
      setAuthChecked(true)
      if (!m) {
        setLoading(false)
        return
      }
      const [instructorRes, enrollments] = await Promise.all([
        classesService.getMyCourses(),
        classesService.getMyEnrollments(),
      ])
      setMyCourses(instructorRes.courses)
      setNotifications(instructorRes.notifications)
      setMyEnrollments(enrollments)
      if (justOpened || (enrollments.length === 0 && instructorRes.courses.length > 0)) {
        setTab("instructor")
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    const activeModal = editingCourse ? editModalRef.current : rosterCourse ? rosterModalRef.current : null
    if (!activeModal) return

    const focusables = activeModal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    focusables[0]?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (editingCourse) closeEditAccount()
        if (rosterCourse) setRosterCourse(null)
        return
      }
      if (e.key === "Tab" && focusables.length > 0) {
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [editingCourse, rosterCourse])

  const openEditAccount = (c: ModuCourse, btn: HTMLButtonElement | null) => {
    editTriggerRef.current = btn
    setEditingCourse(c)
    setEditBank(c.bankName)
    setEditAccNum("")
    setEditHolder("")
    setEditPassword("")
    setEditError(null)
  }

  const closeEditAccount = () => {
    setEditingCourse(null)
    setEditError(null)
    setTimeout(() => editTriggerRef.current?.focus(), 0)
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCourse) return
    setEditError(null)
    if (!editAccNum.trim() || !editHolder.trim()) {
      setEditError("새 계좌번호와 예금주명을 입력해 주세요.")
      return
    }
    if (!editPassword) {
      setEditError("본인 확인을 위해 계정 비밀번호를 입력해 주세요.")
      return
    }
    setSavingAcc(true)
    try {
      await classesService.updateCourseAccount(
        editingCourse.id,
        editBank,
        editAccNum.replace(/\D/g, ""),
        editHolder.trim(),
        editPassword
      )
      closeEditAccount()
      await loadData()
    } catch (err: any) {
      setEditError(err?.message || "계좌 변경에 실패했습니다.")
    } finally {
      setSavingAcc(false)
    }
  }

  const handleOpenRoster = async (c: ModuCourse) => {
    setRosterCourse(c)
    setLoadingRoster(true)
    try {
      const list = await classesService.getCourseEnrollments(c.id)
      setRosterList(list)
    } catch {
      setRosterList([])
    } finally {
      setLoadingRoster(false)
    }
  }

  const handleCancelEnrollment = async (enrollmentId: string) => {
    if (!window.confirm("환불 규정에 따라 수강 신청을 취소하시겠습니까?")) return
    try {
      const res = await classesService.cancelEnrollment(enrollmentId)
      alert(`수강 취소가 완료되었습니다.\n환불 금액: ${res.refundAmount.toLocaleString()}원 (${res.refundReason})`)
      await loadData()
    } catch (err: any) {
      alert(err?.message || "취소 처리에 실패했습니다.")
    }
  }

  const totalGross = myCourses.reduce((acc, c) => acc + c.grossSales, 0)
  const totalFee = myCourses.reduce((acc, c) => acc + c.platformFee, 0)
  const totalNet = myCourses.reduce((acc, c) => acc + c.netPayout, 0)

  const courseStatusLabel = (s: ModuCourse["status"]) => {
    switch (s) {
      case "pending":
        return { text: "관리자 승인 대기", cls: "bg-amber-50 text-amber-800 border-amber-300" }
      case "open":
        return { text: "모집중", cls: "bg-teal-50 text-teal-800 border-teal-300" }
      case "closed":
        return { text: "모집마감", cls: "bg-gray-100 text-gray-800 border-gray-300" }
      case "completed":
        return { text: "수업종료", cls: "bg-blue-50 text-blue-800 border-blue-300" }
      case "rejected":
        return { text: "반려됨", cls: "bg-red-50 text-red-800 border-red-300" }
      case "canceled":
        return { text: "폐강(전액환불)", cls: "bg-red-50 text-red-800 border-red-300" }
    }
  }

  const settlementStatusLabel = (s: ModuCourse["settlementStatus"]) => {
    switch (s) {
      case "accumulating":
        return "적립 중 (수업 종료 3일 후 확정)"
      case "confirmed":
        return "정산 확정 (수요일 지급 예정)"
      case "paid":
        return "지급 완료"
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="my" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-sm font-bold text-teal-700">MY CLASSES & SETTLEMENT</span>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
              내 강의·정산 관리
            </h1>
            <p className="text-base text-gray-600 mt-1">
              본인이 신청한 수강 내역과 직접 개설한 강의의 정산 내역을 확인합니다.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/"
              className={`px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-300 text-sm font-bold text-gray-700 ${FOCUS_RING}`}
            >
              관리자 승인 화면
            </Link>
            <Link
              href="/open/"
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm ${FOCUS_RING}`}
            >
              <PlusCircle className="w-4 h-4" aria-hidden /> 새 강의 열기
            </Link>
          </div>
        </div>

        {authChecked && !member ? (
          <div className="p-10 rounded-2xl bg-white border border-gray-200 shadow-sm text-center space-y-4">
            <Lock className="w-10 h-10 text-teal-700 mx-auto" aria-hidden />
            <h2 className="text-xl font-bold text-gray-900">로그인이 필요한 페이지입니다</h2>
            <p className="text-base text-gray-600 max-w-md mx-auto">
              본인의 수강 신청 내역과 강사 정산 현황을 확인하려면 로그인해 주세요. 덕지 계정으로도 로그인할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => goToLogin("/my/")}
              className={`px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base ${FOCUS_RING}`}
            >
              로그인하기
            </button>
          </div>
        ) : (
          <>
            {justOpened && (
              <div
                role="status"
                className="p-4 rounded-xl bg-teal-50 border border-teal-300 text-teal-900 text-sm font-bold flex items-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 text-teal-700" aria-hidden />
                <span>
                  강의 개설 신청이 접수되었습니다. 관리자 승인 후 모집 목록에 노출됩니다.
                </span>
              </div>
            )}

            {notifications.length > 0 && (
              <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-teal-800">
                  <Bell className="w-4 h-4 text-teal-700" aria-hidden /> 최근 알림
                </div>
                {notifications.slice(0, 3).map((n) => (
                  <div key={n.id} className="text-sm text-gray-700">
                    <strong className="text-gray-900">{n.title}:</strong> {n.message}
                  </div>
                ))}
              </div>
            )}

            {/* 탭 전환 */}
            <div
              role="tablist"
              aria-label="내 강의 및 수강 내역 전환"
              className="flex items-center gap-2 border-b border-gray-200 pb-3"
            >
              <button
                id="tab-student"
                type="button"
                role="tab"
                aria-selected={tab === "student"}
                aria-controls="panel-student"
                onClick={() => setTab("student")}
                className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${FOCUS_RING} ${
                  tab === "student"
                    ? "bg-teal-700 text-white"
                    : "bg-white text-gray-700 border border-gray-300 hover:text-gray-900"
                }`}
              >
                내가 신청한 수강 내역 ({myEnrollments.length})
              </button>
              <button
                id="tab-instructor"
                type="button"
                role="tab"
                aria-selected={tab === "instructor"}
                aria-controls="panel-instructor"
                onClick={() => setTab("instructor")}
                className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${FOCUS_RING} ${
                  tab === "instructor"
                    ? "bg-teal-700 text-white"
                    : "bg-white text-gray-700 border border-gray-300 hover:text-gray-900"
                }`}
              >
                강사 정산 · 내 개설 강의 ({myCourses.length})
              </button>
            </div>

            {tab === "student" ? (
              <section
                id="panel-student"
                role="tabpanel"
                aria-labelledby="tab-student"
                className="space-y-4"
              >
                {loading ? (
                  <div className="h-48 rounded-2xl bg-white border border-gray-200 animate-pulse" />
                ) : myEnrollments.length === 0 ? (
                  <div className="p-12 rounded-2xl bg-white border border-gray-200 text-center space-y-4">
                    <Ticket className="w-8 h-8 text-gray-400 mx-auto" aria-hidden />
                    <div className="space-y-1">
                      <h2 className="text-lg font-bold text-gray-900">아직 수강 신청한 강의가 없습니다</h2>
                      <p className="text-sm text-gray-600">
                        모강에서 열리는 다양한 클래스를 둘러보세요.
                      </p>
                    </div>
                    <Link
                      href="/browse/"
                      className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 text-white font-bold text-sm ${FOCUS_RING}`}
                    >
                      클래스 둘러보기
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myEnrollments.map((en) => (
                      <div
                        key={en.id}
                        className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-sm font-bold border ${
                                en.status === "paid"
                                  ? "bg-teal-50 text-teal-800 border-teal-300"
                                  : "bg-gray-100 text-gray-700 border-gray-300"
                              }`}
                            >
                              {en.status === "paid" ? "PG사 결제 완료" : "취소/환불됨"}
                            </span>
                            <span className="text-sm text-gray-600 font-mono">{en.id}</span>
                          </div>
                          <h3 className="text-lg font-bold text-gray-900">{en.courseTitle}</h3>
                          <div className="text-sm text-gray-600 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-teal-700" aria-hidden /> {en.spaceName}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-teal-700" aria-hidden /> {en.classDate} · {en.classTime}
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-gray-200 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm text-gray-600">결제 금액 ({en.quantity}명)</div>
                            <div className="text-lg font-black text-gray-900 whitespace-nowrap">
                              {en.totalAmount.toLocaleString()}원
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {en.status === "paid" && (
                              <button
                                type="button"
                                onClick={() => handleCancelEnrollment(en.id)}
                                className={`text-sm font-bold text-red-700 hover:text-red-800 underline ${FOCUS_RING}`}
                              >
                                수강 취소
                              </button>
                            )}
                            <Link
                              href={courseDetailHref(en.courseId)}
                              className={`text-sm font-bold text-teal-700 hover:underline ${FOCUS_RING}`}
                            >
                              상세 보기 →
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section
                id="panel-instructor"
                role="tabpanel"
                aria-labelledby="tab-instructor"
                className="space-y-6"
              >
                {/* 강사 정산 요약 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm">
                    <div className="text-sm text-gray-600">누적 수강료 결제액 (100%)</div>
                    <div className="text-2xl font-black text-gray-900 mt-1 whitespace-nowrap">
                      {totalGross.toLocaleString()}원
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm">
                    <div className="text-sm text-gray-600">플랫폼·공간 수수료 차감 (12%)</div>
                    <div className="text-2xl font-black text-gray-700 mt-1 whitespace-nowrap">
                      -{totalFee.toLocaleString()}원
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-teal-50 border border-teal-200 shadow-sm">
                    <div className="text-sm text-teal-800 font-bold flex items-center gap-1">
                      <Wallet className="w-4 h-4" aria-hidden /> 강사 정산 예정액 (88%)
                    </div>
                    <div className="text-2xl font-black text-teal-900 mt-1 whitespace-nowrap">
                      {totalNet.toLocaleString()}원
                    </div>
                  </div>
                </div>

                {myCourses.length === 0 ? (
                  <div className="p-12 rounded-2xl bg-white border border-gray-200 text-center space-y-4">
                    <p className="text-lg font-bold text-gray-900">개설 신청한 강의가 없습니다.</p>
                    <Link
                      href="/open/"
                      className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 text-white font-bold text-sm ${FOCUS_RING}`}
                    >
                      <PlusCircle className="w-4 h-4" aria-hidden /> 첫 강의 개설하기
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {myCourses.map((c) => {
                      const st = courseStatusLabel(c.status)
                      return (
                        <div
                          key={c.id}
                          className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4"
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-sm font-bold border ${st.cls}`}>
                                  {st.text}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full text-sm font-bold bg-gray-100 text-gray-800">
                                  {c.spaceName}
                                </span>
                                <span className="text-sm text-gray-600 flex items-center gap-1">
                                  <Clock className="w-4 h-4 text-teal-700" aria-hidden />
                                  {c.classDate} · {c.startTime} ~ {c.endTime}
                                </span>
                              </div>
                              <h3 className="text-lg font-bold text-gray-900">{c.title}</h3>
                              {c.rejectionReason && (
                                <p className="text-sm text-red-700 font-semibold">
                                  사유: {c.rejectionReason}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenRoster(c)}
                                className={`px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-bold text-gray-800 ${FOCUS_RING}`}
                              >
                                수강생 명단 ({c.currentStudents}/{c.maxStudents}명)
                              </button>
                              <Link
                                href={courseDetailHref(c.id)}
                                className={`px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-sm font-bold text-teal-800 border border-teal-200 ${FOCUS_RING}`}
                              >
                                상세 페이지
                              </Link>
                            </div>
                          </div>

                          {/* 회차별 정산 상태 및 지급 예정일 */}
                          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
                            <div>
                              <span className="text-gray-600 block">수강료 매출</span>
                              <strong className="text-gray-900 text-base whitespace-nowrap">
                                {c.grossSales.toLocaleString()}원
                              </strong>
                            </div>
                            <div>
                              <span className="text-gray-600 block">수수료 12% 제외 정산액</span>
                              <strong className="text-teal-800 text-base whitespace-nowrap">
                                {c.netPayout.toLocaleString()}원
                              </strong>
                            </div>
                            <div>
                              <span className="text-gray-600 block">정산 상태</span>
                              <strong className="text-gray-900">{settlementStatusLabel(c.settlementStatus)}</strong>
                            </div>
                            <div>
                              <span className="text-gray-600 block">지급 예정일 (확정 후 첫 수요일)</span>
                              <strong className="text-teal-800">{c.scheduledPayoutDate || "-"}</strong>
                            </div>
                          </div>

                          {/* 정산 계좌 정보 (뒤 4자리 마스킹만 표시) */}
                          <div className="pt-3 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2 text-gray-700">
                              <Wallet className="w-4 h-4 text-teal-700" aria-hidden />
                              <span>정산 입금 계좌:</span>
                              <strong className="text-gray-900">
                                {c.bankName} {c.accountNumberMasked}
                              </strong>
                              <span className="text-gray-600">(예금주: {c.accountHolderMasked})</span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => openEditAccount(c, e.currentTarget)}
                              className={`inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-bold self-start sm:self-auto ${FOCUS_RING}`}
                            >
                              <Edit3 className="w-4 h-4" aria-hidden /> 입금 계좌 변경 (비밀번호 확인)
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* 계좌 변경 모달 */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            ref={editModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-account-modal-title"
            className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-account-modal-title" className="text-lg font-bold text-gray-900">
                입금 계좌 변경
              </h2>
              <button
                type="button"
                aria-label="모달 닫기"
                onClick={closeEditAccount}
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-900 ${FOCUS_RING}`}
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>

            <p className="text-sm text-gray-600">
              현재 계좌: {editingCourse.bankName} {editingCourse.accountNumberMasked}
            </p>

            {editError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="modal-bank" className="text-sm font-bold text-gray-800 block">
                  은행 선택
                </label>
                <select
                  id="modal-bank"
                  value={editBank}
                  onChange={(e) => setEditBank(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                >
                  {KOREAN_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="modal-acc-num" className="text-sm font-bold text-gray-800 block">
                  새 계좌번호 (- 없이 숫자만)
                </label>
                <input
                  id="modal-acc-num"
                  type="text"
                  inputMode="numeric"
                  required
                  value={editAccNum}
                  onChange={(e) => setEditAccNum(e.target.value)}
                  placeholder="새 계좌번호 입력"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-mono ${FOCUS_RING}`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="modal-holder" className="text-sm font-bold text-gray-800 block">
                  예금주명
                </label>
                <input
                  id="modal-holder"
                  type="text"
                  required
                  value={editHolder}
                  onChange={(e) => setEditHolder(e.target.value)}
                  placeholder="실명 또는 법인명"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="modal-password" className="text-sm font-bold text-gray-800 block">
                  본인 확인 비밀번호
                </label>
                <input
                  id="modal-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="로그인 계정 비밀번호 입력"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditAccount}
                  className={`px-4 py-2.5 rounded-xl bg-gray-100 text-gray-800 text-sm font-bold ${FOCUS_RING}`}
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={savingAcc}
                  className={`px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold ${FOCUS_RING}`}
                >
                  {savingAcc ? "확인 중..." : "계좌 변경 저장"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 수강생 명단 모달 */}
      {rosterCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            ref={rosterModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="roster-modal-title"
            className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="roster-modal-title" className="text-lg font-bold text-gray-900">
                수강생 명단 · {rosterCourse.title}
              </h2>
              <button
                type="button"
                aria-label="명단 닫기"
                onClick={() => setRosterCourse(null)}
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-900 ${FOCUS_RING}`}
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>
            <p className="text-sm text-gray-600">
              ※ 개인정보 보호를 위해 수강생 연락처는 담당 강사에게만 표시되며, 수업 종료 후에는 자동으로 가려집니다.
            </p>
            {loadingRoster ? (
              <p className="text-sm text-gray-600 py-6 text-center">불러오는 중...</p>
            ) : rosterList.length === 0 ? (
              <p className="text-sm text-gray-600 py-6 text-center">아직 결제 완료된 수강생이 없습니다.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {rosterList.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between text-sm"
                  >
                    <div>
                      <div className="font-bold text-gray-900">
                        {r.studentName} ({r.quantity}명)
                      </div>
                      <div className="text-gray-600 font-mono">{r.studentPhone}</div>
                      {r.notes && <div className="text-gray-600 mt-0.5">메모: {r.notes}</div>}
                    </div>
                    <span className="font-bold text-teal-800">{r.status === "paid" ? "결제완료" : "취소됨"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <MogangFooter />
    </div>
  )
}

export default function MyClassesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          내 강의·정산 정보를 불러오는 중입니다...
        </div>
      }
    >
      <MyClassesContent />
    </Suspense>
  )
}
