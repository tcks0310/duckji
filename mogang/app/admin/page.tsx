"use client"

import React, { useEffect, useState } from "react"
import { CheckCircle2, XCircle, RefreshCw, ShieldCheck, Wallet } from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import { classesService } from "@/lib/classes-service"
import type { CourseStatus, ModuCourse, SettlementStatus } from "@/types/classes"

export default function MogangAdminPage() {
  const [courses, setCourses] = useState<ModuCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [filter, setFilter] = useState<CourseStatus | "all">("all")

  const load = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const list = await classesService.adminListCourses()
      setCourses(list)
    } catch (err: any) {
      setErrorMsg(err?.message || "관리자 권한이 필요합니다.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleStatus = async (courseId: string, status: CourseStatus) => {
    const reason =
      status === "rejected"
        ? window.prompt("반려 사유를 입력해 주세요 (선택):") || undefined
        : undefined
    try {
      await classesService.adminSetStatus(courseId, status, reason)
      await load()
    } catch (err: any) {
      alert(err?.message || "상태 변경에 실패했습니다.")
    }
  }

  const handleSettlement = async (courseId: string, settlementStatus: SettlementStatus) => {
    try {
      await classesService.adminSetSettlement(courseId, settlementStatus)
      await load()
    } catch (err: any) {
      alert(err?.message || "정산 상태 변경에 실패했습니다.")
    }
  }

  const filtered = filter === "all" ? courses : courses.filter((c) => c.status === filter)

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="my" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700">
              <ShieldCheck className="w-4 h-4" aria-hidden /> MOGANG ADMIN
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
              강의 개설 승인 · 정산 관리
            </h1>
            <p className="text-sm text-gray-600 mt-0.5">
              개설 신청(`pending`)된 강의를 승인(`open`)해야만 공개 목록에 노출됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-gray-300 text-sm font-bold text-gray-800 hover:bg-gray-50 ${FOCUS_RING}`}
          >
            <RefreshCw className="w-4 h-4" aria-hidden /> 새로고침
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: "all", label: `전체 (${courses.length})` },
            { id: "pending", label: `승인 대기 (${courses.filter((c) => c.status === "pending").length})` },
            { id: "open", label: "모집중" },
            { id: "completed", label: "수업종료" },
            { id: "rejected", label: "반려됨" },
            { id: "canceled", label: "폐강" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as any)}
              className={`px-3.5 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-colors ${FOCUS_RING} ${
                filter === t.id
                  ? "bg-teal-700 text-white"
                  : "bg-white text-gray-700 border border-gray-300 hover:text-gray-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {errorMsg ? (
          <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
            {errorMsg}
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-gray-600 text-base">목록을 불러오는 중입니다...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-gray-200 text-center text-gray-600 text-base">
            해당 상태의 강의가 없습니다.
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="px-2.5 py-0.5 rounded-full font-bold bg-gray-100 text-gray-800">
                        상태: {c.status}
                      </span>
                      <span className="text-gray-600">
                        {c.spaceName} · {c.classDate} ({c.startTime}~{c.endTime})
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">{c.title}</h2>
                    <p className="text-sm text-gray-600">
                      강사: {c.instructorName} ({c.businessType === "business" ? "사업자" : "개인"}) · 1인{" "}
                      {c.price.toLocaleString()}원 · 신청 {c.currentStudents}/{c.maxStudents}명 (최소 {c.minStudents}명)
                    </p>
                    <p className="text-sm text-gray-600">
                      정산 계좌(마스킹): {c.bankName} {c.accountNumberMasked} ({c.accountHolderMasked})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {c.status !== "open" && (
                      <button
                        type="button"
                        onClick={() => handleStatus(c.id, "open")}
                        className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold ${FOCUS_RING}`}
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden /> 승인 (open)
                      </button>
                    )}
                    {c.status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => handleStatus(c.id, "rejected")}
                        className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-sm font-bold ${FOCUS_RING}`}
                      >
                        <XCircle className="w-4 h-4" aria-hidden /> 반려
                      </button>
                    )}
                    {c.status === "open" && (
                      <button
                        type="button"
                        onClick={() => handleStatus(c.id, "completed")}
                        className={`px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-bold ${FOCUS_RING}`}
                      >
                        수업종료 처리
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex flex-wrap items-center gap-4 text-gray-700">
                    <span>총 결제액: <strong>{c.grossSales.toLocaleString()}원</strong></span>
                    <span>수수료(12%): <strong>-{c.platformFee.toLocaleString()}원</strong></span>
                    <span className="text-teal-800">정산액(88%): <strong>{c.netPayout.toLocaleString()}원</strong></span>
                    <span>지급 예정일: <strong>{c.scheduledPayoutDate}</strong></span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-teal-700" aria-hidden />
                    <span className="text-gray-600">정산 상태 기록:</span>
                    {(["accumulating", "confirmed", "paid"] as SettlementStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleSettlement(c.id, st)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-sm ${FOCUS_RING} ${
                          c.settlementStatus === st
                            ? "bg-teal-700 text-white"
                            : "bg-gray-100 text-gray-700 hover:text-gray-900"
                        }`}
                      >
                        {st === "accumulating" ? "적립중" : st === "confirmed" ? "확정" : "지급완료"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <MogangFooter />
    </div>
  )
}
