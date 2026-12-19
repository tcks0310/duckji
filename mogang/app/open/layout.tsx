import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "강의 열기 | 모강",
  description: "모강에서 나만의 원데이 클래스나 세미나를 개설하고 수강생을 모집하세요.",
  alternates: { canonical: "https://mogang.siaa.kr/open" },
}

export default function OpenCourseLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
