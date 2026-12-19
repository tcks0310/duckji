import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "클래스 상세·결제 | 모강",
  description: "클래스 커리큘럼과 장소·환불 규정을 확인하고 수강 신청을 진행하세요.",
  alternates: { canonical: "https://mogang.siaa.kr/class" },
}

export default function ClassDetailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
