/* ==========================================================================
   덕지 광클 티켓팅 — scoring.ts
   점수·등급·덕포인트·금손 기운 계산 (원작 game.js 의 computeResult 이식)
   ========================================================================== */
import { LUCK_LINES, SECTION_LABEL, VERDICTS, ZONE_LETTER } from './gameData';
import type { Concert, FailReason, RunStats, SeatSectionKey, TicketGrade } from './types';

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const pad2 = (n: number): string => String(n).padStart(2, '0');
export const fmtNum = (n: number): string => Math.round(n).toLocaleString('en-US');

/** 반응속도 등급 */
export interface ReactionTier {
  label: string;
  note: string;
  rank: number;
}
export function reactionTier(ms: number): ReactionTier {
  if (ms <= 120) return { label: 'PERFECT', note: '이건 사람이 아닙니다. 전설의 광클.', rank: 4 };
  if (ms <= 300) return { label: '초스피드!', note: '상위 1% 손가락. 대기열도 짧습니다.', rank: 3 };
  if (ms <= 800) return { label: '합격선', note: '무난합니다. 이제 대기열에서 갈립니다.', rank: 2 };
  if (ms <= 1800) return { label: '아슬아슬', note: '좀 늦었습니다. 대기열이 길어졌어요.', rank: 1 };
  return { label: '너무 늦었어요', note: '남은 좌석이 얼마 없을지도 모릅니다.', rank: 0 };
}

export interface ComputedResult {
  grade: TicketGrade;
  score: number;
  headline: string;
  desc: string;
  failReason: FailReason | null;
}

const SECTION_PENALTY: Record<SeatSectionKey, number> = { VIP: 0, R: 10, S: 22, VIEW: 38 };

/** 한 판의 점수·등급 판정 (원작과 동일한 감점식) */
export function computeResult(stats: RunStats, concert: Concert, failReason: FailReason | null): ComputedResult {
  if (failReason) {
    const v = VERDICTS[`F-${failReason}`] ?? VERDICTS.F;
    return { grade: 'F', score: 0, headline: v.headline, desc: v.desc, failReason };
  }

  let score = 100;
  score -= stats.seatSection ? SECTION_PENALTY[stats.seatSection] : 0;
  score -= clamp((stats.reactionMs - 150) / 60, 0, 18);
  score -= clamp((stats.queueMs - 4500) / 400, 0, 14);
  score -= clamp((stats.seatMs - 2500) / 400, 0, 10);
  score -= stats.seatMiss * 5;
  score -= stats.refreshCount * 12;
  score -= stats.earlyClicks * 10;
  score -= clamp((stats.captchaMs - 5000) / 500, 0, 12);
  score -= stats.captchaErrors * 7;
  score += (concert.difficulty - 3) * 3;
  score = clamp(Math.round(score * 10) / 10, 0, 100);

  let grade: TicketGrade = score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 60 ? 'B' : 'C';
  if (grade === 'S' && stats.seatSection !== 'VIP') grade = 'A';

  let headline: string;
  let desc: string;
  if (stats.seatSection === 'VIP') {
    headline = grade === 'S' ? VERDICTS.S.headline : VERDICTS.A.headline;
    desc = grade === 'S' ? VERDICTS.S.desc : VERDICTS.A.desc;
  } else if (stats.seatSection === 'R') {
    headline = '피켓팅 승리자';
    desc = VERDICTS.B.desc;
  } else if (stats.seatSection === 'S') {
    headline = 'S석도 감사합니다';
    desc = 'VIP과 R석은 이미 남의 자리. 그래도 무대는 보입니다. 다음 판엔 더 빠르게.';
  } else {
    headline = VERDICTS['F-view'].headline;
    desc = VERDICTS['F-view'].desc;
  }
  if (grade === 'C' && stats.seatSection !== 'VIEW') {
    desc = '겨우 티켓은 잡았습니다. 손가락이 조금만 더 빨랐다면.';
  }
  return { grade, score, headline, desc, failReason: null };
}

/**
 * 덕포인트(DP) 보상 계산 — duckji.com 서버에서 반드시 재검증/상한 적용하세요.
 * base(등급) + 난이도 보너스 + 속도 보너스 + 무실수 보너스, 10 ~ 500 DP.
 */
export function computeDpReward(result: {
  grade: TicketGrade;
  difficulty: number;
  totalMs: number;
  seatMiss: number;
  earlyClicks: number;
  refreshCount: number;
  captchaErrors: number;
}): number {
  const base: Record<TicketGrade, number> = { S: 320, A: 220, B: 150, C: 90, F: 25 };
  if (result.grade === 'F') return base.F;
  const difficultyBonus = (result.difficulty - 3) * 40;
  const speedBonus = clamp(Math.round((30000 - result.totalMs) / 1000) * 4, 0, 60);
  const clean =
    result.seatMiss === 0 && result.earlyClicks === 0 && result.refreshCount === 0 && result.captchaErrors === 0
      ? 30
      : 0;
  return clamp(base[result.grade] + difficultyBonus + speedBonus + clean, 10, 500);
}

/** 좌석 라벨 → 게이트/열/번호 표기 ('A / 1 / 7') */
export function seatZoneText(section: SeatSectionKey | null, seatLabel: string | null): string {
  if (!section || !seatLabel) return '– / – / –';
  const row = /(\d+)열/.exec(seatLabel);
  const no = /(\d+)번/.exec(seatLabel);
  return `${ZONE_LETTER[section]} / ${row ? row[1] : '–'} / ${no ? no[1] : '–'}`;
}

/** 구역 한글 라벨 */
export function sectionLabel(section: SeatSectionKey | null): string {
  return section ? SECTION_LABEL[section] : '매진';
}

/** 오늘의 금손 기운 — initialFortuneLuck 이 없을 때 날짜 시드로 계산 */
export interface LuckInfo {
  stars: number;
  percentile: number;
  text: string;
  label: string;
  fromSite: boolean;
}

export function luckFor(date: Date, siteLuck?: number): LuckInfo {
  const label = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  if (typeof siteLuck === 'number' && Number.isFinite(siteLuck)) {
    const stars = clamp(Math.round(siteLuck), 1, 5);
    const percentile = Math.max(3, Math.round((1 - (stars - 3) / 2) * 24));
    return { stars, percentile, text: LUCK_LINES[stars], label, fromSite: true };
  }
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const r = ((seed * 9301 + 49297) % 233280) / 233280;
  const stars = clamp(3 + Math.round(r * 2), 1, 5);
  const percentile = Math.max(3, Math.round((1 - r) * 24));
  return { stars, percentile, text: LUCK_LINES[stars], label, fromSite: false };
}

/** 티켓 바코드용 반복 그라데이션 (매 렌더마다 바뀌지 않도록 한 번만 호출) */
export function makeBarcode(random: () => number = Math.random): string {
  const parts: string[] = [];
  for (let i = 0; i < 14; i += 1) {
    const w = 1 + Math.floor(random() * 3);
    parts.push(`#2a080c 0 ${w}px, transparent ${w}px ${w + 1 + Math.floor(random() * 3)}px`);
  }
  return `repeating-linear-gradient(90deg,${parts.join(',')})`;
}

/** 예매번호 (NO. DKJ-1234) */
export function makeTicketNo(now: number = Date.now()): string {
  return `NO. DKJ-${String(now).slice(-4)}`;
}
