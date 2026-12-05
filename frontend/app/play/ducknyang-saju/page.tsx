import type { Metadata } from "next"
import { DucknyangSajuClient } from "@/components/saju-ai/ducknyang-saju-client"

export const metadata: Metadata = {
  title: "덕냥이의 AI 사주 풀이 · 운명 치트키 9",
  description:
    "덕냥이 교수님이 정통 명리·온도(조후)·대운 개고와 타로·심리 상담학으로 풀어주는 1:1 실전 사주풀이. 바깥 8칸을 열고 최종 9번을 확인하세요.",
  alternates: {
    canonical: "https://www.duckji.com/play/ducknyang-saju/",
  },
}

export default function DucknyangSajuPage() {
  return <DucknyangSajuClient />
}
