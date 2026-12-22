import type { Metadata } from "next"
import { Sparkles } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { AiGalleryClient } from "@/components/ai-gallery/ai-gallery-client"

export const metadata: Metadata = {
  title: "덕지 갤러리 — 400평 3D 가상 전시장",
  description:
    "약 400평(22m × 60m) 규모의 롱 홀 3D 가상 전시장에서 48개 전시 자리, 미니어처 쇼케이스, IITERNITI 공식 MV 대형 미디어 월을 감상하세요. AINOV KOREA 공식 파트너.",
  alternates: { canonical: "https://www.duckji.com/community/exhibition/" },
  openGraph: {
    type: "website",
    title: "덕지 갤러리 — 400평 3D 가상 전시장 | DUCKJI × AINOV KOREA",
    description: "약 400평 3D 가상 전시장 · 48개 전시 자리 · 대형 미디어 월 · 쇼케이스 · AINOV KOREA 공식 파트너",
    url: "https://www.duckji.com/community/exhibition/",
  },
}

export default function AiGalleryPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="community" itemId="exhibition" />
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-6 pb-24 space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-400/35">
            <Sparkles className="w-3.5 h-3.5" />
            DUCKJI GALLERY × AINOV KOREA
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">덕지 갤러리</h1>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 break-keep">
            약 400평(22m × 60m) 규모의 롱 홀 3D 전시장에서 총 48개 전시 자리(벽면 액자 42점 · 미니어처 쇼케이스 6점), 중앙 바이올린 조소대, 그리고 작품 3개 분량의 대형 미디어 월(IITERNITI ‘영에서’ Official MV)을 감상하세요.
          </p>
        </header>
        <AiGalleryClient />
      </main>
      <Footer />
    </div>
  )
}
