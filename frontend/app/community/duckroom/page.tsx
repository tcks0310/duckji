import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { DuckroomApp } from "@/components/duckroom/DuckroomApp"

export const metadata: Metadata = {
  title: "덕룸 — 나만의 굿즈 진열장 쇼룸",
  description:
    "덕지 스토어에서 구매한 굿즈와 미니어처를 나만의 진열장에 전시하고 덕캐·조명·스킨을 꾸미는 회원 전용 덕룸 쇼룸.",
  alternates: { canonical: "https://www.duckji.com/community/duckroom/" },
  openGraph: {
    type: "website",
    title: "덕룸 — 나만의 굿즈 진열장 쇼룸 | DUCKJI",
    description:
      "덕지 스토어에서 구매한 굿즈와 미니어처를 나만의 진열장에 전시하고 덕캐·조명·스킨을 꾸미는 회원 전용 덕룸 쇼룸.",
    url: "https://www.duckji.com/community/duckroom/",
    images: [{ url: "https://www.duckji.com/images/duckroom/chars/duckji.png", alt: "DUCKJI 덕룸" }],
  },
}

export default function DuckroomRoutePage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col">
      <SubPageHeader groupId="community" itemId="duckroom" />
      <main className="flex-1 w-full pb-16">
        <DuckroomApp />
      </main>
      <Footer />
    </div>
  )
}
