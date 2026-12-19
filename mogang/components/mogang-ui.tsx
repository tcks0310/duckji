"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Calculator,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  LogOut,
  User,
  ExternalLink,
} from "lucide-react"
import type { ModuCourse } from "@/types/classes"
import {
  calculateSettlement,
  categoryLabel,
  courseDetailHref,
  DEFAULT_CLASS_IMAGE,
  MIN_CLASS_PRICE,
  MAX_CLASS_PRICE,
} from "@/lib/classes-service"
import { getSessionMember, logoutMember, type MogangMember } from "@/lib/auth"

// WCAG 2.1 AA 공통 포커스 링 (2px 민트)
export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 focus-visible:ring-offset-white"

export function MogangHeader({
  activeTab,
}: {
  activeTab: "home" | "browse" | "spaces" | "open" | "my" | "login" | "legal"
}) {
  const [member, setMember] = useState<MogangMember | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    getSessionMember()
      .then((m) => setMember(m))
      .finally(() => setLoaded(true))
  }, [])

  const handleLogout = async () => {
    await logoutMember()
    setMember(null)
    window.location.href = "/"
  }

  const tabs = [
    { id: "home", label: "홈", href: "/" },
    { id: "browse", label: "클래스 찾기", href: "/browse/" },
    { id: "spaces", label: "장소 안내", href: "/spaces/" },
    { id: "open", label: "강의 열기", href: "/open/" },
    { id: "my", label: "내 강의·정산", href: "/my/" },
  ] as const

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200">
      <div className="max-w-[1080px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-3.5">
          {/* 모강 텍스트 워드마크 + 작은 부제 '모두의 강의' */}
          <Link
            href="/"
            className={`inline-flex items-baseline gap-2.5 rounded-lg py-1 pr-2 ${FOCUS_RING}`}
          >
            <span className="text-2xl sm:text-[26px] font-black tracking-tight text-gray-900">
              모강
            </span>
            <span className="text-sm font-bold text-teal-700">
              모두의 강의
            </span>
          </Link>

          {/* 우측 로그인 / 회원 상태 */}
          <div className="flex items-center gap-2">
            {loaded && member ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/my/"
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors ${FOCUS_RING}`}
                >
                  <User className="w-4 h-4 text-teal-700" aria-hidden />
                  <span className="max-w-[110px] truncate">{member.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors ${FOCUS_RING}`}
                >
                  <LogOut className="w-4 h-4" aria-hidden />
                  <span className="hidden sm:inline">로그아웃</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login/"
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold text-white bg-teal-700 hover:bg-teal-800 transition-colors ${FOCUS_RING}`}
              >
                <User className="w-4 h-4" aria-hidden />
                <span>로그인</span>
              </Link>
            )}
          </div>
        </div>

        {/* 네비게이션 탭 바 (모바일 가로 스크롤 + 우측 끝 페이드) */}
        <div className="relative border-t border-gray-100">
          <nav
            aria-label="모강 주요 메뉴"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2 pr-10"
          >
            {tabs.map((t) => {
              const active = activeTab === t.id
              return (
                <Link
                  key={t.id}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`px-3.5 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-colors ${FOCUS_RING} ${
                    active
                      ? "bg-teal-700 text-white"
                      : "text-gray-700 hover:text-gray-900 hover:bg-gray-100"
                  }`}
                >
                  {t.label}
                </Link>
              )
            })}
          </nav>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-white to-transparent sm:hidden"
          />
        </div>
      </div>
    </header>
  )
}

export function MogangFooter() {
  return (
    <footer className="mt-20 border-t border-gray-200 bg-white text-[#1f2937]">
      <div className="max-w-[1080px] mx-auto px-4 sm:px-6 py-12 space-y-6">
        {/* 상단 워드마크 및 약관 링크 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xl font-black text-gray-900">모강</span>
            <span className="text-sm font-bold text-teal-700">모두의 강의 (MOGANG)</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link
              href="/terms/"
              className={`font-semibold text-gray-700 hover:text-teal-700 underline-offset-4 hover:underline ${FOCUS_RING}`}
            >
              서비스 이용약관
            </Link>
            <span className="text-gray-300" aria-hidden>|</span>
            <Link
              href="/privacy/"
              className={`font-bold text-gray-900 hover:text-teal-700 underline-offset-4 hover:underline ${FOCUS_RING}`}
            >
              개인정보처리방침
            </Link>
            <span className="text-gray-300" aria-hidden>|</span>
            <a
              href="https://www.ftc.go.kr/bizCommPop.do?wrkr_no=8738103909"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 font-medium text-gray-700 hover:text-teal-700 underline-offset-4 hover:underline ${FOCUS_RING}`}
            >
              <span>사업자정보확인</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden />
            </a>
          </div>
        </div>

        {/* 통신판매중개 고지 */}
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-700 leading-relaxed">
          <p className="font-bold text-gray-900">
            주식회사 시야는 통신판매중개자이며 수업의 당사자는 강사입니다.
          </p>
          <p className="mt-1 text-gray-700">
            각 강의의 일정·커리큘럼·진행 및 환불에 관한 의무와 책임은 강의를 개설한 강사에게 있습니다.
          </p>
        </div>

        {/* 운영사 주식회사 시야 사업자 정보 (덕지 바닥글 정보 동일 재사용) */}
        <div className="space-y-1.5 text-sm text-gray-700 leading-relaxed">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span><strong>상호명:</strong> 주식회사 시야 (SIAA Co., Ltd.)</span>
            <span><strong>대표자:</strong> 이예인</span>
            <span><strong>사업자등록번호:</strong> 873-81-03909</span>
            <span><strong>법인등록번호:</strong> 151111-0010427</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span><strong>주소:</strong> 충청북도 충주시 애향로 10, 3층 (서울 지점: 서울특별시 강동구 고덕비즈밸리로 51)</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <strong>대표전화:</strong>{" "}
              <a href="tel:010-8894-2349" className="underline hover:text-teal-700">
                010-8894-2349
              </a>
            </span>
            <span>
              <strong>공식 이메일:</strong>{" "}
              <a href="mailto:inc.siaa@gmail.com" className="underline hover:text-teal-700">
                inc.siaa@gmail.com
              </a>
            </span>
            <span>
              <strong>공식 웹사이트:</strong>{" "}
              <a
                href="https://www.siaa.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-teal-700"
              >
                www.siaa.kr
              </a>
            </span>
          </div>
          <p className="pt-2 text-sm text-gray-600">
            © 2026 SIAA Co., Ltd. (MOGANG) All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}

export function ClassCard({
  course,
  hideExactBuildingOnBadge = false,
}: {
  course: ModuCourse
  hideExactBuildingOnBadge?: boolean
}) {
  const remaining = Math.max(0, course.maxStudents - course.currentStudents)
  const isSoldOut = remaining === 0 || course.status === "closed"
  const thumb = course.thumbnailUrl || DEFAULT_CLASS_IMAGE
  const locationLabel = hideExactBuildingOnBadge ? "서울 강동·고덕" : course.spaceName

  return (
    <Link
      href={courseDetailHref(course.id)}
      className={`group min-w-0 flex flex-col rounded-2xl bg-white border border-gray-200 hover:border-teal-700 overflow-hidden transition-all shadow-sm hover:shadow-md ${FOCUS_RING}`}
    >
      <div className="relative h-48 overflow-hidden bg-gray-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumb}
          alt={course.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-gray-950/85 via-gray-900/30 to-transparent"
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full text-sm font-bold bg-white/95 text-teal-800 shadow-sm">
            {categoryLabel(course.category)}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          {isSoldOut ? (
            <span className="px-2.5 py-1 rounded-full text-sm font-bold bg-gray-900 text-white">
              모집마감
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-sm font-bold bg-teal-800 text-white shadow-sm">
              잔여 {remaining}석
            </span>
          )}
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-sm text-white font-semibold drop-shadow">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-4 h-4 text-teal-200 shrink-0" aria-hidden />
            <span className="truncate">{locationLabel}</span>
          </span>
          <span className="shrink-0 ml-2">{course.instructorName}</span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-1.5 min-w-0">
          <h3 className="text-lg font-bold text-gray-900 group-hover:text-teal-700 transition-colors line-clamp-2 leading-snug">
            {course.title}
          </h3>
          <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
            {course.subtitle}
          </p>
        </div>

        <div className="space-y-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap items-center justify-between text-sm text-gray-600 gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-teal-700" aria-hidden />
              {course.classDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-teal-700" aria-hidden />
              {course.startTime && course.endTime
                ? `${course.startTime} ~ ${course.endTime}`
                : course.classTime}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-4 h-4 text-gray-500" aria-hidden />
              {course.currentStudents}/{course.maxStudents}명
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1 gap-2">
            <div className="min-w-0">
              <span className="text-sm text-gray-600 block">1인 수강료</span>
              <span className="text-xl font-black text-gray-900 whitespace-nowrap">
                {course.price.toLocaleString()}원
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-teal-700 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
              자세히 보기 <ArrowRight className="w-4 h-4" aria-hidden />
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

export function FeeCalculatorWidget({
  defaultPrice = 35000,
  defaultStudents = 8,
  maxCapacity = 16,
  maxPrice = MAX_CLASS_PRICE,
  compact = false,
}: {
  defaultPrice?: number
  defaultStudents?: number
  maxCapacity?: number
  maxPrice?: number
  compact?: boolean
}) {
  const [priceInput, setPriceInput] = useState<string>(String(defaultPrice))
  const [studentsInput, setStudentsInput] = useState<string>(String(defaultStudents))

  const price = Number(priceInput)
  const students = Number(studentsInput)

  const errors: string[] = []
  if (
    !priceInput.trim() ||
    !Number.isSafeInteger(price) ||
    price < MIN_CLASS_PRICE ||
    price > maxPrice ||
    price % 100 !== 0
  ) {
    errors.push(
      `1인 수강료는 ${MIN_CLASS_PRICE.toLocaleString()}원 ~ ${maxPrice.toLocaleString()}원 사이의 100원 단위 정수만 입력할 수 있습니다.`
    )
  }
  if (!studentsInput.trim() || !Number.isSafeInteger(students) || students < 1 || students > maxCapacity) {
    errors.push(`예상 수강 인원은 1명 ~ ${maxCapacity}명(공간 수용 인원) 사이로 설정해 주세요.`)
  }

  const isValid = errors.length === 0
  const gross = isValid ? price * students : 0
  const calc = calculateSettlement(gross)

  return (
    <div
      className={`min-w-0 rounded-2xl bg-white border border-gray-200 shadow-sm ${
        compact ? "p-5" : "p-6 sm:p-7"
      } space-y-5`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
            <Calculator className="w-5 h-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-gray-900">
              강사 정산 시뮬레이터
            </h3>
            <p className="text-sm text-gray-600">
              1인 최소 5,000원부터 · 수수료 12%를 뺀 금액을 정산
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-sm font-bold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap shrink-0">
          수수료 12% 제외 정산
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2 min-w-0">
          <label
            htmlFor="calc-price-number"
            className="text-sm font-bold text-gray-800 flex justify-between gap-2"
          >
            <span>1인 수강료 설정</span>
            <span className="text-teal-700 font-extrabold whitespace-nowrap">
              {Number.isFinite(price) ? price.toLocaleString() : 0}원
            </span>
          </label>
          <input
            id="calc-price-range"
            type="range"
            min={MIN_CLASS_PRICE}
            max={Math.min(150000, maxPrice)}
            step={1000}
            aria-label="1인 수강료 슬라이더"
            aria-valuetext={`${Number.isFinite(price) ? price.toLocaleString() : 0}원`}
            value={Math.min(Math.max(Number.isFinite(price) ? price : MIN_CLASS_PRICE, MIN_CLASS_PRICE), 150000)}
            onChange={(e) => setPriceInput(e.target.value)}
            className={`w-full accent-teal-700 cursor-pointer ${FOCUS_RING}`}
          />
          <div className="flex items-center gap-2">
            <input
              id="calc-price-number"
              type="number"
              min={MIN_CLASS_PRICE}
              max={maxPrice}
              step={100}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-bold ${FOCUS_RING}`}
            />
            <span className="text-sm text-gray-700 shrink-0">원</span>
          </div>
        </div>

        <div className="space-y-2 min-w-0">
          <label
            htmlFor="calc-students-number"
            className="text-sm font-bold text-gray-800 flex justify-between gap-2"
          >
            <span>예상 수강생 인원</span>
            <span className="text-teal-700 font-extrabold whitespace-nowrap">
              {Number.isFinite(students) ? students : 0}명 (최대 {maxCapacity}명)
            </span>
          </label>
          <input
            id="calc-students-range"
            type="range"
            min={1}
            max={maxCapacity}
            step={1}
            aria-label="예상 수강생 인원 슬라이더"
            aria-valuetext={`${Number.isFinite(students) ? students : 0}명`}
            value={Math.min(Math.max(Number.isFinite(students) ? students : 1, 1), maxCapacity)}
            onChange={(e) => setStudentsInput(e.target.value)}
            className={`w-full accent-teal-700 cursor-pointer ${FOCUS_RING}`}
          />
          <div className="flex items-center gap-2">
            <input
              id="calc-students-number"
              type="number"
              min={1}
              max={maxCapacity}
              value={studentsInput}
              onChange={(e) => setStudentsInput(e.target.value)}
              className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-bold ${FOCUS_RING}`}
            />
            <span className="text-sm text-gray-700 shrink-0">명</span>
          </div>
        </div>
      </div>

      {!isValid ? (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm space-y-1"
        >
          {errors.map((err, i) => (
            <p key={i} className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden />
              <span>{err}</span>
            </p>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 min-w-0">
            <div className="text-sm text-gray-600">총 수강료 결제액 (100%)</div>
            <div className="text-lg font-bold text-gray-900 mt-1 whitespace-nowrap">
              {calc.grossAmount.toLocaleString()}원
            </div>
          </div>
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 min-w-0">
            <div className="text-sm text-gray-600">플랫폼·공간 수수료 (12%)</div>
            <div className="text-lg font-bold text-gray-700 mt-1 whitespace-nowrap">
              -{calc.feeAmount.toLocaleString()}원
            </div>
          </div>
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 min-w-0">
            <div className="text-sm text-teal-800 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" aria-hidden /> 강사 정산 예정액 (88%)
            </div>
            <div className="text-xl font-black text-teal-900 mt-1 whitespace-nowrap">
              {calc.netAmount.toLocaleString()}원
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
