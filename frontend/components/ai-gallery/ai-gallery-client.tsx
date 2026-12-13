"use client"

import dynamic from "next/dynamic"

// three.js 전시장은 브라우저에서만 불러옴 (정적 빌드 시 서버 렌더링 제외, 첫 화면 용량 절약)
const GalleryExperience = dynamic(() => import("./gallery-experience"), {
  ssr: false,
  loading: () => (
    <div className="h-[72vh] min-h-[480px] max-h-[860px] rounded-2xl border border-zinc-800 bg-[#f2f2f0] grid place-items-center text-sm font-semibold text-zinc-500">
      AI 덕지 갤러리 전시장을 여는 중...
    </div>
  ),
})

export function AiGalleryClient() {
  return <GalleryExperience />
}
