"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Coins, CreditCard, ShieldCheck, Sparkles, ArrowRight } from "lucide-react"
import { loadPoints, useMemberPoints } from "@/lib/member-points"
import { apiFetch } from "@/lib/api"
import { useIsApp } from "@/lib/app-mode"
import {
  DP_PACKAGES,
  SAJU_INSTANT_PRODUCTS,
  approveFirstPay,
  prepareFirstPay,
  submitFirstPayGatewayForm,
  type FirstPayMethod,
  type FirstPayProductType,
} from "@/lib/firstpay"

const NEXT_KEY = "dukji_charge_next"
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "")

type CenterTab = "dp" | "saju"

export function PaymentCenter({ defaultTab = "dp" }: { defaultTab?: CenterTab }) {
  const { balance } = useMemberPoints()
  const isApp = useIsApp()

  const [tab, setTab] = useState<CenterTab>(defaultTab)
  const [dpAmount, setDpAmount] = useState<number>(DP_PACKAGES[2].amount) // 10,000 DP
  const [sajuProdId, setSajuProdId] = useState<Exclude<FirstPayProductType, "dp_charge">>("saju_deep")
  const [method, setMethod] = useState<FirstPayMethod>("CARD")
  const [agreed, setAgreed] = useState(false)
  const [notice, setNotice] = useState("")
  const [done, setDone] = useState("")
  const [unlockHref, setUnlockHref] = useState("")
  const [paidOrderNo, setPaidOrderNo] = useState("")
  const [paidToken, setPaidToken] = useState("")
  const [copiedLink, setCopiedLink] = useState(false)
  const [busy, setBusy] = useState(false)
  const [next, setNext] = useState("")
  const [hasLocalUser, setHasLocalUser] = useState(false)
  const [hasSajuDeep, setHasSajuDeep] = useState(false)

  useEffect(() => {
    const syncLocalUser = () => {
      try {
        const logged = Boolean(localStorage.getItem("dukji_user"))
        setHasLocalUser(logged)
        if (logged) {
          loadPoints().catch(() => {})
          apiFetch("/api/users/me/points/payments/fortune/unlocks", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d?.ok && Array.isArray(d.unlocks)) {
                setHasSajuDeep(d.unlocks.some((u: any) => u.product_code === "saju_deep"))
              }
            })
            .catch(() => {})
        }
      } catch {
        setHasLocalUser(false)
      }
    }
    syncLocalUser()
    window.addEventListener("storage", syncLocalUser)
    window.addEventListener("focus", syncLocalUser)
    return () => {
      window.removeEventListener("storage", syncLocalUser)
      window.removeEventListener("focus", syncLocalUser)
    }
  }, [])

  // 로그인 직후 SPA 이동 시에도 localStorage(dukji_user) 기준으로 즉시 회원가(4,900/19,800/34,800원) 적용
  const isMember = hasLocalUser
  const visibleBalance = hasLocalUser ? balance : null
  const selectedSaju = SAJU_INSTANT_PRODUCTS.find((p) => p.id === sajuProdId) || SAJU_INSTANT_PRODUCTS[0]
  const isSamhapDiffUpgrade = isMember && hasSajuDeep && selectedSaju.id === "saju_samhap"
  const payAmount =
    tab === "dp"
      ? dpAmount
      : isSamhapDiffUpgrade
        ? 15000
        : isMember
          ? selectedSaju.price
          : selectedSaju.guestPrice
  const savedAmount =
    tab === "saju" && isMember
      ? isSamhapDiffUpgrade
        ? selectedSaju.price - 15000
        : Math.max(0, selectedSaju.guestPrice - selectedSaju.price)
      : 0
  const creditLabel =
    tab === "dp"
      ? `${dpAmount.toLocaleString()} DP 즉시 충전`
      : isMember
        ? "결제 즉시 전체 결과 열람 · 계정 평생 보관"
        : "결제 즉시 전체 결과 열람 · 전용 링크 발급"

  const saveUnlockLocally = (productCode: string, token: string, asGuest = !isMember) => {
    try {
      const key = "duckji_fortune_unlocks"
      const cur = JSON.parse(localStorage.getItem(key) || "{}")
      cur[productCode] = { token, unlockedAt: Date.now(), isGuest: asGuest }
      localStorage.setItem(key, JSON.stringify(cur))
    } catch {}
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const tabParam = q.get("tab")
    if (tabParam === "saju") setTab("saju")
    const prodParam = q.get("product")
    if (
      prodParam === "fortune_mini" ||
      prodParam === "mbti_compat" ||
      prodParam === "saju_deep" ||
      prodParam === "tiktok_saju" ||
      prodParam === "test_100" ||
      prodParam === "saju_samhap" ||
      prodParam === "saju_extra_person" ||
      prodParam === "saju_light" ||
      prodParam === "saju_dosa"
    ) {
      setTab("saju")
      setSajuProdId(prodParam)
    }

    let back = safeNext(q.get("next"))
    try {
      if (back) sessionStorage.setItem(NEXT_KEY, back)
      else back = safeNext(sessionStorage.getItem(NEXT_KEY))
    } catch {}
    setNext(back)

    // 한국결제네트웍스(FirstPay) 서버 승인 완료 리다이렉트 처리 (/firstpay/return -> ?fpDone=1 / ?fpError=...)
    const fpDone = q.get("fpDone")
    const fpError = q.get("fpError")
    if (fpError) {
      setNotice(fpError)
      return
    }
    if (fpDone === "1") {
      const orderNo = q.get("orderNo") || ""
      const prodCode = q.get("product") || ""
      const unlockTok = q.get("unlock") || ""
      const creditedDp = Number(q.get("creditedDp") || 0)
      setNotice("")
      if (prodCode && unlockTok) {
        saveUnlockLocally(prodCode, unlockTok)
        const target =
          prodCode === "mbti_compat"
            ? `/saju-mbti/?unlock=${encodeURIComponent(unlockTok)}`
            : prodCode === "tiktok_saju" || prodCode === "test_100"
              ? `/tiktok/saju/?unlock=${encodeURIComponent(unlockTok)}&pkg=${encodeURIComponent(prodCode)}`
              : prodCode === "fortune_mini"
                ? `${back && back.startsWith("/fortune/") ? back : "/fortune/daily/"}?unlock=${encodeURIComponent(unlockTok)}`
                : `/saju/?unlock=${encodeURIComponent(unlockTok)}&pkg=${encodeURIComponent(prodCode)}`
        setUnlockHref(target)
        setPaidOrderNo(orderNo)
        setPaidToken(unlockTok)
        setDone("카드 결제 및 봉인 해제가 완료됐어요! 아래 버튼을 눌러 바로 결과를 확인하세요.")
      } else {
        loadPoints().catch(() => {})
        setDone(
          creditedDp > 0
            ? `${creditedDp.toLocaleString()} DP 카드 결제가 완료됐어요!`
            : "카드 결제가 정상적으로 완료됐어요!"
        )
      }
      return
    }

    // 한국결제네트웍스(FirstPay) 결제 완료 리턴 콜백 처리 (레거시/폴백)
    const mxIssueNo = q.get("MxIssueNO") || q.get("mxIssueNo")
    const replyCode = q.get("ReplyCode") || q.get("replyCode") || ""
    const replyMessage = q.get("ReplyMessage") || q.get("replyMessage") || ""
    const amountParam = Number(q.get("Amount") || q.get("amount") || 0)
    const callHash = q.get("CallHash") || q.get("callHash") || ""
    const txId = q.get("TxId") || q.get("txId") || mxIssueNo || ""
    const payMethodParam = q.get("PayMethod") || q.get("payMethod") || "CARD"

    if (mxIssueNo) {
      setBusy(true)
      approveFirstPay({
        mxIssueNo,
        replyCode,
        replyMessage,
        amount: amountParam,
        callHash,
        txId,
        payMethod: payMethodParam,
      })
        .then((res) => {
          if (res.status === "ok") {
            setNotice("")
            if (res.productCode && res.unlockToken) {
              saveUnlockLocally(res.productCode, res.unlockToken)
              const appendTok = (base: string) =>
                `${base}${base.includes("?") ? "&" : "?"}unlock=${encodeURIComponent(res.unlockToken!)}&pkg=${encodeURIComponent(res.productCode!)}`
              const target =
                res.productCode === "mbti_compat"
                  ? `/saju-mbti/?unlock=${encodeURIComponent(res.unlockToken)}`
                  : res.productCode === "tiktok_saju" || res.productCode === "test_100"
                    ? back && (back.startsWith("/tiktok/saju/") || back.startsWith("/tiktok/mbti/"))
                      ? appendTok(back)
                      : `/tiktok/saju/?unlock=${encodeURIComponent(res.unlockToken)}&pkg=${encodeURIComponent(res.productCode)}`
                    : res.productCode === "fortune_mini"
                      ? `${back && back.startsWith("/fortune/") ? back : "/fortune/daily/"}?unlock=${encodeURIComponent(res.unlockToken)}`
                      : `/saju/?unlock=${encodeURIComponent(res.unlockToken)}&pkg=${encodeURIComponent(res.productCode)}`
              setUnlockHref(target)
              setPaidOrderNo(res.orderNo)
              setPaidToken(res.unlockToken)
              setDone("결제 및 봉인 해제가 완료됐어요! 아래 버튼을 눌러 바로 결과를 확인하세요.")
            } else {
              setDone(`${res.creditedDp.toLocaleString()} DP 결제가 완료됐어요! 보유 ${res.balance.toLocaleString()} DP`)
            }
          } else if (res.status === "login") {
            setNotice("결제 승인 반영을 위해 다시 로그인해 주세요.")
          } else if (res.status === "error") {
            setNotice(res.error)
          }
        })
        .finally(() => setBusy(false))
    }
  }, [])

  const handlePay = async (overrideMethod?: FirstPayMethod) => {
    if (!agreed) return setNotice("결제 및 환불 규정에 동의해 주세요.")
    setNotice("")
    setDone("")
    setUnlockHref("")
    setBusy(true)

    try {
      const productType: FirstPayProductType = tab === "dp" ? "dp_charge" : sajuProdId
      const chosenMethod = overrideMethod ?? method
      let creatorRef = ""
      try {
        creatorRef = sessionStorage.getItem("duckji_creator_ref") || ""
      } catch {}
      const prepared = await prepareFirstPay({
        productType,
        amount: tab === "dp" ? dpAmount : undefined,
        payMethod: (tab === "dp" || !isMember) && chosenMethod === "DP" ? "CARD" : chosenMethod,
        returnUrl: `${window.location.origin}${window.location.pathname}`,
        meta: creatorRef ? { creatorRef } : undefined,
      })
      if (!prepared.ok) {
        setNotice(prepared.error)
        return
      }
      // 보유 DP로 운세 상품 즉시 결제 완료된 경우
      if (prepared.data.provider === "dp" && prepared.data.paid && prepared.data.unlockToken) {
        saveUnlockLocally(productType, prepared.data.unlockToken)
        loadPoints().catch(() => {})
        const appendTok = (base: string) =>
          `${base}${base.includes("?") ? "&" : "?"}unlock=${encodeURIComponent(prepared.data.unlockToken!)}&pkg=${encodeURIComponent(productType)}`
        const target =
          productType === "mbti_compat"
            ? `/saju-mbti/?unlock=${encodeURIComponent(prepared.data.unlockToken)}`
            : productType === "tiktok_saju" || productType === "test_100"
              ? next && (next.startsWith("/tiktok/saju/") || next.startsWith("/tiktok/mbti/"))
                ? appendTok(next)
                : `/tiktok/saju/?unlock=${encodeURIComponent(prepared.data.unlockToken)}&pkg=${encodeURIComponent(productType)}`
              : productType === "fortune_mini"
                ? `${next && next.startsWith("/fortune/") ? next : "/fortune/daily/"}?unlock=${encodeURIComponent(prepared.data.unlockToken)}`
                : `/saju/?unlock=${encodeURIComponent(prepared.data.unlockToken)}&pkg=${encodeURIComponent(productType)}`
        setUnlockHref(target)
        setDone(`보유 DP(${prepared.data.amount.toLocaleString()} DP)로 해금이 완료됐어요! 잠시 후 결과 페이지로 자동 이동합니다.`)
        window.setTimeout(() => {
          window.location.href = target
        }, 1200)
        return
      }
      if (!prepared.data.configured) {
        setNotice(
          "한국결제네트웍스(KPN) 실결제 키(FIRSTPAY_PASSKEY)가 서버 환경변수에 아직 등록되지 않았습니다. GitHub/Lambda 환경변수 등록 후 카드 결제창이 바로 열립니다. (보유 DP 결제는 지금 바로 이용 가능!)"
        )
        return
      }
      submitFirstPayGatewayForm(prepared.data)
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
        <p className="text-sm text-zinc-400">보유 DP {visibleBalance === null ? "-" : `${visibleBalance.toLocaleString()} DP`}</p>
      </div>
    )
  }

  const isTiktokCheckout = tab === "saju" && (sajuProdId === "tiktok_saju" || sajuProdId === "test_100")

  return (
    <div className="space-y-7 max-w-3xl">
      {/* 상단 보유 포인트 & 가맹점 인증 배지 */}
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-zinc-900/90 to-zinc-950/90 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs text-amber-300 font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            DUCKJI 공식 결제 센터 · 한국결제네트웍스(FirstPay) 가맹점
          </p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-white break-keep">
            {isTiktokCheckout
              ? sajuProdId === "test_100"
                ? "덕지 AI 플랫폼 이용료 · 결제 테스트 100원"
                : "덕지 AI 플랫폼 이용료 · 9,900원"
              : visibleBalance === null
                ? "비회원 결제 모드"
                : `${visibleBalance.toLocaleString()} DP`}
          </p>
          <p className="text-xs text-zinc-400 mt-0.5">
            {isTiktokCheckout
              ? "회원·비회원 동일 9,900원 특별가 · 로그인 없이 바로 결제 후 즉시 열람"
              : visibleBalance === null
                ? "비회원도 즉시 결제 가능 · 로그인 시 최대 5,000원 회원 할인 + 평생 보관"
                : "1 DP = 1원 · 사주 풀이, 굿즈샵, 덕질 펀딩에서 바로 사용"}
          </p>
        </div>
        {visibleBalance === null && !isTiktokCheckout && (
          <Link
            href="/login/?next=%2Fpay%2F"
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm transition-colors"
          >
            로그인하고 회원 할인가 받기
          </Link>
        )}
      </div>

      {/* 탭 선택: 덕지 포인트(DP) 충전 vs 사주 즉시 결제 (틱톡 특가 단독 결제 시 숨김) */}
      {!isTiktokCheckout && (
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
      )}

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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              {isTiktokCheckout ? "선택된 틱톡 크리에이터 특별 상품" : "심층 MBTI · 사주 즉시 결제 상품"}
            </h3>
            {!isMember && !isTiktokCheckout && (
              <span className="text-xs text-zinc-400">
                로그인 없이 3초 즉시 결제 · 결제 후 가입 시 <b className="text-amber-300">3,000 DP 증정</b>
              </span>
            )}
          </div>
          <div className="space-y-2.5">
            {SAJU_INSTANT_PRODUCTS.filter((prod) =>
              isTiktokCheckout ? prod.id === sajuProdId : prod.id !== "tiktok_saju"
            ).map((prod) => {
              const active = sajuProdId === prod.id
              const diffUp = isMember && hasSajuDeep && prod.id === "saju_samhap"
              const appliedPrice = diffUp ? 15000 : isMember ? prod.price : prod.guestPrice
              const saved = prod.guestPrice - prod.price
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => setSajuProdId(prod.id)}
                  className={`w-full p-3.5 sm:p-4 rounded-xl border text-left transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 ${
                    active
                      ? "border-amber-400 bg-amber-400/10 text-white shadow-[0_0_16px_rgba(251,191,36,0.18)]"
                      : "border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-bold">{prod.name}</span>
                      {diffUp ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400 text-zinc-950">
                          차액 업그레이드 적용
                        </span>
                      ) : (
                        prod.badge && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                            {prod.badge}
                          </span>
                        )
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{prod.desc}</p>
                    <p className="text-[11px] font-semibold text-emerald-300">
                      {diffUp
                        ? "심층 사주(19,800원) 보유 회원 · 차액 15,000원만 결제하고 관상+손금 3중 종합 업그레이드!"
                        : isTiktokCheckout
                          ? `회원·비회원 동일 ${prod.price.toLocaleString()}원 · 로그인 없이 즉시 결제`
                          : `회원가 ${prod.price.toLocaleString()}원 · 비회원가 ${prod.guestPrice.toLocaleString()}원${saved > 0 ? ` (회원 ${saved.toLocaleString()}원 할인)` : ""}`}
                    </p>
                  </div>
                  <div className="flex sm:block items-baseline justify-between gap-2 pt-2 sm:pt-0 border-t border-zinc-800/70 sm:border-0 sm:text-right shrink-0">
                    <div className="text-lg font-black text-amber-300">{appliedPrice.toLocaleString()}원</div>
                    <div className="text-[11px] text-zinc-400">
                      {diffUp ? "차액 업그레이드" : isMember ? "회원 할인가 적용" : "비회원 바로결제"}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* 보유 DP 충분한 로그인 회원(크리에이터 등)용 1클릭 즉시 해금 배너 */}
      {tab === "saju" && isMember && (visibleBalance ?? 0) >= payAmount && (
        <section className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-zinc-900/90 to-zinc-950 p-5 space-y-3 shadow-[0_0_24px_rgba(251,191,36,0.16)]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-amber-300">🪙 보유 DP 즉시 해금 가능 · PG 결제창 이동 없음</span>
            <span className="text-xs text-zinc-300">보유 <b className="text-amber-200">{(visibleBalance ?? 0).toLocaleString()} DP</b></span>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            카드 입력 없이 보유 중인 <b>{payAmount.toLocaleString()} DP</b>를 바로 차감하고 CH 03~08 사주 본문과 틱톡 MBTI 본체 비교를 즉시 열 수 있습니다.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlePay("DP")}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-amber-300 to-amber-500 text-zinc-950 font-black text-sm sm:text-base hover:brightness-105 transition disabled:opacity-50"
          >
            {busy ? "DP 차감 및 해금 중..." : `🪙 보유 DP로 바로 열기 (${payAmount.toLocaleString()} DP 차감)`}
          </button>
        </section>
      )}

      {/* 결제 수단 선택 (한국결제네트웍스 KPN FirstPay 직접 연동 + 보유 DP 결제) */}
      <section className="space-y-2">
        <h3 className="text-sm font-bold text-zinc-200">결제 수단 (한국결제네트웍스 FirstPay{tab === "saju" && isMember ? " · 보유 DP" : ""})</h3>
        <div className={`grid gap-2 ${tab === "saju" && isMember ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
          {(
            [
              ["CARD", "신용·체크카드"],
              ["TRANSFER", "실시간 계좌이체"],
              ["VBANK", "가상계좌"],
              ...(tab === "saju" && isMember ? ([["DP", `보유 DP 결제`]] as const) : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMethod(id)}
              className={`h-11 px-1.5 rounded-xl border text-[12px] sm:text-sm font-bold whitespace-nowrap transition-colors ${
                method === id ? "border-amber-400 bg-amber-400/10 text-white" : "border-zinc-800 text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 결제 요약 및 버튼 */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5 space-y-4">
        <dl className="space-y-2 text-xs sm:text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-400 shrink-0">{tab === "dp" ? "충전 상품" : "선택한 감정서"}</dt>
            <dd className="text-zinc-100 font-bold text-right break-keep min-w-0">{tab === "dp" ? `덕지 포인트 ${dpAmount.toLocaleString()} DP` : selectedSaju.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-400 shrink-0">결제 후 제공</dt>
            <dd className="text-amber-300 font-semibold text-right break-keep min-w-0">{creditLabel}</dd>
          </div>
          {savedAmount > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-400 shrink-0">회원 전용 할인</dt>
              <dd className="text-emerald-300 font-extrabold">-{savedAmount.toLocaleString()}원 즉시 할인 적용</dd>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-2.5 border-t border-zinc-800">
            <dt className="text-zinc-200 font-bold">최종 결제 금액</dt>
            <dd className="text-2xl font-black text-white flex items-baseline gap-2">
              {savedAmount > 0 && (
                <span className="text-sm text-zinc-500 line-through font-semibold">
                  {selectedSaju.guestPrice.toLocaleString()}원
                </span>
              )}
              <span>{payAmount.toLocaleString()}원</span>
            </dd>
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
          onClick={() => handlePay()}
          disabled={busy}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
        >
          <CreditCard className="w-4 h-4" />
          {busy ? "결제 처리 중..." : `${payAmount.toLocaleString()}원 즉시 결제하기`}
        </button>

        {isTiktokCheckout && (
          <p className="text-[11.5px] text-zinc-400 text-center leading-relaxed break-keep">
            💡 틱톡 앱 안에서 결제창이 열리지 않으면 우측 상단 <b className="text-zinc-200">⋯</b> → <b className="text-zinc-200">외부 브라우저(사파리/크롬)로 열기</b> 후 진행해 주세요.
          </p>
        )}

        {notice && <p className="text-sm text-amber-300 leading-relaxed">{notice}</p>}
        {done && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-300 flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {done}
              </span>
              <Link
                href={unlockHref || (tab === "saju" ? selectedSaju.returnPath : next || "/play/ducknyang-saju/")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-400 text-zinc-950 font-extrabold text-xs shrink-0"
              >
                {unlockHref ? "해금된 결과 바로 보기" : "바로 이동"} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 비회원 결제 직후 사후 가입 리워드 박스 (평생 보관 + 3,000 DP 즉시 지급) */}
            {!isMember && unlockHref && paidToken && (
              <div className="rounded-xl border border-amber-400/60 bg-gradient-to-br from-amber-500/15 to-zinc-950 p-4 space-y-2.5 text-xs text-amber-100">
                <p className="font-black text-amber-300 text-sm">
                  🎁 지금 10초 회원가입하면 평생 보관 + 다음 운세·굿즈용 3,000 DP 즉시 지급!
                </p>
                <p className="text-zinc-200 leading-relaxed">
                  카카오톡 인앱 브라우저를 닫으면 비회원 임시 링크가 유실될 수 있어요.{" "}
                  <strong className="text-white">지금 10초 가입</strong>하시면 방금 결제한 결과가 내 보관함에 평생 저장되고{" "}
                  <strong className="text-amber-300">3,000 DP</strong>가 즉시 적립됩니다.
                </p>
                {paidOrderNo && (
                  <p className="text-zinc-300">
                    주문번호: <code className="px-1.5 py-0.5 rounded bg-black/50 text-amber-300 font-mono">{paidOrderNo}</code>
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/login/?next=${encodeURIComponent(`/mypage/?tab=fortune&claim=${paidToken}`)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-extrabold"
                  >
                    10초 가입하고 3,000 DP + 평생 보관 받기 <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const fullUrl = `${window.location.origin}${unlockHref}`
                      navigator.clipboard?.writeText(fullUrl).then(() => {
                        setCopiedLink(true)
                        setTimeout(() => setCopiedLink(false), 2500)
                      })
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-400/40 bg-zinc-950/80 hover:bg-zinc-900 text-amber-200 font-bold"
                  >
                    {copiedLink ? "✅ 재열람 링크 복사 완료!" : "📋 재열람 전용 링크 복사"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
