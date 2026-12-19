import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "서비스 이용약관 | 모강",
  description: "주식회사 시야가 운영하는 모강(모두의 강의, mogang.siaa.kr) 서비스 이용약관입니다.",
  alternates: { canonical: "https://mogang.siaa.kr/terms" },
}

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
