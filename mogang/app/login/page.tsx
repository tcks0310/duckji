"use client"

import React, { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, CheckCircle2, Lock, Mail, User } from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import { confirmEmailCode, loginWithEmail, signupWithEmail } from "@/lib/auth"

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextUrl = searchParams.get("next") || "/"

  const [mode, setMode] = useState<"login" | "signup" | "verify">("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [agreeAge, setAgreeAge] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [agreePrivacy, setAgreePrivacy] = useState(false)
  const [agreeMarketing, setAgreeMarketing] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)

    if (!email.trim() || !password) {
      setErrorMsg("이메일과 비밀번호를 입력해 주세요.")
      return
    }

    setSubmitting(true)
    try {
      const res = await loginWithEmail(email, password)
      if (res.success) {
        const target = nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : "/"
        router.push(target)
        return
      }
      if (res.needsCode) {
        setMode("verify")
        setInfoMsg(res.error || "이메일로 전송된 인증 코드를 입력해 주세요.")
        return
      }
      setErrorMsg(res.error)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)

    if (!email.trim() || !password || !name.trim()) {
      setErrorMsg("이메일, 비밀번호, 닉네임을 모두 입력해 주세요.")
      return
    }
    if (!agreeAge || !agreeTerms || !agreePrivacy) {
      setErrorMsg("필수 약관에 모두 동의해 주세요.")
      return
    }

    setSubmitting(true)
    try {
      const res = await signupWithEmail({
        email,
        password,
        name,
        agreements: {
          age: agreeAge,
          terms: agreeTerms,
          privacy: agreePrivacy,
          marketing: agreeMarketing,
        },
      })
      if (res.success) {
        const target = nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : "/"
        router.push(target)
        return
      }
      if (res.needsCode) {
        setMode("verify")
        setInfoMsg(res.error || "이메일로 전송된 인증 코드를 입력해 주세요.")
        return
      }
      setErrorMsg(res.error)
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSubmitting(true)
    try {
      const confirmed = await confirmEmailCode(email, code)
      if (!confirmed.success) {
        setErrorMsg(confirmed.error || "인증 코드가 올바르지 않습니다.")
        return
      }
      const loggedIn = await loginWithEmail(email, password)
      if (loggedIn.success) {
        const target = nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : "/"
        router.push(target)
      } else {
        setMode("login")
        setInfoMsg("이메일 인증이 완료되었습니다. 로그인해 주세요.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="login" />

      <main className="max-w-md mx-auto px-4 sm:px-6 pt-12 pb-16">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-6">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-black text-gray-900">
              {mode === "login"
                ? "모강 로그인"
                : mode === "signup"
                ? "모강 회원가입"
                : "이메일 인증 코드 확인"}
            </h1>
            <p className="text-sm text-gray-600">
              주식회사 시야 통합 회원 계정(덕지 계정 포함)으로 바로 로그인할 수 있습니다.
            </p>
          </div>

          {mode !== "verify" && (
            <div
              role="tablist"
              aria-label="로그인 및 회원가입 전환"
              className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-gray-100"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => {
                  setMode("login")
                  setErrorMsg(null)
                }}
                className={`py-2.5 rounded-lg text-sm font-bold transition-colors ${FOCUS_RING} ${
                  mode === "login" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                로그인
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => {
                  setMode("signup")
                  setErrorMsg(null)
                }}
                className={`py-2.5 rounded-lg text-sm font-bold transition-colors ${FOCUS_RING} ${
                  mode === "signup" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                신규 회원가입
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-sm font-bold text-gray-800 block">
                  이메일 주소
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-sm font-bold text-gray-800 block">
                  비밀번호
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="비밀번호 입력"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                {submitting ? "로그인 확인 중..." : "로그인"}
              </button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={handleSignup} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="signup-name" className="text-sm font-bold text-gray-800 block">
                  이름 / 닉네임 (2~20자) <span className="text-teal-700">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="모강에서 사용할 이름"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-email" className="text-sm font-bold text-gray-800 block">
                  이메일 주소 <span className="text-teal-700">*</span>
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-password" className="text-sm font-bold text-gray-800 block">
                  비밀번호 (영문·숫자 포함 8자 이상) <span className="text-teal-700">*</span>
                </label>
                <input
                  id="signup-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="영문+숫자 8자 이상"
                  className={`w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                />
              </div>

              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5 text-sm">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeAge}
                    onChange={(e) => setAgreeAge(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span className="text-gray-800 font-semibold">[필수] 만 14세 이상입니다.</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span className="text-gray-800 font-semibold">
                    [필수] <Link href="/terms/" className="underline text-teal-700">서비스 이용약관</Link> 동의
                  </span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreePrivacy}
                    onChange={(e) => setAgreePrivacy(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span className="text-gray-800 font-semibold">
                    [필수] <Link href="/privacy/" className="underline text-teal-700">개인정보처리방침</Link> 동의
                  </span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeMarketing}
                    onChange={(e) => setAgreeMarketing(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span className="text-gray-600">[선택] 클래스 오픈 소식 및 혜택 안내 수신 동의</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                {submitting ? "가입 처리 중..." : "회원가입 완료"}
              </button>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="verify-code" className="text-sm font-bold text-gray-800 block">
                  인증 코드 6자리
                </label>
                <input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  className={`w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-base font-mono text-gray-900 ${FOCUS_RING}`}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base ${FOCUS_RING}`}
              >
                {submitting ? "확인 중..." : "인증 완료"}
              </button>
            </form>
          )}
        </div>
      </main>

      <MogangFooter />
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          로그인 화면을 불러오는 중입니다...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  )
}
