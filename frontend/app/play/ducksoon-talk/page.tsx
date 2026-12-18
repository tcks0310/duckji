import type { Metadata } from "next"
import { DucksoonVnClient } from "@/components/play/ducksoon-vn-client"

export const metadata: Metadata = {
  title: "덕순이 미연시 AI 사주 에이전트 (시연 프로토타입)",
  description:
    "정통 만세력 엔진 + 실시간 표정 모션 + 조공형 결제 연출 + 덕지 4대 서비스(덕지순례·게시판·게임·개운 오브제) 순환 프로토타입.",
}

export default function DucksoonTalkPage() {
  return <DucksoonVnClient />
}
