import { apiFetch } from "@/lib/api"

// 모강 회원 인증 헬퍼
// - 기존 덕지 회원 DB와 인증 API(/api/auth/*, /api/users/*)를 그대로 재사용합니다.
// - 토큰이나 유저 정보를 localStorage에 저장하지 않으며, 백엔드가 발급하는 HttpOnly 쿠키로만 세션을 관리합니다.

export interface MogangMember {
  id: string
  name: string
  email: string
  provider: string
  avatarUrl?: string
}

export type AuthStepResult =
  | { success: true; user: MogangMember }
  | { success: false; error: string; needsCode?: boolean; signupRequired?: boolean }

const toMember = (u: any): MogangMember => ({
  id: String(u.id || ""),
  name: String(u.name || ""),
  email: String(u.email || ""),
  provider: String(u.provider || "email"),
  avatarUrl: typeof u.avatarUrl === "string" ? u.avatarUrl : undefined,
})

// 현재 로그인한 회원 조회 (HttpOnly 쿠키 기준)
export async function getSessionMember(): Promise<MogangMember | null> {
  try {
    const res = await apiFetch("/api/auth/me", { cache: "no-store" })
    const json = await res.json().catch(() => ({}))
    return json.authenticated && json.user ? toMember(json.user) : null
  } catch {
    return null
  }
}

// 로그인 직후 회원 DB 동기화 (서버는 HttpOnly 쿠키의 회원 정보만 신뢰)
export async function syncMember(): Promise<AuthStepResult> {
  try {
    const res = await apiFetch("/api/users/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
    const json = await res.json().catch(() => ({}))
    if (json.code === "signup_required") {
      return { success: false, error: json.error || "추가 가입 정보가 필요합니다.", signupRequired: true }
    }
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || "회원 정보를 동기화하지 못했습니다." }
    }
    return { success: true, user: toMember(json.user) }
  } catch {
    return { success: false, error: "서버에 연결할 수 없습니다." }
  }
}

// 이메일 로그인 (덕지 계정 그대로 사용 가능)
export async function loginWithEmail(email: string, password: string): Promise<AuthStepResult> {
  const cleanEmail = email.trim().toLowerCase()
  try {
    const res = await apiFetch("/api/auth/email/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cleanEmail, password }),
    })
    const json = await res.json().catch(() => ({}))

    // 로컬 개발 환경(Cognito 미사용)은 /api/users/email/login 사용
    if (res.status === 503 && json.code === "cognito_disabled") {
      const localRes = await apiFetch("/api/users/email/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      })
      const localJson = await localRes.json().catch(() => ({}))
      if (!localRes.ok || !localJson.success) {
        return { success: false, error: localJson.error || "이메일 또는 비밀번호가 올바르지 않습니다." }
      }
      return { success: true, user: toMember(localJson.user) }
    }

    if (!res.ok && json.code === "needs_confirmation") {
      await apiFetch("/api/auth/email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      }).catch(() => null)
      return { success: false, needsCode: true, error: "이메일로 발송된 인증 코드를 입력해 주세요." }
    }

    if (!res.ok || !json.success) {
      return { success: false, error: json.error || "이메일 또는 비밀번호가 올바르지 않습니다." }
    }
    return syncMember()
  } catch {
    return { success: false, error: "서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요." }
  }
}

// 이메일 신규 가입 (모강에서도 바로 가입 가능, 덕지 회원 DB 공유)
export async function signupWithEmail(input: {
  email: string
  password: string
  name: string
  agreements: { age: boolean; terms: boolean; privacy: boolean; marketing: boolean }
}): Promise<AuthStepResult> {
  const cleanEmail = input.email.trim().toLowerCase()
  try {
    const res = await apiFetch("/api/auth/email/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, email: cleanEmail }),
    })
    const json = await res.json().catch(() => ({}))

    if (res.status === 503 && json.code === "cognito_disabled") {
      const localRes = await apiFetch("/api/users/email/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, email: cleanEmail }),
      })
      const localJson = await localRes.json().catch(() => ({}))
      if (!localRes.ok || !localJson.success) {
        return { success: false, error: localJson.error || "회원가입을 처리하지 못했습니다." }
      }
      return { success: true, user: toMember(localJson.user) }
    }

    if (!res.ok || !json.success) {
      return { success: false, error: json.error || "회원가입을 처리하지 못했습니다." }
    }
    return { success: false, needsCode: true, error: "이메일로 전송된 인증 코드 6자리를 입력해 주세요." }
  } catch {
    return { success: false, error: "서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요." }
  }
}

export async function confirmEmailCode(email: string, code: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await apiFetch("/api/auth/email/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.trim() }),
    })
    const json = await res.json().catch(() => ({}))
    return res.ok ? { success: true } : { success: false, error: json.error || "인증 코드가 올바르지 않습니다." }
  } catch {
    return { success: false, error: "서버에 연결할 수 없습니다." }
  }
}

export async function logoutMember(): Promise<void> {
  try {
    await apiFetch("/api/auth/session", { method: "DELETE" })
  } catch {
    // 네트워크 실패 시 무시
  }
}

export function goToLogin(next?: string) {
  if (typeof window === "undefined") return
  const here = next ?? `${window.location.pathname}${window.location.search}`
  const safe = here.startsWith("/") && !here.startsWith("//") && !here.startsWith("/login") ? here : "/"
  window.location.href = safe === "/" ? "/login/" : `/login/?next=${encodeURIComponent(safe)}`
}

// PortOne V2 브라우저 SDK 로더 (결제창 호출용)
const PORTONE_SDK = "https://cdn.portone.io/v2/browser-sdk.js"
export function loadPortOne(): Promise<any> {
  const w = window as any
  if (w.PortOne) return Promise.resolve(w.PortOne)
  return new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = PORTONE_SDK
    script.onload = () => (w.PortOne ? resolve(w.PortOne) : reject(new Error("결제창 SDK를 불러오지 못했습니다.")))
    script.onerror = () => reject(new Error("결제창 SDK를 불러오지 못했습니다."))
    document.head.appendChild(script)
  })
}
