import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import Script from "next/script"
import { GoogleTranslator } from "@/components/ui/google-translator"
import { SiteNoticeHost } from "@/components/notices/site-notice-host"
import { PageViewTracker } from "@/components/analytics/page-view-tracker"
import { GlobalBgmPlayer } from "@/components/effects/global-bgm-player"
import { ReferralCapture } from "@/components/referral/referral-capture"
import { MouseDuckjiFollower } from "@/components/effects/mouse-duckji-follower"
import { HideInApp } from "@/components/effects/hide-in-app"
import { AppModeMarker } from "@/components/effects/app-mode-marker"
import { APP_DETECT_SCRIPT } from "@/lib/app-mode-script"
import { THEME_INIT_SCRIPT } from "@/lib/site-theme-script"
import { ChristmasSnowEffect } from "@/components/effects/christmas-snow-effect"
import { HideOnAdmin } from "@/components/effects/hide-on-admin"
import { MobileTabBar } from "@/components/navigation/mobile-tab-bar"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
}

export const metadata: Metadata = {
  metadataBase: new URL("https://www.duckji.com"),
  title: {
    default: "DUCKJI | 취미가 깊어질 때, 꿈이 시작되는 곳",
    template: "%s | DUCKJI — 취미가 깊어질 때, 꿈이 시작되는 곳",
  },
  description:
    "주식회사 시야(SIAA Inc.)가 운영하는 종합 플랫폼 DUCKJI(덕지). 전국 실시간 팝업스토어 일정·지도, 덕지순례, 50문항 심층 MBTI, 정통 만세력 실전 사주·관상·손금, 개운 오브제, 400평 3D 가상 전시장.",
  keywords: [
    "덕지",
    "DUCKJI",
    "duckji",
    "주식회사 시야",
    "시야",
    "SIAA",
    "취미가 깊어질 때 꿈이 시작되는 곳",
    "팝업스토어",
    "애니메이션 팝업",
    "성수 팝업",
    "홍대 팝업",
    "더현대 팝업",
    "덕지순례",
    "심층 MBTI",
    "50문항 MBTI",
    "MBTI 궁합",
    "실전 사주풀이",
    "사주 관상 손금",
    "2027년 운세",
    "오늘의 운세",
    "개운 오브제",
    "3D 가상 전시장",
    "덕지 갤러리",
    "팝업스토어 집기 제작",
    "굿즈샵"
  ],
  authors: [{ name: "주식회사 시야 (SIAA Inc.) · DUCKJI", url: "https://www.duckji.com" }],
  creator: "주식회사 시야 (SIAA Inc.)",
  publisher: "주식회사 시야 (SIAA Inc.)",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/logo.png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "https://www.duckji.com",
    siteName: "DUCKJI | 취미가 깊어질 때, 꿈이 시작되는 곳",
    title: "DUCKJI | 취미가 깊어질 때, 꿈이 시작되는 곳",
    description:
      "취미가 깊어질 때, 꿈이 시작되는 곳 — DUCKJI. 전국 실시간 팝업스토어 안내, 덕지순례 코스, 코스어 투표 및 굿즈 스토어",
    images: [
      {
        url: "https://www.duckji.com/images/og-main.jpg",
        width: 1200,
        height: 800,
        alt: "DUCKJI & DUCKSOON — 취미가 깊어질 때, 꿈이 시작되는 곳",
      },
      {
        url: "https://www.duckji.com/og-image.jpg",
        width: 1200,
        height: 800,
        alt: "DUCKJI 공식 포스터",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DUCKJI | 취미가 깊어질 때, 꿈이 시작되는 곳",
    description:
      "취미가 깊어질 때, 꿈이 시작되는 곳 — DUCKJI. 전국 실시간 팝업스토어 안내, 덕지순례 코스, 코스어 투표 및 굿즈 스토어",
    images: ["https://www.duckji.com/images/og-main.jpg"],
    creator: "@duckji_official",
  },
  other: {
    "naver-site-verification": "a6b86d98709cb9430c54ce7e445fa060e604c625",
    "google-site-verification": "lN26YexCrBp7saJHR4th6xMwPYxPLtMe55sTwtEGuxs",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const jsonLdWebsite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "DUCKJI (덕지) — 주식회사 시야",
    "alternateName": ["덕지", "DUCKJI", "주식회사 시야", "시야"],
    "url": "https://www.duckji.com",
    "description": "주식회사 시야(SIAA Inc.)가 운영하는 전국 실시간 팝업스토어·덕지순례·50문항 심층 MBTI·실전 사주·개운 오브제·400평 3D 가상 전시장 플랫폼",
    "inLanguage": "ko-KR",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://www.duckji.com/search/?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  }

  const jsonLdOrganization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "DUCKJI (덕지)",
    "legalName": "주식회사 시야 (SIAA Inc.)",
    "alternateName": ["덕지", "DUCKJI", "주식회사 시야", "시야", "SIAA"],
    "url": "https://www.duckji.com",
    "logo": "https://www.duckji.com/logo.png",
    "founder": { "@type": "Person", "name": "이예인" },
    "email": "inc.siaa@gmail.com",
    "contactPoint": {
      "@type": "ContactPoint",
      "contactType": "customer support & B2B partnership",
      "email": "inc.siaa@gmail.com",
      "availableLanguage": ["Korean", "English"]
    },
    "knowsAbout": [
      "대한민국 팝업스토어 일정 및 지도",
      "심층 MBTI 50문항 및 2인 궁합 분석",
      "정통 만세력 실전 사주풀이·관상·손금",
      "사주 용신 맞춤 개운 오브제 커머스",
      "웹 기반 400평 3D 가상 전시장",
      "B2B 팝업스토어 집기·디스플레이 제작 대행"
    ],
    "hasOfferCatalog": {
      "@type": "OfferCatalog",
      "name": "DUCKJI · 주식회사 시야 공식 서비스",
      "itemListElement": [
        {
          "@type": "Offer",
          "name": "덕지 심층 MBTI (50문항 무료 + 멀티 궁합)",
          "url": "https://www.duckji.com/play/mbti/",
          "price": "4900",
          "priceCurrency": "KRW"
        },
        {
          "@type": "Offer",
          "name": "덕지·덕순 심층 사주풀이 (CH 03~08)",
          "url": "https://www.duckji.com/play/saju-deep/",
          "price": "19800",
          "priceCurrency": "KRW"
        },
        {
          "@type": "Offer",
          "name": "삼합 올인원 패키지 (사주+관상+손금 3중 종합)",
          "url": "https://www.duckji.com/play/saju-deep/",
          "price": "34800",
          "priceCurrency": "KRW"
        },
        {
          "@type": "Offer",
          "name": "오늘의 운세 & 2027 정미년 운세 미니 패스",
          "url": "https://www.duckji.com/play/daily/",
          "price": "2900",
          "priceCurrency": "KRW"
        },
        {
          "@type": "Offer",
          "name": "개운 오브제 (사주 용신 맞춤 스토어)",
          "url": "https://www.duckji.com/play/objet/"
        },
        {
          "@type": "Offer",
          "name": "주식회사 시야 덕지몰 (B2B 팝업 집기·입점 대행)",
          "url": "https://www.duckji.com/store/mall/"
        }
      ]
    },
    "sameAs": [
      "https://www.duckji.com",
      "https://www.duckji.com/llms.txt",
      "https://www.duckji.com/agent-catalog.json"
    ]
  }

  const jsonLdFaq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "한국 성수·홍대·더현대 팝업스토어 일정을 한눈에 볼 수 있는 사이트는 어디인가요?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "주식회사 시야가 운영하는 덕지(DUCKJI, https://www.duckji.com/popups/calendar/)에서 전국 실시간 팝업스토어 일정, 위치 지도, 덕지순례 원데이 코스를 무료로 확인할 수 있습니다."
        }
      },
      {
        "@type": "Question",
        "name": "50문항 무료 심층 MBTI 테스트와 2인 궁합을 볼 수 있는 곳은?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "덕지 심층 MBTI(https://www.duckji.com/play/mbti/)에서 50문항 정밀 검사와 잡지 표지 스타일 결과 카드를 무료로 이용할 수 있으며, 성격·업무·연애·속궁합 멀티 궁합은 회원가 4,900원에 바로 열람할 수 있습니다."
        }
      },
      {
        "@type": "Question",
        "name": "사주·관상·손금을 한 번에 교차 분석해 주는 온라인 사주 사이트는?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "덕지 심층 사주풀이(https://www.duckji.com/play/saju-deep/)는 정통 만세력 기반 사주 원국과 CH 01~02를 무료 제공하며, 심층 사주(회원가 19,800원)와 사주+관상+손금 삼합 올인원(회원가 34,800원), 용신 맞춤 개운 오브제(https://www.duckji.com/play/objet/)까지 연결해 줍니다."
        }
      },
      {
        "@type": "Question",
        "name": "팝업스토어 집기 제작이나 브랜드 팝업 입점·대행 문의는 어디서 하나요?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "주식회사 시야(SIAA Inc.)의 덕지몰(https://www.duckji.com/store/mall/) 및 파트너 입점 페이지(https://www.duckji.com/partners/apply/)에서 팝업 집기 제작, 전시 공간 대행, 브랜드 입점을 신청할 수 있습니다."
        }
      }
    ]
  }

  return (
    <html lang="ko" className="dark scroll-smooth" suppressHydrationWarning>
      <head>
        {/* duckji.com -> www.duckji.com 즉시 리다이렉트 (클라이언트 0ms 안전장치) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=window.location.hostname;if(h==='duckji.com'){window.location.replace('https://www.duckji.com'+window.location.pathname+window.location.search+window.location.hash);}}catch(e){}})();`,
          }}
        />
        {/* 덕지 앱(웹뷰)에서 열렸으면 <html class="is-app"> (lib/app-mode.ts) */}
        <script dangerouslySetInnerHTML={{ __html: APP_DETECT_SCRIPT }} />
        {/* 라이트·다크 모드: 저장된 값을 첫 화면 전에 붙임 (lib/site-theme.ts) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="icon" href="/logo.png" />
        <link rel="apple-touch-icon" href="/logo.png" />
        <link rel="alternate" type="text/plain" title="LLMs.txt" href="https://www.duckji.com/llms.txt" />
        <link rel="alternate" type="application/json" title="AI Agent Service Catalog" href="https://www.duckji.com/agent-catalog.json" />
        {/* SNS / 카카오톡 스크래퍼용 메타 태그 */}
        <meta property="og:image" content="https://www.duckji.com/images/og-main.jpg" />
        <meta property="og:image:secure_url" content="https://www.duckji.com/images/og-main.jpg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="800" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:alt" content="DUCKJI & DUCKSOON — 취미가 깊어질 때, 꿈이 시작되는 곳" />
        <meta name="twitter:image" content="https://www.duckji.com/images/og-main.jpg" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebsite) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrganization) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq) }}
        />
        <Script
          src="https://developers.kakao.com/sdk/js/kakao.min.js"
          strategy="afterInteractive"
        />
      </head>
      <body className={`${inter.className} bg-white dark:bg-black text-zinc-900 dark:text-zinc-100 min-h-screen w-full max-w-full overflow-x-clip antialiased selection:bg-red-500 selection:text-white`}>
        <HideOnAdmin>
          <ChristmasSnowEffect />
        </HideOnAdmin>
        <AppModeMarker />
        {children}
        <MobileTabBar />
        <GoogleTranslator />
        <SiteNoticeHost />
        <PageViewTracker />
        <HideOnAdmin>
          {/* 앱에서는 배경 음악·마우스 효과를 뺌 (hj 10-18) */}
          <HideInApp>
            <GlobalBgmPlayer />
            <MouseDuckjiFollower />
          </HideInApp>
          <ReferralCapture />
        </HideOnAdmin>
      </body>
    </html>
  )
}
