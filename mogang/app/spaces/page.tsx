"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { MapPin, Users, CheckCircle2, ArrowRight, Building2 } from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import { classesService, DEFAULT_STUDIO_IMAGE } from "@/lib/classes-service"
import type { GangdongSpace } from "@/types/classes"

export default function SpacesPage() {
  const [spaces, setSpaces] = useState<GangdongSpace[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    classesService
      .getSpaces()
      .then((list) => setSpaces(list))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="spaces" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-sm font-bold">
            <Building2 className="w-4 h-4 text-teal-700" aria-hidden />
            <span>서울 강동·고덕 전용 강의 공간 ({spaces.length || 1}개 운영)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            장소 안내
          </h1>
          <p className="text-base text-gray-700 max-w-2xl leading-relaxed">
            초기 선납 대관료 없이 클래스를 개설할 수 있는 전용 스튜디오입니다.
            수강생 결제 금액에서 수수료 12%를 뺀 금액을 강사님께 정산해 드립니다.
          </p>
        </div>

        {loading ? (
          <div className="h-96 rounded-2xl bg-white border border-gray-200 animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 gap-8">
            {spaces.map((space) => (
              <article
                key={space.id}
                className="min-w-0 rounded-2xl bg-white border border-gray-200 overflow-hidden shadow-sm flex flex-col md:flex-row"
              >
                <div className="relative md:w-2/5 h-64 md:h-auto bg-gray-100 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={space.imageUrl || DEFAULT_STUDIO_IMAGE}
                    alt={space.name}
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-gray-950/85 via-gray-900/25 to-transparent"
                  />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 rounded-full text-sm font-bold bg-teal-800 text-white shadow-sm">
                      {space.badge}
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-sm text-white font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-teal-200" aria-hidden />
                      {space.floor}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-gray-900/80 px-2.5 py-1 rounded-lg">
                      <Users className="w-4 h-4 text-teal-200" aria-hidden /> 최대 {space.capacity}명
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-8 md:w-3/5 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-2xl font-black text-gray-900">{space.name}</h2>
                      <p className="text-sm text-gray-600 mt-1">
                        주소: {space.address}
                      </p>
                      <p className="text-sm text-teal-800 font-semibold mt-1">
                        추천 분야: {space.recommendedFor}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
                      <div className="text-sm text-gray-600 font-semibold">공간 이용 및 정산 정책</div>
                      <div className="text-base font-bold text-gray-900">
                        {space.hourlyGuide}
                      </div>
                    </div>

                    {space.amenities.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-sm font-bold text-gray-700">구비 시설</div>
                        <div className="flex flex-wrap gap-2">
                          {space.amenities.map((am) => (
                            <span
                              key={am}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900 font-semibold"
                            >
                              <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden />
                              {am}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/browse/?spaceId=${encodeURIComponent(space.id)}`}
                      className={`text-sm font-bold text-gray-700 hover:text-teal-700 underline underline-offset-4 ${FOCUS_RING}`}
                    >
                      이 장소에서 열리는 클래스 보기
                    </Link>
                    <Link
                      href={`/open/?spaceId=${encodeURIComponent(space.id)}`}
                      className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors ${FOCUS_RING}`}
                    >
                      이 장소에서 강의 열기 <ArrowRight className="w-4 h-4" aria-hidden />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <MogangFooter />
    </div>
  )
}
