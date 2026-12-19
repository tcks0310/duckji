import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "로그인 | 모강",
  description: "모강(모두의 강의)에 로그인하세요. 기존 덕지 계정으로도 그대로 로그인할 수 있습니다.",
  alternates: { canonical: "https://mogang.siaa.kr/login" },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
