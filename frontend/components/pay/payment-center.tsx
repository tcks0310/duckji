"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Coins, CreditCard, ShieldCheck, Sparkles, ArrowRight } from "lucide-react"
import { useMemberPoints } from "@/lib/member-points"
import { useIsApp } from "@/lib/app-mode"
import { chargeDp, confirmCharge, resumePendingCharges, type ChargeResult, type PayMethod } from "@/lib/dp-charge"
import {
  approveFirstPay,
  DP_PACKAGES,
  prepareFirstPay,
  SAJU_INSTANT_PRODUCTS,
  submitFirstPayGatewayForm,
  type FirstPayMethod,
  type FirstPayProductType,
} from "@/lib/firstpay"

const NEXT_KEY = "dukji_charge_next"
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "")

type CenterTab = "dp" | "saju"
type PgProvider = "firstpay" | "portone"

export function PaymentCenter({ defaultTab = "dp" }: { defaultTab?: CenterTab }) {
  const { balance } = useMemberPoints()
  const isApp = useIsApp()

  const [tab, setTab] = useState<CenterTab>(defaultTab)
  const [pg, setPg] = useState<PgProvider>("portone")
  const [dpAmount, setDpAmount] = useState<number>(DP_PACKAGES[2].amount) // 10,000 DP
  const [sajuProdId, setSajuProdId] = useState<Exclude<FirstPayProductType, "dp_charge">>("saju_deep")
  const [method, setMethod] = useState<FirstPayMethod>("CARD")
  const [agreed, setAgreed] = useState(false)
  const [notice, setNotice] = useState("")
  const [done, setDone] = useState("")
  const [busy, setBusy] = useState(false)
  const [next, setNext] = useState("")

  const selectedSaju = SAJU_INSTANT_PRODUCTS.find((p) => p.id === sajuProdId) || SAJU_INSTANT_PRODUCTS[0]
  const payAmount = tab === "dp" ? dpAmount : selectedSaju.price
  const creditLabel = tab === "dp" ? `${dpAmount.toLocaleString()} DP` : `${selectedSaju.coins.toLocaleString()} 코인/DP`

  const showPortOne = (r: ChargeResult) => {
    if (r.status === "ok") {
      setNotice("")
      setDone(`${r.amount.toLocaleString()} DP 를 충전했어요. 보유 ${r.balance.toLocaleString()} DP`)
    } else if (r.status === "pending") {
      setNotice("결제 확인이 아직 안 됐어요. 잠시 뒤 이 페이지를 다시 열면 자동으로 확인해요.")
    } else {
      setNotice(r.status === "canceled" ? r.message : r.error)
    }
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const tabParam = q.get("tab")
    if (tabParam === "saju") setTab("saju")
    const prodParam = q.get("product")
    if (prodParam === "saju_light" || prodParam === "saju_deep" || prodParam === "saju_dosa") {
      setTab("saju")
      setSajuProdId(prodParam)
    }

    let back = safeNext(q.get("next"))
    try {
      if (back) sessionStorage.setItem(NEXT_KEY, back)
      else back = safeNext(sessionStorage.getItem(NEXT_KEY))
    } catch {}
    setNext(back)

    // FirstPay 콜백 처리 (?MxIssueNO=...&ReplyCode=...)
    const mxIssueNo = q.get("MxIssueNO") || q.get("mxIssueNo")
    const replyCode = q.get("ReplyCode") || q.get("replyCode")
    if (mxIssueNo && replyCode !== null) {
      setBusy(true)
      approveFirstPay({
        mxIssueNo,
        replyCode,
        replyMessage: q.get("ReplyMessage") || q.get("replyMessage") || undefined,
        amount: Number(q.get("Amount") || q.get("amount") || 0),
        callHash: q.get("CallHash") || q.get("callHash") || undefined,
        txId: q.get("TxId") || undefined,
        payMethod: q.get("PayMethod") || "CARD",
      })
        .then((res) => {
          if (res.status === "ok") {
            setDone(`퍼스트페이 결제가 완료되었어요! (+${res.creditedDp.toLocaleString()} DP · 보유 ${res.balance.toLocaleString()} DP)`)
          } else if (res.status === "login") {
            setNotice("로그인 후 결제를 마무리해 주세요.")
          } else if (res.status === "error") {
            setNotice(res.error)
          }
        })
        .finally(() => setBusy(false))
      return
    }

    // PortOne V2 콜백 처리
    const paymentId = q.get("paymentId")
    if (paymentId && q.get("code")) return setNotice(q.get("message") || "결제가 취소됐어요.")
    if (paymentId) {
      setBusy(true)
      confirmCharge(paymentId).then(showPortOne).finally(() => setBusy(false))
      return
    }
    resumePendingCharges().then((r) => r.count && setDone(`결제를 마친 ${r.amount.toLocaleString()} DP 를 충전했어요.`))
  }, [])

  const handlePay = async () => {
    if (!agreed) return setNotice("결제 및 환불 규정에 동의해 주세요.")
    setNotice("")
    setDone("")
    setBusy(true)

    try {
      if (pg === "firstpay") {
        const returnPath = tab === "saju" ? selectedSaju.returnPath : next || "/pay/"
        const returnUrl = `${window.location.origin}/pay/?next=${encodeURIComponent(returnPath)}`
        const prep = await prepareFirstPay({
          productType: tab === "dp" ? "dp_charge" : selectedSaju.id,
          amount: tab === "dp" ? dpAmount : selectedSaju.price,
          payMethod: method,
          returnUrl,
        })
        if (!prep.ok) {
          setNotice(prep.error)
          return
        }
        if (prep.data.configured) {
          submitFirstPayGatewayForm(prep.data)
          return
        }
        // 서버에 FIRSTPAY_PASSKEY 환경변수가 아직 등록되지 않은 경우 안내
        setNotice(
          "퍼스트페이(FirstPay · 가맹점 siaa0000) 실결제 창을 띄우려면 서버 환경변수에 FIRSTPAY_PASSKEY 를 등록해 주세요. (포트원 V2 결제로도 이용 가능합니다)"
        )
        return
      }

      // PortOne V2 결제 (실서버 운영 중인 KG이니시스 통합 결제)
      const portOneAmount = tab === "dp" ? dpAmount : Math.max(1000, Math.ceil(selectedSaju.price / 100) * 100)
      const portOneMethod: PayMethod = method === "TRANSFER" ? "TRANSFER" : "CARD"
      const res = await chargeDp(portOneAmount, portOneMethod, {
        redirectUrl: `${window.location.origin}${window.location.pathname}`,
      })
      showPortOne(res)
    } finally {
      setBusy(false)
    }
  }

  if (isApp) {
    return (
      <div className="space-y-3 max-w-2xl py-4 border-y border-zinc-800">
        <p className="text-sm text-zinc-300">
          앱에서는 DP 충전을 하지 않아요. 사주·굿즈·펀딩 결제 화면에서 모자란 금액만 카드로 낼 수 있어요.
        </p>
        <p className="text-sm text-zinc-400">보유 DP {balance === null ? "-" : `${balance.toLocaleString()} DP`}</p>
      </div>
    )
  }

  return (
    <div className="space-y-7 max-w-3xl">
      {/* 상단 보유 포인트 & 가맹점 인증 배지 */}
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-zinc-900/90 to-zinc-950/90 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300 font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            DUCKJI 공식 결제 센터 · 한국결제네트웍스(FirstPay) 가맹점
          </p>
          <p className="mt-1 text-2xl font-black text-white">
            {balance === null ? "로그인 필요" : `${balance.toLocaleString()} DP`}
          </p>
          <p className="text-xs text-zinc-400 mt-0.5">1 DP = 1원 · 사주 풀이, 굿즈샵, 덕질 펀딩에서 바로 사용</p>
        </div>
        {balance === null && (
          <Link
            href="/login/"
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm transition-colors"
          >
            로그인하고 결제하기
          </Link>
        )}
      </div>

      {/* 탭 선택: 덕지 포인트(DP) 충전 vs 사주 즉시 결제 */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-zinc-900/80 border border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("dp")}
          className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
            tab === "dp" ? "bg-amber-400 text-zinc-950 shadow-md" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Coins className="w-4 h-4" />
          덕지 포인트(DP) 구매
        </button>
        <button
          type="button"
          onClick={() => setTab("saju")}
          className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
            tab === "saju" ? "bg-amber-400 text-zinc-950 shadow-md" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          사주 즉시 결제
        </button>
      </div>

      {tab === "dp" ? (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-white">충전할 덕지 포인트(DP) 선택</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {DP_PACKAGES.map((pkg) => {
              const active = dpAmount === pkg.amount
              return (
                <button
                  key={pkg.amount}
                  type="button"
                  onClick={() => setDpAmount(pkg.amount)}
                  className={`relative p-4 rounded-xl border text-left transition-all ${
                    active
                      ? "border-amber-400 bg-amber-400/10 text-white shadow-[0_0_16px_rgba(251,191,36,0.18)]"
                      : "border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {pkg.popular && (
                    <span className="absolute top-2 right-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950">
                      인기
                    </span>
                  )}
                  <div className="text-base font-black">{pkg.label}</div>
                  <div className="text-xs text-zinc-400 mt-1">{pkg.amount.toLocaleString()}원</div>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-white">사주 풀이 즉시 결제 상품</h3>
          <div className="space-y-2.5">
            {SAJU_INSTANT_PRODUCTS.map((prod) => {
              const active = sajuProdId === prod.id
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => setSajuProdId(prod.id)}
                  className={`w-full p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-4 ${
                    active
                      ? "border-amber-400 bg-amber-400/10 text-white shadow-[0_0_16px_rgba(251,191,36,0.18)]"
                      : "border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base font-bold">{prod.name}</span>
                      {prod.badge && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                          {prod.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{prod.desc}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black text-amber-300">{prod.price.toLocaleString()}원</div>
                    <div className="text-[11px] text-zinc-400">{prod.shortLabel}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* PG사 및 결제 수단 선택 */}
      <section className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-zinc-200">결제 대행사 (PG)</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setPg("portone")
                if (method === "VBANK") setMethod("CARD")
                setNotice("")
              }}
              className={`p-3 rounded-xl border text-left transition-colors ${
                pg === "portone" ? "border-amber-400 bg-amber-500/10 text-white" : "border-zinc-800 text-zinc-400 hover:border-zinc-600"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold">포트원 V2 (KG이니시스)</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">즉시 결제</span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">신용·체크카드 / 실시간 계좌이체</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setPg("firstpay")
                setNotice("")
              }}
              className={`p-3 rounded-xl border text-left transition-colors ${
                pg === "firstpay" ? "border-orange-400 bg-orange-500/10 text-white" : "border-zinc-800 text-zinc-400 hover:border-zinc-600"
              }`}
            >
              <div className="text-sm font-bold">FirstPay (퍼스트페이)</div>
              <div className="text-[11px] text-zinc-400 mt-0.5">한국결제네트웍스 · 주식회사 시야</div>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-bold text-zinc-200">결제 수단</h3>
          <div className={`grid gap-2 ${pg === "firstpay" ? "grid-cols-3" : "grid-cols-2"}`}>
            {(
              pg === "firstpay"
                ? ([
                    ["CARD", "신용·체크카드"],
                    ["TRANSFER", "실시간 계좌이체"],
                    ["VBANK", "가상계좌"],
                  ] as const)
                : ([
                    ["CARD", "신용·체크카드"],
                    ["TRANSFER", "실시간 계좌이체"],
                  ] as const)
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMethod(id)}
                className={`h-11 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                  method === id ? "border-amber-400 bg-amber-400/10 text-white" : "border-zinc-800 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 결제 요약 및 버튼 */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-zinc-400">선택 상품</dt>
            <dd className="text-zinc-100 font-semibold">{tab === "dp" ? `덕지 포인트 ${dpAmount.toLocaleString()} DP` : selectedSaju.name}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-400">지급 포인트/코인</dt>
            <dd className="text-amber-300 font-bold">{creditLabel}</dd>
          </div>
          <div className="flex justify-between items-baseline pt-2 border-t border-zinc-800">
            <dt className="text-zinc-200 font-bold">최종 결제 금액</dt>
            <dd className="text-2xl font-black text-white">{payAmount.toLocaleString()}원</dd>
          </div>
        </dl>

        <label className="flex items-start gap-2 text-xs text-zinc-400 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 w-4 h-4 accent-amber-400"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span>
            전자결제(주식회사 시야 · 사업자번호 873-81-03909) 및 디지털 콘텐츠/DP{" "}
            <Link href="/refund/" className="underline text-zinc-200">
              환불 규정
            </Link>
            에 동의합니다.
          </span>
        </label>

        <button
          type="button"
          onClick={handlePay}
          disabled={busy}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
        >
          <CreditCard className="w-4 h-4" />
          {busy ? "결제 처리 중..." : `${payAmount.toLocaleString()}원 즉시 결제하기`}
        </button>

        {notice && <p className="text-sm text-amber-300 leading-relaxed">{notice}</p>}
        {done && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {done}
            </span>
            <Link
              href={tab === "saju" ? selectedSaju.returnPath : next || "/play/ducknyang-saju/"}
              className="inline-flex items-center gap-1 font-bold underline shrink-0"
            >
              바로 이동 <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
