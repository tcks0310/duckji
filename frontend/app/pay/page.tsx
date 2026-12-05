import type { Metadata } from "next"
import { SubPageHeader } from "@/components/portal/sub-page-header"
import { Footer } from "@/components/footer"
import { PaymentCenter } from "@/components/pay/payment-center"

export const metadata: Metadata = {
  title: "결제 센터 (DP 충전 · 사주 즉시 결제)",
  description: "덕지 포인트(DP) 충전 및 덕냥이 AI 사주 즉시 결제 센터. 한국결제네트웍스(FirstPay) 공식 연동.",
  alternates: { canonical: "https://www.duckji.com/pay/" },
}

export default function PaymentCenterPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-100 flex flex-col">
      <SubPageHeader groupId="store" itemId="pay-center" />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-amber-300">DUCKJI PAYMENT CENTER</p>
          <h1 className="text-2xl sm:text-3xl font-black text-white">덕지 결제 센터</h1>
          <p className="text-sm text-zinc-300">덕지 포인트(DP)를 충전하거나, 덕냥이 AI 사주 풀이를 바로 결제할 수 있어요.</p>
        </div>
        <PaymentCenter />
      </main>
      <Footer />
    </div>
  )
}
