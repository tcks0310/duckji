import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "12지지 천운 주사위 (윷놀이)",
  description:
    "12간지 동물 기운과 사주 오행으로 즐기는 천운 주사위 윷놀이 미니게임! 하루 10회 무료 도전.",
  alternates: { canonical: "https://www.duckji.com/saju-dice/" },
  openGraph: {
    type: "website",
    title: "12지지 천운 주사위 (윷놀이) | DUCKJI",
    description:
      "12간지 동물 기운과 사주 오행으로 즐기는 천운 주사위 윷놀이 미니게임! 하루 10회 무료 도전.",
    url: "https://www.duckji.com/saju-dice/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 12지지 천운 주사위" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "12지지 천운 주사위 (윷놀이) | DUCKJI",
    description: "12간지 동물 기운으로 즐기는 천운 주사위 윷놀이 미니게임!",
    images: ["https://www.duckji.com/logo.png"],
  },
}

export default function SajuDicePage() {
  return (
    <SajuAppFrame
      activeId="saju-dice"
      src="/saju-apps/saju-dice.html"
      title="12지지 천운 주사위 (윷놀이)"
    />
  )
}
