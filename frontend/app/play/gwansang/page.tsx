import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕순이 관상×사주 정밀 감정",
  description:
    "얼굴 관상과 정통 명리 사주를 함께 분석하는 덕순이 관상×사주 감정서. 눈·코·입·이마·턱 5관과 사주 원국을 한 번에 확인하세요.",
  alternates: { canonical: "https://www.duckji.com/play/gwansang/" },
  openGraph: {
    type: "website",
    title: "덕순이 관상×사주 정밀 감정 | DUCKJI",
    description:
      "얼굴 관상과 정통 명리 사주를 함께 분석하는 덕순이 관상×사주 감정서.",
    url: "https://www.duckji.com/play/gwansang/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 관상×사주" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "덕순이 관상×사주 정밀 감정 | DUCKJI",
    description: "얼굴 관상과 정통 명리 사주를 함께 분석하는 덕순이 관상×사주 감정서.",
    images: ["https://www.duckji.com/logo.png"],
  },
}

export default function GwansangPage() {
  return (
    <SajuAppFrame
      activeId="gwansang"
      src="/saju-apps/saju-gwansang.html"
      title="덕순이 관상×사주 정밀 감정"
    />
  )
}
