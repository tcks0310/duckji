import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지·덕순 도사 실전 사주풀이",
  description:
    "정통 명리·조후·대운 개고와 1:1 실전 사주 감정서. 바깥 8칸을 열고 최종 9번 성공·재물 치트키를 확인하세요.",
  alternates: { canonical: "https://www.duckji.com/saju/" },
  openGraph: {
    type: "website",
    title: "덕지·덕순 도사 실전 사주풀이 | DUCKJI",
    description:
      "정통 명리·조후·대운 개고와 1:1 실전 사주 감정서. 바깥 8칸을 열고 최종 9번을 확인하세요.",
    url: "https://www.duckji.com/saju/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 실전 사주풀이" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "덕지·덕순 도사 실전 사주풀이 | DUCKJI",
    description: "정통 명리·조후·대운 개고와 1:1 실전 사주 감정서.",
    images: ["https://www.duckji.com/logo.png"],
  },
}

export default function SajuMainPage() {
  return (
    <SajuAppFrame
      activeId="saju"
      src="/saju-apps/saju-main.html"
      title="덕지·덕순 도사 실전 사주풀이"
    />
  )
}
