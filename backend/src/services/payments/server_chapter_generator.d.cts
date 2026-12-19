export interface SajuChapterRequest {
  birthDate: string
  calendar?: "solar" | "lunar" | "leap"
  timeIdx?: number
  gender: "F" | "M"
  name?: string
  focus?: string
}

export interface GeneratedChapter {
  n: number
  hanja?: string
  kicker?: string
  title?: string
  sub?: string
  html: string
  sum?: string
}

export interface GeneratePaidChaptersResult {
  ok: boolean
  error?: string
  chapters?: GeneratedChapter[]
  summary?: Record<string, unknown>
}

export function generatePaidChapters(input: SajuChapterRequest): GeneratePaidChaptersResult
