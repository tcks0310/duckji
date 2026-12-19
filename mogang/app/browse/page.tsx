"use client"

import React, { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Search, Filter, PlusCircle } from "lucide-react"
import { MogangHeader, MogangFooter, ClassCard, FOCUS_RING } from "@/components/mogang-ui"
import { CLASS_CATEGORIES, classesService } from "@/lib/classes-service"
import type { GangdongSpace, ModuCourse } from "@/types/classes"

function BrowseContent() {
  const searchParams = useSearchParams()
  const initialCat = searchParams.get("category") || "all"
  const initialSpace = searchParams.get("spaceId") || "all"

  const [category, setCategory] = useState<string>(initialCat)
  const [spaceId, setSpaceId] = useState<string>(initialSpace)
  const [query, setQuery] = useState("")
  const [courses, setCourses] = useState<ModuCourse[]>([])
  const [spaces, setSpaces] = useState<GangdongSpace[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    classesService.getSpaces().then(setSpaces).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    classesService
      .getCourses({ category, spaceId, q: query })
      .then((list) => setCourses(list))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false))
  }, [category, spaceId, query])

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="browse" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <span className="text-sm font-bold text-teal-700">CLASS DIRECTORY</span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
            클래스 둘러보기
          </h1>
          <p className="text-base text-gray-600 mt-1">
            관심 있는 분야의 클래스를 찾아보고 바로 수강 신청해 보세요.
          </p>
        </div>

        {/* 검색 및 공간 필터 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-2xl bg-white border border-gray-200 shadow-sm">
          <div className="md:col-span-2 relative min-w-0">
            <label htmlFor="browse-search-input" className="sr-only">
              강의명, 강사명, 키워드 검색
            </label>
            <Search
              className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden
            />
            <input
              id="browse-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="강의명, 강사명, 키워드로 검색..."
              className={`w-full min-w-0 pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
            />
          </div>

          <div className="relative min-w-0">
            <label htmlFor="browse-space-select" className="sr-only">
              장소 선택
            </label>
            <Filter
              className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden
            />
            <select
              id="browse-space-select"
              value={spaceId}
              onChange={(e) => setSpaceId(e.target.value)}
              className={`w-full min-w-0 pl-10 pr-8 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
            >
              <option value="all">전체 장소 ({spaces.length || 1}개 운영)</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (최대 {s.capacity}명)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 분야 탭 */}
        <div
          role="tablist"
          aria-label="강의 분야 필터"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {CLASS_CATEGORIES.map((c) => {
            const active = category === c.id
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(c.id)}
                className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap border transition-all ${FOCUS_RING} ${
                  active
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:text-gray-900"
                }`}
              >
                {c.label}
              </button>
            )
          })}
        </div>

        {/* 클래스 목록 */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl bg-white border border-gray-200 animate-pulse"
              />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-16 rounded-2xl bg-white border border-gray-200 space-y-4 px-4">
            <p className="text-gray-900 font-bold text-lg">
              조건에 맞는 모집 중인 클래스가 없습니다.
            </p>
            <p className="text-base text-gray-600">
              원하는 주제의 클래스를 직접 개설하고 수강생을 모집해 보세요.
            </p>
            <Link
              href="/open/"
              className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold transition-colors ${FOCUS_RING}`}
            >
              <PlusCircle className="w-4 h-4" aria-hidden /> 강의 열기
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <ClassCard key={course.id} course={course} />
            ))}
          </div>
        )}

        {/* 하단 강사 개설 안내 배너 */}
        <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-gray-900">
              직접 강의를 열고 싶으신가요?
            </h2>
            <p className="text-sm text-gray-600">
              1인 최소 5,000원부터 자유롭게 수강료를 정하고, 수수료 12%를 뺀 금액을 정산받으세요.
            </p>
          </div>
          <Link
            href="/open/"
            className={`inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm whitespace-nowrap transition-colors ${FOCUS_RING}`}
          >
            <PlusCircle className="w-4 h-4" aria-hidden /> 강의 열기 신청
          </Link>
        </div>
      </main>

      <MogangFooter />
    </div>
  )
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          클래스 목록을 불러오는 중입니다...
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  )
}
