import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "심층 사주풀이 · 덕지·덕순",
  description: "정통 명리·조후·대운 개고와 1:1 실전 사주 감정서.",
  alternates: { canonical: "https://www.duckji.com/saju/" },
}

export default function FortuneSajuPage() {
  return (
    <SajuAppFrame
      activeId="saju"
      src="/saju-apps/saju-main.html"
      title="덕지·덕순 도사 실전 사주풀이"
    />
  )
}
