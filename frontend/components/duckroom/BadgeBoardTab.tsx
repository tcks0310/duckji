'use client';

/* =====================================================================
   🎖️ 뱃지 수집 보드 — 에나멜 핀 케이스 (전용 탭)
   · 21개 뱃지를 입문·수문장 / 11지신 11+1 / 천상계 5단계 섹션으로 정갈하게 진열
   · 해금된 뱃지는 금빛 슬롯에 핀이 꽂혀 있고, 대표 장착·진열장 세움·스토리 보기가 바로 동작
   · 덕용(Lv.30)까지 미해금은 흑백 미리보기 + 해금 레벨, 덕바우(Lv.35)~덕킹(Lv.50)은 시크릿 `?` 슬롯
   ===================================================================== */

import { useMemo, useRef, useState } from 'react';
import type { LevelBadgeDef } from '../../data/duckjiBadgeCatalog';
import {
  BADGE_SECTIONS,
  BADGE_STAND_INFO,
  CHARACTER_MAP,
  LEVEL_BADGES,
  badgeDisplayName,
  badgeLockState,
  badgeSecretHint,
  badgesForLevel,
  isBadgeSecretLocked,
  nextBadge,
} from '../../data/duckjiBadgeCatalog';
import type { ViewerMode } from '../../data/duckroomData';
import { BadgePin } from './BadgePin';

interface BadgeBoardTabProps {
  viewer: ViewerMode;
  level: number;
  equippedId?: string;
  placedIds: string[];
  assetBasePath?: string;
  ownerName: string;
  onEquip: (badgeId: string) => void;
  onPlace: (badgeId: string) => void;
}

const RARITY_LABEL: Record<LevelBadgeDef['grade'], string> = {
  seed: '입문',
  gold: '골드',
  growth: '성장',
  cat: '고양이',
  master: '완성',
  curator: '큐레이터',
  collector: '컬렉터',
  midnight: '미드나이트',
  guardian: '가디언',
  creator: '크리에이터',
  myth: '신화',
};

function PinSlot({
  badge,
  level,
  equipped,
  placed,
  selected,
  assetBasePath,
  onSelect,
}: {
  badge: LevelBadgeDef;
  level: number;
  equipped: boolean;
  placed: boolean;
  selected: boolean;
  assetBasePath?: string;
  onSelect: () => void;
}) {
  const state = badgeLockState(badge, level);
  const secret = state === 'secret';
  const owned = state === 'owned';
  const label = secret ? '???' : badgeDisplayName(badge, level);
  return (
    <li>
      <button
        type="button"
        className={['bb-slot', state, selected ? 'sel' : '', equipped ? 'is-equipped' : '', placed ? 'is-placed' : ''].filter(Boolean).join(' ')}
        onClick={onSelect}
        aria-label={secret ? `시크릿 뱃지 · Lv.${badge.level} 해금` : `${badge.name} · ${owned ? '획득' : `Lv.${badge.level} 해금`}`}
        data-state={state}
      >
        <span className="bb-cushion" aria-hidden="true" />
        <span className="bb-pin">
          <BadgePin badge={badge} size={76} assetBasePath={assetBasePath} level={level} />
        </span>
        <b className="bb-name">{label}</b>
        <small className="bb-lv">
          {owned ? `Lv.${badge.level}` : secret ? `Lv.${badge.level} 잠김` : `Lv.${badge.level} 해금`}
        </small>
        {equipped ? <em className="bb-flag main">대표 ✓</em> : placed ? <em className="bb-flag">진열 중</em> : null}
      </button>
    </li>
  );
}

export function BadgeBoardTab({ viewer, level, equippedId, placedIds, assetBasePath, ownerName, onEquip, onPlace }: BadgeBoardTabProps) {
  const isOwner = viewer === 'owner';
  const owned = useMemo(() => badgesForLevel(level), [level]);
  const ownedIds = useMemo(() => new Set(owned.map((badge) => badge.id)), [owned]);
  const jisinAll = useMemo(() => LEVEL_BADGES.filter((badge) => badge.character !== 'jisin' && badge.level >= 12 && badge.level <= 22), []);
  const jisinDone = jisinAll.every((badge) => ownedIds.has(badge.id));
  const jisinCount = jisinAll.filter((badge) => ownedIds.has(badge.id)).length;
  const percent = Math.round((owned.length / LEVEL_BADGES.length) * 100);
  const upcoming = nextBadge(level);
  const equippedBadge = LEVEL_BADGES.find((badge) => badge.id === equippedId) ?? owned[owned.length - 1];
  const [selectedId, setSelectedId] = useState<string>(equippedBadge?.id ?? LEVEL_BADGES[0].id);
  const detailRef = useRef<HTMLElement | null>(null);
  const selectBadge = (badgeId: string): void => {
    setSelectedId(badgeId);
    /* 좁은 화면에서는 상세 케이스로 부드럽게 이동 */
    if (typeof window !== 'undefined' && window.innerWidth <= 980) {
      window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };
  const selected = LEVEL_BADGES.find((badge) => badge.id === selectedId) ?? LEVEL_BADGES[0];

  const selState = badgeLockState(selected, level);
  const selSecret = selState === 'secret';
  const selOwned = selState === 'owned';
  const selPlaced = placedIds.includes(selected.id);
  const selEquipped = equippedId === selected.id;
  const selCharacter = CHARACTER_MAP[selected.character];

  return (
    <section className="dk-card dk-badgeboard" aria-label="뱃지 수집 보드">
      <header className="bb-head">
        <div className="bb-title">
          <h2>🎖️ {isOwner ? '내' : `${ownerName}님의`} 뱃지 수집 보드</h2>
          <p>
            에나멜 핀 케이스 · 총 <b>{LEVEL_BADGES.length}</b>칸 · 입문·수문장 <b>4</b> · 11지신 <b>12</b> · 천상계 <b>5</b>
          </p>
        </div>
        <div className="bb-gauge" role="group" aria-label={`뱃지 수집률 ${percent}%`}>
          <span className="bb-gauge-num">
            <b>{owned.length}</b> / {LEVEL_BADGES.length}
          </span>
          <span className="bb-gauge-track">
            <i style={{ width: `${percent}%` }} />
          </span>
          <small>
            {percent}% 수집 · {jisinDone ? '11지신 완전체 달성! 🐭🐮🐯🐰🐍🐴🐑🐵🐔🐶🐷' : `11지신 ${jisinCount}/11`}
          </small>
        </div>
      </header>

      <p className="bb-nextline">
        {upcoming ? (
          <>
            다음 해금 목표 · <b>{isBadgeSecretLocked(upcoming, level) ? `시크릿 뱃지 (천상계 ${upcoming.coreStep}단계)` : upcoming.name}</b> — Lv.{upcoming.level}
          </>
        ) : (
          <>👑 모든 뱃지를 모았어요 — 덕킹까지 완전체</>
        )}
        {selEquipped ? <em className="bb-equipped-note">대표 핀 · {equippedBadge?.name}</em> : null}
      </p>

      <div className="bb-body">
        <div className="bb-sections">
          {BADGE_SECTIONS.map((section) => {
            const have = section.badges.filter((badge) => ownedIds.has(badge.id)).length;
            return (
              <section key={section.id} className={`bb-sec ${section.id}`}>
                <div className="bb-sec-head">
                  <div>
                    <b>{section.title}</b>
                    <small>{section.desc}</small>
                  </div>
                  <em>
                    {have} / {section.badges.length}
                  </em>
                </div>
                <ul className="bb-slots">
                  {section.badges.map((badge) => (
                    <PinSlot
                      key={badge.id}
                      badge={badge}
                      level={level}
                      equipped={equippedId === badge.id}
                      placed={placedIds.includes(badge.id)}
                      selected={selectedId === badge.id}
                      assetBasePath={assetBasePath}
                      onSelect={() => selectBadge(badge.id)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <aside ref={detailRef} className={`bb-detail ${selState}`} aria-live="polite">
          <div className="bb-detail-case">
            <BadgePin badge={selected} size={148} assetBasePath={assetBasePath} level={level} />
            <span className="bb-case-glare" aria-hidden="true" />
          </div>
          <div className="bb-detail-tx">
            <span className="bb-detail-lv">
              Lv.{selected.level} · {RARITY_LABEL[selected.grade]}
              {selected.coreStep ? ` · 천상계 ${selected.coreStep}단계` : selected.character === 'jisin' ? ' · 11지신 완성' : ''}
            </span>
            <b className="bb-detail-name">{selSecret ? '시크릿 캐릭터' : selected.name}</b>
            <small className="bb-detail-char">
              {selSecret ? `천상계 ${selected.coreStep ?? ''}단계 · 정체 비공개` : `${selCharacter?.name ?? ''} · ${selected.material}`}
            </small>
            <p className="bb-detail-story">
              {selSecret
                ? `아직 모습을 드러내지 않은 천상계 ${selected.coreStep ?? ''}단계 캐릭터입니다. ${badgeSecretHint(selected)}.`
                : selected.story}
            </p>
            <ul className="bb-detail-meta">
              <li>
                <span>스탠드</span>
                <b>{BADGE_STAND_INFO[selected.stand].name}</b>
              </li>
              <li>
                <span>상태</span>
                <b>{selOwned ? (selEquipped ? '대표 핀 장착 중' : selPlaced ? '진열장에 세움' : '획득') : selSecret ? '시크릿 잠김' : '미해금'}</b>
              </li>
              <li>
                <span>아바타 베이스</span>
                <b>{selected.avatarBase && selOwned ? '해금됨' : selected.avatarBase ? `Lv.${selected.level} 해금` : '—'}</b>
              </li>
            </ul>

            {isOwner ? (
              <div className="bb-detail-acts">
                <button type="button" className={`dk-btn main${selEquipped ? ' on' : ''}`} onClick={() => onEquip(selected.id)} disabled={!selOwned}>
                  {selEquipped ? '대표 핀 ✓' : '대표 핀 장착'}
                </button>
                <button type="button" className="dk-btn" onClick={() => onPlace(selected.id)} disabled={!selOwned}>
                  {selPlaced ? '진열장 ✓' : '진열장에 아크릴 스탠드 세우기'}
                </button>
                <button type="button" className="dk-btn ghost" onClick={() => setSelectedId(selected.id)} disabled={!selOwned && !selSecret}>
                  스토리 보기
                </button>
              </div>
            ) : (
              <div className="bb-detail-acts">
                <p className="bb-visitor-note">
                  {selOwned ? `${ownerName}님이 ${selEquipped ? '대표 핀으로 장착한' : '모은'} 뱃지예요.` : '아직 해금되지 않은 뱃지예요.'}
                </p>
                <button type="button" className="dk-btn ghost" onClick={() => setSelectedId(selected.id)} disabled={!selOwned && !selSecret}>
                  스토리 보기
                </button>
              </div>
            )}
            {!selOwned ? (
              <span className="bb-lockline">{selSecret ? `🔒 ${badgeSecretHint(selected)}` : `🔒 Lv.${selected.level} 달성 시 해금 — 미리 보기`}</span>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}
