import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지 심층 MBTI",
  description:
    "50문항 정밀 심리·본체 분석으로 알아보는 나의 심층 MBTI와 궁합 케미! 친구와 결과를 바로 공유해 보세요.",
  alternates: { canonical: "https://www.duckji.com/saju-mbti/" },
  openGraph: {
    type: "website",
    title: "덕지 심층 MBTI | DUCKJI",
    description:
      "50문항 정밀 심리·본체 분석으로 알아보는 나의 심층 MBTI와 궁합 케미!",
    url: "https://www.duckji.com/saju-mbti/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 심층 MBTI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "덕지 심층 MBTI | DUCKJI",
    description: "50문항 정밀 심리·본체 분석으로 알아보는 나의 심층 MBTI!",
    images: ["https://www.duckji.com/logo.png"],
  },
}

export default function SajuMbtiPage() {
  return (
    <SajuAppFrame
      activeId="saju-mbti"
      src="/saju-apps/mbti/index.html"
      title="덕지 심층 MBTI"
    />
  )
}
