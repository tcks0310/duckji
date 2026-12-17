import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "심층 MBTI · 덕지·덕순",
  description: "50문항 무료 심층 MBTI 분석 및 2인 멀티 궁합(성격·업무·연애·속궁합).",
  alternates: { canonical: "https://www.duckji.com/saju-mbti/" },
}

export default function FortuneMbtiPage() {
  return (
    <SajuAppFrame
      activeId="saju-mbti"
      src="/saju-apps/mbti/index.html"
      title="심층 MBTI · 덕지·덕순"
    />
  )
}
