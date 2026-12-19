"use client"

import React, { Suspense } from "react"
import { ClassDetailView } from "../page"

export default function ClassDynamicPage({ params }: { params: { id: string } }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          강의 상세 정보를 불러오는 중입니다...
        </div>
      }
    >
      <ClassDetailView initialId={params.id} />
    </Suspense>
  )
}
