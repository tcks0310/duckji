import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지 심층 MBTI — 무료 20문항·50문항 검사 & 2인 멀티 궁합",
  description:
    "로그인 없이 1분 만에 완료하는 무료 20문항 MBTI 및 50문항 정밀 검사. 잡지 표지 카드 무료 저장 및 2인 멀티 궁합.",
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    title: "덕지 심층 MBTI — 무료 20문항·50문항 검사 & 2인 멀티 궁합 | DUCKJI",
    description:
      "로그인 없이 개인정보 입력 없이 1분 무료 MBTI 검사. 잡지 표지 결과 카드 저장 및 2인 멀티 궁합 분석.",
    url: "https://www.duckji.com/play/tiktok-mbti/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 심층 MBTI" }],
  },
}

export default function TiktokMbtiPage() {
  return (
    <SajuAppFrame
      activeId="saju-mbti"
      src="/saju-apps/mbti/index.html?mode=tiktok"
      title="덕지 심층 MBTI"
      campaign="tiktok-mbti"
    />
  )
}
