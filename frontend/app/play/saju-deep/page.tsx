import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지·덕순 심층 사주풀이 — 무료 만세력 원국 & 삼합 올인원(사주+관상+손금)",
  description:
    "정통 만세력 기반 8글자 원국표와 CH 01~02 무료 제공. 심층 사주풀이(CH 03~08) 회원 19,800원 / 비회원 24,800원, 사주·관상·손금 삼합 올인원 회원 34,800원 / 비회원 39,800원.",
  alternates: { canonical: "https://www.duckji.com/play/saju-deep/" },
  openGraph: {
    type: "website",
    title: "덕지·덕순 심층 사주풀이 & 삼합 올인원 | DUCKJI",
    description:
      "만세력 원국 8글자와 핵심 풀이 무료 체험. 재물·연애·귀인·10년 대운 및 관상·손금 3중 교차 종합 감정.",
    url: "https://www.duckji.com/play/saju-deep/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 실전 사주풀이" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "덕지·덕순 심층 사주풀이 | DUCKJI",
    description: "정통 만세력 원국 무료 + 심층 사주(회원 19,800원) & 삼합 올인원(회원 34,800원).",
    images: ["https://www.duckji.com/logo.png"],
  },
}

const sajuFaqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "덕지·덕순 심층 사주풀이에서 무료로 볼 수 있는 범위는 어디까지인가요?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "생년월일시 입력 시 정통 만세력 8글자 원국표, 13종 신살, 오행 분포, CH 01 핵심 요약이 무료 제공되며, 무료 회원가입 시 아홉 개의 감정실과 대운 흐름, CH 01~02 전체가 바로 열립니다.",
      },
    },
    {
      "@type": "Question",
      name: "유료 심층 사주풀이와 삼합 올인원 패키지의 차이와 가격은?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "심층 사주풀이(회원 19,800원 / 비회원 24,800원)는 재물·직업·연애·귀인·건강·10년 대운 CH 03~08과 최종 총평을 제공하며, 삼합 올인원(회원 34,800원 / 비회원 39,800원)은 사주에 얼굴 관상 5관과 손바닥 손금 5대선 3중 교차 종합 감정까지 포함합니다.",
      },
    },
    {
      "@type": "Question",
      name: "태어난 시간을 몰라도 사주풀이를 볼 수 있나요?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "네. 태어난 시간을 '모름'으로 선택하면 년·월·일 삼주(6글자) 기준으로 정밀 계산하여 사주풀이를 제공합니다.",
      },
    },
  ],
}

export default function SajuMainPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(sajuFaqJsonLd) }}
      />
      <article className="sr-only">
        <h1>덕지·덕순 심층 사주풀이 &amp; 삼합 올인원(사주·관상·손금)</h1>
        <p>
          주식회사 시야가 운영하는 덕지(DUCKJI) 실전 사주풀이는 정통 만세력 기반 8글자 원국과 오행 분포, 13종 신살, 10년 대운 및 2026~2027 세운을 정밀 분석합니다.
        </p>
        <h2>서비스 구성 및 가격</h2>
        <ul>
          <li>무료 체험: 사주 원국 8글자, 오행 분포, 신살 요약, CH 01 핵심 요약 (회원가입 시 CH 01~02 · 아홉 개의 감정실 · 대운 흐름 무료)</li>
          <li>심층 사주풀이(CH 03~08 + 최종 총평): 회원 19,800원 / 비회원 24,800원</li>
          <li>삼합 올인원(사주 + 관상 + 손금 3중 교차 종합): 회원 34,800원 / 비회원 39,800원</li>
        </ul>
      </article>
      <SajuAppFrame
        activeId="saju"
        src="/saju-apps/saju-main.html"
        title="덕지·덕순 도사 실전 사주풀이"
      />
    </>
  )
}
