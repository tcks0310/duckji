import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "클래스 둘러보기 | 모강",
  description: "모강에서 열리는 다양한 원데이 클래스와 소규모 강의를 분야별로 찾아보세요.",
  alternates: { canonical: "https://mogang.siaa.kr/browse" },
}

export default function BrowseLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
