'use client';

/* =====================================================================
   캐릭터 뱃지 도감 — 공식 캐릭터 일러스트 해금 계보 · 대표 뱃지 장착 · 진열장 세우기
   · 덕용(Lv.30)까지는 미해금이어도 일러스트·이름·스토리가 보임 (흑백 잠금 표시)
   · 덕바우(Lv.35)부터는 미해금 상태에서 시크릿 `?` — 레벨이 차면 정체가 공개됨
   ===================================================================== */

import type { LevelBadgeDef } from '../../data/duckjiBadgeCatalog';
import {
  BADGE_STAND_INFO,
  CHARACTER_MAP,
  CORE_LINEUP,
  LEVEL_BADGES,
  badgesForLevel,
  badgeLockState,
  badgeSecretHint,
  isBadgeSecretLocked,
  nextBadge,
} from '../../data/duckjiBadgeCatalog';
import { BadgePin } from './BadgePin';
import { Sheet } from './Sheet';

interface BadgeDrawerProps {
  level: number;
  equippedId?: string;
  placedIds: string[];
  assetBasePath?: string;
  onEquip: (badgeId: string) => void;
  onPlace: (badgeId: string) => void;
  onClose: () => void;
}

/** 작은 칩용 짧은 이름 — 시크릿이면 정체를 숨긴다 */
function shortName(badge: LevelBadgeDef, level: number): string {
  if (isBadgeSecretLocked(badge, level)) return badge.coreStep ? `시크릿 ${badge.coreStep}단계` : '시크릿';
  return CHARACTER_MAP[badge.character]?.name ?? badge.name;
}

function BadgeRow({
  badge,
  level,
  equipped,
  placed,
  assetBasePath,
  onEquip,
  onPlace,
}: {
  badge: LevelBadgeDef;
  level: number;
  equipped: boolean;
  placed: boolean;
  assetBasePath?: string;
  onEquip: (badgeId: string) => void;
  onPlace: (badgeId: string) => void;
}) {
  const state = badgeLockState(badge, level);
  const owned = state === 'owned';
  const secret = state === 'secret';
  const character = CHARACTER_MAP[badge.character];
  return (
    <li className={`dk-badge-row${owned ? '' : secret ? ' locked secret' : ' locked'}`} data-state={state}>
      <span className="pin">
        <BadgePin badge={badge} size={52} assetBasePath={assetBasePath} level={level} />
      </span>
      <div className="tx">
        <b>
          {secret ? '시크릿 캐릭터' : badge.name}
          {badge.coreStep ? <em className="core">천상계 {badge.coreStep}단계</em> : null}
          {badge.character === 'jisin' ? <em className="core">11지신 완성</em> : null}
          {secret ? <em className="secret-tag">시크릿</em> : null}
        </b>
        <small>
          Lv.{badge.level} ·{' '}
          {secret ? (
            <>시크릿 · 정체 비공개</>
          ) : (
            <>
              {character?.name} · {badge.material} · {BADGE_STAND_INFO[badge.stand].name}
            </>
          )}
        </small>
        <p>
          {secret
            ? `아직 모습을 드러내지 않은 천상계 ${badge.coreStep ?? ''}단계 캐릭터. Lv.${badge.level}을 달성하면 이름·일러스트·스토리가 모두 공개됩니다.`
            : badge.story}
        </p>
        {!owned ? (
          <span className="req">{secret ? `🔒 ${badgeSecretHint(badge)}` : `🔒 Lv.${badge.level} 달성 시 해금`}</span>
        ) : null}
      </div>
      <div className="acts">
        <button type="button" className={`dk-mini-btn${equipped ? ' main' : ''}`} onClick={() => onEquip(badge.id)} disabled={!owned}>
          {equipped ? '대표 뱃지 ✓' : '대표로 장착'}
        </button>
        <button type="button" className="dk-mini-btn" onClick={() => onPlace(badge.id)} disabled={!owned}>
          {placed ? '진열 중 ✓' : '진열장에 세우기'}
        </button>
      </div>
    </li>
  );
}

export function BadgeDrawer({ level, equippedId, placedIds, assetBasePath, onEquip, onPlace, onClose }: BadgeDrawerProps) {
  const owned = badgesForLevel(level);
  const upcoming = nextBadge(level);
  const secretCount = LEVEL_BADGES.filter((badge) => isBadgeSecretLocked(badge, level)).length;
  return (
    <Sheet title="🏅 덕지 캐릭터 뱃지 도감" onClose={onClose} size="lg">
      <p className="dk-lead">
        덕지 사이트 레벨이 오르면 공식 캐릭터가 <b>에나멜 핀 뱃지</b>로 열려요. 뱃지는 <b>프로필 대표 핀</b>, <b>진열장 아크릴 스탠드</b>,{' '}
        <b>아바타 베이스</b>로 쓰입니다. <b>덕용(Lv.30)까지는 미리 볼 수 있고, 덕바우(Lv.35)부터는 시크릿</b> — 레벨이 차면 정체가 공개됩니다.
      </p>

      <div className="dk-core-lineup">
        {CORE_LINEUP.map((badge) => {
          const have = level >= badge.level;
          const secret = isBadgeSecretLocked(badge, level);
          return (
            <span key={badge.id} className={have ? 'on' : undefined} data-secret={secret ? '1' : undefined}>
              <BadgePin badge={badge} size={34} assetBasePath={assetBasePath} level={level} />
              <b>{shortName(badge, level)}</b>
              <small>Lv.{badge.level}</small>
            </span>
          );
        })}
      </div>

      <div className="dk-lineage-head">
        <b>해금 계보</b>
        <small>Lv.1 짹지 → Lv.50 덕킹 · 공식 세계관 순서 · 21종</small>
      </div>
      <ol className="dk-badge-lineage">
        {LEVEL_BADGES.map((badge) => {
          const have = level >= badge.level;
          const secret = isBadgeSecretLocked(badge, level);
          return (
            <li key={badge.id} className={have ? 'on' : 'locked'} data-secret={secret ? '1' : undefined}>
              <BadgePin badge={badge} size={30} assetBasePath={assetBasePath} level={level} />
              <b>Lv.{badge.level}</b>
              <small>{have ? CHARACTER_MAP[badge.character]?.name : secret ? '???' : CHARACTER_MAP[badge.character]?.name}</small>
            </li>
          );
        })}
      </ol>

      <div className="dk-pills">
        <span>
          내 뱃지 <b>{owned.length}</b> / {LEVEL_BADGES.length}
        </span>
        <span>
          현재 Lv.<b>{level}</b>
        </span>
        {secretCount > 0 ? (
          <span>
            시크릿 <b>{secretCount}</b>종 잠김
          </span>
        ) : null}
        {upcoming ? (
          <span>
            다음 <b>{isBadgeSecretLocked(upcoming, level) ? '시크릿 뱃지' : upcoming.name}</b> (Lv.{upcoming.level})
          </span>
        ) : (
          <span>모든 뱃지 획득 👑</span>
        )}
      </div>

      <ul className="dk-badge-list">
        {LEVEL_BADGES.map((badge) => (
          <BadgeRow
            key={badge.id}
            badge={badge}
            level={level}
            equipped={equippedId === badge.id}
            placed={placedIds.includes(badge.id)}
            assetBasePath={assetBasePath}
            onEquip={onEquip}
            onPlace={onPlace}
          />
        ))}
      </ul>
    </Sheet>
  );
}
