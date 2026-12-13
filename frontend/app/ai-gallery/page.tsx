import type { Metadata } from "next"
import { Sparkles } from "lucide-react"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { AiGalleryClient } from "@/components/ai-gallery/ai-gallery-client"

export const metadata: Metadata = {
  title: "AI 덕지 갤러리",
  description:
    "흰 벽과 깔끔한 주광색 조명의 약 100평 3D 전시장에서 AI 작품을 감상하세요. 바닥의 화살표를 따라 안쪽 전시실까지 걸어 들어가고, 자동 관람으로 작품을 차례로 만날 수 있어요.",
  alternates: { canonical: "https://www.duckji.com/ai-gallery/" },
  openGraph: {
    type: "website",
    title: "AI 덕지 갤러리 | DUCKJI",
    description: "약 100평 3D 가상 전시장 · AI 작품 21점 · 바닥 화살표 동선과 자동 관람",
    url: "https://www.duckji.com/ai-gallery/",
  },
}

export default function AiGalleryPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="ai-gallery" />
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-6 pb-24 space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-cyan-500/15 text-cyan-300 border border-cyan-400/35">
            <Sparkles className="w-3.5 h-3.5" />
            AI DUCKJI GALLERY
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">AI 덕지 갤러리</h1>
          <p className="text-sm text-zinc-300 break-keep">
            약 100평(14m × 24m) 3D 전시장에 AI 작품을 걸었어요. 바닥의 주황색 화살표를 누르면 1전시실에서 메인 홀까지 안쪽으로 이동하고,
            액자를 누르면 작품 앞으로 다가가요. 가만히 두면 자동 관람으로 작품을 하나씩 계속 보여 드려요.
          </p>
        </header>
        <AiGalleryClient />
      </main>
      <Footer />
    </div>
  )
}
