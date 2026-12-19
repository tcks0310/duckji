import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "장소 안내 | 모강",
  description: "모강 클래스가 진행되는 서울 강동·고덕 전용 스튜디오 위치와 시설을 안내합니다.",
  alternates: { canonical: "https://mogang.siaa.kr/spaces" },
}

export default function SpacesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
