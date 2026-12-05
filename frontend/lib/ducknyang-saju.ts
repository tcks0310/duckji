import { apiFetch } from "@/lib/api"
import {
  analyzeSaju,
  buildCards,
  calcSajuFromSolar,
  generateConsultationReply,
  getBaseDateContext,
  lunarToSolar,
  todayKstYmd,
  type AnalyzedCard,
  type DaeunInfo,
  type Gender,
  type SajuAnalysis,
  type SajuPillars,
} from "./ducknyang-saju-engine"

// 덕지 사주 「운명 치트키 9」 — 자체 API 클라이언트 (개발자전달용_덕지사주_API명세서 v1.0)
// 모든 사주 관련 분석·통변은 POST /api/saju/analyze, POST /api/saju/consult 를 우선 호출하며,
// 네트워크/미배포 시에도 동일한 정통 명리 엔진(ducknyang-saju-engine.ts)으로 100% 동일한 결과를 산출한다.

export * from "./ducknyang-saju-engine"

export interface AnalyzeBirthRequest {
  mode: "birth"
  birth: {
    calendar: "solar" | "lunar" | "leap"
    date: string
    timeIndex: number
  }
  gender: Gender
  baseDate?: string
}

export interface AnalyzeManualRequest {
  mode: "manual"
  saju: SajuPillars
  gender: Gender
  birthYear: number
  baseDate?: string
}

export type AnalyzeRequest = AnalyzeBirthRequest | AnalyzeManualRequest

export interface AnalyzeResponseData {
  saju: SajuPillars
  daeun: DaeunInfo
  analysis: SajuAnalysis
  cards: AnalyzedCard[]
  baseDate: string
}

export interface ConsultRequest {
  saju: SajuPillars
  analysis: SajuAnalysis
  question: string
  tier: "light" | "deep"
  coins: 10 | 39
  gender: Gender
  birthYear?: number
  baseDate?: string
}

export interface ConsultResponseData {
  tier: "light" | "deep"
  answerHtml: string
  coinsCharged: number
  coinsAfter: number
  answerId: string
}

export type ApiOutcome<T> =
  | { ok: true; data: T; source: "server" | "local" }
  | { ok: false; status: number; code: string; message: string }

function analyzeLocally(req: AnalyzeRequest): ApiOutcome<AnalyzeResponseData> {
  const baseDate = req.baseDate || todayKstYmd()
  let saju: SajuPillars
  let birthYear: number

  if (req.mode === "birth") {
    const [y, m, d] = req.birth.date.split("-").map(Number)
    let sy = y
    let sm = m
    let sd = d
    let label = `양력 ${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")} 기준`
    if (req.birth.calendar === "lunar" || req.birth.calendar === "leap") {
      const conv = lunarToSolar(y, m, d, req.birth.calendar === "leap")
      if (!conv) {
        return { ok: false, status: 400, code: "invalid_birth", message: "음력 변환은 1930~2040년만 지원해요." }
      }
      sy = conv.y
      sm = conv.m
      sd = conv.d
      label = `음력(${req.birth.calendar === "leap" ? "윤" : "평"}) ${y}.${m}.${d} → 양력 ${conv.iso}`
    }
    saju = calcSajuFromSolar(sy, sm, sd, req.birth.timeIndex)
    saju.solar = { y: sy, m: sm, d: sd, label }
    birthYear = y
  } else {
    saju = req.saju
    birthYear = req.birthYear || 1981
  }

  const analysis = analyzeSaju(saju, req.gender, birthYear, { baseDate })
  const cards = buildCards(saju, analysis, req.gender, baseDate)
  const ctx = getBaseDateContext(baseDate)
  return {
    ok: true,
    source: "local",
    data: { saju, daeun: analysis.daeun, analysis, cards, baseDate: ctx.baseDate },
  }
}

export async function requestSajuAnalyze(req: AnalyzeRequest): Promise<ApiOutcome<AnalyzeResponseData>> {
  try {
    const res = await apiFetch("/api/saju/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req, baseDate: req.baseDate || todayKstYmd() }),
    })
    const json = await res.json().catch(() => null)
    if (res.ok && json?.ok && json.data) {
      return { ok: true, source: "server", data: json.data }
    }
    if (res.status === 400 && json?.error) {
      return { ok: false, status: 400, code: json.error.code || "invalid_birth", message: json.error.message || "입력값을 확인해 주세요." }
    }
  } catch {
    // 서버 미연결 시 동일 명리 엔진으로 즉시 폴백
  }
  return analyzeLocally(req)
}

export async function requestSajuConsult(req: ConsultRequest): Promise<ApiOutcome<ConsultResponseData>> {
  const baseDate = req.baseDate || todayKstYmd()
  try {
    const res = await apiFetch("/api/saju/consult", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req, baseDate }),
    })
    const json = await res.json().catch(() => null)
    if (res.ok && json?.ok && json.data) {
      return { ok: true, source: "server", data: json.data }
    }
    if ([400, 401, 402, 422, 429, 502].includes(res.status) && json?.error) {
      return {
        ok: false,
        status: res.status,
        code: json.error.code || "error",
        message: json.error.message || "잠시 후 다시 시도해 주세요.",
      }
    }
  } catch {
    // 서버 미연결 시 로컬 폴백
  }

  // 서버 미배포/오프라인 환경에서는 동일 엔진으로 답변 생성 (과금 없음)
  const answerHtml = generateConsultationReply(req.question, req.tier === "deep", req.saju, req.analysis, req.gender, baseDate)
  return {
    ok: true,
    source: "local",
    data: {
      tier: req.tier,
      answerHtml,
      coinsCharged: 0,
      coinsAfter: 0,
      answerId: `local_${Date.now()}`,
    },
  }
}

export async function fetchSajuCoins(): Promise<number | null> {
  try {
    const res = await apiFetch("/api/saju/coins", { cache: "no-store" })
    if (!res.ok) return null
    const json = await res.json().catch(() => null)
    if (json?.ok && typeof json.data?.coins === "number") return json.data.coins
  } catch {}
  return null
}
