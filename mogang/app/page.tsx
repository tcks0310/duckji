"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import {
  MapPin,
  CheckCircle2,
  ArrowRight,
  PlusCircle,
  CreditCard,
  Compass,
  Layers,
} from "lucide-react"
import {
  MogangHeader,
  MogangFooter,
  ClassCard,
  FeeCalculatorWidget,
  FOCUS_RING,
} from "@/components/mogang-ui"
import {
  CLASS_CATEGORIES,
  classesService,
} from "@/lib/classes-service"
import type { ModuCourse } from "@/types/classes"

export default function MogangHomePage() {
  const [courses, setCourses] = useState<ModuCourse[]>([])
  const [activeSpaceCount, setActiveSpaceCount] = useState<number>(1)
  const [maxPrice, setMaxPrice] = useState<number>(500000)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      classesService.getCourses(),
      classesService.getSpaces(),
      classesService.getConfig(),
    ])
      .then(([courseList, spaceList, cfg]) => {
        setCourses(courseList)
        setActiveSpaceCount(spaceList.length || cfg.activeSpaceCount || 1)
        if (cfg.businessConfig?.maxPrice) {
          setMaxPrice(cfg.businessConfig.maxPrice)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const categories = CLASS_CATEGORIES.filter((c) => c.id !== "all")

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="home" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-16">
        {/* 메인 첫 화면 히어로 (건물·호수 이름 없이 지역 '강동·고덕'만 표시) */}
        <section className="rounded-3xl bg-white border border-gray-200 p-6 sm:p-10 md:p-12 shadow-sm">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-sm font-bold">
              <MapPin className="w-4 h-4 text-teal-700 shrink-0" aria-hidden />
              <span>서울 강동·고덕 오프라인 클래스</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-[42px] font-black tracking-tight leading-[1.22] text-gray-900">
              배우고 싶은 걸, 가까운 곳에서
            </h1>

            <p className="text-base sm:text-lg text-gray-700 leading-relaxed">
              누구나 강의를 열고 누구나 배우는 모두의 강의, 모강.
              원데이 공예·드로잉부터 실무 세미나까지 가까운 전용 스튜디오에서 만나보세요.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/browse/"
                className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                <span>클래스 둘러보기</span>
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
              <Link
                href="/open/"
                className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-gray-50 text-gray-900 font-bold text-base border border-gray-300 transition-colors ${FOCUS_RING}`}
              >
                <PlusCircle className="w-4 h-4 text-teal-700" aria-hidden />
                <span>강의 열기</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 1. 이번 주 열리는 클래스 */}
        <section className="space-y-6" aria-labelledby="section-upcoming-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-sm font-bold text-teal-700">UPCOMING CLASSES</span>
              <h2
                id="section-upcoming-heading"
                className="text-2xl sm:text-3xl font-black text-gray-900 mt-1"
              >
                이번 주 열리는 클래스
              </h2>
            </div>
            <Link
              href="/browse/"
              className={`inline-flex items-center gap-1 text-base font-bold text-teal-700 hover:text-teal-800 self-start sm:self-auto ${FOCUS_RING}`}
            >
              전체 클래스 보기 <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-2xl bg-white border border-gray-200 animate-pulse p-6"
                />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="rounded-2xl bg-white border border-gray-200 p-10 text-center space-y-4">
              <p className="text-lg font-bold text-gray-900">
                현재 모집 중인 클래스가 없습니다.
              </p>
              <p className="text-base text-gray-600 max-w-md mx-auto">
                첫 번째 클래스를 개설하고 수강생을 모집해 보세요. 관리자 승인 후 이곳에 노출됩니다.
              </p>
              <div className="pt-2">
                <Link
                  href="/open/"
                  className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold transition-colors ${FOCUS_RING}`}
                >
                  <PlusCircle className="w-4 h-4" aria-hidden />
                  강의 열기 신청
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {courses.slice(0, 6).map((course) => (
                <ClassCard
                  key={course.id}
                  course={course}
                  hideExactBuildingOnBadge={true}
                />
              ))}
            </div>
          )}
        </section>

        {/* 2. 분야 바로가기 */}
        <section className="space-y-6" aria-labelledby="section-categories-heading">
          <div>
            <span className="text-sm font-bold text-teal-700">CATEGORIES</span>
            <h2
              id="section-categories-heading"
              className="text-2xl sm:text-3xl font-black text-gray-900 mt-1"
            >
              분야 바로가기
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/browse/?category=${encodeURIComponent(cat.id)}`}
                className={`group p-5 rounded-2xl bg-white border border-gray-200 hover:border-teal-700 shadow-sm transition-all flex items-start justify-between gap-3 ${FOCUS_RING}`}
              >
                <div className="space-y-1 min-w-0">
                  <h3 className="text-base font-bold text-gray-900 group-hover:text-teal-700 transition-colors">
                    {cat.label}
                  </h3>
                  <p className="text-sm text-gray-600">{cat.desc}</p>
                </div>
                <ArrowRight
                  className="w-5 h-5 text-gray-400 group-hover:text-teal-700 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </section>

        {/* 3. 강의 여는 법 (강사 안내 4단계 + 수수료 12% 정산 시뮬레이터) */}
        <section className="space-y-8 pt-4" aria-labelledby="section-instructor-heading">
          <div className="space-y-2">
            <span className="text-sm font-bold text-teal-700">FOR INSTRUCTORS</span>
            <h2
              id="section-instructor-heading"
              className="text-2xl sm:text-3xl font-black text-gray-900"
            >
              강의 여는 법
            </h2>
            <p className="text-base text-gray-700">
              초기 대관료 부담 없이 강의를 열고, 수강료 결제액에서 수수료 12%를 뺀 금액(88%)을 정산받으세요.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "STEP 01",
                title: "장소·일정 선택",
                desc: "운영 중인 전용 강의 공간과 희망 날짜, 시작·종료 시간을 선택합니다.",
              },
              {
                step: "STEP 02",
                title: "수강료 직접 책정",
                desc: "1인 최소 5,000원부터 100원 단위로 강사가 직접 수강료와 모집 인원을 설정합니다.",
              },
              {
                step: "STEP 03",
                title: "승인 및 PG사 안전결제",
                desc: "관리자 검토·승인 후 모집이 시작되며, 수강생은 카드·계좌이체로 안전하게 결제합니다.",
              },
              {
                step: "STEP 04",
                title: "수수료 12% 제외 정산",
                desc: "수업 종료 3일 후 정산 금액이 확정되며, 확정 후 첫 수요일에 등록 계좌로 입금됩니다.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2.5"
              >
                <span className="inline-block px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 text-sm font-bold">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <FeeCalculatorWidget maxCapacity={16} maxPrice={maxPrice} />
        </section>

        {/* 4. 장소 안내 (메인에서는 지역 '강동·고덕'만 표기하고, 상세 주소·호수는 /spaces 에서 안내) */}
        <section className="space-y-6" aria-labelledby="section-venue-heading">
          <div className="rounded-3xl bg-white border border-gray-200 p-6 sm:p-10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-teal-700">
                <Compass className="w-4 h-4" aria-hidden />
                <span>SPACE GUIDE · 서울 강동·고덕</span>
              </div>
              <h2
                id="section-venue-heading"
                className="text-2xl sm:text-3xl font-black text-gray-900"
              >
                강동·고덕 전용 크리에이티브 스튜디오 ({activeSpaceCount}개 공간 운영)
              </h2>
              <p className="text-base text-gray-700 leading-relaxed">
                최대 16명까지 수용 가능한 쾌적한 테이블·화이트보드·무선 Wi-Fi 완비 공간에서 원데이 클래스와 소규모 모임을 진행할 수 있습니다. 정확한 위치와 시설 안내는 장소 안내 페이지에서 확인하세요.
              </p>
              <div className="flex flex-wrap gap-3 pt-1 text-sm text-gray-700">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden />
                  최대 16명 수용
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CreditCard className="w-4 h-4 text-teal-700" aria-hidden />
                  선납 대관료 0원
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Layers className="w-4 h-4 text-teal-700" aria-hidden />
                  테이블·화이트보드·Wi-Fi 구비
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <Link
                href="/spaces/"
                className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                <span>장소 안내 자세히 보기</span>
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MogangFooter />
    </div>
  )
}
