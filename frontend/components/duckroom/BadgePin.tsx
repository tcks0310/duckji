'use client';

/* =====================================================================
   캐릭터 뱃지 — 공식 캐릭터 일러스트 에나멜 핀
   · 《DUCKJI & DUCKSOON 마스터 월드 바이블》 공식 캐릭터 원본을 잘라 만든
     금속 테두리 + 에나멜 면 뱃지 PNG를 그대로 보여 줍니다.
       public/images/duckroom/badges/badge_<badgeId>.png
   · 프로필 대표 뱃지, 뱃지 도감, 뱃지 수집 보드, 진열장 뱃지 스탠드에서 같은 그림을 씁니다.
   · 미해금 + 시크릿 뱃지(덕바우 Lv.35 이상)는 그림 대신 `?` 실루엣 핀으로 가립니다.
   ===================================================================== */

import type { LevelBadgeDef } from '../../data/duckjiBadgeCatalog';
import { badgeImageUrl, isBadgeSecretLocked, LEVEL_BADGES } from '../../data/duckjiBadgeCatalog';

interface BadgePinProps {
  badge?: LevelBadgeDef | null;
  size?: number;
  /** 등급 이름 노출 */
  showLabel?: boolean;
  className?: string;
  /** 공식 이미지 기본 경로 (기본 /images/duckroom) */
  assetBasePath?: string;
  /** 유저 레벨 — 주면 시크릿 미해금 뱃지를 `?`로 가린다 */
  level?: number;
}

/** 시크릿 뱃지 핀 — 어두운 남색 원판 + 금테 + ? (정체 숨김) */
function SecretPin({ size, hint }: { size: number; hint: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="시크릿 뱃지">
      <defs>
        <radialGradient id="dk-secret-face" cx="42%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#3B2B4A" />
          <stop offset="62%" stopColor="#241A31" />
          <stop offset="100%" stopColor="#150F1E" />
        </radialGradient>
        <linearGradient id="dk-secret-ring" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E4D5FA" />
          <stop offset="40%" stopColor="#9C7BC6" />
          <stop offset="100%" stopColor="#3A2350" />
        </linearGradient>
      </defs>
      <title>{hint}</title>
      <circle cx="50" cy="50" r="48" fill="url(#dk-secret-ring)" />
      <circle cx="50" cy="50" r="40.5" fill="#1A1226" opacity="0.55" />
      <circle cx="50" cy="50" r="39" fill="url(#dk-secret-face)" />
      <circle cx="50" cy="50" r="39" fill="none" stroke="#CDB6EC" strokeOpacity="0.55" strokeWidth="0.8" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#CDB6EC" strokeOpacity="0.22" strokeWidth="0.7" strokeDasharray="3 4" />
      <text
        x="50"
        y="53"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="42"
        fontWeight="700"
        fill="#F6D98A"
        fontFamily="'Noto Sans CJK KR', 'Noto Sans KR', system-ui, sans-serif"
        opacity="0.92"
      >
        ?
      </text>
      <ellipse cx="34" cy="24" rx="16" ry="9" fill="#FFFFFF" opacity="0.08" />
    </svg>
  );
}

/** 공식 캐릭터 일러스트 에나멜 핀 */
export function BadgePin({ badge, size = 34, showLabel = false, className, assetBasePath, level }: BadgePinProps) {
  if (!badge) return null;
  const secret = level !== undefined && isBadgeSecretLocked(badge, level);
  return (
    <span
      className={['dk-badge-pin', secret ? 'secret' : '', className ?? ''].filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      title={secret ? `시크릿 캐릭터 · Lv.${badge.level} 달성 시 정체가 공개됩니다` : `${badge.name} · ${badge.material}`}
    >
      {secret ? (
        <SecretPin size={size} hint={`시크릿 캐릭터 · Lv.${badge.level} 달성 시 공개`} />
      ) : (
        <img src={badgeImageUrl(assetBasePath, badge)} alt={badge.name} width={size} height={size} draggable={false} loading="lazy" />
      )}
      {showLabel ? <em>{secret ? '???' : badge.name}</em> : null}
    </span>
  );
}

/** 다음 뱃지까지 진행률(%) */
export function badgeProgress(level: number): { next?: LevelBadgeDef; percent: number } {
  const next = LEVEL_BADGES.find((badge) => badge.level > level);
  const previous = [...LEVEL_BADGES].reverse().find((badge) => badge.level <= level);
  if (!next) return { percent: 100 };
  const from = previous ? previous.level : 1;
  const span = Math.max(1, next.level - from);
  return { next, percent: Math.max(0, Math.min(100, Math.round(((level - from) / span) * 100))) };
}
