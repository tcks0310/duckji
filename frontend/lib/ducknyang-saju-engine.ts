// 덕지 사주 「운명 치트키 9」 — 정통 명리 해석 엔진 (개발자전달용_덕지사주_API명세서 v1.0 기준)
// 원칙: duckji-saju-index.html 의 analyzeSaju() 및 보조 함수, STEMS[10], CARD_META, buildTopicInsight() 를
// 연산 순서·상수·if 순서·문자열까지 100% 동일하게 이관하되, §2.4 하드코딩 날짜 9곳만 baseDate 파라미터로 치환한다.

export interface Pillar {
  stem: number
  branch: number
}

export interface SajuPillars {
  year: Pillar
  month: Pillar
  day: Pillar
  hour: Pillar | null
  solarYear?: number
  solarMonth?: number
  solarDay?: number
  solar?: { y: number; m: number; d: number; label: string }
}

export interface DaeunItem {
  age: number
  stem: number
  branch: number
}

export interface DaeunInfo {
  forward: boolean
  startAge: number
  list: DaeunItem[]
  nowAge: number
}

export interface LuckPillar {
  stem: number
  branch: number
  label: string
}

export interface BaseDateContext {
  baseDate: string // YYYY-MM-DD
  dateDot: string // YYYY.MM.DD
  nowYear: number
  seun: LuckPillar
  wolun: LuckPillar
  ilun: LuckPillar
  seunText: string // 예: "2026 병오년"
  wolunText: string // 예: "기해월"
  ilunText: string // 예: "임자일"
  ilunFull: string // 예: "임자일(壬子日)"
}

export interface LuckyCode {
  color: string
  number: string
  fashion: string
  food: string
  habit: string
  dir: string
}

export interface SajuAnalysis {
  gyeok: string
  strength: string
  elemCounts: Record<string, number>
  tgCounts: Record<string, number>
  topGroup: [string, number]
  yongsin: string
  heesin: string
  gisin: string
  hansin: string
  johuNote: string
  tempDesc: string
  tg10Counts: Record<string, number>
  tenGodCombos: string[]
  top10TG: [string, number]
  hasJaego: boolean
  hasFloatingFire: boolean
  hasYukhae: boolean
  hasIlganAmmyeong: boolean
  gaegoDesc: string
  daeunNarrative: string
  lucky: LuckyCode
  sinsalGuide: string
  bananDayDir: string
  bananYearDir: string
  yeokmaDir: string
  relations: string[]
  relationDetails: string[]
  sals: string[]
  daeun: DaeunInfo
  nowDaeun: DaeunItem
  seun: LuckPillar
  wolun: LuckPillar
  ilun: LuckPillar
  hasWealth: boolean
  hasInsung: boolean
}

export type Gender = "F" | "M"

export interface CardMeta {
  id: number
  num: string
  icon: string
  title: string
  hook: string
}

export interface AnalyzedCard {
  idx: number
  kind: "personality" | "topic" | "final"
  num: string
  icon: string
  title: string
  hook: string
  heading: string
  badge: string
  fact?: string
  factHtml?: string
  nature?: string
  good?: string
  soft?: string
  luck?: string
  meme?: string
  money?: string
  success?: string
  fit?: string
}

export const LUNAR_DATA: [number, number, number][] = [
  [29,6,3366],[47,0,1319],[36,0,2647],[25,5,4790],[44,0,2778],[34,0,1748],[23,3,3753],[41,0,1865],[30,7,5779],[49,0,2707],
  [38,0,1323],[26,6,2651],[45,0,2413],[35,0,2922],[25,4,6996],[43,0,2980],[32,0,2889],[21,2,6803],[40,0,2709],[28,7,5419],
  [47,0,1325],[36,0,2733],[26,5,5482],[44,0,3506],[34,0,3492],[23,3,7497],[42,0,3402],[30,8,6805],[49,0,2710],[38,0,1366],
  [27,6,2741],[45,0,2773],[35,0,1746],[24,4,3749],[43,0,3749],[32,0,3658],[21,3,3222],[39,0,2715],[29,7,5462],[47,0,1386],
  [36,0,2905],[26,5,5970],[45,0,1874],[33,0,1829],[22,4,5707],[41,0,2635],[30,8,4779],[48,0,685],[37,0,1387],[27,6,2921],
  [46,0,3497],[35,0,3474],[24,4,6949],[43,0,3365],[32,10,6733],[50,0,2646],[39,0,694],[28,6,5549],[48,0,1748],[36,0,3497],
  [26,5,7570],[45,0,3730],[34,0,3366],[22,3,2646],[40,0,2647],[30,8,4790],[49,0,2906],[38,0,1748],[27,5,3785],[46,0,1865],
  [35,0,1683],[23,4,5415],[42,0,1323],[31,0,2651],[21,2,5466],[39,0,874],[28,7,6997],[48,0,2980],[37,0,2889],[25,5,6803],
  [44,0,2709],[33,0,1325],[22,3,2653],[40,0,2733],[30,9,5546],[49,0,1490],[38,0,3493],[27,5,7498],[46,0,3402],[35,0,2709],
  [24,4,5421],[42,0,1366],[31,0,2741],[21,2,5546],[40,0,1746],[28,6,3749],[47,0,3749],[37,0,3658],[26,5,3222],[43,0,3227],
  [33,0,1370],[22,3,2773],[41,0,2921],[30,11,5970],[49,0,1874],[38,0,2853],[27,6,5707],[45,0,2635],[34,0,1195],[23,5,1371],
  [42,0,1389],
]

export const CHEONGAN_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const
export const CHEONGAN_KOR = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"] as const
export const JIJI_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const
export const JIJI_KOR = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"] as const

export const STEM_ELEM = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"] as const
export const STEM_YY = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0] as const
export const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8] as const
export const BRANCH_ELEM = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"] as const
export const ELEM_EMOJI: Record<string, string> = { 목: "🌳", 화: "🔥", 토: "⛰️", 금: "⚔️", 수: "💧" }

// 지장간 (인덱스 0~11 지지 -> 천간 인덱스 배열)
export const JIJANGGAN: number[][] = [
  [8, 9],
  [9, 7, 5],
  [4, 2, 0],
  [0, 1],
  [1, 9, 4],
  [4, 6, 2],
  [2, 5, 3],
  [3, 1, 5],
  [4, 8, 6],
  [6, 7],
  [7, 3, 4],
  [4, 0, 8],
]

// 12운성
export const UNSEONG_NAMES = ["장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절", "태", "양"] as const
export const UNSEONG_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3] as const

export function get12Unseong(dayStem: number, branch: number): string {
  const start = UNSEONG_START[dayStem]
  const isYang = STEM_YY[dayStem] === 1
  const idx = isYang ? (branch - start + 12) % 12 : (start - branch + 12) % 12
  return UNSEONG_NAMES[idx]
}

// 12신살 (일지/년지 삼합 기준)
export const SINSAL12_NAMES = ["겁살", "재살", "천살", "지살", "년살", "월살", "망신", "장성", "반안", "역마", "육해", "화개"] as const

export function get12Sinsal(baseBranch: number, targetBranch: number): string {
  let start = 0
  if ([8, 0, 4].includes(baseBranch)) start = 5
  else if ([2, 6, 10].includes(baseBranch)) start = 11
  else if ([5, 9, 1].includes(baseBranch)) start = 2
  else start = 8
  return SINSAL12_NAMES[(targetBranch - start + 12) % 12]
}

export function getTenGod(dayStem: number, targetStem: number): string {
  const de = Math.floor(dayStem / 2)
  const te = Math.floor(targetStem / 2)
  const sameYY = STEM_YY[dayStem] === STEM_YY[targetStem]
  const diff = (te - de + 5) % 5
  if (diff === 0) return sameYY ? "비견" : "겁재"
  if (diff === 1) return sameYY ? "식신" : "상관"
  if (diff === 2) return sameYY ? "편재" : "정재"
  if (diff === 3) return sameYY ? "편관" : "정관"
  return sameYY ? "편인" : "정인"
}

export function getTenGodGroup(tg: string): "비겁" | "식상" | "재성" | "관성" | "인성" {
  if (tg === "비견" || tg === "겁재") return "비겁"
  if (tg === "식신" || tg === "상관") return "식상"
  if (tg === "편재" || tg === "정재") return "재성"
  if (tg === "편관" || tg === "정관") return "관성"
  return "인성"
}

export function lunarToSolar(y: number, m: number, d: number, isLeap: boolean) {
  if (y < 1930 || y > 2040) return null
  const [nyDoy, leapM, bits] = LUNAR_DATA[y - 1930]
  let daysOffset = 0
  let bitIdx = 0
  for (let cm = 1; cm < m; cm++) {
    daysOffset += bits & (1 << bitIdx) ? 30 : 29
    bitIdx++
    if (leapM === cm) {
      daysOffset += bits & (1 << bitIdx) ? 30 : 29
      bitIdx++
    }
  }
  if (isLeap && leapM === m) {
    daysOffset += bits & (1 << bitIdx) ? 30 : 29
  }
  const utc = Date.UTC(y, 0, 1) + (nyDoy + daysOffset + d - 1) * 86400000
  const dt = new Date(utc)
  return {
    y: dt.getUTCFullYear(),
    m: dt.getUTCMonth() + 1,
    d: dt.getUTCDate(),
    iso: `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`,
  }
}

export function calcSajuFromSolar(y: number, m: number, d: number, timeIdx: number): SajuPillars {
  const utcTarget = Date.UTC(y, m - 1, d)
  const utcAnchor = Date.UTC(2024, 0, 1)
  const diffDays = Math.round((utcTarget - utcAnchor) / 86400000)
  const dayIdx60 = ((diffDays % 60) + 60) % 60
  const dayStem = dayIdx60 % 10
  const dayBranch = dayIdx60 % 12

  const sajuYear = m < 2 || (m === 2 && d < 4) ? y - 1 : y
  const yearStem = (((sajuYear - 4) % 10) + 10) % 10
  const yearBranch = (((sajuYear - 4) % 12) + 12) % 12

  const jeolDays = [6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7]
  const monthOffset = d >= jeolDays[m - 1] ? (m + 10) % 12 : (m + 9) % 12
  const monthBranch = (2 + monthOffset) % 12
  const monthStemStart = ((yearStem % 5) * 2 + 2) % 10
  const monthStem = (monthStemStart + monthOffset) % 10

  let hour: Pillar | null = null
  if (timeIdx >= 0 && timeIdx <= 11) {
    const hourStemStart = ((dayStem % 5) * 2) % 10
    hour = { stem: (hourStemStart + timeIdx) % 10, branch: timeIdx }
  }
  return {
    year: { stem: yearStem, branch: yearBranch },
    month: { stem: monthStem, branch: monthBranch },
    day: { stem: dayStem, branch: dayBranch },
    hour,
    solarYear: y,
    solarMonth: m,
    solarDay: d,
  }
}

export function todayKstYmd(): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000)
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}`
}

export function getBaseDateContext(baseDate?: string): BaseDateContext {
  const valid = typeof baseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(baseDate) ? baseDate : todayKstYmd()
  const [y, m, d] = valid.split("-").map(Number)
  const calc = calcSajuFromSolar(y, m, d, -1)
  const mkLabel = (p: Pillar) => `${CHEONGAN_KOR[p.stem]}${JIJI_KOR[p.branch]}(${CHEONGAN_HANJA[p.stem]}${JIJI_HANJA[p.branch]})`
  const seun: LuckPillar = { stem: calc.year.stem, branch: calc.year.branch, label: mkLabel(calc.year) }
  const wolun: LuckPillar = { stem: calc.month.stem, branch: calc.month.branch, label: mkLabel(calc.month) }
  const ilun: LuckPillar = { stem: calc.day.stem, branch: calc.day.branch, label: mkLabel(calc.day) }
  const seunKor = `${CHEONGAN_KOR[seun.stem]}${JIJI_KOR[seun.branch]}`
  const wolunKor = `${CHEONGAN_KOR[wolun.stem]}${JIJI_KOR[wolun.branch]}`
  const ilunKor = `${CHEONGAN_KOR[ilun.stem]}${JIJI_KOR[ilun.branch]}`
  const ilunHanja = `${CHEONGAN_HANJA[ilun.stem]}${JIJI_HANJA[ilun.branch]}`
  return {
    baseDate: valid,
    dateDot: valid.replace(/-/g, "."),
    nowYear: y,
    seun,
    wolun,
    ilun,
    seunText: `${y} ${seunKor}년`,
    wolunText: `${wolunKor}월`,
    ilunText: `${ilunKor}일`,
    ilunFull: `${ilunKor}일(${ilunHanja}日)`,
  }
}

// 정통 대운 계산 (양남음녀 순행 / 음남양녀 역행 + 절기 일수 ÷ 3)
export function calcDaeunList(saju: SajuPillars, gender: Gender, birthYear?: number, nowYear?: number): DaeunInfo {
  const isYangYear = STEM_YY[saju.year.stem] === 1
  const forward = (isYangYear && gender === "M") || (!isYangYear && gender === "F")

  const jeolDays = [6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7]
  const sy = saju.solarYear || birthYear || 1981
  const sm = saju.solarMonth || 8
  const sd = saju.solarDay || 12
  const birthUTC = Date.UTC(sy, sm - 1, sd)

  let prevJeolUTC: number
  let nextJeolUTC: number
  if (sd >= jeolDays[sm - 1]) {
    prevJeolUTC = Date.UTC(sy, sm - 1, jeolDays[sm - 1])
    const nm = sm === 12 ? 1 : sm + 1
    const ny = sm === 12 ? sy + 1 : sy
    nextJeolUTC = Date.UTC(ny, nm - 1, jeolDays[nm - 1])
  } else {
    nextJeolUTC = Date.UTC(sy, sm - 1, jeolDays[sm - 1])
    const pm = sm === 1 ? 12 : sm - 1
    const py = sm === 1 ? sy - 1 : sy
    prevJeolUTC = Date.UTC(py, pm - 1, jeolDays[pm - 1])
  }

  const diffDays = forward
    ? Math.round((nextJeolUTC - birthUTC) / 86400000)
    : Math.round((birthUTC - prevJeolUTC) / 86400000)
  const startAge = Math.max(1, Math.min(10, Math.round(diffDays / 3)))

  const list: DaeunItem[] = []
  for (let i = 1; i <= 8; i++) {
    const s = forward ? (saju.month.stem + i) % 10 : (((saju.month.stem - i) % 10) + 10) % 10
    const b = forward ? (saju.month.branch + i) % 12 : (((saju.month.branch - i) % 12) + 12) % 12
    list.push({ age: startAge + (i - 1) * 10, stem: s, branch: b })
  }
  const refYear = nowYear || Number(todayKstYmd().slice(0, 4))
  const nowAge = refYear - (birthYear || sy) + 1
  return { forward, startAge, list, nowAge }
}

export function analyzeSaju(
  saju: SajuPillars,
  gender: Gender,
  birthYear?: number,
  opts?: { baseDate?: string; daeunOverride?: DaeunInfo }
): SajuAnalysis {
  const ctx = getBaseDateContext(opts?.baseDate)
  const ds = saju.day.stem
  const db = saju.day.branch
  const mb = saju.month.branch
  const pillars: Pillar[] = [saju.year, saju.month, saju.day]
  if (saju.hour) pillars.push(saju.hour)

  const elemCounts: Record<string, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 }
  const tgCounts: Record<string, number> = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 }
  const tg10Counts: Record<string, number> = {
    비견: 0, 겁재: 0, 식신: 0, 상관: 0, 편재: 0, 정재: 0, 편관: 0, 정관: 0, 편인: 0, 정인: 0,
  }
  pillars.forEach((p, idx) => {
    elemCounts[STEM_ELEM[p.stem]]++
    elemCounts[BRANCH_ELEM[p.branch]]++
    if (idx !== 2) {
      const tgs = getTenGod(ds, p.stem)
      tg10Counts[tgs]++
      tgCounts[getTenGodGroup(tgs)]++
    }
    const tgb = getTenGod(ds, BRANCH_MAIN_STEM[p.branch])
    tg10Counts[tgb]++
    tgCounts[getTenGodGroup(tgb)]++
  })

  // 십성 10신 배합 비기 자동 탐지
  const tenGodCombos: string[] = []
  if (tg10Counts["식신"] > 0 && tg10Counts["편관"] > 0) tenGodCombos.push("식신제살(전문성·카리스마 성취)")
  if (tg10Counts["편관"] > 0 && (tg10Counts["정인"] > 0 || tg10Counts["편인"] > 0)) tenGodCombos.push("살인상생(위기를 명예·지혜로 승화)")
  if (tg10Counts["정관"] > 0 && tg10Counts["정인"] > 0) tenGodCombos.push("관인상생(신뢰·승진·안정적 성취)")
  if (tg10Counts["상관"] > 0 && (tg10Counts["편재"] > 0 || tg10Counts["정재"] > 0)) tenGodCombos.push("상관생재(재능·언변의 즉각적 현금화)")
  if (tg10Counts["상관"] > 0 && tg10Counts["정관"] > 0) tenGodCombos.push("상관견관(기존 틀 깨는 자유업·혁신가)")
  if (tgCounts["비겁"] >= 3 && tgCounts["재성"] > 0) tenGodCombos.push("군겁쟁재(독점 브랜드·자산 분산 필수)")
  if (tg10Counts["편인"] > 0 && tg10Counts["식신"] > 0) tenGodCombos.push("편인도식(깊은 영감·전문 상담/창작 천재)")

  const top10TG = Object.entries(tg10Counts).sort((a, b) => b[1] - a[1])[0] as [string, number]

  // 자평진전 정통 투간(透干) 격국법: 월지 지장간 중 천간(연·월·시)에 투간한 글자 우선(정기>중기>여기)
  const monthMainTG = getTenGod(ds, BRANCH_MAIN_STEM[mb])
  const otherStems = [saju.year.stem, saju.month.stem, saju.hour ? saju.hour.stem : -1].filter((x) => x >= 0)
  const monthHiddenRev = [...JIJANGGAN[mb]].reverse()
  let gyeokStem: number = BRANCH_MAIN_STEM[mb]
  for (const hs of monthHiddenRev) {
    if (otherStems.includes(hs) && hs !== ds) {
      gyeokStem = hs
      break
    }
  }
  const gyeokTG = getTenGod(ds, gyeokStem)
  let gyeok = gyeokTG + "격"
  if (monthMainTG === "비견" && gyeokStem === BRANCH_MAIN_STEM[mb]) gyeok = "건록격"
  if (monthMainTG === "겁재" && gyeokStem === BRANCH_MAIN_STEM[mb]) gyeok = "양인격"

  const deukryeong = ["비겁", "인성"].includes(getTenGodGroup(monthMainTG))
  const supportScore = tgCounts["비겁"] + tgCounts["인성"] + (deukryeong ? 1.5 : 0)
  const drainScore = tgCounts["식상"] + tgCounts["재성"] + tgCounts["관성"]
  let strength = "중화"
  if (supportScore >= drainScore + 1.5) strength = "신강"
  else if (drainScore >= supportScore + 1.5) strength = "신약"

  // 용신 / 희신 / 기신 / 한신 (조후 + 억부 통합)
  const myElem = STEM_ELEM[ds]
  const elemOrder = ["목", "화", "토", "금", "수"] as const
  const myIdx = elemOrder.indexOf(myElem)
  const resourceEl = elemOrder[(myIdx + 4) % 5]
  const outputEl = elemOrder[(myIdx + 1) % 5]
  const wealthEl = elemOrder[(myIdx + 2) % 5]
  const powerEl = elemOrder[(myIdx + 3) % 5]

  const seasonCold = [10, 11, 0, 1, 8, 9].includes(mb)

  const branches = pillars.map((p) => p.branch)
  const stems = pillars.map((p) => p.stem)
  const allHiddenStems = branches.flatMap((b) => JIJANGGAN[b])
  const fireRoots = branches.filter((b) => [2, 5, 6].includes(b)).length
  const hasFloatingFire = stems.some((s) => STEM_ELEM[s] === "화") && fireRoots === 0
  const coldCount = elemCounts["금"] + elemCounts["수"]
  const hotCount = elemCounts["목"] + elemCounts["화"]

  const jaegoBranchMap: Record<string, number> = { 수: 10, 화: 1, 토: 4, 금: 7 }
  const targetJaego = jaegoBranchMap[myElem]
  const hasJaego =
    (myElem === "목" && [saju.day.branch, saju.hour?.branch].some((b) => b !== undefined && [1, 4, 7, 10].includes(b))) ||
    (targetJaego !== undefined && [saju.day.branch, saju.hour?.branch].includes(targetJaego))

  let yongsin = ""
  let heesin = ""
  let gisin = ""
  let hansin = ""
  let johuNote = ""
  let tempDesc = ""
  const elLabel: Record<string, string> = { 목: "목(木)", 화: "화(火)", 토: "토(土)", 금: "금(金)", 수: "수(水)" }

  const myRootInBranch = branches.some((b) => JIJANGGAN[b].some((hs) => STEM_ELEM[hs] === myElem))
  const isJongWeak = !myRootInBranch && tgCounts["비겁"] === 0 && tgCounts["인성"] <= 1 && drainScore >= 5
  const isJongStrong = tgCounts["비겁"] + tgCounts["인성"] >= 6 && drainScore <= 1

  if (isJongWeak) {
    strength = "종격(從格)"
    if (tgCounts["재성"] >= tgCounts["관성"] && tgCounts["재성"] >= tgCounts["식상"]) {
      gyeok = "종재격(從財格)"
      yongsin = elLabel[wealthEl]
      heesin = elLabel[outputEl]
      gisin = `${elLabel[myElem]}·${elLabel[resourceEl]}`
      hansin = elLabel[powerEl]
      tempDesc = `일간의 뿌리가 없이 재성(재물)의 큰 대세를 따르는 ${gyeok}이에요. 내 고집보다 시장·사람·돈의 흐름을 그대로 탈 때 거부가 되는 명식입니다.`
    } else if (tgCounts["관성"] >= tgCounts["재성"] && tgCounts["관성"] >= tgCounts["식상"]) {
      gyeok = "종살격(從殺格)"
      yongsin = elLabel[powerEl]
      heesin = elLabel[wealthEl]
      gisin = `${elLabel[outputEl]}·${elLabel[myElem]}`
      hansin = elLabel[resourceEl]
      tempDesc = `큰 조직·명예·권력의 흐름에 몸을 실어 출세하는 ${gyeok}이에요. 큰 무대나 제도권 안에서 오히려 빛을 발합니다.`
    } else {
      gyeok = "종아격(從兒格)"
      yongsin = elLabel[outputEl]
      heesin = elLabel[wealthEl]
      gisin = `${elLabel[resourceEl]}·${elLabel[powerEl]}`
      hansin = elLabel[myElem]
      tempDesc = `재능·표현·아이디어가 끝없이 흘러넘치는 ${gyeok}이에요. 내 창작과 실력을 세상에 마음껏 뿜어낼 때 재물이 저절로 따라옵니다.`
    }
    johuNote = tempDesc
  } else if (isJongStrong) {
    strength = "종왕격(從旺格)"
    gyeok = "종왕·전왕격"
    yongsin = `${elLabel[myElem]}·${elLabel[resourceEl]}`
    heesin = elLabel[outputEl]
    gisin = elLabel[powerEl]
    hansin = elLabel[wealthEl]
    tempDesc = `한 가지 오행의 기운이 하늘을 찌르는 ${gyeok}이에요. 거스르지 않고 내 주체성과 전문성을 끝까지 밀고 갈 때 정상에 섭니다.`
    johuNote = tempDesc
  } else if (myElem === "수" && coldCount >= 4 && (branches.includes(10) || stems.includes(4))) {
    yongsin = branches.includes(10) ? "토(술토·戌)" : "토(戊土)"
    heesin = "화(火)"
    gisin = "금(金)·수(水)"
    hansin = "목(木)"
    tempDesc = hasFloatingFire
      ? "자연 물상으로 보면 금수(金水)의 차가운 물결이 강하게 흐르고 천간의 불(화)은 지지에 뿌리가 없어(무근), 묵직한 제방이자 불씨 창고(화고)인 토(술토·戌)가 용신, 불씨를 살리는 화(火)가 희신이에요."
      : "차가운 금수 기운이 크게 뭉쳐 있어 넘치는 물을 다스리는 제방 토(戌)가 용신, 냉기를 데우는 화(火)가 희신으로 작용해요."
    johuNote = tempDesc
  } else if ([10, 11, 0, 1].includes(mb) && coldCount >= 3 && (elemCounts["화"] === 0 || hasFloatingFire)) {
    yongsin = "화(火)"
    heesin = "목(木)"
    gisin = "수(水)·금(金)"
    hansin = "토(土)"
    tempDesc = "차가운 계절의 물상이라 대지를 데우고 얼음을 녹여주는 따뜻한 화(火·열정·빛)가 조후 용신, 불을 키우는 목(木)이 희신이에요."
    johuNote = tempDesc
  } else if ([4, 5, 6, 7].includes(mb) && hotCount >= 4 && elemCounts["수"] <= 1) {
    yongsin = "수(水)"
    heesin = "금(金)"
    gisin = "화(火)·목(木)"
    hansin = "토(土)"
    tempDesc = "한여름 열기가 강한 물상이라 갈증을 식히고 생기를 돌게 하는 시원한 수(水)가 조후 용신, 물을 생하는 금(金)이 희신이에요."
    johuNote = tempDesc
  } else if (gyeok === "건록격" || gyeok === "양인격") {
    const pickEl = elemCounts[powerEl] > 0 ? powerEl : elemCounts[wealthEl] > 0 ? wealthEl : outputEl
    const pickIdx = elemOrder.indexOf(pickEl)
    const heeEl = elemOrder[(pickIdx + 4) % 5]
    const giEl = elemOrder[(pickIdx + 3) % 5]
    yongsin = elLabel[pickEl]
    heesin = elLabel[heeEl]
    gisin = elLabel[giEl]
    hansin = elemOrder
      .filter((e) => e !== pickEl && e !== heeEl && e !== giEl)
      .map((e) => elLabel[e])
      .join("·")
    tempDesc = `월지에 일간의 강한 뿌리(${gyeok})를 둔 자립형 물상이라, 기운을 멋지게 쓰임 있게 다듬어주는 ${yongsin}이 용신, 이를 돕는 ${heesin}이 희신이에요.`
    johuNote = tempDesc
  } else if (elemCounts["목"] >= 3 && elemCounts["토"] >= 3 && elemCounts["화"] <= 1) {
    yongsin = "화(火)"
    heesin = "목(木)"
    gisin = "수(水)"
    hansin = "금(金)·토(土)"
    tempDesc = "목(木)과 토(土)가 팽팽히 맞서는 물상이라 둘 사이를 부드럽게 이어주는 화(火·통관용신)가 핵심 열쇠예요."
    johuNote = tempDesc
  } else if (elemCounts["수"] >= 3 && elemCounts["화"] >= 3 && elemCounts["목"] <= 1) {
    yongsin = "목(木)"
    heesin = "수(水)"
    gisin = "금(金)"
    hansin = "화(火)·토(土)"
    tempDesc = "수(水)와 화(火)가 정면으로 만나는 물상이라 수생목·목생화로 흐름을 터주는 목(木·통관용신)이 용신이에요."
    johuNote = tempDesc
  } else if (strength === "신강") {
    const pickEl = tgCounts["비겁"] > tgCounts["인성"] ? (elemCounts[powerEl] > 0 ? powerEl : outputEl) : wealthEl
    const pickIdx = elemOrder.indexOf(pickEl)
    const heeEl = elemOrder[(pickIdx + 4) % 5]
    const giEl = elemOrder[(pickIdx + 3) % 5]
    yongsin = elLabel[pickEl]
    heesin = elLabel[heeEl]
    gisin = elLabel[giEl]
    hansin = elemOrder
      .filter((e) => e !== pickEl && e !== heeEl && e !== giEl)
      .map((e) => elLabel[e])
      .join("·")
    tempDesc = `일간의 기운이 탄탄한 신강 물상이라 내 에너지를 값지게 써먹고 다듬어주는 ${yongsin}이 용신, 이를 돕는 ${heesin}이 희신이에요.`
    johuNote = tempDesc
  } else {
    const pickEl = elemCounts[resourceEl] > 0 ? resourceEl : myElem
    const heeEl = pickEl === resourceEl ? myElem : resourceEl
    const giEl = elemOrder[(elemOrder.indexOf(pickEl) + 3) % 5]
    yongsin = elLabel[pickEl]
    heesin = elLabel[heeEl]
    gisin = elLabel[giEl]
    hansin = elemOrder
      .filter((e) => e !== pickEl && e !== heeEl && e !== giEl)
      .map((e) => elLabel[e])
      .join("·")
    tempDesc = `섬세하고 여린 기운을 든든하게 받쳐주는 ${yongsin}(배움·귀인)이 용신, 주체성을 세워주는 ${heesin}이 희신이에요.`
    johuNote = tempDesc
  }

  const relations: string[] = []
  const relationDetails: string[] = []

  const stemCombos: [number, number, string, string][] = [
    [0, 5, "갑기합(토)", "실속과 안정을 추구하며 중심을 잡는 변화"],
    [1, 6, "을경합(금)", "유연함과 결단력이 만나 큰 성과를 내는 변화"],
    [2, 7, "병신합(수)", "빛나는 열정이 차가운 지혜·수(水)로 묶이거나 전환되는 작용"],
    [3, 8, "정임합(목)", "따뜻한 감성과 큰 지혜가 만나 새로운 창작·성장을 여는 합"],
    [4, 9, "무계합(화)", "묵직한 그릇과 섬세한 직관이 만나 열정을 피우는 합"],
  ]
  stemCombos.forEach(([a, b, n, d]) => {
    if (stems.includes(a) && stems.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: ${d}`)
    }
  })

  const yukhap: [number, number, string][] = [
    [0, 1, "자축합"], [2, 11, "인해합"], [3, 10, "묘술합"], [4, 9, "진유합"], [5, 8, "사신합"], [6, 7, "오미합"],
  ]
  yukhap.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 서로 다른 기운이 단단히 결속되어 현실적 힘을 발휘해요.`)
    }
  })

  const chung: [number, number, string][] = [
    [0, 6, "자오충"], [1, 7, "축미충"], [2, 8, "인신충"], [3, 9, "묘유충"], [4, 10, "진술충"], [5, 11, "사해충"],
  ]
  chung.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 정체된 판을 깨고 창고를 여는(개고) 강력한 변화의 에너지예요.`)
    }
  })

  const hyung: [number, number, string][] = [
    [2, 5, "인사형"], [5, 8, "사신형"], [1, 10, "축술형"], [0, 3, "자묘형"],
  ]
  hyung.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 까다롭게 다듬고 정교하게 깎아내는 프로페셔널한 조정력이에요.`)
    }
  })

  const pa: [number, number, string][] = [
    [0, 9, "자유파"], [1, 4, "축진파"], [2, 11, "인해파"], [3, 6, "묘오파"], [5, 8, "사신파"], [7, 10, "술미파"],
  ]
  pa.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 익숙한 틀을 깨고 새롭게 재편하는 기운이에요.`)
    }
  })

  const hae: [number, number, string][] = [
    [0, 7, "자미해"], [1, 6, "축오해"], [2, 5, "인사해"], [3, 4, "묘진해"], [8, 11, "신해해"], [9, 10, "유술해"],
  ]
  hae.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 가까운 사이에서 생기는 예민한 거리감과 배신감을 경계하고 분별력을 키우는 작용이에요.`)
    }
  })

  const wonjin: [number, number, string][] = [
    [0, 7, "자미원진"], [1, 6, "축오원진"], [2, 9, "인유원진"], [3, 8, "묘신원진"], [4, 11, "진해원진"], [5, 10, "사술원진"],
  ]
  wonjin.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 미워하면서도 끌리고, 남들 못 보는 디테일을 집요하게 파고드는 감각이에요.`)
    }
  })

  const gwimun: [number, number, string][] = [
    [0, 9, "자유귀문"], [1, 6, "축오귀문"], [2, 7, "인미귀문"], [3, 8, "묘신귀문"], [4, 11, "진해귀문"], [5, 10, "사술귀문"],
  ]
  gwimun.forEach(([a, b, n]) => {
    if (branches.includes(a) && branches.includes(b)) {
      relations.push(n)
      relationDetails.push(`${n}: 0.1초 만에 타인의 진심을 꿰뚫는 신들린 영감과 직관의 레이더예요.`)
    }
  })

  const hiddenPairs: [number, number, string][] = [
    [0, 5, "갑기암합"], [1, 6, "을경암합"], [2, 7, "병신암합"], [3, 8, "정임암합"], [4, 9, "무계암합"],
  ]
  hiddenPairs.forEach(([a, b, n]) => {
    if (allHiddenStems.includes(a) && allHiddenStems.includes(b)) {
      relations.push(`지장간 ${n}`)
    }
  })

  const stemPartner = (ds + 5) % 10
  const ammyeongLabels = ["갑기암명합", "을경암명합", "병신암명합", "정임암명합", "무계암명합"]
  const ammyeongName = ammyeongLabels[ds % 5]
  const hasIlganAmmyeong = branches.some((b) => JIJANGGAN[b].includes(stemPartner))
  if (hasIlganAmmyeong) {
    relations.push(`일간 ${ammyeongName}`)
    const partnerTG = getTenGod(ds, stemPartner)
    relationDetails.push(
      `일간 ${ammyeongName}: 일간(${CHEONGAN_KOR[ds]})이 지지 지장간 속 ${CHEONGAN_KOR[stemPartner]}(${partnerTG})과 남모르게 합을 이루어, 겉으로 티 나지 않게 실속·재물·인연을 꼭 쥐고 놓치지 않는 알짜배기 숨은 복이에요.`
    )
  }

  // 4고지(진술축미) 개고(開庫) 현상 분석
  const storageInfo = [
    { b: 10, name: "술토(戌·화고)", elem: "화" as const, clash: 4 },
    { b: 4, name: "진토(辰·수고)", elem: "수" as const, clash: 10 },
    { b: 1, name: "축토(丑·금고)", elem: "금" as const, clash: 7 },
    { b: 7, name: "미토(未·목고)", elem: "목" as const, clash: 1 },
  ]
  const myStorages = storageInfo.filter((st) => branches.includes(st.b))
  let gaegoDesc = ""
  if (myStorages.length) {
    const st = myStorages[0]
    const stElemIdx = elemOrder.indexOf(st.elem)
    const diff = (stElemIdx - myIdx + 5) % 5
    let role = "비겁고"
    let eventText = "독립·동업·주체적인 새 판이 크게 열립니다."
    if (diff === 1) {
      role = "식상고(재능·표현 창고)"
      eventText = "그동안 묵혀둔 재능·아이디어·콘텐츠가 세상에 폭발적으로 터져 나옵니다."
    } else if (diff === 2) {
      role = "재고(財庫·재물 창고)"
      eventText = "잠겨 있던 큰 재물·투자·부동산·사업 자금이 한꺼번에 쏟아져 나오는 대박 개고(開庫)가 일어납니다."
    } else if (diff === 3) {
      role = "관고(官庫·명예·직장 창고)"
      eventText = "직장 승진·중요한 직책·명예운이나 배우자/자녀의 큰 경사가 열립니다."
    } else if (diff === 4) {
      role = "인수고(印綬庫·문서·귀인 창고)"
      eventText = "부동산 매매·중요한 계약서·자격·학업·귀인의 큰 도움이 성사됩니다."
    }
    const isClashedInChart = branches.includes(st.clash)
    gaegoDesc = `${st.name}이 원국에 ${role}로 자리하고 있어요. ${
      isClashedInChart
        ? "원국 자체에 충(沖)이 있어 창고가 이미 열려 움직이는 편이며, "
        : "대운·세운에서 창고를 열거나 온도가 맞을 때 개고(開庫)되면서 "
    }개고 시 ${eventText}`
  }

  // 통변 신살 및 귀인성
  const sals: string[] = []
  if ((ds === 6 || ds === 8) && (db === 4 || db === 10)) sals.push("괴강살")
  if (hasJaego) sals.push("재고귀인(재방)")
  if ((branches.includes(10) && branches.includes(11)) || (branches.includes(4) && branches.includes(5))) sals.push("천라지망")

  const gwiinMap: Record<number, number[]> = {
    0: [1, 7], 4: [1, 7], 6: [1, 7], 1: [0, 8], 5: [0, 8], 2: [11, 9], 3: [11, 9], 8: [3, 5], 9: [3, 5], 7: [2, 6],
  }
  if (branches.some((b) => gwiinMap[ds].includes(b))) sals.push("천을귀인")
  const munChangMap: Record<number, number> = { 0: 5, 1: 6, 2: 8, 3: 9, 4: 8, 5: 9, 6: 11, 7: 0, 8: 2, 9: 3 }
  if (branches.includes(munChangMap[ds])) sals.push("문창귀인")
  const geumyeoMap: Record<number, number> = { 0: 4, 1: 5, 2: 7, 3: 8, 4: 7, 5: 8, 6: 10, 7: 11, 8: 1, 9: 2 }
  if (branches.includes(geumyeoMap[ds])) sals.push("금여록")
  const hongyeomMap: Record<number, number> = { 0: 6, 1: 8, 2: 2, 3: 7, 4: 4, 5: 4, 6: 10, 7: 9, 8: 0, 9: 8 }
  if (branches.includes(hongyeomMap[ds])) sals.push("홍염살")

  const dohwaCnt = branches.filter((b) => [0, 3, 6, 9].includes(b)).length
  if (dohwaCnt) sals.push(`도화×${dohwaCnt}`)
  const yeokmaCnt = branches.filter((b) => [2, 5, 8, 11].includes(b)).length
  if (yeokmaCnt) sals.push(`역마×${yeokmaCnt}`)
  const hwagaeCnt = branches.filter((b) => [1, 4, 7, 10].includes(b)).length
  if (hwagaeCnt) sals.push(`화개×${hwagaeCnt}`)

  const sinsalsByYear = branches.map((b) => get12Sinsal(saju.year.branch, b))
  const sinsalsByDay = branches.map((b) => get12Sinsal(db, b))
  const allSinsals12 = [...sinsalsByYear, ...sinsalsByDay]
  const hasYukhae = allSinsals12.includes("육해")
  if (hasYukhae) sals.push("육해살(영감·조상꿈)")

  const branchDir = ["정북(子)", "북동(丑)", "동북(寅)", "정동(卯)", "동남(辰)", "남동(巳)", "정남(午)", "남서(未)", "서남(申)", "정서(酉)", "서북(戌)", "북서(亥)"]
  const getSinsalBranch = (baseB: number, offsetIdx: number) => {
    let start = 0
    if ([8, 0, 4].includes(baseB)) start = 5
    else if ([2, 6, 10].includes(baseB)) start = 11
    else if ([5, 9, 1].includes(baseB)) start = 2
    else start = 8
    return (start + offsetIdx) % 12
  }
  const bananYearDir = branchDir[getSinsalBranch(saju.year.branch, 8)]
  const bananDayDir = branchDir[getSinsalBranch(db, 8)]
  const yeokmaDir = branchDir[getSinsalBranch(db, 9)]

  let mainEl = "화"
  if (yongsin.includes("목")) mainEl = "목"
  else if (yongsin.includes("화")) mainEl = "화"
  else if (yongsin.includes("토")) mainEl = "토"
  else if (yongsin.includes("금")) mainEl = "금"
  else if (yongsin.includes("수")) mainEl = "수"

  const LUCKY_TABLE: Record<string, LuckyCode> = {
    화: {
      color: "버건디·레드·코랄·따뜻한 오렌지",
      number: "2, 7 (끝자리 2·7)",
      fashion: "포인트 컬러 니트, 화사한 스카프·골드 악세서리, 단정하면서 생기 있는 세미 캐주얼",
      food: "따뜻한 성질의 음식(생강차·대추차·삼계탕·양고기·적당한 매운맛·구운 채소)",
      habit: "몸을 따뜻하게 유지하고 햇볕을 자주 쬐며, 차가운 야식·지나친 냉음료만 줄이면 기운이 맑아져요.",
      dir: "남쪽 · 동남쪽",
    },
    목: {
      color: "올리브그린·에메랄드·청록·연두",
      number: "3, 8 (끝자리 3·8)",
      fashion: "자연스러운 리넨·코튼 소재, 깔끔한 셔츠·스트라이프, 편안하고 지적인 룩",
      food: "신선한 녹색 채소, 새콤한 과일(레몬·키위·매실), 허브차, 견과류",
      habit: "아침 산책과 식물 가꾸기, 가벼운 스트레칭으로 막힌 기운을 뻗어주면 직관이 살아나요.",
      dir: "동쪽 · 동북쪽",
    },
    토: {
      color: "머스타드·베이지·브라운·테라코타",
      number: "5, 0 (끝자리 5·0)",
      fashion: "탄탄한 핏의 트렌치·자켓, 뉴트럴 톤의 고급스러운 클래식·미니멀 룩",
      food: "단맛이 나는 곡물·고구마·단호박·된장국·대추 등 속을 편안하게 데워주는 한식",
      habit: "규칙적인 식사와 방 정리, 명상으로 중심을 잡으면 재물과 인복이 단단히 쌓입니다.",
      dir: "중앙 · 서북/동남쪽",
    },
    금: {
      color: "화이트·실버·아이보리·샴페인골드",
      number: "4, 9 (끝자리 4·9)",
      fashion: "칼각 잡힌 블레이저, 메탈 시계·실버 주얼리, 깔끔하고 모던한 올드머니 룩",
      food: "무·도라지·배·생선·담백한 단백질과 따뜻한 백차",
      habit: "불필요한 인간관계와 물건을 비우고 결단력 있게 정리할수록 운이 선명해져요.",
      dir: "서쪽 · 서북쪽",
    },
    수: {
      color: "블랙·딥네이비·차콜·사파이어블루",
      number: "1, 6 (끝자리 1·6)",
      fashion: "흐르는 실루엣의 실크·슬랙스, 세련된 모노톤·도시적인 시크 룩",
      food: "해조류(미역·김), 검은콩·흑임자, 충분한 맑은 물, 해산물",
      habit: "충분한 수면과 반신욕·명상으로 머리의 열을 식히면 천재적인 지혜가 나옵니다.",
      dir: "북쪽 · 북서쪽",
    },
  }
  const lucky = LUCKY_TABLE[mainEl]
  const sinsalGuide = `${
    hasYukhae ? "육해살이 있어 조상꿈·예지몽·직관의 촉이 매우 잘 맞습니다! " : ""
  }잠잘 때 머리 방향은 반안살 방위인 <b>${bananDayDir}</b>(또는 년지 기준 <b>${bananYearDir}</b>)으로 두면 숙면과 재물 기운이 붙고, 이동·확장·출장은 역마 방위인 <b>${yeokmaDir}</b>이 유리해요.`

  // 기준일(baseDate) 기준 대운·세운·월운·일운 + 초년 vs 중년 개고(開庫) 서사
  const daeun = opts?.daeunOverride ?? calcDaeunList(saju, gender, birthYear, ctx.nowYear)
  const nowDaeun = daeun.list.find((d) => daeun.nowAge >= d.age && daeun.nowAge < d.age + 10) || daeun.list[daeun.list.length - 1]
  const { seun, wolun, ilun } = ctx

  const earlyCold =
    daeun.list.slice(0, 3).filter((d) => ["금", "수"].includes(STEM_ELEM[d.stem]) || ["금", "수"].includes(BRANCH_ELEM[d.branch])).length >= 2
  const daeunNarrative =
    hasJaego && seasonCold && earlyCold
      ? "초년~청년기 대운이 차가워 재물 창고(재고)가 쉽게 열리지 못해 남모를 고생을 겪었으나, 중년 이후 운의 온도가 오르고 창고가 개고(開庫)되면서 크게 풀리고 잘사는 대기만성 재방 사주예요."
      : `지나온 대운의 경험이 자양분이 되어, 현재 대운과 ${ctx.seunText}의 기운이 맞물리며 본격적인 결실의 문이 열리고 있어요.`

  const topGroup = Object.entries(tgCounts).sort((a, b) => b[1] - a[1])[0] as [string, number]

  return {
    gyeok, strength, elemCounts, tgCounts, topGroup,
    yongsin, heesin, gisin, hansin, johuNote, tempDesc,
    tg10Counts, tenGodCombos, top10TG,
    hasJaego, hasFloatingFire, hasYukhae, hasIlganAmmyeong, gaegoDesc, daeunNarrative,
    lucky, sinsalGuide, bananDayDir, bananYearDir, yeokmaDir,
    relations, relationDetails, sals, daeun, nowDaeun, seun, wolun, ilun,
    hasWealth: tgCounts["재성"] > 0, hasInsung: tgCounts["인성"] >= 2,
  }
}

export const STEMS = [
  { key:"갑", hanja:"甲", emoji:"🌲", title:"거대한 세계수", nickname:"하늘 찌르는 개척자", desc:"땅을 뚫고 하늘로 뻗는 큰 나무예요. 눈치 보며 꺾이기보다 내가 기준이 될 때 가장 빛납니다.",
    cards:[
      {hook:"큰 판에서 터지는 스케일", nature:"큰 나무는 넓은 숲에 심어야 재물이 열려요.", good:"한 번 흐름을 타면 굵직한 단위로 재물이 들어오는 그릇이에요.", luck:"큰돈이 들어올 때마다 실물 자산·자동 적금으로 뿌리를 묶어두세요.", meme:"평소엔 잔고 신경 안 쓰다가 내 판 깔리면 0 하나씩 더 붙여서 회수함 🌲"},
      {hook:"내 이름 걸고 1인자 포지션", nature:"나무는 위를 향해 자라야 제맛이에요.", good:"기획, 리더, 1인 브랜딩처럼 결정권이 있는 자리에서 압도적인 성과를 내요.", luck:"작은 프로젝트라도 내가 총괄하는 포지션을 맡으면 직업운이 확 뚫립니다.", meme:"남 밑에서 '네' 하다간 병남. 내가 판 짜야 직성 풀림 👑"},
      {hook:"직진 본능인데 은근 순정파", nature:"큰 나무 그늘 아래 사람이 모여들어요.", good:"진심으로 대할 때 매력이 폭발하며 내 사람을 끝까지 지킵니다.", luck:"내가 리드하되 상대 말 3초 더 들어주기를 실천해 보세요.", meme:"좋아하면 티 다 나고 내 사람 건드리면 바로 쉴드 침 🐶"},
      {hook:"어려울 때 나타나는 윗사람 복", nature:"큰 나무에는 새와 바람이 알아서 찾아와요.", good:"막막한 순간마다 실력 있는 멘토나 결정권자가 길을 열어줍니다.", luck:"혼자 끙끙 앓지 말고 고민을 딱 한 마디만 먼저 꺼내 보세요.", meme:"혼자 다 짊어질 것 같지만 결정적 순간에 귀인 꼭 붙음 🤝"},
      {hook:"남들 멘붕 올 때 빛나는 돌파력", nature:"폭풍이 불어도 뿌리 깊은 나무는 중심을 잡아요.", good:"무에서 유를 만드는 개척 DNA와 실행력이 사기캐 수준이에요.", luck:"체크리스트 파트너나 알람 루틴만 붙이면 완벽해집니다.", meme:"남들 회의할 때 이미 도메인 사고 로고 만들고 있음 🚀"},
      {hook:"화나면 무섭지만 뒤끝은 제로", nature:"나무는 햇빛과 물이 마르면 시들어요.", good:"어제 힘들었어도 자고 일어나면 다시 일어나는 회복력이 큽니다.", luck:"숲길 산책이나 물 많이 마시기로 열기를 식혀주면 멘탈이 강철이 돼요.", meme:"분노 100% 되면 손절 버튼 누르고 뒤도 안 돌아봄 🔥"},
      {hook:"움직여야 떡이 떨어지는 운", nature:"가지를 뻗듯 활동 반경을 넓힐수록 운이 커져요.", good:"새로운 모임, 이직, 확장에 과감히 발을 디딜 때 대박이 터집니다.", luck:"움직이기 전 '딱 3일만 묵혀보고' 결정하면 옮기는 곳마다 명당이에요.", meme:"고인 물 되면 시들고 새 판으로 옮기면 바로 꽃 핌 🌱"},
      {hook:"대장군 살? 천하장사 기질", nature:"어디서든 중심을 잡는 간판 스타 물상이에요.", good:"어려운 자리도 내가 들어가면 정리되는 카리스마가 있어요.", luck:"부드러운 말투를 한 스푼 섞으면 팬덤이 폭발합니다.", meme:"가만히 있어도 모임 총무·팀장 자리 자동 배정 🎯"}
    ],
    final:{ money:"내 이름과 기준을 걸고 판을 키우는 1인 브랜드·기획·전문직에서 큰돈이 터져요.", success:"굵직한 아이디어를 세밀하게 정리해 줄 꼼꼼한 실무 파트너와 손잡을 때 성공 확률이 200% 뜁니다.", fit:"① 아침 물 한 잔과 10분 산책 ② 내가 결정권 쥔 사이드 프로젝트 시작 ③ 70% 완성에서 바로 런칭하기" }
  },
  { key:"을", hanja:"乙", emoji:"🌿", title:"유연한 덩굴과 꽃", nickname:"생존력 만렙의 매력 부자", desc:"거센 바람에도 부러지지 않고 틈새를 파고드는 덩굴과 꽃이에요. 부드러워 보이지만 누구보다 영리하고 질긴 생명력을 가졌습니다.",
    cards:[
      {hook:"알뜰하게 쌓이는 현실 재물", nature:"덩굴은 비옥한 땅을 찾아 조용히 뿌리를 뻗어요.", good:"틈새시장이나 부업에서 알짜 수익을 뽑아내는 실속파 재물운이에요.", luck:"나만의 보상 예산을 따로 떼어두면 돈이 훨씬 빠르게 불어납니다.", meme:"겉보기엔 여리여리한데 통장 열어보면 제일 알차게 모아둠 🌿"},
      {hook:"센스·트렌드·협업의 달인", nature:"꽃은 벌과 나비를 부르고 덩굴은 큰 나무를 타고 올라가요.", good:"디자인, 마케팅, 콘텐츠, 상담처럼 사람 마음과 트렌드를 읽는 일에 천재적이에요.", luck:"작업물에 '내 서명·내 기록'을 분명히 남기면 공을 뺏기지 않습니다.", meme:"분위기 파악 0.5초 컷, 눈치백단 센스로 인싸 등극 ✨"},
      {hook:"은근히 사람 홀리는 도화력", nature:"바람에 흔들리는 꽃은 누구나 뒤돌아보게 만들어요.", good:"다정한 말투와 리액션으로 상대가 먼저 다가오게 만듭니다.", luck:"아닌 인연엔 단호하게 선 긋기만 연습하면 벤츠 인연이 와요.", meme:"난 그냥 웃어줬을 뿐인데 상대 혼자 결혼식장 알아봄 💘"},
      {hook:"주변에서 알아서 챙겨주는 복", nature:"덩굴은 기댈 나무가 있으면 몇 배로 높이 올라가요.", good:"윗사람이나 든든한 동료가 좋은 기회를 건네주는 복이 많아요.", luck:"'이거 어떻게 생각하세요?' 하고 조언을 구하면 귀인이 두 배로 붙어요.", meme:"억지로 기싸움 안 해도 좋은 자리는 내 손에 들어옴 🌸"},
      {hook:"위기에서도 살아남는 생존력", nature:"태풍이 지나가면 풀은 다시 일어나요.", good:"어떤 환경에서도 플랜 B, C를 본능적으로 준비해 살아남습니다.", luck:"머릿속 걱정을 메모장에 3줄만 적어두고 덮으면 직관이 맑아져요.", meme:"겉으론 '어떡하지ㅠ' 하면서 속으론 탈출 루트 3개 계산 끝 🧠"},
      {hook:"섬세한 공감력, 쿠크다스 케어", nature:"꽃은 햇살을 받으면 금세 활짝 펴요.", good:"타인의 감정을 귀신같이 읽어내는 공감 능력이 독보적이에요.", luck:"퇴근 후 따뜻한 조명·향기·반신욕으로 나만의 온실을 만들어 주세요.", meme:"남 말투 1도만 차가워도 복기하다가 떡볶이 먹고 풀림 🍓"},
      {hook:"좋은 환경으로 갈아타는 타이밍", nature:"정원으로 옮겨 심으면 꽃이 열 배는 커져요.", good:"더 좋은 환경으로 옮겨 타는 눈치가 빨라 크게 성장합니다.", luck:"좋은 사람들과 함께하는 커뮤니티로 발을 넓히면 대박이 터져요.", meme:"조용히 짐 싸다 갑자기 '저 갓생 살러 가요~' 하고 레벨업 🚀"},
      {hook:"외유내강 '곱게 미친' 생존자", nature:"부드러운 풀잎이 바위 틈을 뚫고 올라와요.", good: "만만하게 봤다가 절대 안 꺾이는 내공에 상대가 놀라는 반전 매력!", luck:"좋아하는 걸 당당히 드러내면 그게 곧 돈과 팬덤이 됩니다.", meme:"순둥이인 줄 알았는데 건드리면 제일 무서운 최종 보스 🦋"}
    ],
    final:{ money:"잘 굴러가는 플랫폼과 흐름 위에 내 감각(기획·콘텐츠·큐레이션)을 얹을 때 돈이 미친 듯이 붙어요.", success:"든든한 기둥이 되어줄 파트너나 시스템에 내 섬세함을 더하면 매출과 명성이 폭발합니다.", fit:"① 내 작업 꾸준히 아카이빙하기 ② 감정 소모 큰 관계 1개 정리 ③ 향기와 화초로 공간 생기 유지" }
  },
  { key:"병", hanja:"丙", emoji:"☀️", title:"한낮의 태양", nickname:"존재 자체가 스포트라이트", desc:"온 세상을 비추는 태양이에요. 숨길 수 없는 밝은 에너지와 열정으로 주변까지 뜨겁게 만드는 타고난 주인공입니다.",
    cards:[
      {hook:"인기와 함께 터지는 스케일 재물", nature:"태양이 비추는 곳에 사람이 모이고 돈이 와요.", good:"내 이름과 얼굴, 에너지가 드러나는 일에서 큰돈이 굴러들어옵니다.", luck:"매달 자동이체 저축 하나만 걸어두면 태양처럼 빛나는 통장을 지켜요.", meme:"기분 좋으면 '오늘 내가 쏜다!' 하고 다음 날 카드값 보고 숙연해짐 💸"},
      {hook:"마이크 잡으면 게임 끝나는 직업", nature:"태양은 하늘 한가운데 떠 있어야 제맛이에요.", good:"방송, 강의, 영업, 마케팅처럼 남들 앞에서 열정을 전파할 때 최고예요.", luck:"작은 모임이라도 내가 분위기를 주도하고 발표하는 포지션을 잡으세요.", meme:"조용히 있으려 해도 어느새 대화 주도권 쥐고 있는 인싸 🎤"},
      {hook:"화끈하고 직진하는 심쿵 연애", nature:"따뜻한 햇살이 얼음을 단번에 녹여요.", good:"아낌없이 표현하고 함께 있으면 제일 재미있는 연애를 합니다.", luck:"상대 템포에 맞춰 한 템포 쉬어가기만 쓰면 완벽한 사랑꾼!", meme:"좋아하면 눈에서 레이저 나오고 카톡 1초 컷 답장함 🔥"},
      {hook:"어딜 가나 나를 알아보는 인복", nature:"태양은 가려도 빛이 새어 나와요.", good:"초면에도 금방 친해지고 내 밝은 기운을 좋아하는 팬이 생깁니다.", luck:"중요한 자리에선 '결론 + 상대 칭찬 한 마디'를 더하면 천하무적이에요.", meme:"처음 본 사람도 10분 만에 절친 만들고 인생 상담해 줌 😎"},
      {hook:"어두운 판도 뒤집는 분위기 메이커", nature:"해가 뜨면 밤의 걱정이 눈 녹듯 사라져요.", good:"침체된 프로젝트도 내가 들어가면 활기가 돌기 시작합니다.", luck:"마감과 정산은 꼼꼼한 동료나 캘린더 앱에 맡기면 실수가 0이 돼요.", meme:"노잼 회의실도 나만 들어가면 예능 촬영장 됨 😂"},
      {hook:"급발진 후 급해피, 초고속 회복", nature:"소나기 쏟아지고 나면 다시 쨍하고 해가 떠요.", good:"속에 끙끙 앓지 않고 털어내는 회복력이 전국 상위 1%입니다.", luck:"열 받을 땐 말하기 전에 '찬물 한 컵 + 10초 세기'를 써보세요.", meme:"아침에 화냈다가 점심에 마라탕 먹고 언제 그랬냐는 듯 웃음 ☀️"},
      {hook:"넓은 세상으로 나갈수록 대박", nature:"태양은 온 세상을 비추며 움직여요.", good:"해외, 새로운 플랫폼, 온라인처럼 무대가 넓을수록 운이 급상승해요.", luck:"이동 전 수면 충전 + 핵심 목표 1개만 챙기면 주인공이 됩니다.", meme:"집에만 있으면 방전, 나가서 햇빛 쬐면 바로 풀충전 ⚡"},
      {hook:"홍염·도화의 끝판왕, 밈 제조기", nature:"시선을 훔치는 화려한 불꽃 같은 매력이에요.", good:"특유의 아우라가 있어서 SNS나 덕후판에서 화제의 중심이 돼요.", luck:"공을 주변에 살짝 나눠주면 미움 없이 롱런하는 슈퍼스타가 됩니다.", meme:"숨만 쉬어도 어그로 끌리는 주인공 사주 🌟"}
    ],
    final:{ money:"내 얼굴, 목소리, 에너지가 앞에 서는 브랜딩·강의·커머스·콘텐츠에서 돈이 폭발해요.", success:"열정을 한곳으로 모아줄 시스템이나 차분한 조력자만 세팅하면 대표작 하나로 정점을 찍습니다.", fit:"① 오전 햇빛 받으며 시작하기 ② 내 매력 날것 그대로 올리기 ③ 욱할 땐 10초 멈추고 물 마시기" }
  },
  { key:"정", hanja:"丁", emoji:"🕯️", title:"어둠을 밝히는 촛불·용광로", nickname:"은근한 광기의 장인정신", desc:"밤을 비추는 촛불이자 쇠를 녹이는 용광로예요. 겉은 따뜻하지만 속에는 한 번 꽂히면 끝을 보는 무서운 집중력을 품고 있습니다.",
    cards:[
      {hook:"전문성으로 터뜨리는 고단가 재물", nature:"용광로는 원석을 녹여 값비싼 보석과 검을 만들어요.", good:"나만의 기술, 지식, 덕질 내공이 쌓이면 부르는 게 값이 됩니다.", luck:"'월 덕질 한도'만 정해두면 오히려 덕업일치로 큰돈을 벌어요.", meme:"평소엔 검소한데 꽂힌 분야엔 1초 망설임 없이 카드 긁음 🕯️"},
      {hook:"덕업일치·장인·연구자 천직", nature:"촛불은 어두운 곳에서 길을 찾고 정밀한 작품을 만들어요.", good:"명리, 타로, IT, 디자인, 글쓰기, 전문 상담에서 독보적 1인자가 돼요.", luck:"'80% 완성되면 일단 공개하기'가 직업운을 여는 열쇠입니다.", meme:"한 번 꽂히면 밤새워서라도 끝장 보는 고인물 광기 🔥"},
      {hook:"깊고 진한 중독성 연애", nature:"촛불은 가까이 다가온 사람에게만 뜨거운 온기를 줘요.", good:"내 사람에겐 세상 다정하고 세심하게 챙겨주는 로맨티스트예요.", luck:"서운한 건 부드럽게 말로 꺼내는 순간 사랑이 더 깊어집니다.", meme:"겉으론 쿨한데 내 사람 한정 세심함 끝판왕 ❄️"},
      {hook:"내 진가를 알아보는 소수정예 귀인", nature:"밤길에 촛불을 들고 서 있으면 귀한 손님이 찾아와요.", good:"실력을 인정해 주는 찐팬·핵심 귀인 1명이 100명 몫을 합니다.", luck:"관심 분야 모임에 가끔 얼굴을 비추면 평생 갈 귀인을 만나요.", meme:"인맥 100명 필요 없음. 찐 귀인 2명이면 인생 하드캐리 💎"},
      {hook:"핵심을 꿰뚫는 소름 돋는 통찰력", nature:"어둠 속에서 작은 불빛이 숨겨진 진실을 비춰요.", good:"이면의 본질과 사람들의 속마음을 귀신같이 읽어냅니다.", luck:"따뜻한 조명 끄고 잠자는 루틴이 직관력을 보호해 줍니다.", meme:"표정만 봐도 속마음 90% 스캔 완료. 모른 척 웃어주는 게 배려 👀"},
      {hook:"조용히 타오르는 내면의 회복력", nature:"불씨가 살아있으면 나뭇가지 하나로도 다시 타올라요.", good:"좋아하는 것에 몰입하며 스스로를 치유하는 힘이 강합니다.", luck:"매콤한 음식이나 햇볕 아래 15분 걷기로 불씨를 살리세요.", meme:"힘들면 동굴 들어가서 폰 끄고 덕질하며 자가 치료함 🐈"},
      {hook:"준비된 순간 옮기는 정교한 승부수", nature:"용광로가 달궈진 뒤 쇠를 두드려야 명검이 나와요.", good:"치밀하게 준비한 뒤 딱 한 번 움직여 제대로 성과를 냅니다.", luck:"마감 날짜를 캘린더에 못 박고 무조건 그날 움직이세요.", meme:"움직이기 전엔 신중 100단, 칼 뽑으면 깔끔하게 판 바꿈 ⚔️"},
      {hook:"반전 섹시함 & 덕후 저격 사기캐", nature:"조용한 촛불이 바람을 만나면 거대한 불꽃이 돼요.", good:"자기 분야 얘기만 나오면 눈빛이 돌변하는 매력이 덕후를 미치게 합니다.", luck:"눈빛 돌변하는 그 집중력을 콘텐츠로 그대로 보여주세요.", meme:"평소엔 순한데 본인 덕질 건드리면 눈 돌아가는 매력적인 광인 🔮"}
    ],
    final:{ money:"내 고유의 디테일·해석·전문성을 담아 높은 가치를 받는 상담·콘텐츠·큐레이션에서 큰돈이 나와요.", success:"사람들이 답을 모를 때 명쾌한 해답을 내놓으면 내 취향에 열광할 코어 팬이 몰려듭니다.", fit:"① 머릿속 노하우 매일 1조각 발행 ② 따뜻한 간접조명 켜기 ③ 80% 완성에서 바로 공개하기" }
  },
  { key:"무", hanja:"戊", emoji:"⛰️", title:"웅장한 태산", nickname:"흔들리지 않는 신뢰의 아이콘", desc:"비바람에도 움직이지 않는 거대한 산이에요. 묵직한 존재감과 포용력으로 사람들이 믿고 기대는 든든한 중심축입니다.",
    cards:[
      {hook:"부동산·장기 자산이 붙는 큰 그릇", nature:"큰 산은 시간이 갈수록 가치가 커져요.", good:"땅, 집, 우량 자산, 장기 비즈니스처럼 시간과 함께 불어나는 묵직한 재물복!", luck:"돈 거래는 가족이라도 서류화만 지키면 산처럼 부가 쌓입니다.", meme:"가벼운 돈놀이 관심 없음. 10년 가는 묵직한 한 방 노리는 큰손 ⛰️"},
      {hook:"총괄·관리·신뢰 기반의 천직", nature:"산은 수많은 생명이 기대어 사는 터전이에요.", good:"부동산, 금융, 플랫폼 운영, 관리자, 컨설팅처럼 신뢰가 생명인 일에 강해요.", luck:"일주일에 1시간만 '요즘 핫한 밈 구경하기'를 넣으면 완벽해집니다.", meme:"이 사람 없으면 중심 무너지는 묵직한 기둥 🏛️"},
      {hook:"한번 내 사람 되면 끝까지 책임", nature:"산은 사계절이 바뀌어도 같은 자리에서 기다려줘요.", good:"믿음직스럽고 오래가는 사랑을 해 결혼 상대로 1순위입니다.", luck:"하루 한 번 '오늘도 수고했어' 짧은 다정함만 추가하면 만점!", meme:"말은 쑥스러워도 맛있는 거 사주고 데려다주는 건 1등 🧸"},
      {hook:"믿고 따르는 아랫사람·동료 복", nature:"산 아래 마을이 형성되듯 내 주변에 사람이 모여요.", good:"입이 무겁고 진중해서 비밀이나 큰일을 믿고 맡기는 지인이 많습니다.", luck:"안 되는 건 웃으면서 단호히 거절하기를 익히면 진짜만 남아요.", meme:"비밀 보장 100%, 고민 상담소 자동 오픈 🤝"},
      {hook:"폭풍에도 안 흔들리는 강철 포용력", nature:"태풍이 불어도 산은 바람을 막아줘요.", good:"모두가 패닉일 때 혼자 침착하게 판을 수습하는 능력이 사기캐입니다.", luck:"내 생각이 맞아도 상대 의견 끝까지 들어주는 척만 해도 다 나를 따릅니다.", meme:"난리 났는데 혼자 평온하게 커피 마시며 상황 정리하는 보스 ☕"},
      {hook:"버티는 힘 최고, 단 묵히기 금지", nature:"산은 속에 마그마를 품을 때가 있어요.", good: "웬만한 시련엔 끄떡없는 맷집으로 결국 최후의 승자가 됩니다.", luck:"주말엔 땀 흘리는 운동이나 등산으로 기운을 순환시켜 주세요.", meme:"참을 인 백 번 새기다 선 넘으면 화산 폭발 🌋"},
      {hook:"터전을 옮기면 스케일이 커지는 운", nature:"더 넓은 평야를 낀 명산이 되면 천하를 얻어요.", good:"한 번 움직일 때 확실하게 더 크고 좋은 곳으로 점프합니다.", luck:"1년에 한 번은 새로운 환경 탐색을 일정에 강제로 넣으세요.", meme:"한 번 옮길 때마다 체급이 달라지는 타입 🏠"},
      {hook:"묵직한 '갓파더/갓마더' 포스", nature:"가만히 서 있기만 해도 아우라가 뿜어져 나와요.", good:"한 마디 던지면 조용해지는 무게감으로 대선배 포지션에 딱입니다.", luck:"유머나 귀여운 반전 매력을 살짝 보여주면 인기가 폭발합니다.", meme:"입 열면 명언, 최애 앞에선 무장해제 😆"}
    ],
    final:{ money:"신뢰가 쌓이는 장기 판(부동산·플랫폼·구독·컨설팅·아카이브 콘텐츠)에서 엄청난 부를 축적해요.", success:"가볍고 자극적인 유행 속에서 묵직한 깊이를 유지하면 결국 업계의 기준이자 최후의 승자가 됩니다.", fit:"① 내 생각을 쌓는 고정 채널 운영 ② 운동으로 순환 유지 ③ 작은 일은 위임하고 큰 결정에만 집중" }
  },
  { key:"기", hanja:"己", emoji:"🌾", title:"비옥한 옥토 (정원)", nickname:"무엇이든 키워내는 황금손", desc:"씨앗을 품어 꽃과 열매를 피워내는 비옥한 밭이에요. 실속 있고 다정하며, 내 손을 거치면 돈과 작품으로 자라납니다.",
    cards:[
      {hook:"알짜배기 실속 재물왕", nature:"비옥한 밭에서는 해마다 풍성한 수확이 나와요.", good:"꾸준하게 현금을 만들어내는 실속파 부자 사주예요.", luck:"내 성장과 도구를 위한 투자엔 과감히 쓰면 수익이 3배 뜁니다.", meme:"티 안 나게 모아둔 비상금과 재테크 실력 주변 1등 🌾"},
      {hook:"키우고 가꾸고 연결하는 천직", nature:"밭은 모든 생명을 받아들여 쓸모 있게 길러내요.", good:"교육, 코칭, HR, 기획, 뷰티, 콘텐츠 큐레이션에서 천재적 성과를 냅니다.", luck:"내 몫의 보상과 시간을 먼저 챙기고 남을 돕는 게 필수예요.", meme:"내가 손대면 떡상, 내가 키우면 다 잘됨 🛠️"},
      {hook:"생활 밀착형 다정함의 끝판왕", nature:"따뜻한 흙 위에서는 누구나 마음을 놓고 쉬어요.", good:"상대의 컨디션과 작은 습관까지 기억해 챙겨주는 현실 다정함!", luck:"가끔은 '나도 이거 해줘~' 하고 기대면 사랑이 배가 됩니다.", meme:"상대 밥 먹었는지 약 챙겼는지 다 확인하는 만렙 집사 💕"},
      {hook:"오래가는 찐 실무 귀인복", nature:"좋은 밭에는 부지런한 농부와 단비가 끊이지 않아요.", good:"허세 없는 진정성 덕분에 실속파 지인들이 늘 곁을 지킵니다.", luck:"고마울 때 '덕분에 살았어요!' 크게 표현하면 귀인이 2배 늡니다.", meme:"전화 한 통이면 다 해결되는 숨은 마당발 📞"},
      {hook:"디테일과 현실 감각이 사기캐", nature:"땅은 거짓말을 하지 않고 정확히 결과를 내요.", good:"이게 현실적으로 돈이 되는지 1초 만에 꿰뚫어 보는 눈이 있어요.", luck:"일단 1만 원어치만 테스트해보자는 가벼운 실험 마인드를 쓰세요.", meme:"남들 꿈꿀 때 이미 단가·마진율·리스크 체크 완료 📊"},
      {hook:"겉은 온순, 속은 단단한 뚝심", nature:"비 온 뒤에 땅이 더 단단하게 굳어요.", good:"묵묵히 자기 할 일을 해내며 결국 상황을 내 편으로 만듭니다.", luck:"방 정리, 요리, 식물 가꾸기 같은 손 활동을 하면 운이 풀려요.", meme:"멘탈 흔들릴 때 이불 빨래하면 기분 90% 회복 🧹"},
      {hook:"내 구역을 넓혀가는 안정적 확장", nature:"좋은 밭은 옆 땅까지 사들여 더 큰 농장이 돼요.", good:"확실한 기반 위에 한 걸음씩 영역을 넓혀가는 이동운입니다.", luck:"1년에 한 번은 안 해본 취미나 모임에 발을 담가보세요.", meme:"한 번 옮길 때마다 무조건 더 좋은 자리로 감 🏡"},
      {hook:"알고 보면 다재다능 만능캐", nature:"어떤 씨앗을 심어도 싹을 틔우는 멀티 밭이에요.", good:"잡학다식하고 손재주가 뛰어나 덕후판에서 인기 만점!", luck:"내 대표 키워드 딱 1개만 간판으로 내걸면 사람이 줄을 섭니다.", meme:"재주 많아서 별명도 많음. 이 동네 해결사는 나야 나 ✨"}
    ],
    final:{ money:"꾸준히 현금이 도는 구독·교육·커머스·실용 콘텐츠·상담에서 엄청난 재물이 쌓여요.", success:"사람들이 필요로 하는 걸 딱 맞춰 떠먹여 주는 큐레이션과 실무 역량으로 팬덤이 저절로 붙습니다.", fit:"① 제일 잘하는 실용 팁 매일 짧게 공유 ② 작은 테스트 바로 실행 ③ 햇볕 쬐며 가벼운 산책" }
  },
  { key:"경", hanja:"庚", emoji:"⚔️", title:"단단한 원석과 명검", nickname:"거침없는 팩트폭격 해결사", desc:"불에 달궈져 명검이 되는 거친 원석이에요. 의리와 결단력이 강하고 애매한 걸 딱 부러지게 정리하는 카리스마가 넘칩니다.",
    cards:[
      {hook:"결단력으로 쟁취하는 큰 재물", nature:"날카로운 도끼처럼 과감할 때 돈이 붙어요.", good:"남들이 놓친 기회를 단칼에 낚아채는 승부사 기질이 있습니다.", luck:"계약서와 숫자는 냉정하게 지키면 재물이 쇠처럼 단단해져요.", meme:"고민할 시간에 이미 결제하고 성과 뽑아내는 승부사 ⚔️"},
      {hook:"개혁·전문직·팩트폭격 천직", nature:"명검은 엉킨 실타래를 한 번에 끊어내요.", good:"IT, 금융, 법조, 의료, 냉철한 컨설팅처럼 명확한 실력 판에서 1인자!", luck:"실력으로 증명하고 말은 아끼는 전략이 승진과 독립을 부릅니다.", meme:"돌려 말하기 불가, 팩트만 꽂아서 일처리 빛보다 빠름 ⚡"},
      {hook:"겉바속촉 츤데레 끝판왕", nature:"차가운 쇠도 불을 만나면 뜨겁게 녹아요.", good:"내 사람이라 정하면 목숨 걸고 지켜주는 의리파입니다.", luck:"'고생했어' 같은 쿠션어 한 마디만 붙이면 평생 못 떠납니다.", meme:"말은 툴툴대는데 손은 이미 상대 짐 다 들어주고 있음 ☂️"},
      {hook:"실력으로 맺어지는 전우복", nature:"명검은 훌륭한 장군을 만났을 때 천하를 평정해요.", good:"위기 때 등을 맡길 수 있는 진짜 능력자 동지들이 모여듭니다.", luck:"내 부족함을 채워줄 따뜻한 사람을 곁에 두면 완성돼요.", meme:"친목질엔 약한데 능력자들 사이에선 무조건 1순위 호출 🤝"},
      {hook:"핵심을 베어버리는 판단력", nature:"꼬인 문제를 단칼에 정리하는 쾌감이 있어요.", good:"본질만 남기고 불필요한 걸 쳐내는 결단력이 사기캐입니다.", luck:"'그럴 수도 있지'라는 여유를 10%만 섞으면 천하무적!", meme:"공감 반 + 현실 팩폭 반으로 정신 번쩍 들게 해줌 💥"},
      {hook:"달궈질수록 강해지는 멘탈", nature:"쇠는 불의 시련을 겪어야 명검으로 태어나요.", good:"압박감이 클수록 오기가 생겨 실력이 폭발하는 역경 돌파형!", luck:"땀 뻘뻘 흘리는 격한 운동으로 에너지를 발산하세요.", meme:"남들 포기할 때 '아 열받네? 내가 끝낸다' 하고 각성함 🔥"},
      {hook:"개척하고 뚫고 나가는 이동운", nature:"원석이 광산을 나와 세상에 나와야 보석이 돼요.", good:"더 치열하고 큰 시장으로 나갈수록 몸값이 수직 상승합니다.", luck:"이동 전 1주일 냉각기만 가지면 가는 곳마다 에이스예요.", meme:"편한 자리 주면 심심함. 퀘스트 난이도 높을수록 전투력 상승 🛡️"},
      {hook:"사이다 팩폭러 카리스마 밈", nature:"속 시원하게 긁어주는 칼 같은 매력이 있어요.", good:"딱 부러지는 팩트와 해결책에 팬들이 열광합니다.", luck:"귀여운 허당미 한 스푼만 노출하면 팬덤이 10배 커져요.", meme:"말 한 마디로 순살 만드는 사이다 장인, 근데 귀여운 거엔 약함 🐱"}
    ],
    final:{ money:"확실한 전문 기술, 문제 해결, 투자·금융, 팩트 기반 컨설팅처럼 실력이 숫자로 찍히는 분야에서 큰돈을 벌어요.", success:"압도적 실력과 분명한 색깔을 밀고 나가며 따뜻한 열정을 가진 파트너와 만나면 시너지가 폭발합니다.", fit:"① 주 3회 땀 흘리는 운동 ② 말 끝에 부드러운 쿠션어 붙이기 ③ 날카로운 인사이트 1개씩 기록" }
  },
  { key:"신", hanja:"辛", emoji:"💎", title:"세공된 보석과 바늘", nickname:"디테일 천재, 치명적 매력", desc:"이미 완성되어 반짝이는 보석이자 예리한 바늘이에요. 남다른 미적 감각과 예리한 직관, 자존심 강한 우아함을 지녔습니다.",
    cards:[
      {hook:"브랜드 가치로 버는 고급 재물", nature:"보석은 작아도 엄청난 값을 받아요.", good:"남다른 안목과 퀄리티로 비싼 값을 받는 재물운입니다.", luck:"시간이 지나도 가치가 남는 자산에만 쓰기로 기준을 세우세요.", meme:"싸고 대충 만든 건 못 참음. 찐 명품만 골라내는 선구안 💎"},
      {hook:"하이엔드·예리한 감각의 천직", nature:"보석은 조명 아래서 빛나고 바늘은 정밀한 작품을 만들어요.", good:"디자인, 뷰티, 정밀 기술, 비평, 타로/명리 상담에서 대체 불가 프로!", luck:"남들 눈엔 이미 120점이라는 걸 믿고 속도를 조금만 내세요.", meme:"오타·색감·디테일 1초 만에 잡아내는 인간 현미경 🔬"},
      {hook:"도도한데 빠지면 못 나오는 매력", nature:"반짝이는 보석은 가만히 있어도 사람들이 탐내요.", good: "신비로운 아우라가 있어 상대의 호기심을 강하게 자극합니다.", luck:"먼저 가볍게 안부 한 번만 던져도 주도권을 쥔 연애가 돼요.", meme:"차가워 보이는데 친해지면 은근 애교 많은 냥이 🐱"},
      {hook:"안목 있는 수준 높은 귀인복", nature:"보석의 가치를 알아보는 감정사가 꼭 나타나요.", good:"결이 맞고 수준 높은 귀인들과 깊게 연결되는 후원자 운!", luck:"처음엔 가볍게 인사하고 웃어주는 여유만 보여도 귀인이 붙어요.", meme:"아무나 못 들어오지만 들어온 사람은 전부 퀄리티 보장 ✨"},
      {hook:"소름 돋는 예리한 직관", nature:"물속의 보석처럼 맑고 투명하게 본질을 꿰뚫어요.", good:"거짓말과 숨은 의도를 귀신같이 눈치채는 능력이 사기캐입니다.", luck:"충분한 수분 섭취와 맑은 음악으로 마음을 정화해 주세요.", meme:"거짓말 1초 만에 간파. 속으로 다 알면서 '아~ 그러시구나~' 함 🧊"},
      {hook:"자존감으로 버티는 우아한 멘탈", nature:"보석은 진흙 속에서도 빛을 잃지 않아요.", good:"아무리 힘들어도 끝까지 품위와 기준을 지키는 멘탈이 멋져요.", luck:"나만을 위한 작은 사치(찻잔, 향수, 전시)로 기분을 환기하세요.", meme:"멘탈 터져도 립스틱 바르고 우아하게 현생 살아감 💅"},
      {hook:"나를 알아주는 더 빛나는 무대로", nature:"보석은 백화점 쇼윈도에 있어야 제값을 받아요.", good:"더 세련되고 큰 시장으로 옮길 때마다 몸값이 몇 배로 뜁니다.", luck:"다음 쇼윈도를 미리 예약해 두고 우아하게 환승하세요.", meme:"나를 못 알아보는 곳엔 미련 1도 없이 깔끔 환승 ✈️"},
      {hook:"차도녀·차도남의 치명적 갭모에", nature:"예리한 바늘 끝에 보석이 매달린 매력이에요.", good:"냉정해 보이지만 소소한 귀여움에 약한 반전이 덕후를 심쿵하게 합니다.", luck:"소소한 취향과 귀여운 틈을 살짝 공유하면 팬덤이 붙어요.", meme:"얼음 같은데 최애 얘기 나오면 0.1초 만에 무장해제 💘"}
    ],
    final:{ money:"당신의 안목, 감각, 예리한 분석력, 브랜드 가치를 파는 일에 세련된 포장을 입히면 단가가 3배 뜁니다.", success:"끊임없이 감각을 갈고닦되 사람들과 가볍게 소통하는 창구만 열어두면 대체 불가 아이콘이 됩니다.", fit:"① 내 공간 깔끔하고 예쁘게 정돈 ② 물 자주 마시고 반신욕 ③ '내 안목' 믿고 퀄리티로 승부" }
  },
  { key:"임", hanja:"壬", emoji:"🌊", title:"끝없는 바다와 큰 강", nickname:"스케일이 다른 지혜의 해적왕", desc:"모든 강물을 받아들이는 거대한 바다예요. 두뇌 회전이 빠르고 스케일이 크며, 어떤 변화에도 유연하게 흐름을 타는 천재적인 지혜를 가졌습니다.",
    cards:[
      {hook:"물이 불어나듯 거침없는 재물", nature:"큰 바다는 흐르게 두면 온 세상 보물이 모여요.", good:"유통, 온라인, 투자, 플랫폼처럼 큰 흐름을 읽고 돈을 끌어오는 능력이 탁월해요.", luck:"수입의 20%는 댐(안전 자산)에 가두는 규칙만 걸어두면 마르지 않는 부자가 됩니다.", meme:"판 한 번 읽으면 크게 벌어서 크게 쓰는 바다 스케일 🌊"},
      {hook:"유통·전략·상담·자유로운 천직", nature:"바다는 경계가 없어 어디로든 배를 띄울 수 있어요.", good:"마케팅, IT, 미디어, 명리·타로·심리 상담, 컨설팅처럼 정보와 사람을 잇는 일의 천재!", luck:"새로운 아이디어와 변수가 많은 판에 몸을 던지면 날아다닙니다.", meme:"딱딱한 규칙엔 약한데 자유롭게 풀어놓으면 10명 몫 해내는 천재 🐬"},
      {hook:"속을 알 수 없어 더 끌리는 밀당 고수", nature:"겉은 잔잔해도 속에는 거대한 해류가 흐르고 있어요.", good:"대화가 잘 통하면서도 쉽게 속을 다 안 보여주는 신비로움이 상대를 애타게 합니다.", luck:"어디 가는지, 뭐 하는지 가벼운 톡 한 줄만 챙겨주면 상대가 안심하고 푹 빠져요.", meme:"나랑 있으면 시간 순삭인데 내 속마음은 심해 1000m 🧜"},
      {hook:"국경·세대를 넘는 폭넓은 인복", nature:"바다에는 온갖 물고기가 모여 생태계를 이뤄요.", good:"다양한 분야와 세대, 해외 인맥까지 자연스럽게 연결되는 정보력이 무기입니다.", luck:"진짜 중요한 내 편 3명과 정기적으로 깊은 대화를 나누면 황금알을 낳아요.", meme:"어느 판을 가도 한 다리 건너면 다 아는 글로벌 마당발 🌍"},
      {hook:"정보 습득 & 판단 0.1초 컷", nature:"물은 가장 낮은 곳을 찾아 순식간에 빈틈을 채워요.", good:"트렌드와 지식을 스펀지처럼 빨아들이는 두뇌와 직관이 사기캐입니다.", luck:"완벽한 전략보다 일단 발부터 담그기를 하면 추진력까지 완성돼요.", meme:"남들 설명서 읽을 때 본능으로 원리 파악하고 응용 끝 🧠"},
      {hook:"유연함 그 자체, 안 부러지는 멘탈", nature:"칼로 물을 벨 수 없듯 어떤 공격도 흘려보내요.", good:"어차피 흘러갈 일이라며 쿨하게 넘기는 대범함 덕분에 타격이 오래가지 않습니다.", luck:"낮에 따뜻한 햇볕(화 기운)을 쬐며 몸을 움직이면 기운이 맑아져요.", meme:"누가 뭐라 하든 유유히 흘러가는 쿨가이/쿨걸 😎"},
      {hook:"움직일수록 맑아지고 커지는 이동운", nature:"강물이 바다로 흘러가야 썩지 않고 거대해져요.", good:"여행, 출장, 이직, 온라인 확장처럼 움직임이 많을수록 운이 폭발합니다.", luck:"이번 이동에서 얻을 목표 딱 1개만 깃발로 꽂고 움직이세요.", meme:"집에만 있으면 방전, 떠나면 풀충전되는 역마의 축복 ✈️"},
      {hook:"유행의 선두주자, 뇌섹 밈 제조기", nature:"시대의 흐름을 가장 먼저 타는 트렌드 세터예요.", good:"말빨과 위트가 뛰어나 사람들이 자연스럽게 모여듭니다.", luck:"초등학생도 이해할 쉬운 비유 하나만 섞어주면 팬덤이 폭발해요.", meme:"내가 먼저 재밌어서 하다 보면 그게 유행됨 🏄"}
    ],
    final:{ money:"사람·정보·돈이 빠르게 오가는 넓은 시장(온라인·플랫폼·콘텐츠·상담·투자)에서 엄청난 재물이 터져요.", success:"흐름을 읽는 천재이니 생각만 하지 말고 따뜻한 열정(화 기운)으로 '일단 실행 버튼'을 누르면 시대를 타는 성공을 거둡니다.", fit:"① 수입 일정 비율 자동 '재물 댐' 묶기 ② 낮 시간 햇볕 쬐며 20분 걷기 ③ 인사이트 바로 세상 밖으로 발행하기" }
  },
  { key:"계", hanja:"癸", emoji:"🌧️", title:"생명을 적시는 단비·샘물", nickname:"마음에 스며드는 촉촉한 천재", desc:"메마른 땅에 내리는 단비이자 깊은 옹달샘이에요. 조용하지만 누구보다 예리한 감수성과 직관, 스며드는 설득력을 지녔습니다.",
    cards:[
      {hook:"마르지 않고 솟아나는 샘물 재물", nature:"옹달샘은 퍼내면 퍼낼수록 맑은 물이 계속 차올라요.", good:"지혜와 아이디어, 섬세한 기획력으로 꾸준히 돈을 버는 알짜 재물운!", luck:"내 지식을 전자책·강의·콘텐츠로 자산화하면 강물로 커집니다.", meme:"티 안 나는데 마르지 않는 쌈짓돈 계속 솟아나는 마법 💧"},
      {hook:"상담·심리·창작·기획의 신", nature:"가랑비에 옷 젖듯 사람 마음속에 스며들어요.", good:"명리·타로, 심리 상담, 작가, 기획자, 연구원에서 신들린 실력을 발휘합니다.", luck:"일과 내 감정 사이에 투명한 유리벽 세우기만 연습하면 롱런해요.", meme:"사람 마음 10초 만에 읽고 딱 필요한 말만 건네는 힐링 포션 🧪"},
      {hook:"가랑비처럼 스며드는 연애", nature:"단비가 땅을 적시듯 어느새 상대 일상에 스며들어요.", good:"다정한 눈빛과 세심한 배려로 이 사람 없으면 안 되겠다 싶게 만듭니다.", luck:"헷갈릴 땐 혼자 상상하지 말고 귀엽게 바로 물어보세요.", meme:"조용한 줄 알았는데 정신 차려보니 내 머릿속 24시간 점령당함 ☔"},
      {hook:"목마름을 채워주는 귀인복", nature:"사막의 오아시스처럼 꼭 필요한 인연이 붙어요.", good:"남을 잘 돕다 보니 몇 배의 은혜로 돌아오는 선순환 인복이 있습니다.", luck:"아닌 건 조용히 거절하는 단호함만 한 방울 섞어주세요.", meme:"예전에 건넨 위로 하나 기억하고 평생 은인 삼는 사람 꼭 있음 🌿"},
      {hook:"소름 돋는 영감과 촉", nature:"직관과 영감이 하늘에서 비처럼 내려와요.", good:"논리로 설명하기 힘든 '왠지 모를 촉'이 기가 막히게 잘 맞습니다.", luck:"좋은 촉은 메모하고 나쁜 상상은 샤워할 때 물로 씻어 버리세요.", meme:"꿈자리나 첫인상 촉 99% 적중 🔮"},
      {hook:"겉은 여려도 바위 뚫는 끈기", nature:"낙숫물이 바위를 뚫듯 무서운 지속력을 가졌어요.", good:"한 번 마음먹으면 아무도 모르게 끝까지 파고들어 목표를 뚫어냅니다.", luck:"따뜻한 차, 족욕, 햇볕 아래 산책이 최고의 개운법이에요.", meme:"조용히 웃으면서 할 거 다 하고 바위 뚫어버림 💦"},
      {hook:"스며들며 넓히는 조용한 확장", nature:"안개와 비는 소리 없이 온 산을 내 편으로 만들어요.", good:"물 흐르듯 더 좋은 자리로 스며드는 이동운이라 온라인 활동에 찰떡!", luck:"2지선다로 좁혀 가볍게 선택하면 운이 술술 풀립니다.", meme:"티 안 내고 준비하다 어느 날 새 판에서 1등 먹고 있음 🌫️"},
      {hook:"감성 밈 & 몽환적 아우라", nature:"비 오는 날의 감성처럼 마음을 건드리는 결이 있어요.", good:"SNS에 툭 올린 글이 덕후들 사이에서 폭발적 공감을 얻습니다.", luck:"내 감성과 직관을 부끄러워하지 말고 그대로 표현하세요.", meme:"새벽 감성 한 스푼 + 뼈 때리는 통찰 섞으면 기립박수 👏"}
    ],
    final:{ money:"사람의 마음을 읽고 지혜와 감성으로 해결책을 주는 상담·콘텐츠·기획·창작에서 돈이 샘물처럼 솟아나요.", success:"사람들이 목말라하는 지점을 귀신같이 찾아내 적셔주면 조용히 시작해도 알아서 소문이 납니다.", fit:"① 직관과 아이디어 바로 메모·발행 ② 몸 따뜻하게 유지하기 ③ 믿을 만한 사람과 수다로 기운 순환" }
  }
] as const

export const CARD_META: CardMeta[] = [
  { id: 0, num: "1", icon: "✨", title: "성격 · 기질", hook: "내 강점과 보완·보충 포인트" },
  { id: 1, num: "2", icon: "💰", title: "내 돈 · 재물", hook: "돈이 들어오고 쌓이는 길목" },
  { id: 2, num: "3", icon: "💼", title: "직장 · 사업 · 이직", hook: "버틸 때인지, 판을 옮길 때인지" },
  { id: 3, num: "4", icon: "💘", title: "배우자 · 연애 · 인연", hook: "내 옆에 오래 남을 진짜 인연" },
  { id: 4, num: "5", icon: "🏡", title: "가정 · 자녀 · 귀인", hook: "내 사람들과의 인연과 귀인복" },
  { id: 5, num: "6", icon: "🔋", title: "건강 · 멘탈 · 보충", hook: "몸과 마음, 채워줄 핵심 기운" },
  { id: 6, num: "7", icon: "🚀", title: "올해 · 이달 전환점", hook: "언제 풀리고 무엇을 조심할지" },
  { id: 7, num: "8", icon: "🔥", title: "숨은 무기 · 매력", hook: "사람들이 나에게 끌리는 이유" },
]

export const GRID_ORDER: (number | "FINAL")[] = [0, 1, 2, 3, "FINAL", 4, 5, 6, 7]

export function buildPersonalityParts(saju: SajuPillars, a: SajuAnalysis) {
  const ds = saju.day.stem
  const stemStrengths = [
    "주관이 뚜렷하고 솔직담백해서 주변에 믿음을 주는 타고난 리더형 기질이에요. 한 번 마음먹은 일은 끝까지 밀어붙이는 추진력과 정의감이 정말 멋집니다.",
    "부드러운 친화력과 센스가 뛰어나 어디서든 분위기를 화사하게 만들어요. 겉은 온화하지만 속에는 어떤 위기에서도 꺾이지 않는 영리한 생존력이 자리하고 있습니다.",
    "밝고 따뜻한 에너지로 주변 사람까지 환하게 비추는 매력쟁이예요. 뒤끝 없이 시원시원하고, 매사에 열정을 쏟아붓는 긍정적인 기운이 큰 강점입니다.",
    "겉은 다정하고 섬세하지만 속엔 무서운 집중력과 장인정신을 품고 있어요. 남들이 놓치는 디테일과 사람의 진심을 귀신같이 읽어내는 통찰력이 탁월합니다.",
    "산처럼 묵직하고 믿음직한 포용력을 지녀 주변 사람들이 자연스럽게 의지해요. 약속을 소중히 여기고 큰 그림을 보는 스케일이 남다릅니다.",
    "실속 있고 다정다감하며, 내 사람을 세심하게 챙기는 따뜻한 성품이에요. 어떤 아이디어든 현실적인 결과물로 키워내는 황금손 기질을 타고났어요.",
    "의리가 깊고 옳고 그름이 분명해 맺고 끊음이 시원시원합니다. 위기 상황에서 오히려 눈빛이 빛나며 문제를 단칼에 해결하는 카리스마가 멋져요.",
    "깔끔하고 세련된 안목, 예리한 직관과 높은 자존감을 지녔어요. 디테일에 강하고 자기 분야에서는 프로페셔널한 완성도를 보여주는 매력적인 기질입니다.",
    "바다처럼 두뇌 회전이 빠르고 스케일이 크며, 어떤 변화도 유연하게 타는 지혜가 빛나요. 포용력이 넓고 정보와 사람을 잇는 감각이 천재적입니다.",
    "촉촉한 단비처럼 사람 마음에 스며드는 공감력과 직관이 뛰어나요. 조용해 보이지만 한 번 목표를 정하면 끝내 이뤄내는 끈기가 대단합니다.",
  ]
  const stemSofts = [
    "자기 기준이 뚜렷한 만큼, 가끔은 '상대의 속도도 존중해 주는 여유'를 살짝 보완해 주면 곁에 사람이 더 오래 머뭅니다.",
    "배려심이 깊어 속으로 혼자 감정을 삭이는 경향이 있으니, 필요한 순간엔 내 마음을 부드럽게 표현하는 습관을 보충해 주면 완벽해요.",
    "열정이 빠르게 타오르는 만큼, 중요한 결정을 내리기 전 '10초 숨 고르기'로 템포를 보완하면 실수가 0에 가까워집니다.",
    "완성도를 높이려 스스로를 몰아세우는 편이라, '80점만 되어도 충분히 훌륭하다'는 자기 칭찬을 보충해 주면 훨씬 빛나요.",
    "신중함이 지나쳐 출발이 살짝 늦어질 수 있어요. 작은 시도부터 가볍게 던져보는 순발력을 보완하면 스케일이 두 배로 커집니다.",
    "주변을 챙기느라 정작 내 몫을 뒤로 미루기 쉬워요. '나를 먼저 채우는 시간'을 하루 30분만 보충해 주면 운이 확 트입니다.",
    "솔직하고 담백한 직설이 때론 날카롭게 들릴 수 있어, 말 끝에 따뜻한 쿠션어 한 스푼을 보완해 주면 팬덤이 폭발합니다.",
    "예리한 안목 덕분에 사소한 부분까지 눈에 들어와 피로할 수 있어요. '그럴 수도 있지' 하고 흘려보내는 여유를 보충해 주세요.",
    "생각의 깊이가 남달라 실행까지 고민이 길어질 때가 있어요. 완벽한 계산보다 '가벼운 첫 실행'을 보완하면 복이 줄지어 들어옵니다.",
    "타인의 감정을 스펀지처럼 흡수해 혼자 지치기 쉬워요. 내 마음과 남의 감정을 살짝 분리해 주는 경계선을 보충하면 단단해집니다.",
  ]
  const gyeokBonus: Record<string, string> = {
    비견: "자기 주체성이 강하고",
    겁재: "승부욕과 돌파력이 뛰어나고",
    식신: "다재다능하고 복이 따르며",
    상관: "언변과 표현력이 천재적이며",
    편재: "판 키우는 감각과 사업성이 좋고",
    정재: "성실하고 꼼꼼한 신뢰감이 돋보이며",
    편관: "책임감과 카리스마가 남다르고",
    정관: "반듯한 품격과 원칙이 살아있으며",
    편인: "남다른 직관과 영감·통찰이 깊고",
    정인: "배움과 수용력, 따뜻한 인덕이 깊고",
    건록격: "스스로 자립해 우뚝 서는 힘이 강하고",
    양인격: "어떤 역경도 뚫고 나가는 배짱이 두둑하고",
  }
  const salBonus = a.sals.some((x) => x.includes("천라지망") || x.includes("귀문"))
    ? " 특히 천라지망·귀문 계열의 예민한 촉 덕분에 남들보다 한 발 앞서 핵심을 꿰뚫는 특별한 감각을 가졌어요."
    : a.sals.some((x) => x.includes("도화") || x.includes("홍염"))
      ? " 특히 도화·홍염의 매력이 더해져 가만히 있어도 시선을 끄는 호감형 기운이 강해요."
      : ""

  return {
    good: `${gyeokBonus[a.gyeok] || "균형 잡힌 감각을 지녔고"} ${stemStrengths[ds]}${salBonus}`,
    soft: stemSofts[ds],
    fact: `원국의 중심인 일간과 [${a.gyeok} · ${a.strength}] 기운이 어우러져 겉과 속이 입체적인 매력을 띠고 있어요. ${a.tempDesc}`,
  }
}

export function buildDynamicCardFact(idx: number, saju: SajuPillars, a: SajuAnalysis, gender: Gender, baseDate?: string): string {
  const ctx = getBaseDateContext(baseDate)
  const salStr = a.sals.length ? a.sals.join(", ") : "균형 잡힌 오행 구조"
  const relStr = a.relations.length ? `원국 내 [${a.relations.join(", ")}] 작용이 함께 흐르고 있어요.` : ""
  const genderFocus =
    gender === "F"
      ? "특히 여성분의 경우 남편(배우자)·자녀·재물·직장·건강의 균형이 핵심인데,"
      : "특히 남성분의 경우 직장·명예·배우자(인연)·재물·건강의 흐름이 핵심인데,"

  switch (idx) {
    case 0:
      return buildPersonalityParts(saju, a).fact
    case 1:
      return `${genderFocus} 원국 [${a.gyeok} · ${a.strength}]에 재성이 ${a.tgCounts["재성"]}개, 식상이 ${a.tgCounts["식상"]}개 잡혀 있어요. 용신은 [${a.yongsin}], 희신은 [${a.heesin}]입니다. ${
        a.hasJaego
          ? "특히 재고귀인(재물 창고)을 품고 있어 중년 이후 개고(開庫)될 때 큰 부를 쥐는 그릇이에요."
          : a.hasWealth
            ? "재물 글자가 뚜렷해 스스로 돈을 굴리는 힘이 살아 있어요."
            : "전문성과 무기를 현금화할 때 돈이 한꺼번에 모이는 구조예요."
      } ${relStr}`
    case 2:
      return `자평명리 격국은 [${a.gyeok}]이며 십성 중 가장 빛나는 핵심 무기는 [${a.top10TG[0]}(${a.top10TG[1]}개) · ${a.topGroup[0]}]예요.${
        a.tenGodCombos.length ? ` 특히 [${a.tenGodCombos.join(" / ")}] 배합이 작동해` : ""
      } 올해 ${ctx.seunText} 세운과 현재 대운(${CHEONGAN_KOR[a.nowDaeun.stem]}${JIJI_KOR[a.nowDaeun.branch]})이 맞물려 ${
        gender === "M" ? "직장과 사회적 입지" : "직장과 내 커리어의 자립"
      }에서 큰 변곡점이 열리고 있어요.`
    case 3:
      return `${gender === "F" ? "배우자·남편운을 볼 때" : "인연·여자운을 볼 때"} 일지에 [${getTenGod(
        saju.day.stem,
        BRANCH_MAIN_STEM[saju.day.branch]
      )}] · ${get12Unseong(saju.day.stem, saju.day.branch)} 기운이 놓여 있어요. ${
        a.sals.some((s) => s.includes("도화") || s.includes("홍염"))
          ? "도화/홍염 기운이 살아 있어 가만히 있어도 시선을 끄는 매력이 강합니다."
          : "가벼운 인연보다 믿음직하고 깊이 있는 인연을 끄는 타입이에요."
      }`
    case 4:
      return `${
        a.sals.some((s) => s.includes("귀인"))
          ? "사주에 천을/문창 귀인이 살아 있어 막힐 때마다 하늘이 도우듯 사람이 붙어요!"
          : "원국의 인성·비겁 조화가 가정과 귀인복을 지켜줍니다."
      } 내 용신인 [${a.yongsin}] 기운을 가진 사람과 함께할 때 인복과 자녀·후배복까지 함께 열려요.`
    case 5:
      return `건강과 멘탈을 좌우하는 조후·보충 포인트: ${a.johuNote} 조금 약해지기 쉬운 기신 [${a.gisin}]이 강해지는 날엔 무리하지 말고 따뜻한 휴식으로 기운을 보충해 주시는 게 최선이에요.`
    case 6:
      return `올해(${ctx.seunText}) · 이달(${ctx.wolunText}) · 오늘(${ctx.ilunText})과 현재 대운(${CHEONGAN_KOR[a.nowDaeun.stem]}${JIJI_KOR[a.nowDaeun.branch]})이 만나는 지점이에요. ${a.daeunNarrative}`
    case 7:
    default:
      return `사주 8글자에서 포착된 나만의 숨은 무기: [${salStr}]${a.relations.length ? ` / [${a.relations.join(", ")}]` : ""}. 이 고유한 기운을 당당히 드러낼수록 사람들이 먼저 찾고 행운이 붙습니다.`
  }
}

export function buildCards(saju: SajuPillars, a: SajuAnalysis, gender: Gender, baseDate?: string): AnalyzedCard[] {
  const ds = saju.day.stem
  const s = STEMS[ds]
  const cardMap = [4, 0, 1, 2, 3, 5, 6, 7]
  const list: AnalyzedCard[] = []

  for (let idx = 0; idx < 8; idx++) {
    const meta = CARD_META[idx]
    const badge = `0${meta.num} · ${s.emoji} ${s.key}(${s.hanja}) · ${a.gyeok} · ${meta.title}`
    if (idx === 0) {
      const p = buildPersonalityParts(saju, a)
      list.push({
        idx,
        kind: "personality",
        num: meta.num,
        icon: meta.icon,
        title: meta.title,
        hook: meta.hook,
        heading: `${s.nickname} · 타고난 성격과 기질`,
        badge,
        fact: p.fact,
        good: p.good,
        soft: p.soft,
        meme: s.cards[4].meme,
      })
    } else {
      const data = s.cards[cardMap[idx]]
      list.push({
        idx,
        kind: "topic",
        num: meta.num,
        icon: meta.icon,
        title: meta.title,
        hook: meta.hook,
        heading: data.hook,
        badge,
        fact: buildDynamicCardFact(idx, saju, a, gender, baseDate),
        nature: data.nature,
        good: data.good,
        luck: data.luck,
        meme: data.meme,
      })
    }
  }

  const factHtml = `<b>[${a.gyeok} · ${a.strength}]</b> 구조(핵심 십성: <b>${a.top10TG[0]}</b>)에 용신 <b>${a.yongsin}</b>, 희신 <b>${a.heesin}</b>, 피해야 할 기신은 <b>${a.gisin}</b>입니다.<br><br>• <b>명식의 온도 & 물상:</b> ${a.tempDesc}<br>${
    a.tenGodCombos.length ? `• <b>십성(10신) 배합 비기:</b> ${a.tenGodCombos.join(" / ")}<br>` : ""
  }${a.gaegoDesc ? `• <b>4고지 개고(開庫) 현상:</b> ${a.gaegoDesc}<br>` : ""}• <b>대운 흐름:</b> 현재 <b>${a.nowDaeun.age}세 대운(${CHEONGAN_KOR[a.nowDaeun.stem]}${JIJI_KOR[a.nowDaeun.branch]})</b>을 지나고 있으며, ${a.daeunNarrative}`

  list.push({
    idx: 8,
    kind: "final",
    num: "9",
    icon: "💎",
    title: "성공·돈버는 팩트",
    hook: "내 사주 맞춤 최종 해답",
    heading: `${s.nickname}, 이렇게 하면 무조건 터집니다!`,
    badge: `★ FINAL 9 · ${s.emoji} ${s.key}일간(${a.gyeok}) 최종 해답`,
    factHtml,
    money: s.final.money,
    success: s.final.success,
    fit: s.final.fit,
  })

  return list
}

export function buildTopicInsight(q: string, saju: SajuPillars, a: SajuAnalysis, baseDate?: string): string {
  const ctx = getBaseDateContext(baseDate)
  const t = q.toLowerCase()
  if (/꿈|조상|영감|촉|기운|신기|직관|예지/.test(t)) {
    return `${
      a.hasYukhae ? "원국에 <b>육해살</b>이 살아 있어 조상꿈이나 예지몽, 스쳐 지나가는 직관의 촉이 소름 돋게 잘 맞는 편이에요! " : ""
    }${
      a.sals.some((x) => x.includes("천라지망") || x.includes("귀문"))
        ? "게다가 <b>천라지망·귀문·원진</b>의 레이더까지 열려 있어, 낯선 공간이나 사람 기운을 0.1초 만에 읽어내는 영감이 강합니다. "
        : ""
    }이런 기운은 무서워하기보다 내 용신(${a.yongsin}) 쪽 활동(상담·기획·창작)에 쓰고, 잠자리는 반안살 방위(${a.bananDayDir})로 두면 맑은 영감만 남아요.`
  }
  if (/담배|술|커피|습관|중독|야식/.test(t)) {
    return `명식의 온도·조후로 보면 ${a.tempDesc} <b>술·담배·카페인</b>은 순간적인 화(火)나 수(水)의 자극을 주지만, 과하면 기신(${a.gisin})을 건드려 운의 흐름을 흐릴 수 있어요. 특히 차가운 술이나 야식 대신 따뜻한 차나 ${a.lucky.food} 쪽으로 기운을 보충해 주면 훨씬 개운하고 운이 맑게 트입니다.`
  }
  if (/음식|밥|먹|다이어트|건강식/.test(t)) {
    return `내 용신(${a.yongsin})과 조후 온도에 딱 맞는 개운 음식은 <b>${a.lucky.food}</b>이에요. 반대로 기신(${a.gisin})을 키우는 음식은 피로감을 높일 수 있으니, 오늘부터 한 끼만이라도 내 몸을 살리는 음식으로 채워보세요!`
  }
  if (/색|컬러|옷|패션|스타일|코디|머리|화장/.test(t)) {
    return `내 사주의 부족한 온도와 용신(${a.yongsin})을 채워주는 최고의 행운 컬러는 <b>${a.lucky.color}</b>, 찰떡 스타일은 <b>${a.lucky.fashion}</b>이에요! 중요한 약속이나 계약 날 이 컬러를 포인트로 착용하면 귀인이 먼저 알아봅니다.`
  }
  if (/숫자|번호|로또|비밀번호|날짜/.test(t)) {
    return `용신(${a.yongsin})의 기운을 부르는 당신의 행운 숫자는 <b>${a.lucky.number}</b>입니다! 비밀번호, 계약 번호, 중요한 선택에서 이 숫자를 활용하면 기운이 한층 가볍게 붙어요.`
  }
  if (/방향|방위|이사|잠자리|책상|자리|위치/.test(t)) {
    return `12신살 방위로 볼 때 잠잘 때 머리 두는 방향은 반안살 방위인 <b>${a.bananDayDir}</b>(또는 년지 기준 <b>${a.bananYearDir}</b>)이 숙면과 재물을 지켜주고, 사업 확장이나 이동은 역마 방위 <b>${a.yeokmaDir}</b> 및 용신 방향(<b>${a.lucky.dir}</b>)이 가장 유리합니다.`
  }
  if (/남편|아내|배우자|연애|사랑|남친|여친|재회|궁합/.test(t)) {
    return `일지(${JIJI_KOR[saju.day.branch]})의 [${getTenGod(saju.day.stem, BRANCH_MAIN_STEM[saju.day.branch])} · ${get12Unseong(
      saju.day.stem,
      saju.day.branch
    )}] 기운과 ${
      a.relations.length ? `[${a.relations.slice(0, 2).join(", ")}] 작용이 ` : "원국의 조화가 "
    }인연의 흐름을 만들고 있어요. 상대의 눈치만 살피기보다 내 용신(${a.yongsin})의 따뜻함과 중심을 지킬 때 진짜 인연이 오래 머뭅니다.`
  }
  if (/자녀|아들|딸|임신|학업|시험/.test(t)) {
    return `원국의 식상·관성 흐름(${a.tgCounts["식상"]}·${a.tgCounts["관성"]})과 ${
      a.sals.some((x) => x.includes("문창") || x.includes("귀인")) ? "귀인성(문창·천을)이 " : "대운의 흐름이 "
    }자녀·학업복을 받쳐주고 있어요. 과한 걱정보다 따뜻한 격려(${a.yongsin} 기운)로 믿어줄 때 기대 이상의 결실이 돌아옵니다.`
  }
  if (/직장|이직|사업|퇴사|승진|일|돈|재물|투자|부동산/.test(t)) {
    return `현재 대운과 ${ctx.seunText}의 기운이 겹치는 전환점이에요. ${
      a.hasJaego ? "특히 재고귀인(재물 창고)을 품은 사주라 " : ""
    }${a.daeunNarrative} 급하게 움직이기보다 용신(${a.yongsin})이 살아나는 방향과 실속을 챙기면 돈과 자리가 함께 따라옵니다.`
  }
  return `질문하신 내용은 오늘 <b>${ctx.ilunFull}</b>과 현재 대운(${CHEONGAN_KOR[a.nowDaeun.stem]}${JIJI_KOR[a.nowDaeun.branch]})의 흐름에서 <b>"기신(${a.gisin})의 조급함을 내려놓고, 내 용신(${a.yongsin}) 쪽으로 움직일 때 가장 크게 풀리는 흐름"</b>이에요. ${a.lucky.habit}`
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export function generateConsultationReply(
  question: string,
  isDeep: boolean,
  saju: SajuPillars,
  a: SajuAnalysis,
  gender: Gender,
  baseDate?: string
): string {
  const ctx = getBaseDateContext(baseDate)
  const safeQ = escapeHtml(question)
  const dStr = `${CHEONGAN_KOR[a.nowDaeun.stem]}${JIJI_KOR[a.nowDaeun.branch]} 대운(${a.nowDaeun.age}세~)`
  const gWord =
    gender === "F"
      ? "그동안 혼자 마음속에 꾹 눌러두고 애쓰셨을"
      : "밖으로 내색 못 하고 혼자 짊어지느라 버거우셨을"
  const relText = a.relationDetails.length
    ? a.relationDetails.slice(0, 2).join(" / ")
    : "원국의 오행이 각자의 자리에서 조화를 이루고 있어요."
  const topicInsight = buildTopicInsight(question, saju, a, ctx.baseDate)

  if (!isDeep) {
    return `🔮 <b>[덕냥이 교수님 핵심 답변]</b><br><i>"${safeQ}"</i>에 대해 오늘(${ctx.dateDot} ${ctx.ilunText})과 <b>${dStr}</b> 기준으로 풀어드리면:<br><br>${topicInsight}`
  }

  return `📜 <b>[덕냥이 교수님 프리미엄 실전 답변지]</b><br><br>
<b>1. 마음 읽기 (심리·공감 리드)</b><br>
${gWord} 그 마음, 사주 원국(${a.gyeok} · ${a.strength})에 고스란히 드러나 있어요. ${
    a.sals.some((x) => x.includes("천라지망") || x.includes("귀문") || x.includes("육해"))
      ? "남들보다 직관과 영감의 레이더가 예민하게 열려 있으셔서, 혼자 깊이 느끼고 속앓이하신 순간이 많으셨을 거예요."
      : "겉으론 괜찮은 척 웃고 계셔도 속으론 누구보다 치열하게 고민하며 버텨오셨죠."
  } 그 누구에게도 쉽게 꺼내지 못했던 <i>"${safeQ}"</i>, 오늘 여기서 다 내려놓으셔도 괜찮아요.<br><br>
<b>2. 질문 맞춤 실전 통변 (명리·12신살·조후 정밀 해답)</b><br>
${topicInsight}<br><br>
• <b>온도·합충 변화:</b> ${a.tempDesc} (${relText})<br>
${a.tenGodCombos.length ? `• <b>십성(10신) 조합:</b> ${a.tenGodCombos.join(" · ")}<br>` : ""}${
    a.gaegoDesc ? `• <b>창고 개고(開庫) 현상:</b> ${a.gaegoDesc}<br>` : ""
  }• <b>대운 흐름:</b> ${a.daeunNarrative}<br><br>
<b>3. 타로 영감 & 맞춤 실전 개운 처방 (색·숫자·옷·음식·방향)</b><br>
타로의 흐름으로도 '오랜 기다림 끝에 빛이 스며드는 전환점'이 떴어요. 오늘부터 내 용신(${a.yongsin})을 살려주는 아래 개운 코드를 생활에 바로 써보세요:<br>
• <b>행운 컬러 & 옷 스타일:</b> ${a.lucky.color} / ${a.lucky.fashion}<br>
• <b>행운 숫자 & 개운 음식:</b> ${a.lucky.number} / ${a.lucky.food}<br>
• <b>방향 & 12신살 활용:</b> ${a.sinsalGuide}<br>
기신(${a.gisin})이 자극되는 환경과는 반 걸음만 거리 두고, 오늘 바로 이 개운 코드 중 1가지만 실천해도 내 편으로 판이 확 넘어옵니다. 덕냥이 교수님이 진심으로 응원합니다 🐾`
}
