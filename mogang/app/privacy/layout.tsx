import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "개인정보처리방침 | 모강",
  description: "주식회사 시야가 운영하는 모강(모두의 강의, mogang.siaa.kr) 개인정보처리방침입니다.",
  alternates: { canonical: "https://mogang.siaa.kr/privacy" },
}

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
