import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "강의 승인·정산 관리 | 모강",
  description: "개설 신청된 강의를 검토·승인하고 정산 지급 상태를 관리합니다.",
  alternates: { canonical: "https://mogang.siaa.kr/admin" },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
