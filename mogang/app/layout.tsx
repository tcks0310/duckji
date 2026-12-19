import type { Metadata } from "next"
import "./globals.css"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://mogang.siaa.kr"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "모강 | 모두의 강의",
  description: "배우고 싶은 걸, 가까운 곳에서. 누구나 강의를 열고 누구나 배우는 모두의 강의, 모강(MOGANG).",
  alternates: {
    canonical: "https://mogang.siaa.kr",
  },
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "모강 | 모두의 강의",
    description: "배우고 싶은 걸, 가까운 곳에서. 누구나 강의를 열고 누구나 배우는 모두의 강의, 모강.",
    url: "https://mogang.siaa.kr",
    siteName: "모강 (MOGANG)",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og-mogang.svg",
        width: 1200,
        height: 630,
        alt: "모강 | 모두의 강의 대표 이미지",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "모강 | 모두의 강의",
    description: "배우고 싶은 걸, 가까운 곳에서. 누구나 강의를 열고 누구나 배우는 모두의 강의, 모강.",
    images: ["/og-mogang.svg"],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-[#f8fafc] text-[#1f2937] antialiased selection:bg-teal-100 selection:text-teal-900">
        {children}
      </body>
    </html>
  )
}
