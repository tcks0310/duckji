// 모강(모두의 강의) 백엔드 API 호출 헬퍼
// - NEXT_PUBLIC_API_BASE_URL 환경변수로 백엔드 주소를 받습니다 (기본: http://localhost:4000)
// - 토큰을 localStorage에 저장하지 않고 HttpOnly 쿠키(credentials: "include")로만 세션을 주고받습니다.

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"
).replace(/\/$/, "")

export function apiUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const cleanPath = path.startsWith("/") ? path : `/${path}`
  return `${API_BASE_URL}${cleanPath}`
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(apiUrl(path), {
    ...init,
    credentials: "include",
  })
}
