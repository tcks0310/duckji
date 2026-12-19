import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "내 강의·정산 | 모강",
  description: "내가 신청한 수강 내역과 개설한 강의의 정산 현황을 확인하세요.",
  alternates: { canonical: "https://mogang.siaa.kr/my" },
}

export default function MyPageLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
