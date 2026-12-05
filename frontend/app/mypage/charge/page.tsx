"use client"

import * as React from "react"
import { MyPageShell } from "@/components/mypage/mypage-shell"
import { PaymentCenter } from "@/components/pay/payment-center"

export default function ChargePage() {
  return (
    <MyPageShell active="points" title="결제 센터 · DP 충전" description="덕지 포인트(DP) 충전 및 사주 즉시 결제를 이용할 수 있어요. 1 DP = 1원">
      <PaymentCenter defaultTab="dp" />
    </MyPageShell>
  )
}
