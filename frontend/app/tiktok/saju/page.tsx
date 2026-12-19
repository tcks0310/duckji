import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지·덕순 심층 사주풀이 — 무료 만세력 원국 & 삼합 올인원(사주+관상+손금)",
  description:
    "정통 만세력 기반 8글자 원국표와 CH 01~02 무료 제공. 심층 사주풀이 및 사주·관상·손금 삼합 올인원.",
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    title: "덕지·덕순 심층 사주풀이 & 삼합 올인원 | DUCKJI",
    description:
      "만세력 원국 8글자와 핵심 풀이 무료 체험. 재물·연애·귀인·10년 대운 및 관상·손금 3중 교차 종합 감정.",
    url: "https://www.duckji.com/tiktok/saju/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 실전 사주풀이" }],
  },
}

export default function TiktokSajuPage() {
  return (
    <SajuAppFrame
      activeId="saju"
      src="/saju-apps/saju-main.html?mode=tiktok"
      title="덕지·덕순 도사 실전 사주풀이"
      campaign="tiktok-saju"
    />
  )
}
