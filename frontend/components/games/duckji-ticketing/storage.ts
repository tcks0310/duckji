/* ==========================================================================
   덕지 광클 티켓팅 — storage.ts
   localStorage 안전 래퍼 (SSR/사생활 보호 모드에서도 예외 없이 동작)
   persistProgress=false 면 아무것도 저장/읽지 않습니다.
   ========================================================================== */
import { STORAGE_KEYS } from './gameData';
import type { RankingEntry, TicketGrade } from './types';

/** 저장되는 한 판 기록 */
export interface StoredRun {
  id: number;
  at: string;
  concert: string;
  concertTitle: string;
  grade: TicketGrade;
  score: number;
  totalMs: number;
  seat: string;
  section: string;
  headline: string;
  reaction: number;
  queueMs: number;
  seatMs: number;
  capMs: number;
  diff: string;
}

const MAX_RUNS = 40;

function store(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const s = store();
  if (!s) return fallback;
  try {
    const raw = s.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  const s = store();
  if (!s) return;
  try {
    s.setItem(key, JSON.stringify(value));
  } catch {
    /* 용량 초과/차단 — 무시 */
  }
}

/** 저장된 판 기록 전부 (최신 40판 유지) */
export function loadRuns(enabled: boolean): StoredRun[] {
  const s = store();
  if (!enabled || !s) return [];
  const out: StoredRun[] = [];
  try {
    for (let i = 0; i < s.length; i += 1) {
      const key = s.key(i);
      if (!key || key.indexOf(STORAGE_KEYS.runPrefix) !== 0) continue;
      try {
        const rec = JSON.parse(s.getItem(key) ?? 'null') as StoredRun | null;
        if (rec && rec.grade) out.push(rec);
      } catch {
        /* 깨진 기록은 건너뜀 */
      }
    }
  } catch {
    return out;
  }
  out.sort((a, b) => b.score - a.score || a.totalMs - b.totalMs);
  return out;
}

export function saveRun(enabled: boolean, run: StoredRun): void {
  if (!enabled) return;
  writeJson(STORAGE_KEYS.runPrefix + run.id, run);
  pruneRuns();
}

export function loadBest(enabled: boolean): StoredRun | null {
  if (!enabled) return null;
  const best = readJson<StoredRun | null>(STORAGE_KEYS.best, null);
  return best && best.grade ? best : null;
}

export function saveBest(enabled: boolean, run: StoredRun): void {
  if (!enabled) return;
  writeJson(STORAGE_KEYS.best, run);
}

export function loadSound(enabled: boolean): boolean | null {
  if (!enabled) return null;
  const v = readJson<boolean | null>(STORAGE_KEYS.sound, null);
  return typeof v === 'boolean' ? v : null;
}

export function saveSound(enabled: boolean, on: boolean): void {
  if (!enabled) return;
  writeJson(STORAGE_KEYS.sound, on);
}

/** 오래된 기록 정리 (최근 40판) */
function pruneRuns(): void {
  const s = store();
  if (!s) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < s.length; i += 1) {
      const key = s.key(i);
      if (key && key.indexOf(STORAGE_KEYS.runPrefix) === 0) keys.push(key);
    }
    if (keys.length <= MAX_RUNS) return;
    keys
      .sort(
        (a, b) => Number(a.slice(STORAGE_KEYS.runPrefix.length)) - Number(b.slice(STORAGE_KEYS.runPrefix.length)),
      )
      .slice(0, keys.length - MAX_RUNS)
      .forEach((k) => s.removeItem(k));
  } catch {
    /* noop */
  }
}

/** 저장된 기록 → 랭킹 엔트리 */
export function runsToRanking(runs: StoredRun[], name = '내 기록'): RankingEntry[] {
  return runs.map((r) => ({
    id: `local-${r.id}`,
    name,
    isMe: true,
    grade: r.grade,
    score: r.score,
    totalMs: r.totalMs,
    seat: r.seat,
    concertTitle: r.concertTitle,
    at: r.at,
  }));
}
