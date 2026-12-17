import type { Metadata } from "next"
import { SajuAppFrame } from "@/components/saju-apps/saju-app-frame"

export const metadata: Metadata = {
  title: "덕지 심층 MBTI — 무료 20문항·50문항 검사 & 2인 멀티 궁합",
  description:
    "로그인 없이 1분 만에 완료하는 무료 20문항 MBTI 및 50문항 정밀 검사. 잡지 표지 카드 무료 저장, 2인 멀티 궁합(성격·업무·연애·속궁합) 회원 4,900원 / 비회원 6,900원.",
  alternates: { canonical: "https://www.duckji.com/saju-mbti/" },
  openGraph: {
    type: "website",
    title: "덕지 심층 MBTI — 무료 20문항·50문항 검사 & 2인 멀티 궁합 | DUCKJI",
    description:
      "로그인 없이 개인정보 입력 없이 1분 무료 MBTI 검사. 잡지 표지 결과 카드 저장 및 2인 멀티 궁합 분석.",
    url: "https://www.duckji.com/saju-mbti/",
    images: [{ url: "https://www.duckji.com/logo.png", width: 512, height: 512, alt: "DUCKJI 심층 MBTI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "덕지 심층 MBTI | DUCKJI",
    description: "무료 20문항(약 1분)·50문항 정밀 MBTI 검사 및 2인 멀티 궁합(회원 4,900원 / 비회원 6,900원).",
    images: ["https://www.duckji.com/logo.png"],
  },
}

const mbtiFaqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "덕지 심층 MBTI 검사는 무료인가요? 로그인이 필요한가요?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "로그인과 개인정보 입력 없이 20문항 빠른 검사(약 1분)와 50문항 정밀 검사, 기본 결과지 및 잡지 표지 카드 저장까지 모두 무료로 이용할 수 있습니다.",
      },
    },
    {
      "@type": "Question",
      name: "2인 멀티 궁합(성격·업무·연애·속궁합) 가격은 얼마인가요?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "상대방과의 기본 궁합 지수와 1줄 요약은 무료이며, 성격·업무·연애·속궁합 5대 심층 리포트는 회원 4,900원, 비회원 6,900원에 16유형 전체 무제한으로 열람할 수 있습니다.",
      },
    },
    {
      "@type": "Question",
      name: "상대방의 MBTI 유형을 모를 때는 어떻게 궁합을 보나요?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "결과 화면의 궁합 카드에서 '상대 유형을 모를 때 무료 검사 초대 링크 보내기' 버튼을 눌러 링크를 보내면 상대방이 1분 만에 무료 검사를 마치고 바로 궁합을 확인할 수 있습니다.",
      },
    },
  ],
}

export default function SajuMbtiPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(mbtiFaqJsonLd) }}
      />
      <article className="sr-only">
        <h1>덕지 심층 MBTI — 무료 20문항·50문항 검사 및 2인 멀티 궁합</h1>
        <p>
          주식회사 시야가 운영하는 덕지(DUCKJI) 심층 MBTI는 로그인 없이, 개인정보 입력 없이 20문항(약 1분) 또는 50문항 정밀 교차 분석으로 나의 성향 좌표와 잡지 표지 스타일 결과 카드를 무료 제공합니다.
        </p>
        <h2>무료 제공 범위와 유료 궁합 가격</h2>
        <ul>
          <li>무료: 20문항 빠른 검사(약 1분), 50문항 정밀 검사, 4축 좌표, 한줄 풀이, 잡지 표지 이미지 저장, 상대 16유형 기본 궁합 점수</li>
          <li>유료(2인 멀티 궁합): 성격·업무·연애·속궁합 및 찰떡 TOP 3 — 회원 4,900원 / 비회원 6,900원</li>
        </ul>
      </article>
      <SajuAppFrame
        activeId="saju-mbti"
        src="/saju-apps/mbti/index.html"
        title="덕지 심층 MBTI"
      />
    </>
  )
}
