'use client';

/* 덕캐 꾸미기 — 파츠 입어보기 · 파츠마다 색 입히기 · 스티커 자유 배치 → (안 가진 건) 덕포인트로 구매 → 저장 */

import type { PointerEvent as ReactPointerEvent } from 'react';
import { useMemo, useRef, useState } from 'react';
import type { AvatarLook, AvatarSlot, AvatarSticker, TintSlot } from '../../data/duckroomData';
import { formatWon } from '../../data/duckroomData';
import { AVATAR_SLOTS, AVATAR_STICKERS, DEFAULT_LOOK, MAX_STICKERS, TINT_PALETTE, TINT_SLOTS, lookItemIds, partsOfSlot } from '../../data/avatarCatalog';
import { AVATAR_BASES, AVATAR_BASE_MAP, BADGE_MAP, CHARACTER_MAP, avatarBasesForLevel } from '../../data/duckjiBadgeCatalog';
import { BUBBLE_STYLES, SHOP_ITEM_MAP, shopId } from '../../data/shopCatalog';
import { Dp } from './Dp';
import { MinimiAvatar, StickerIcon } from './MinimiAvatar';
import { SpeechBubble } from './SpeechBubble';

export const MOODS = ['😎 기분 최고', '🥰 설렘', '😆 신남', '😴 졸림', '🤩 득템', '😭 텅장', '🔥 덕질 중', '☕ 여유'];

type Mode = 'parts' | 'color' | 'sticker' | 'talk' | 'base';

interface MinimiPaneProps {
  look: AvatarLook;
  bubbleStyle: string;
  statusText: string;
  mood: string;
  /** 덕지 레벨 — 레벨 뱃지로 열리는 베이스·오라·칭호 */
  level?: number;
  /** 공식 캐릭터 이미지 기본 경로 */
  assetBasePath?: string;
  owns: (itemId: string) => boolean;
  /** 안 가진 파츠·스티커를 사고 저장 (결제 확인 창) */
  onCheckout: (draft: AvatarLook, itemIds: string[]) => void;
  onSave: (draft: AvatarLook) => void;
  onBubbleChange: (styleId: string) => void;
  onBuyBubble: (styleId: string) => void;
  onStatusChange: (text: string) => void;
  onMoodChange: (mood: string) => void;
  onOpenBadges?: () => void;
}

function sameLook(a: AvatarLook, b: AvatarLook): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function MinimiPane({ look, bubbleStyle, statusText, mood, level = 1, assetBasePath, owns, onCheckout, onSave, onBubbleChange, onBuyBubble, onStatusChange, onMoodChange, onOpenBadges }: MinimiPaneProps) {
  const [draft, setDraft] = useState<AvatarLook>(look);
  const [mode, setMode] = useState<Mode>('parts');
  const [slot, setSlot] = useState<AvatarSlot>('hat');
  const [tintSlot, setTintSlot] = useState<TintSlot>('outfit');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [seasonalOnly, setSeasonalOnly] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ index: number; pointerId: number } | null>(null);
  const bases = avatarBasesForLevel(level);
  const activeBase = AVATAR_BASE_MAP[draft.base ?? 'base_duck'] ?? AVATAR_BASES[0];

  const unowned = useMemo(() => lookItemIds(draft).filter((itemId) => !owns(itemId)), [draft, owns]);
  const unownedTotal = unowned.reduce((sum, itemId) => sum + (SHOP_ITEM_MAP[itemId]?.price ?? 0), 0);
  const changed = !sameLook(draft, look);
  const parts = partsOfSlot(slot).filter((part) => (!ownedOnly || owns(shopId('av', part.id))) && (!seasonalOnly || Boolean(part.season)));
  const stickers = draft.stickers ?? [];
  const current = picked !== null ? stickers[picked] : undefined;

  const setTint = (target: TintSlot, color: string | null): void => {
    setDraft((prev) => {
      const tint = { ...(prev.tint ?? {}) };
      if (color) tint[target] = color;
      else delete tint[target];
      return { ...prev, tint: Object.keys(tint).length > 0 ? tint : undefined };
    });
  };

  const updateSticker = (index: number, patch: Partial<AvatarSticker>): void => {
    setDraft((prev) => ({ ...prev, stickers: (prev.stickers ?? []).map((item, i) => (i === index ? { ...item, ...patch } : item)) }));
  };

  const addSticker = (id: string): void => {
    if (stickers.length >= MAX_STICKERS) return;
    const spots = [
      [38, 92],
      [82, 96],
      [60, 120],
      [28, 50],
      [92, 48],
      [60, 18],
      [20, 120],
      [100, 120],
    ];
    const [x, y] = spots[stickers.length % spots.length];
    setDraft((prev) => ({ ...prev, stickers: [...(prev.stickers ?? []), { id, x, y, s: 1, r: 0 }] }));
    setPicked(stickers.length);
  };

  const applyBase = (baseId: string): void => {
    const base = AVATAR_BASE_MAP[baseId];
    if (!base) return;
    /* 프리셋은 AVATAR_BASES 또는 캐릭터 정의(CHARACTERS)에 있습니다 */
    const presetSource = base.preset ?? CHARACTER_MAP[base.character]?.preset;
    setDraft((prev) => {
      const next: AvatarLook = { ...prev, base: baseId };
      if (presetSource) {
        const preset = presetSource as Record<string, unknown>;
        const mutable = next as unknown as Record<string, unknown>;
        Object.keys(preset).forEach((key) => {
          const value = preset[key];
          if (typeof value === 'string') mutable[key] = value;
        });
      }
      return next;
    });
  };

  const randomize = (): void => {
    const next: AvatarLook = { ...draft };
    AVATAR_SLOTS.forEach(({ slot: key }) => {
      const pool = partsOfSlot(key).filter((part) => owns(shopId('av', part.id)));
      if (pool.length > 0) next[key] = pool[Math.floor(Math.random() * pool.length)].id;
    });
    setDraft(next);
  };

  const randomColors = (): void => {
    const tint: Partial<Record<TintSlot, string>> = {};
    (['hat', 'outfit', 'shoes'] as TintSlot[]).forEach((key) => {
      tint[key] = TINT_PALETTE[Math.floor(Math.random() * TINT_PALETTE.length)];
    });
    setDraft((prev) => ({ ...prev, tint }));
  };

  /* ---------- 스티커 끌기 (덕캐 그림 120×150 좌표) ---------- */
  const toUnits = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    return { x: ((clientX - rect.left) / rect.width) * 120, y: ((clientY - rect.top) / rect.height) * 150 };
  };
  const onHandleDown = (event: ReactPointerEvent<HTMLButtonElement>, index: number): void => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { index, pointerId: event.pointerId };
    setPicked(index);
  };
  const onHandleMove = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = toUnits(event.clientX, event.clientY);
    if (!point) return;
    updateSticker(drag.index, { x: Math.round(Math.min(118, Math.max(2, point.x)) * 10) / 10, y: Math.round(Math.min(148, Math.max(2, point.y)) * 10) / 10 });
  };
  const onHandleUp = (): void => {
    dragRef.current = null;
  };

  return (
    <section className="dk-pane dk-avatar-pane">
      <header className="dk-pane-head">
        <h2>덕캐 꾸미기</h2>
        <p>파츠를 입어보고, 파츠마다 색을 바꾸고, 스티커를 원하는 자리에 붙여 나만의 덕캐를 만들어요. 안 가진 건 덕포인트로 바로 살 수 있어요.</p>
      </header>

      <div className="dk-av-layout">
        <div className="dk-av-stage">
          <div className="stage-box">
            <SpeechBubble text={statusText} styleId={bubbleStyle} className="stage-bubble" />
            <div className="stage" ref={stageRef}>
              <MinimiAvatar look={draft} animate={false} title="꾸미는 중인 덕캐" assetBasePath={assetBasePath} />
              {mode === 'sticker'
                ? stickers.map((sticker, index) => (
                    <button
                      key={index}
                      type="button"
                      className={`dk-st-handle${picked === index ? ' on' : ''}`}
                      style={{ left: `${(sticker.x / 120) * 100}%`, top: `${(sticker.y / 150) * 100}%`, width: `${14 * sticker.s}%` }}
                      aria-label={`스티커 ${index + 1} 옮기기`}
                      onPointerDown={(event) => onHandleDown(event, index)}
                      onPointerMove={onHandleMove}
                      onPointerUp={onHandleUp}
                      onPointerCancel={onHandleUp}
                      onKeyDown={(event) => {
                        const step = event.shiftKey ? 6 : 2;
                        const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
                        const d = delta[event.key];
                        if (d) {
                          event.preventDefault();
                          updateSticker(index, { x: Math.min(118, Math.max(2, sticker.x + d[0])), y: Math.min(148, Math.max(2, sticker.y + d[1])) });
                        }
                      }}
                    />
                  ))
                : null}
            </div>
          </div>
          <div className="stage-tools">
            <span className="dk-base-chip">베이스 · {activeBase.name}</span>
            <button type="button" className="dk-btn sm" onClick={() => setDraft(look)} disabled={!changed}>
              ↺ 원래대로
            </button>
            <button type="button" className="dk-btn sm" onClick={randomize}>
              🎲 랜덤 파츠
            </button>
            <button type="button" className="dk-btn sm" onClick={randomColors}>
              🎨 랜덤 색
            </button>
            <button type="button" className="dk-btn sm" onClick={() => setDraft({ ...DEFAULT_LOOK })}>
              기본
            </button>
          </div>

          <div className={`dk-tryon${unowned.length > 0 ? ' has-unowned' : ''}`}>
            {unowned.length > 0 ? (
              <>
                <p>
                  입어보는 중 · 미보유 <b>{unowned.length}개</b> · <Dp value={unownedTotal} />
                </p>
                <button type="button" className="dk-btn gold block" onClick={() => onCheckout(draft, unowned)}>
                  {formatWon(unownedTotal)}P 구매하고 저장
                </button>
              </>
            ) : (
              <button type="button" className="dk-btn main block" onClick={() => onSave(draft)} disabled={!changed}>
                {changed ? '이대로 저장' : '저장됨 ✓'}
              </button>
            )}
          </div>
        </div>

        <div className="dk-av-side">
          <div className="dk-seg wide" role="tablist" aria-label="꾸미기 종류">
            {(
              [
                ['base', '🧬 베이스'],
                ['parts', '👕 파츠'],
                ['color', '🎨 색'],
                ['sticker', `✨ 스티커 ${stickers.length}/${MAX_STICKERS}`],
                ['talk', '💬 한마디·기분'],
              ] as [Mode, string][]
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'on' : undefined} onClick={() => setMode(id)}>
                {label}
              </button>
            ))}
          </div>

          {mode === 'base' ? (
            <div className="dk-bases">
              <p className="dk-fineprint">
                레벨 뱃지를 얻으면 덕지 세계관 캐릭터가 아바타 베이스로 열려요. 5대 핵심 라인업은{' '}
                <b>덕용 → 덕바우 → 덕냥이 → 덕수리 → 덕킹</b> 순서로 Lv.10·20·30·40·50에 열립니다.{' '}
                {onOpenBadges ? (
                  <button type="button" className="dk-textlink" onClick={onOpenBadges}>
                    뱃지 도감 보기
                  </button>
                ) : null}
              </p>
              <div className="dk-base-grid">
                {AVATAR_BASES.map((base) => {
                  const unlocked = bases.some((item) => item.id === base.id);
                  const active = (draft.base ?? 'base_duck') === base.id;
                  const preset = base.preset ?? CHARACTER_MAP[base.character]?.preset;
                  const preview: AvatarLook =
                    base.kind === 'preset' && preset ? { ...DEFAULT_LOOK, ...preset, base: base.id } : { ...draft, base: base.id };
                  return (
                    <button
                      key={base.id}
                      type="button"
                      className={['dk-base', active ? 'on' : '', unlocked ? '' : 'locked'].filter(Boolean).join(' ')}
                      onClick={() => {
                        if (!unlocked) {
                          onOpenBadges?.();
                          return;
                        }
                        applyBase(base.id);
                      }}
                      aria-pressed={active}
                    >
                      {unlocked ? null : <em className="lk">🔒 Lv.{BADGE_MAP[base.badgeId]?.level ?? 1}</em>}
                      <span className="pv">
                        <MinimiAvatar look={preview} animate={false} assetBasePath={assetBasePath} />
                      </span>
                      <b>{base.name}</b>
                      <small>{unlocked ? base.desc : '레벨 뱃지로 해금'}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode === 'parts' ? (
            <>
              <div className="dk-slot-tabs" role="tablist" aria-label="파츠 종류">
                {AVATAR_SLOTS.map((item) => (
                  <button key={item.slot} type="button" role="tab" aria-selected={slot === item.slot} className={slot === item.slot ? 'on' : undefined} onClick={() => setSlot(item.slot)}>
                    <span aria-hidden="true">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="dk-drawer-tools">
                <label className="dk-toggle">
                  <input type="checkbox" checked={ownedOnly} onChange={(event) => setOwnedOnly(event.target.checked)} />
                  가진 것만 보기
                </label>
                <label className="dk-toggle season">
                  <input type="checkbox" checked={seasonalOnly} onChange={(event) => setSeasonalOnly(event.target.checked)} />
                  시즌 한정만
                </label>
              </div>
              <div className="dk-part-grid" role="listbox" aria-label={`${AVATAR_SLOTS.find((item) => item.slot === slot)?.label} 파츠`}>
                {parts.map((part) => {
                  const itemId = shopId('av', part.id);
                  const have = owns(itemId);
                  const wearing = draft[slot] === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      role="option"
                      aria-selected={wearing}
                      className={['dk-part', wearing ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')}
                      onClick={() => setDraft((prev) => ({ ...prev, [slot]: part.id }))}
                    >
                      {part.badge ? <em className={`badge b-${part.badge}`}>{part.badge}</em> : null}
                      <span className="pv">
                        <MinimiAvatar look={{ ...draft, stickers: undefined, [slot]: part.id }} animate={false} assetBasePath={assetBasePath} />
                      </span>
                      <span className="nm">{part.name}</span>
                      <span className="pr">{have ? <span className="have">보유</span> : <Dp value={part.price} />}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {mode === 'color' ? (
            <div className="dk-colorer">
              <p className="dk-fineprint">파츠를 고르고 색을 누르면 그 파츠만 물들어요. 색 바꾸기는 무료예요.</p>
              <div className="dk-chips" role="radiogroup" aria-label="색을 바꿀 파츠">
                {TINT_SLOTS.map((item) => (
                  <button key={item.slot} type="button" role="radio" aria-checked={tintSlot === item.slot} className={tintSlot === item.slot ? 'on' : undefined} onClick={() => setTintSlot(item.slot)}>
                    {draft.tint?.[item.slot] ? <i className="dot" style={{ background: draft.tint[item.slot] }} aria-hidden="true" /> : null}
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="dk-palette">
                <button type="button" className={`orig${draft.tint?.[tintSlot] ? '' : ' on'}`} onClick={() => setTint(tintSlot, null)}>
                  원래 색
                </button>
                {TINT_PALETTE.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={draft.tint?.[tintSlot] === color ? 'on' : undefined}
                    style={{ background: color }}
                    onClick={() => setTint(tintSlot, color)}
                    aria-label={`${TINT_SLOTS.find((item) => item.slot === tintSlot)?.label} 색 ${color}`}
                  />
                ))}
                <label className="custom" title="직접 고르기">
                  <input type="color" value={draft.tint?.[tintSlot] ?? '#ffd23f'} onChange={(event) => setTint(tintSlot, event.target.value.toLowerCase())} aria-label="색 직접 고르기" />
                  직접
                </label>
              </div>
            </div>
          ) : null}

          {mode === 'sticker' ? (
            <div className="dk-stickers">
              <p className="dk-fineprint">스티커를 누르면 덕캐에 붙어요. 왼쪽 그림에서 끌어 옮기고, 아래에서 크기·각도를 바꿔요. (최대 {MAX_STICKERS}개)</p>
              <div className="dk-sticker-grid">
                {AVATAR_STICKERS.map((sticker) => {
                  const itemId = shopId('av', sticker.id);
                  const have = owns(itemId);
                  return (
                    <button key={sticker.id} type="button" className={`dk-sticker${have ? '' : ' locked'}`} onClick={() => addSticker(sticker.id)} disabled={stickers.length >= MAX_STICKERS} aria-label={`${sticker.name} 스티커 붙이기`}>
                      {sticker.badge ? <em className={`badge b-${sticker.badge}`}>{sticker.badge}</em> : null}
                      <span className="pv">
                        <StickerIcon id={sticker.id} />
                      </span>
                      <span className="nm">{sticker.name}</span>
                      <span className="pr">{have ? '보유' : <Dp value={sticker.price} />}</span>
                    </button>
                  );
                })}
              </div>
              {current && picked !== null ? (
                <div className="dk-sticker-ctl">
                  <b>{AVATAR_STICKERS.find((item) => item.id === current.id)?.name} 스티커</b>
                  <label>
                    크기 {Math.round(current.s * 100)}%
                    <input type="range" min={50} max={250} value={Math.round(current.s * 100)} onChange={(event) => updateSticker(picked, { s: Number(event.target.value) / 100 })} />
                  </label>
                  <label>
                    각도 {current.r}°
                    <input type="range" min={-180} max={180} value={current.r} onChange={(event) => updateSticker(picked, { r: Number(event.target.value) })} />
                  </label>
                  <button
                    type="button"
                    className="dk-mini-btn warn"
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, stickers: (prev.stickers ?? []).filter((_, i) => i !== picked) }));
                      setPicked(null);
                    }}
                  >
                    떼기
                  </button>
                </div>
              ) : stickers.length > 0 ? (
                <p className="dk-fineprint">왼쪽 덕캐 위의 점선 동그라미를 누르면 그 스티커를 조절할 수 있어요.</p>
              ) : null}
            </div>
          ) : null}

          {mode === 'talk' ? (
            <div className="dk-minimi-extra">
              <label className="dk-field">
                <span>오늘의 한마디 · 진열장 말풍선 ({statusText.length}/40)</span>
                <input value={statusText} maxLength={40} onChange={(event) => onStatusChange(event.target.value)} placeholder="예) 우뢰매 드디어 득템!" />
              </label>
              <p className="dk-label">오늘 기분</p>
              <div className="dk-chips">
                {MOODS.map((item) => (
                  <button key={item} type="button" className={item === mood ? 'on' : undefined} onClick={() => onMoodChange(item)}>
                    {item}
                  </button>
                ))}
              </div>
              <p className="dk-label">말풍선</p>
              <div className="dk-bubble-picks">
                {BUBBLE_STYLES.map((bubble) => {
                  const itemId = shopId('bb', bubble.id);
                  const have = owns(itemId);
                  return (
                    <button
                      key={bubble.id}
                      type="button"
                      className={bubble.id === bubbleStyle ? 'on' : undefined}
                      onClick={() => (have ? onBubbleChange(bubble.id) : onBuyBubble(bubble.id))}
                      aria-label={have ? `${bubble.name} 쓰기` : `${bubble.name} 사기`}
                    >
                      <span className={`dk-bubble static ${bubble.className}`}>안녕</span>
                      <small>{have ? bubble.name : <Dp value={SHOP_ITEM_MAP[itemId]?.price ?? 0} />}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
