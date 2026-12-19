'use client';

/* =====================================================================
   덕룸 진열장 쇼룸
   · ShowroomView   : 정면 진열장 벽 (벽 · 바닥 · 진열장 · 조명 · 덕캐)
   · ShowroomStudio : 쇼룸 + 꾸미기 서랍 (보관함 · 진열장 · 조명 · 벽·바닥) + 끌어 놓기
   ===================================================================== */

import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarLook, CatalogItem, FloorDef, WallpaperDef } from '../../data/duckroomData';
import type { RoomProp, ShowroomState, ShowroomAudio, SlotRef } from '../../data/showroomCatalog';
import { PROPS, PROP_MAP, propImageUrl } from '../../data/propCatalog';
import {
  CABINETS,
  CABINET_MAP,
  LED_COLORS,
  LIGHTS,
  LIGHT_MAP,
  MAX_BAYS,
  BAYS_PER_PAGE,
  MAX_ROOM_PROPS,
  PROP_SCALE_MAX,
  PROP_SCALE_MIN,
  clampRoomProp,
  nextPageExpansion,
  autoArrange,
  bayItemCount,
  cabinetSwapMessage,
  capacityOf,
  displayedIds,
  findItem,
  firstEmpty,
  itemMod,
  placeAt,
  recommendedBay,
  removeItem,
  setCabinet,
  setItemMod,
} from '../../data/showroomCatalog';
import { SHOP_ITEM_MAP, shopId } from '../../data/shopCatalog';
import { AUDIO_FURNITURE_MAP } from '../../data/audioFurniture';
import { josa } from '../../data/duckroomData';
import { Dp } from './Dp';
import { MinimiAvatar } from './MinimiAvatar';
import type { Catalog } from './roomLogic';
import { SpeechBubble } from './SpeechBubble';

type VarStyle = CSSProperties & Record<`--${string}`, string | number>;

export interface ShowroomAvatar {
  look: AvatarLook;
  bubbleText: string;
  bubbleStyle: string;
  name: string;
}

/* ------------------------------ 진열장 벽 ------------------------------ */

interface ShowroomViewProps {
  state: ShowroomState;
  catalog: Catalog;
  mode: 'view' | 'edit' | 'readonly';
  wallClass: string;
  floorClass: string;
  avatar?: ShowroomAvatar;
  /** 방문자(내 덕캐) — 친구 덕룸에 놀러와 서 있는 모습 */
  visitor?: ShowroomAvatar;
  /** 오디오 가구 */
  audio?: ShowroomAudio;
  playing?: boolean;
  onAudioTap?: () => void;
  plaque?: ReactNode;
  /** 진열한 게 하나도 없을 때 진열실 가운데 띄울 안내 (꾸미기 모드에서는 안 띄움) */
  emptyHint?: ReactNode;
  selectedId?: string | null;
  armed?: SlotRef | null;
  activeBay?: number | null;
  dropTarget?: SlotRef | null;
  onSlotTap?: (ref: SlotRef) => void;
  onItemPointerDown?: (itemId: string, event: ReactPointerEvent<HTMLElement>) => void;
  onItemTap?: (itemId: string) => void;
  onBayTap?: (bay: number) => void;
  /** 진열장을 놓을 칸 고르는 중 — 칸마다 [여기에 놓기]를 띄웁니다 */
  placing?: { cabinetId: string; name: string; recommended: number } | null;
  onPlaceBay?: (bay: number) => void;
  /** 꾸미기 중 오른쪽 끝에 보이는 '＋ 새 화면 사기' (유료 — 진열장 3칸짜리 화면 하나) */
  expand?: { page: number; price: number } | null;
  onExpand?: () => void;
  /** 룸 소품 그림 경로의 기준 (assetBasePath) */
  assetBasePath?: string;
  /** 꾸미기 중 고른 룸 소품 */
  selectedProp?: string | null;
  onPropPointerDown?: (propId: string, event: ReactPointerEvent<HTMLElement>) => void;
  onPropAction?: (propId: string, action: PropAction) => void;
  /** 꾸미기 중 진열실 빈 곳을 눌렀을 때 (고른 소품 풀기) */
  onBackgroundTap?: () => void;
}

export type PropAction = 'smaller' | 'bigger' | 'flip' | 'layer' | 'remove' | 'done';


/* ------------------------------ 시즌 조명 그림 ------------------------------ */

/** 트리 전구 가랜드 — 진열장 위에 축 늘어진 알전구 줄 (색은 LED 색) */
function FairyGarland() {
  const count = 11;
  return (
    <span className="fairy" aria-hidden="true">
      <svg viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M0 3 Q25 20 50 9 Q75 20 100 3" fill="none" stroke="#2b3a24" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: count }, (_, index) => {
        /* 전선 곡선(2차 베지어 두 개) 위의 점 + 전구가 살짝 아래로 매달림 */
        const x = (index / (count - 1)) * 100;
        const first = x <= 50;
        const t = first ? x / 50 : (x - 50) / 50;
        const [a, c] = first ? [3, 9] : [9, 3];
        const y = (1 - t) * (1 - t) * a + 2 * t * (1 - t) * 20 + t * t * c + 1.4;
        return <i key={index} style={{ left: `${x}%`, top: `${(y / 20) * 100}%`, animationDelay: `${(index % 3) * 0.55}s` }} />;
      })}
    </span>
  );
}

export function ShowroomView({
  state,
  catalog,
  mode,
  wallClass,
  floorClass,
  avatar,
  visitor,
  audio,
  playing = false,
  onAudioTap,
  plaque,
  emptyHint,
  selectedId = null,
  armed = null,
  activeBay = null,
  dropTarget = null,
  onSlotTap,
  onItemPointerDown,
  onItemTap,
  onBayTap,
  placing = null,
  onPlaceBay,
  expand = null,
  onExpand,
  assetBasePath = '/images/duckroom',
  selectedProp = null,
  onPropPointerDown,
  onPropAction,
  onBackgroundTap,
}: ShowroomViewProps) {
  const light = LIGHT_MAP[state.light] ?? LIGHTS[0];
  const editing = mode === 'edit';
  const [hop, setHop] = useState(0);
  const hopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (hopTimer.current) clearTimeout(hopTimer.current);
  }, []);
  /* 룸 소품 — 화면 아래쪽(앞)에 있는 것일수록 나중에 그려 앞에 보이게 */
  const roomProps = useMemo<RoomProp[]>(() => [...(state.props ?? [])].sort((a, b) => a.y - b.y), [state.props]);
  const showExpand = editing && Boolean(expand) && Boolean(onExpand);
  /* 화면(페이지) 계산 — 데스크톱은 한 화면에 3칸, 휴대폰은 한 화면에 1칸 */
  const remainder = state.bays.length % BAYS_PER_PAGE;
  const ghostSpan = remainder === 0 ? BAYS_PER_PAGE : BAYS_PER_PAGE - remainder;
  const desktopPages = Math.ceil(state.bays.length / BAYS_PER_PAGE) + (showExpand && remainder === 0 ? 1 : 0);
  const style: VarStyle = {
    '--ambient': light.ambient,
    '--led': state.ledColor,
    '--bays': state.bays.length + (showExpand ? 1 : 0),
    '--pages': Math.max(1, desktopPages),
    '--cols': Math.max(1, desktopPages) * BAYS_PER_PAGE,
    '--cols-m': state.bays.length + (showExpand ? 1 : 0),
  };
  const isEmpty = state.bays.every((bay) => bay.items.every((id) => !id || !catalog[id]));

  /* 휴대폰 홈 화면처럼 옆으로 넘기는 진열실 — 칸 단위로 착 붙고(스냅), 아래 점으로 몇 쪽인지 보여 줍니다 */
  const showRef = useRef<HTMLDivElement>(null);
  const [nav, setNav] = useState({ prev: false, next: false, page: 0, pages: 1 });
  useEffect(() => {
    const el = showRef.current;
    if (!el) return undefined;
    const update = (): void => {
      const prev = el.scrollLeft > 4;
      const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      const pages = Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth));
      const page = next ? Math.min(pages - 1, Math.round(el.scrollLeft / el.clientWidth)) : pages - 1;
      setNav((old) => (old.prev === prev && old.next === next && old.page === page && old.pages === pages ? old : { prev, next, page, pages }));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [state.bays.length, showExpand]);
  /* 칸이 늘면(새 화면을 사면) 새로 생긴 첫 칸으로 넘겨 줌 — 스냅이 '새 화면 사기' 카드를 따라가지 않게 */
  const prevBays = useRef(state.bays.length);
  useEffect(() => {
    const before = prevBays.current;
    prevBays.current = state.bays.length;
    if (state.bays.length <= before) return;
    const el = showRef.current;
    const bay = el?.querySelectorAll<HTMLElement>('.dk-bay:not(.ghost)')[before];
    if (!el || !bay) return;
    const left = bay.offsetLeft - parseFloat(getComputedStyle(bay).marginLeft || '0');
    requestAnimationFrame(() => el.scrollTo({ left, behavior: 'smooth' }));
  }, [state.bays.length]);
  const goPage = (page: number): void => {
    const el = showRef.current;
    if (!el) return;
    el.scrollTo({ left: page * el.clientWidth, behavior: 'smooth' });
  };
  const step = (direction: 1 | -1): void => {
    const el = showRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="dk-show-frame">
      <div ref={showRef} className={`dk-show light-${light.kind} mode-${mode}${state.labels ? ' labels' : ''}`} style={style}>
        <div
          className="dk-show-track"
          onPointerDown={
            editing && onBackgroundTap
              ? (event) => {
                  const target = event.target as HTMLElement;
                  if (!target.closest('.dk-room-prop, .dk-prop-tools')) onBackgroundTap();
                }
              : undefined
          }
        >
          <div className={`dk-show-wall ${wallClass}`} aria-hidden="true" />
          <div className={`dk-show-floor ${floorClass}`} aria-hidden="true" />
          <div className="dk-show-dim" aria-hidden="true" />
          {light.kind === 'snowfall' ? <div className="dk-show-snow" aria-hidden="true" /> : null}
          {light.kind === 'crystal' || light.kind === 'moon' || light.kind === 'dawn' ? <div className={`dk-show-glow glow-${light.kind}`} aria-hidden="true" /> : null}
          {plaque ? <div className="dk-show-plaque">{plaque}</div> : null}

          {state.bays.map((bay, bayIndex) => {
            const cabinet = CABINET_MAP[bay.cabinet] ?? CABINETS[0];
            let cursor = 0;
            return (
              <div key={bayIndex} className={`dk-bay${bayIndex % BAYS_PER_PAGE === 0 ? ' page-start' : ''}${bayIndex % BAYS_PER_PAGE === BAYS_PER_PAGE - 1 ? ' page-end' : ''}${activeBay === bayIndex && editing ? ' active' : ''}`}>
                {editing && placing ? (
                  (() => {
                    const count = bayItemCount(state, bayIndex);
                    const same = bay.cabinet === placing.cabinetId;
                    const overflow = Math.max(0, count - capacityOf(placing.cabinetId));
                    const rec = placing.recommended === bayIndex;
                    return (
                      <button
                        type="button"
                        className={`dk-bay-place${rec ? ' rec' : ''}${same ? ' same' : ''}`}
                        onClick={() => onPlaceBay?.(bayIndex)}
                        disabled={same}
                        aria-label={`${bayIndex + 1}번 칸에 ${placing.name} 놓기`}
                      >
                        {rec ? <em>추천</em> : null}
                        <b>{same ? '이미 이 진열장' : `${bayIndex + 1}번 칸에 놓기`}</b>
                        <small>
                          지금: {cabinet.name}
                          <br />
                          {count > 0 ? `굿즈 ${count}개${overflow > 0 ? ` · ${overflow}개는 내 굿즈로` : ' · 그대로 옮겨요'}` : '비어 있음'}
                        </small>
                      </button>
                    );
                  })()
                ) : null}
                {light.kind === 'spot' ? <i className="beam" aria-hidden="true" /> : null}
                {light.kind === 'warm' ? <i className="downlight" aria-hidden="true" /> : null}
                {editing ? (
                  <button type="button" className="dk-bay-tag" onClick={() => onBayTap?.(bayIndex)} aria-pressed={activeBay === bayIndex}>
                    {bayIndex + 1} · {cabinet.name}
                  </button>
                ) : null}
                <div className={`dk-cab cab-${cabinet.kind}`}>
                  {cabinet.kind === 'pedestal' ? <i className="plinth" aria-hidden="true" /> : null}
                  {light.kind === 'fairy' ? <FairyGarland /> : null}
                  <div className="dk-cab-in">
                    {cabinet.shelves.map((count, shelfIndex) => {
                      const start = cursor;
                      cursor += count;
                      return (
                        <div key={shelfIndex} className={`dk-shelf s${shelfIndex}`} style={{ '--n': count } as VarStyle}>
                          {light.kind === 'led' || light.kind === 'rgb' ? <i className="led" aria-hidden="true" /> : null}
                          {Array.from({ length: count }, (_, offset) => {
                            const slot = start + offset;
                            const ref = { bay: bayIndex, slot };
                            const itemId = bay.items[slot];
                            const item = itemId ? catalog[itemId] : undefined;
                            const isArmed = armed?.bay === bayIndex && armed.slot === slot;
                            const isDrop = dropTarget?.bay === bayIndex && dropTarget.slot === slot;
                            const classes = ['dk-slot', item ? 'full' : 'empty', selectedId && itemId === selectedId ? 'selected' : '', isArmed ? 'armed' : '', isDrop ? 'drop' : '']
                              .filter(Boolean)
                              .join(' ');
                            const art = item ? (
                              <>
                                <img
                                  src={item.image}
                                  alt=""
                                  draggable={false}
                                  loading="lazy"
                                  className={item.kind === 'badge' ? 'is-badge' : undefined}
                                  style={(() => {
                                    const mod = itemMod(state, item.id);
                                    if (mod.s === 1 && !mod.f && mod.dx === 0) return undefined;
                                    return { transform: `translateX(${mod.dx}%) scaleX(${mod.f ? -1 : 1}) scale(${mod.s})` };
                                  })()}
                                />
                                {state.labels ? <span className="tag">{item.name}</span> : null}
                              </>
                            ) : editing ? (
                              <span className="plus" aria-hidden="true">
                                +
                              </span>
                            ) : null;
                            if (editing) {
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  className={classes}
                                  data-slot={`${bayIndex}:${slot}`}
                                  aria-label={item ? `${item.name} — 눌러서 고르기, 끌어서 옮기기` : `${bayIndex + 1}번 진열장 빈자리`}
                                  aria-pressed={Boolean(item && itemId === selectedId) || isArmed}
                                  onClick={() => onSlotTap?.(ref)}
                                  onPointerDown={item && itemId ? (event) => onItemPointerDown?.(itemId, event) : undefined}
                                >
                                  {art}
                                </button>
                              );
                            }
                            if (item && mode === 'view' && (item.kind === 'goods' || item.kind === 'mini') && onItemTap) {
                              return (
                                <button key={slot} type="button" className={classes} onClick={() => onItemTap(item.id)} aria-label={`${item.name} 자세히 보기`} title={item.name}>
                                  {art}
                                </button>
                              );
                            }
                            return (
                              <div key={slot} className={classes} title={item?.name}>
                                {art}
                              </div>
                            );
                          })}
                          <i className="board" aria-hidden="true" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}

          {showExpand && expand ? (
            <div className={`dk-bay ghost${ghostSpan === BAYS_PER_PAGE ? ' page-start' : ''}`} style={{ '--span': ghostSpan } as VarStyle}>
              <button type="button" className="dk-bay-expand" onClick={onExpand} aria-label={`새 화면 사기 ${expand.price}덕포인트`}>
                <span className="plus" aria-hidden="true">
                  ＋
                </span>
                <b>새 화면 사기</b>
                <small>
                  {expand.page}번째 화면 · 진열장 {BAYS_PER_PAGE}칸이 한 번에 생겨요
                </small>
                <span className="price">
                  <Dp value={expand.price} />
                </span>
              </button>
            </div>
          ) : null}

          {roomProps.map((prop) => {
            const def = PROP_MAP[prop.id];
            if (!def) return null;
            const selected = editing && selectedProp === prop.id;
            const style = { '--x': prop.x, '--y': prop.y, '--s': prop.s, '--h': def.h } as VarStyle;
            return (
              <div
                key={prop.id}
                className={`dk-room-prop${prop.back ? ' back' : ''}${selected ? ' selected' : ''}${editing ? ' editable' : ''}`}
                style={style}
                data-prop={prop.id}
                onPointerDown={editing && onPropPointerDown ? (event) => onPropPointerDown(prop.id, event) : undefined}
                role={editing ? 'button' : undefined}
                tabIndex={editing ? 0 : undefined}
                aria-label={editing ? `${def.name} — 끌어서 옮기기` : def.name}
                aria-pressed={editing ? selected : undefined}
                title={def.name}
              >
                <img src={propImageUrl(assetBasePath, def.image)} alt="" draggable={false} style={prop.f ? { transform: 'scaleX(-1)' } : undefined} />
              </div>
            );
          })}
          {editing && selectedProp && onPropAction ? (
            (() => {
              const prop = roomProps.find((item) => item.id === selectedProp);
              const def = prop ? PROP_MAP[prop.id] : undefined;
              if (!prop || !def) return null;
              const topEdge = prop.y - def.h * prop.s;
              const style = { '--x': prop.x, '--y': prop.y, '--top': topEdge } as VarStyle;
              const act = (action: PropAction) => (event: { stopPropagation: () => void }) => {
                event.stopPropagation();
                onPropAction(prop.id, action);
              };
              return (
                <div className={`dk-prop-tools${topEdge < 22 ? ' below' : ''}`} style={style} role="toolbar" aria-label={`${def.name} 꾸미기`} onPointerDown={(event) => event.stopPropagation()}>
                  <button type="button" onClick={act('smaller')} disabled={prop.s <= PROP_SCALE_MIN} aria-label="작게">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg>
                  </button>
                  <button type="button" onClick={act('bigger')} disabled={prop.s >= PROP_SCALE_MAX} aria-label="크게">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10" /></svg>
                  </button>
                  <button type="button" onClick={act('flip')} aria-label="좌우 뒤집기">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M7.5 6 3 14h4.5zM12.5 6 17 14h-4.5z" /></svg>
                  </button>
                  <button type="button" onClick={act('layer')} aria-label={prop.back ? '진열장 앞으로' : '진열장 뒤로'} className="wide">
                    {prop.back ? '앞으로' : '뒤로'}
                  </button>
                  <button type="button" onClick={act('remove')} aria-label="방에서 빼기" className="danger">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" /></svg>
                  </button>
                  <button type="button" onClick={act('done')} aria-label="다 했어요" className="ok">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
                  </button>
                </div>
              );
            })()
          ) : null}

          {visitor ? (
            <div className="dk-show-visitor" aria-label={`${visitor.name} 방문 중`}>
              {visitor.bubbleText ? <SpeechBubble text={visitor.bubbleText} styleId={visitor.bubbleStyle} /> : null}
              <span className="fig">
                <MinimiAvatar look={visitor.look} />
              </span>
              <em>{visitor.name}</em>
            </div>
          ) : null}

          {audio && audio.visible !== false && AUDIO_FURNITURE_MAP[audio.furniture] ? (
            <button
              type="button"
              className={`dk-audio-furniture af-${AUDIO_FURNITURE_MAP[audio.furniture].kind}${playing ? ' playing' : ''}`}
              onClick={onAudioTap}
              aria-label={`${AUDIO_FURNITURE_MAP[audio.furniture].name} — BGM 플레이어 열기`}
            >
              <span className="cab">
                <i className="platter" aria-hidden="true" />
                <i className="light" aria-hidden="true" />
                <i className="slot" aria-hidden="true" />
              </span>
              <em>{playing ? '♪ 재생 중' : AUDIO_FURNITURE_MAP[audio.furniture].name}</em>
            </button>
          ) : null}

          {avatar ? (
            <button
              type="button"
              className="dk-show-avatar"
              onClick={() => {
                setHop((value) => value + 1);
                if (hopTimer.current) clearTimeout(hopTimer.current);
                hopTimer.current = setTimeout(() => setHop(0), 700);
              }}
              aria-label={`${avatar.name} 덕캐`}
            >
              {avatar.bubbleText && !editing ? <SpeechBubble key={hop ? 'pop' : 'still'} text={avatar.bubbleText} styleId={avatar.bubbleStyle} className={hop ? 'pop' : undefined} /> : null}
              <span className={`fig${hop ? ' hop' : ''}`}>
                <MinimiAvatar look={avatar.look} />
              </span>
            </button>
          ) : null}
        </div>
        {isEmpty && !editing && emptyHint ? <div className="dk-show-empty">{emptyHint}</div> : null}
      </div>
      {nav.prev ? (
        <button type="button" className="dk-show-nav prev" onClick={() => step(-1)} aria-label="왼쪽 진열장 보기">
          ‹
        </button>
      ) : null}
      {nav.next ? (
        <button type="button" className="dk-show-nav next" onClick={() => step(1)} aria-label="오른쪽 진열장 보기">
          ›
        </button>
      ) : null}
      {nav.pages > 1 ? (
        <div className="dk-show-dots" role="tablist" aria-label="진열실 쪽">
          {Array.from({ length: nav.pages }, (_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={nav.page === index}
              aria-label={`${index + 1}쪽`}
              className={nav.page === index ? 'on' : undefined}
              onClick={() => goPage(index)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------ 쇼룸 + 꾸미기 서랍 ------------------------------ */

type DrawerTab = 'tray' | 'deco' | 'cabinet' | 'light' | 'wall';
type TrayFilter = 'all' | 'goods' | 'mini' | 'char' | 'off';

interface DragState {
  itemId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  /** 손가락 — 길게 눌러야 끌기 시작 (짧게 밀면 화면 스크롤) */
  touch: boolean;
}

/** 손가락으로 끌기를 시작하는 길게 누르기 시간 */
const LONG_PRESS_MS = 320;

export interface ShowroomStudioProps {
  state: ShowroomState;
  catalog: Catalog;
  editing: boolean;
  readonly?: boolean;
  wallpapers: WallpaperDef[];
  floors: FloorDef[];
  wallId: string;
  floorId: string;
  maxBays: number;
  avatar?: ShowroomAvatar;
  /** 방문자 덕캐 (친구 덕룸에 놀러온 내 모습) */
  visitor?: ShowroomAvatar;
  /** 오디오 가구 */
  audio?: ShowroomAudio;
  playing?: boolean;
  onAudioTap?: () => void;
  /** 아무것도 진열하지 않았을 때 진열실에 띄울 안내 */
  emptyHint?: ReactNode;
  /** 진열할 수 있는 아이템 (굿즈 · 미니어처 · 피규어) */
  items: CatalogItem[];
  owns: (shopItemId: string) => boolean;
  isBig: (itemId: string) => boolean;
  onChange: (next: ShowroomState, toast?: string) => void;
  /** 안 가진 상품 → 결제 창 (진열장이면 어느 칸에 놓을지 함께) */
  onBuy: (shopItemId: string, context?: { bay?: number }) => void;
  onWall: (id: string) => void;
  onFloor: (id: string) => void;
  onItemTap?: (itemId: string) => void;
  onDone: () => void;
  /** 놓을 칸을 고르는 중인 진열장 id (선물가게에서 산 뒤 [바로 적용] 등 바깥에서도 열 수 있게) */
  placingCabinet?: string | null;
  onPlacingCabinetChange?: (cabinetId: string | null) => void;
  /** 룸 소품 그림 경로 기준 */
  assetBasePath?: string;
  /** 바깥(선물가게 [바로 적용])에서 방에 꺼낸 소품 — 룸 소품 탭을 열고 골라 줍니다 */
  focusProp?: { id: string; nonce: number } | null;
}

export function ShowroomStudio({
  state,
  catalog,
  editing,
  readonly = false,
  wallpapers,
  floors,
  wallId,
  floorId,
  maxBays,
  avatar,
  visitor,
  audio,
  playing = false,
  onAudioTap,
  emptyHint,
  items,
  owns,
  isBig,
  onChange,
  onBuy,
  onWall,
  onFloor,
  onItemTap,
  onDone,
  placingCabinet,
  onPlacingCabinetChange,
  assetBasePath = '/images/duckroom',
  focusProp = null,
}: ShowroomStudioProps) {
  const [tab, setTab] = useState<DrawerTab>('tray');
  /* ---------- 룸 소품 (싸이월드 미니룸처럼 아무 데나 놓기) ---------- */
  const [selectedProp, setSelectedProp] = useState<string | null>(null);
  /** 끄는 중인 소품의 실시간 위치 (손을 떼면 저장) */
  const [propDraft, setPropDraft] = useState<RoomProp | null>(null);
  /* 진열장 놓기: ① 진열장 먼저 고르고 칸 고르기(placing) ② 칸 먼저 고르고 진열장 고르기(targetBay) */
  const [placingLocal, setPlacingLocal] = useState<string | null>(null);
  const placing = placingCabinet !== undefined ? placingCabinet : placingLocal;
  const setPlacing = (cabinetId: string | null): void => {
    if (onPlacingCabinetChange) onPlacingCabinetChange(cabinetId);
    else setPlacingLocal(cabinetId);
  };
  const [targetBay, setTargetBay] = useState<number | null>(null);
  const [filter, setFilter] = useState<TrayFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [armed, setArmed] = useState<SlotRef | null>(null);
  const [activeBay, setActiveBay] = useState<number>(0);
  const [dropTarget, setDropTarget] = useState<SlotRef | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!editing) {
      setSelectedId(null);
      setArmed(null);
      setTargetBay(null);
      setSelectedProp(null);
    }
  }, [editing]);
  /* 굿즈를 고르면 소품 선택은 풀기 */
  useEffect(() => {
    if (selectedId) setSelectedProp(null);
  }, [selectedId]);

  const showElement = (): HTMLElement | null =>
    typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.dk-studio-wrap.editing .dk-show');
  /** 지금 화면 배치에서 한 칸이 트랙의 몇 분의 1인지 (휴대폰은 한 화면 = 한 칸) */
  const colsNow = (el: HTMLElement): number => {
    const phone = typeof window !== 'undefined' && window.matchMedia('(max-width:520px)').matches;
    const value = parseFloat(getComputedStyle(el).getPropertyValue(phone ? '--cols-m' : '--cols'));
    return Number.isFinite(value) && value > 0 ? value : BAYS_PER_PAGE;
  };
  const revealProp = (propId: string): void => {
    if (typeof document === 'undefined') return;
    window.setTimeout(() => {
      const el = document.querySelector(`.dk-studio-wrap.editing [data-prop="${propId}"]`);
      if (el instanceof HTMLElement) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }, 60);
  };
  /** 지금 보고 있는 화면 가운데 (칸 단위) */
  const visibleCenter = (): number => {
    const el = showElement();
    const track = el?.querySelector<HTMLElement>('.dk-show-track');
    if (!el || !track || track.offsetWidth === 0) return 0.5;
    return ((el.scrollLeft + el.clientWidth / 2) / track.offsetWidth) * colsNow(el);
  };
  const placedProps = state.props ?? [];
  const placedPropIds = new Set(placedProps.map((prop) => prop.id));
  const addProp = (propId: string): void => {
    const def = PROP_MAP[propId];
    if (!def) return;
    setSelectedId(null);
    setArmed(null);
    if (placedPropIds.has(propId)) {
      setSelectedProp(propId);
      revealProp(propId);
      return;
    }
    if (placedProps.length >= MAX_ROOM_PROPS) {
      onChange(state, `소품은 한 방에 ${MAX_ROOM_PROPS}개까지 놓을 수 있어요`);
      return;
    }
    const jitter = ((placedProps.length % 5) - 2) * 0.14;
    const prop = clampRoomProp({ id: propId, x: visibleCenter() + jitter, y: def.place === 'wall' ? 36 : 97, s: 1 }, state.bays.length);
    onChange({ ...state, props: [...placedProps, prop] }, `${def.name} 꺼냈어요! 끌어서 원하는 곳에 놓아 보세요`);
    setSelectedProp(propId);
    revealProp(propId);
  };
  const updateProp = (propId: string, patch: Partial<RoomProp>, toast?: string): void => {
    onChange(
      { ...state, props: placedProps.map((prop) => (prop.id === propId ? clampRoomProp({ ...prop, ...patch }, state.bays.length) : prop)) },
      toast,
    );
  };
  const propAction = (propId: string, action: PropAction): void => {
    const prop = placedProps.find((item) => item.id === propId);
    const def = PROP_MAP[propId];
    if (!prop || !def) return;
    switch (action) {
      case 'smaller':
        updateProp(propId, { s: prop.s - 0.15 });
        return;
      case 'bigger':
        updateProp(propId, { s: prop.s + 0.15 });
        return;
      case 'flip':
        updateProp(propId, { f: !prop.f });
        return;
      case 'layer':
        updateProp(propId, { back: !prop.back }, prop.back ? `${def.name} — 진열장 앞으로 꺼냈어요` : `${def.name} — 진열장 뒤로 보냈어요`);
        return;
      case 'remove':
        onChange({ ...state, props: placedProps.filter((item) => item.id !== propId) }, `${def.name} — 소품함에 넣었어요`);
        setSelectedProp(null);
        return;
      default:
        setSelectedProp(null);
    }
  };
  /* 소품 끌기 — 손가락·마우스 모두 바로 끌기 (소품 위에서는 화면 스크롤 대신 끌기) */
  const startPropDrag = (propId: string, event: ReactPointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const el = showElement();
    const track = el?.querySelector<HTMLElement>('.dk-show-track');
    const base = placedProps.find((item) => item.id === propId);
    if (!el || !track || !base) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(null);
    setArmed(null);
    setSelectedProp(propId);
    const cols = colsNow(el);
    const bays = state.bays.length;
    const rect0 = track.getBoundingClientRect();
    const grabX = ((event.clientX - rect0.left) / rect0.width) * cols - base.x;
    const grabY = ((event.clientY - rect0.top) / rect0.height) * 100 - base.y;
    const startX = event.clientX;
    const startY = event.clientY;
    let lastX = startX;
    let lastY = startY;
    let moved = false;
    let latest: RoomProp = base;
    const place = (): void => {
      const rect = track.getBoundingClientRect();
      latest = clampRoomProp({ ...base, x: ((lastX - rect.left) / rect.width) * cols - grabX, y: ((lastY - rect.top) / rect.height) * 100 - grabY }, bays);
      setPropDraft(latest);
    };
    const tick = window.setInterval(() => {
      if (!moved) return;
      const box = el.getBoundingClientRect();
      const edge = 46;
      const delta = lastX < box.left + edge ? -12 : lastX > box.right - edge ? 12 : 0;
      if (delta !== 0) {
        el.scrollLeft += delta;
        place();
      }
    }, 16);
    const onMove = (move: PointerEvent): void => {
      lastX = move.clientX;
      lastY = move.clientY;
      if (!moved && Math.hypot(lastX - startX, lastY - startY) < 4) return;
      if (!moved) {
        moved = true;
        el.classList.add('dragging');
      }
      move.preventDefault();
      place();
    };
    const finish = (): void => {
      window.clearInterval(tick);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      el.classList.remove('dragging');
      if (moved) {
        const current = stateRef.current;
        onChange({ ...current, props: (current.props ?? []).map((prop) => (prop.id === propId ? latest : prop)) });
      }
      setPropDraft(null);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };
  /* 선물가게에서 사고 [바로 적용] → 방에 꺼낸 소품을 골라 보여 줌 */
  useEffect(() => {
    if (!focusProp || !editing) return;
    setTab('deco');
    addProp(focusProp.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusProp?.nonce, editing]);
  const viewState: ShowroomState = propDraft ? { ...state, props: placedProps.map((prop) => (prop.id === propDraft.id ? propDraft : prop)) } : state;
  /* 바깥에서 '놓을 칸 고르기'를 열면 진열장 탭으로 */
  useEffect(() => {
    if (placing) {
      setTab('cabinet');
      setTargetBay(null);
    }
  }, [placing]);

  const shown = useMemo(() => displayedIds(state), [state]);
  /* 내 굿즈 = 진열 중인 것까지 전부 (진열 중은 표시만 다르게). 굿즈 → 미니어처 → 피규어 순 */
  const KIND_ORDER: Record<string, number> = { goods: 0, mini: 1, char: 2 };
  const sorted = [...items].sort((a, b) => (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3));
  const tray = sorted.filter((item) => (filter === 'all' ? true : filter === 'off' ? !shown.has(item.id) : item.kind === filter));
  const countOf = (kind: string): number => items.filter((item) => item.kind === kind).length;
  const whereOf = (itemId: string): string => {
    const ref = findItem(state, itemId);
    return ref ? `${ref.bay + 1}번 진열장` : '';
  };
  /* 진열 중인 굿즈를 고르면 진열실에서 그 자리가 보이게 */
  const reveal = (itemId: string): void => {
    const ref = findItem(stateRef.current, itemId);
    if (!ref || typeof document === 'undefined') return;
    const el = document.querySelector(`.dk-show [data-slot="${ref.bay}:${ref.slot}"]`);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  };
  const wall = wallpapers.find((item) => item.id === wallId) ?? wallpapers[0];
  const floor = floors.find((item) => item.id === floorId) ?? floors[0];
  const totalSlots = state.bays.reduce((sum, bay) => sum + bay.items.length, 0);
  const light = LIGHT_MAP[state.light] ?? LIGHTS[0];
  const selectedMod = selectedId ? itemMod(state, selectedId) : null;

  const nameOf = (itemId: string): string => catalog[itemId]?.name ?? '아이템';

  /* ---------- 진열장 놓기 ---------- */
  const placeCabinetAt = (bay: number, cabinetId: string): void => {
    const before = stateRef.current;
    if (!before.bays[bay] || before.bays[bay].cabinet === cabinetId) return;
    const result = setCabinet(before, bay, cabinetId);
    onChange(result.state, cabinetSwapMessage(before, bay, cabinetId, result.returned));
    setPlacing(null);
    setTargetBay(null);
    setActiveBay(bay);
  };
  /** 가진 진열장을 골랐을 때: 칸을 먼저 골랐으면 그 칸, 아니면 아무것도 안 바뀌는 빈 원목 칸, 그것도 없으면 칸 고르기 */
  const chooseCabinet = (cabinetId: string): void => {
    if (targetBay !== null) {
      placeCabinetAt(targetBay, cabinetId);
      return;
    }
    if (state.bays.length === 1) {
      placeCabinetAt(0, cabinetId);
      return;
    }
    const free = state.bays.findIndex((bay) => bay.cabinet === 'wood' && bay.items.every((id) => !id));
    if (free >= 0 && cabinetId !== 'wood') {
      placeCabinetAt(free, cabinetId);
      return;
    }
    setPlacing(cabinetId);
  };
  const placingInfo = placing && CABINET_MAP[placing] ? { cabinetId: placing, name: CABINET_MAP[placing].name, recommended: recommendedBay(state, placing) } : null;
  const usedIn = (cabinetId: string): number[] => state.bays.flatMap((bay, index) => (bay.cabinet === cabinetId ? [index + 1] : []));

  /* 다음으로 살 수 있는 화면 (진열장 3칸 묶음) */
  const nextExpand = maxBays < MAX_BAYS ? nextPageExpansion(owns) : undefined;
  const buyExpand = (): void => {
    if (nextExpand) onBuy(shopId('ex', nextExpand.id));
  };

  /* 아이템을 자리로 (자리 지정 없으면 첫 빈자리) */
  const putItem = (itemId: string, ref?: SlotRef | null): void => {
    const current = stateRef.current;
    const target = ref ?? firstEmpty(current, isBig(itemId));
    if (!target) {
      if (nextExpand) {
        onChange(current, `진열장이 꽉 찼어요! 새 화면을 사면 진열장 ${BAYS_PER_PAGE}칸이 한 번에 생겨요`);
        buyExpand();
      } else onChange(current, '진열장이 꽉 찼어요. 더 많이 들어가는 진열장으로 바꿔 보세요');
      return;
    }
    const wasShown = Boolean(findItem(current, itemId));
    onChange(placeAt(current, itemId, target), wasShown ? undefined : `${josa(nameOf(itemId), '을/를')} 진열했어요`);
    setSelectedId(null);
    setArmed(null);
  };

  const onSlotTap = (ref: SlotRef): void => {
    if (recentlyDragged()) return;
    const occupant = state.bays[ref.bay]?.items[ref.slot] ?? null;
    if (selectedId) {
      if (occupant === selectedId) {
        setSelectedId(null);
        return;
      }
      putItem(selectedId, ref);
      return;
    }
    if (occupant) {
      setSelectedId(occupant);
      setArmed(null);
      return;
    }
    setArmed((prev) => (prev && prev.bay === ref.bay && prev.slot === ref.slot ? null : ref));
  };

  /* ---------- 끌어 놓기 ----------
     마우스: 6px 이상 움직이면 끌기.
     손가락: 짧게 밀면 진열실·목록이 그대로 스크롤되고, 0.3초 길게 누르면 끌기 시작.
     끄는 동안 진열실 양 끝·화면 위아래 가장자리에 가면 자동으로 넘어갑니다. */
  const [drag, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const setDrag = (next: DragState | null): void => {
    dragRef.current = next;
    setDragState(next);
  };
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const edge = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPoint = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  /** 끌기를 막 끝낸 직후 따라오는 click은 무시 */
  const dragEndedAt = useRef(0);
  const recentlyDragged = (): boolean => Date.now() - dragEndedAt.current < 450;

  const startDrag = (itemId: string, event: ReactPointerEvent<HTMLElement>): void => {
    if (event.button > 0) return;
    const touch = event.pointerType === 'touch' || event.pointerType === 'pen';
    setDrag({ itemId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, active: false, touch });
    lastPoint.current = { x: event.clientX, y: event.clientY };
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (touch) {
      holdTimer.current = setTimeout(() => {
        const current = dragRef.current;
        if (!current || current.active || current.itemId !== itemId) return;
        setDrag({ ...current, active: true, x: lastPoint.current.x, y: lastPoint.current.y });
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(12);
      }, LONG_PRESS_MS);
    }
  };

  useEffect(() => {
    if (!drag) return undefined;
    const slotAt = (x: number, y: number): SlotRef | null => {
      const el = document.elementFromPoint(x, y)?.closest('[data-slot]');
      const value = el?.getAttribute('data-slot');
      if (!value) return null;
      const [bay, slot] = value.split(':').map(Number);
      return { bay, slot };
    };
    const updateEdge = (x: number, y: number): void => {
      const show = document.querySelector('.dk-studio-wrap.editing .dk-show');
      let ex = 0;
      if (show) {
        const box = show.getBoundingClientRect();
        if (y >= box.top && y <= box.bottom) {
          if (x < box.left + 48) ex = -1;
          else if (x > box.right - 48) ex = 1;
        }
      }
      const ey = y < 56 ? -1 : y > window.innerHeight - 56 ? 1 : 0;
      edge.current = { x: ex, y: ey };
    };
    const showEl = (): Element | null => document.querySelector('.dk-studio-wrap.editing .dk-show');
    const tick = setInterval(() => {
      const current = dragRef.current;
      if (!current?.active) return;
      /* 끄는 동안에는 화면 단위로 착 붙는 스냅을 잠깐 끕니다 (가장자리 자동 넘김이 되도록) */
      showEl()?.classList.add('dragging');
      const { x, y } = edge.current;
      if (x !== 0) document.querySelector('.dk-studio-wrap.editing .dk-show')?.scrollBy({ left: x * 14 });
      if (y !== 0) window.scrollBy({ top: y * 12 });
      if (x !== 0 || y !== 0) setDropTarget(slotAt(lastPoint.current.x, lastPoint.current.y));
    }, 16);
    const move = (event: PointerEvent): void => {
      const current = dragRef.current;
      if (!current) return;
      lastPoint.current = { x: event.clientX, y: event.clientY };
      const distance = Math.abs(event.clientX - current.startX) + Math.abs(event.clientY - current.startY);
      if (current.touch && !current.active) {
        /* 길게 누르기 전에 움직이면 스크롤하려는 것 — 끌기 취소 */
        if (distance > 10) {
          if (holdTimer.current) clearTimeout(holdTimer.current);
          setDrag(null);
        }
        return;
      }
      const active = current.active || distance > 6;
      setDrag({ ...current, x: event.clientX, y: event.clientY, active });
      if (active) {
        updateEdge(event.clientX, event.clientY);
        setDropTarget(slotAt(event.clientX, event.clientY));
      }
    };
    const finish = (event: PointerEvent): void => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      const current = dragRef.current;
      setDrag(null);
      setDropTarget(null);
      edge.current = { x: 0, y: 0 };
      showEl()?.classList.remove('dragging');
      if (!current?.active) return;
      dragEndedAt.current = Date.now();
      if (event.type === 'pointercancel') return;
      const target = slotAt(event.clientX, event.clientY);
      const overTray = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-tray]');
      if (target) putItem(current.itemId, target);
      else if (overTray && findItem(stateRef.current, current.itemId)) {
        onChange(removeItem(stateRef.current, current.itemId), `${nameOf(current.itemId)} — 진열에서 내렸어요`);
        setSelectedId(null);
      }
    };
    /* 끄는 중에는 손가락 움직임이 화면 스크롤로 바뀌지 않게 (passive:false 여야 막힘) */
    const blockScroll = (event: TouchEvent): void => {
      if (dragRef.current?.active && event.cancelable) event.preventDefault();
    };
    const blockMenu = (event: Event): void => {
      if (dragRef.current) event.preventDefault();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('touchmove', blockScroll, { passive: false });
    window.addEventListener('contextmenu', blockMenu);
    return () => {
      clearInterval(tick);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('touchmove', blockScroll);
      window.removeEventListener('contextmenu', blockMenu);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null]);

  useEffect(
    () => () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
    },
    [],
  );

  const dragItem = drag?.active ? catalog[drag.itemId] : undefined;

  const view = (
    <ShowroomView
      state={viewState}
      catalog={catalog}
      assetBasePath={assetBasePath}
      selectedProp={selectedProp}
      onPropPointerDown={startPropDrag}
      onPropAction={propAction}
      onBackgroundTap={() => setSelectedProp(null)}
      mode={readonly ? 'readonly' : editing ? 'edit' : 'view'}
      wallClass={wall.className}
      floorClass={floor.className}
      avatar={avatar}
      visitor={visitor}
      audio={audio}
      playing={playing}
      onAudioTap={onAudioTap}
      emptyHint={emptyHint}
      selectedId={selectedId}
      armed={armed}
      activeBay={activeBay}
      dropTarget={drag?.active ? dropTarget : null}
      onSlotTap={onSlotTap}
      onItemPointerDown={startDrag}
      onItemTap={onItemTap}
      onBayTap={(bay) => {
        if (placing) {
          placeCabinetAt(bay, placing);
          return;
        }
        setActiveBay(bay);
        setTargetBay((prev) => (prev === bay ? null : bay));
        setTab('cabinet');
      }}
      placing={placingInfo}
      onPlaceBay={(bay) => {
        if (placing) placeCabinetAt(bay, placing);
      }}
      expand={nextExpand ? { page: nextExpand.page, price: nextExpand.price } : null}
      onExpand={buyExpand}
    />
  );

  if (!editing || readonly) {
    return (
      <div className="dk-studio-wrap">
        {view}
      </div>
    );
  }

  const ownedLight = (id: string) => owns(shopId('lt', id));

  return (
    <div className="dk-studio-wrap editing">
      {view}

      <div className="dk-drawer">
        <div className="dk-drawer-sel" role="status">
          {selectedProp && PROP_MAP[selectedProp] ? (
            <span>
              <b>{PROP_MAP[selectedProp].name}</b> 고름 — 끌어서 옮기고, 소품 위 버튼으로 크기·방향·앞뒤를 바꿔요
              <button type="button" className="dk-mini-btn ghost" onClick={() => setSelectedProp(null)}>
                다 했어요
              </button>
            </span>
          ) : selectedId ? (
            <>
              <b>{nameOf(selectedId)}</b> 고름 — 옮길 자리를 누르거나 끌어 놓아요
              {selectedMod ? (
                <span className="dk-mod-ctl" role="group" aria-label="굿즈 미세 조절">
                  <button type="button" className="dk-mini-btn" onClick={() => onChange(setItemMod(state, selectedId, { s: selectedMod.s - 0.1 }))} aria-label="조금 작게">
                    －
                  </button>
                  <span className="v">크기 {Math.round(selectedMod.s * 100)}%</span>
                  <button type="button" className="dk-mini-btn" onClick={() => onChange(setItemMod(state, selectedId, { s: selectedMod.s + 0.1 }))} aria-label="조금 크게">
                    ＋
                  </button>
                  <button type="button" className={`dk-mini-btn${selectedMod.f ? ' main' : ''}`} onClick={() => onChange(setItemMod(state, selectedId, { f: !selectedMod.f }))} aria-pressed={selectedMod.f} title="좌우 반전">
                    ⇋ 반전
                  </button>
                  <button type="button" className="dk-mini-btn" onClick={() => onChange(setItemMod(state, selectedId, { dx: selectedMod.dx - 3 }))} aria-label="왼쪽으로">
                    ←
                  </button>
                  <button type="button" className="dk-mini-btn" onClick={() => onChange(setItemMod(state, selectedId, { dx: selectedMod.dx + 3 }))} aria-label="오른쪽으로">
                    →
                  </button>
                  <button type="button" className="dk-mini-btn ghost" onClick={() => onChange(setItemMod(state, selectedId, { s: 1, f: false, dx: 0 }))}>
                    초기화
                  </button>
                </span>
              ) : null}
              <button
                type="button"
                className="dk-mini-btn"
                onClick={() => {
                  onChange(removeItem(state, selectedId), `${nameOf(selectedId)} — 진열에서 내렸어요`);
                  setSelectedId(null);
                }}
              >
                진열에서 내리기
              </button>
              <button type="button" className="dk-mini-btn ghost" onClick={() => setSelectedId(null)}>
                취소
              </button>
            </>
          ) : armed ? (
            <>
              <b>
                {armed.bay + 1}번 진열장 빈자리
              </b>
              를 골랐어요 — 아래 내 굿즈에서 놓을 것을 누르세요
            </>
          ) : (
            <span>
              진열 {shown.size}/{totalSlots}자리 · 내 굿즈를 진열장으로 끌어다 놓거나(휴대폰은 꾹 눌러서 끌기), 빈자리를 누르고 굿즈를 고르세요
              {shown.size >= totalSlots && nextExpand ? (
                <button type="button" className="dk-mini-btn gold" onClick={buyExpand}>
                  꽉 찼어요 · 새 화면 사기 <Dp value={nextExpand.price} />
                </button>
              ) : null}
            </span>
          )}
        </div>

        <div className="dk-drawer-tabs" role="tablist" aria-label="진열 꾸미기">
          {(
            [
              ['tray', `내 굿즈 ${items.length}`],
              ['deco', placedProps.length > 0 ? `룸 소품 ${placedProps.length}` : '룸 소품'],
              ['cabinet', '진열장'],
              ['light', '조명'],
              ['wall', '벽·바닥'],
            ] as [DrawerTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="dk-drawer-body">
          {tab === 'tray' ? (
            <div data-tray="">
              <div className="dk-drawer-tools">
                <div className="dk-chips">
                  {(
                    [
                      ['all', `전체 ${items.length}`],
                      ['goods', `굿즈 ${countOf('goods')}`],
                      ['mini', `미니어처 ${countOf('mini')}`],
                      ['char', `피규어 ${countOf('char')}`],
                      ['off', `안 올린 것 ${items.length - shown.size}`],
                    ] as [TrayFilter, string][]
                  ).map(([id, label]) => (
                    <button key={id} type="button" className={filter === id ? 'on' : undefined} onClick={() => setFilter(id)}>
                      {label}
                    </button>
                  ))}
                </div>
                <span className="grow" />
                <button
                  type="button"
                  className="dk-mini-btn main"
                  onClick={() => {
                    const ids = items.filter((item) => item.kind !== 'char' || shown.has(item.id)).map((item) => item.id);
                    const ordered = [...ids.filter((id) => shown.has(id)), ...ids.filter((id) => !shown.has(id))];
                    onChange(autoArrange(state, ordered, isBig, (id) => items.find((item) => item.id === id)?.price ?? 0), '큰 피규어는 좌대·스테이지에, 나머지는 선반 아래부터 진열했어요');
                    setSelectedId(null);
                  }}
                >
                  ✨ 자동 진열
                </button>
                <button type="button" className="dk-mini-btn" onClick={() => onChange({ ...state, labels: !state.labels })} aria-pressed={Boolean(state.labels)}>
                  🏷 이름표 {state.labels ? '끄기' : '켜기'}
                </button>
                <button
                  type="button"
                  className="dk-mini-btn"
                  onClick={() => onChange({ ...state, bays: state.bays.map((bay) => ({ ...bay, items: bay.items.map(() => null) })) }, '진열장을 모두 비웠어요')}
                >
                  모두 내리기
                </button>
              </div>
              {items.length === 0 ? (
                <div className="dk-empty">
                  <b>아직 진열할 굿즈가 없어요</b>
                  <br />
                  덕지 스토어에서 산 굿즈가 여기에 모여요. [굿즈 → 미니어처 공방]에서 굿즈 사진으로 미니어처를 만들어 올릴 수도 있어요.
                </div>
              ) : tray.length === 0 ? (
                <p className="dk-empty">{filter === 'off' ? '전부 진열 중이에요!' : '이 종류는 아직 없어요.'}</p>
              ) : (
                <div className="dk-tray">
                  {tray.map((item) => {
                    const on = shown.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={['dk-tray-item', on ? 'on' : '', selectedId === item.id ? 'sel' : ''].filter(Boolean).join(' ')}
                        onClick={() => {
                          if (recentlyDragged()) return;
                          if (armed || !on) {
                            putItem(item.id, armed);
                            return;
                          }
                          setSelectedId((prev) => (prev === item.id ? null : item.id));
                          reveal(item.id);
                        }}
                        onPointerDown={(event) => startDrag(item.id, event)}
                        aria-label={on ? `${item.name} — ${whereOf(item.id)}에 진열 중, 눌러서 옮기기` : `${item.name} 진열하기`}
                        aria-pressed={on ? selectedId === item.id : undefined}
                      >
                        {on ? <em className="where">{whereOf(item.id)}</em> : null}
                        <span className="art">
                          <img src={item.image} alt="" draggable={false} loading="lazy" className={item.kind === 'badge' ? 'is-badge' : undefined} />
                        </span>
                        <span className="nm">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {tab === 'cabinet' ? (
            <div>
              {placingInfo ? (
                <div className="dk-place-panel" role="status">
                  <p>
                    <b>{placingInfo.name}</b>
                    {josa(placingInfo.name, '을/를').slice(placingInfo.name.length)} 어느 칸에 놓을까요? 진열실에서 칸을 눌러도 돼요.
                  </p>
                  <div className="dk-place-bays">
                    {state.bays.map((bay, index) => {
                      const count = bayItemCount(state, index);
                      const same = bay.cabinet === placingInfo.cabinetId;
                      const overflow = Math.max(0, count - capacityOf(placingInfo.cabinetId));
                      return (
                        <button
                          key={index}
                          type="button"
                          className={['dk-place-bay', placingInfo.recommended === index ? 'rec' : ''].filter(Boolean).join(' ')}
                          disabled={same}
                          onClick={() => placeCabinetAt(index, placingInfo.cabinetId)}
                        >
                          <b>
                            {index + 1}번 칸{placingInfo.recommended === index ? ' · 추천' : ''}
                          </b>
                          <span>{CABINET_MAP[bay.cabinet]?.name}</span>
                          <small>{same ? '이미 이 진열장이에요' : count === 0 ? '비어 있음 — 바로 놓아요' : overflow > 0 ? `굿즈 ${count}개 중 ${overflow}개는 내 굿즈로` : `굿즈 ${count}개는 그대로 옮겨요`}</small>
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" className="dk-mini-btn ghost" onClick={() => setPlacing(null)}>
                    취소
                  </button>
                </div>
              ) : targetBay !== null && state.bays[targetBay] ? (
                <div className="dk-place-panel target" role="status">
                  <p>
                    <b>{targetBay + 1}번 칸</b>({CABINET_MAP[state.bays[targetBay].cabinet]?.name} · 굿즈 {bayItemCount(state, targetBay)}개)에 놓을 진열장을 고르세요. 굿즈는 새 진열장으로 옮겨요.
                  </p>
                  <button type="button" className="dk-mini-btn ghost" onClick={() => setTargetBay(null)}>
                    칸 선택 풀기
                  </button>
                </div>
              ) : (
                <p className="dk-place-hint">진열장을 누르면 비어 있는 원목 칸에 먼저 놓여요. 빈 칸이 없으면 놓을 칸을 물어봐요. 특정 칸을 바꾸려면 진열실 위쪽의 칸 이름표를 먼저 누르세요.</p>
              )}
              <div className="dk-shopgrid">
                {CABINETS.map((cabinet) => {
                  const sid = shopId('cb', cabinet.id);
                  const have = owns(sid);
                  const used = usedIn(cabinet.id);
                  const inTarget = targetBay !== null && state.bays[targetBay]?.cabinet === cabinet.id;
                  return (
                    <button
                      key={cabinet.id}
                      type="button"
                      className={['dk-scard2', placing === cabinet.id || inTarget ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')}
                      onClick={() => {
                        if (inTarget) return;
                        if (!have) {
                          onBuy(sid, targetBay !== null ? { bay: targetBay } : undefined);
                          return;
                        }
                        chooseCabinet(cabinet.id);
                      }}
                    >
                      <span className={`pv cab-pv cab-${cabinet.kind}`} aria-hidden="true">
                        <i />
                      </span>
                      <b>{cabinet.name}</b>
                      <small>{cabinet.desc}</small>
                      <span className="st">
                        {inTarget ? '✓ 이 칸에 있음' : have ? (targetBay !== null ? `${targetBay + 1}번 칸에 놓기` : '놓기') : <Dp value={cabinet.price} />}
                      </span>
                      {used.length > 0 ? <span className="used">{used.join('·')}번 칸 사용 중</span> : null}
                      {cabinet.badge && !have ? <em className={`badge b-${cabinet.badge}`}>{cabinet.badge}</em> : null}
                    </button>
                  );
                })}
                {maxBays < MAX_BAYS
                  ? (() => {
                      const next = nextExpand;
                      if (!next) return null;
                      return (
                        <button type="button" className="dk-scard2 expand" onClick={() => onBuy(shopId('ex', next.id))}>
                          <span className="pv plus" aria-hidden="true">
                            ＋
                          </span>
                          <b>새 화면 사기</b>
                          <small>
                            {next.page}번째 화면 · 진열장 {maxBays}칸 → {Math.min(MAX_BAYS, maxBays + BAYS_PER_PAGE)}칸
                          </small>
                          <span className="st">
                            <Dp value={next.price} />
                          </span>
                        </button>
                      );
                    })()
                  : null}
              </div>
            </div>
          ) : null}

          {tab === 'light' ? (
            <div>
              <div className="dk-shopgrid">
                {LIGHTS.map((item) => {
                  const have = ownedLight(item.id);
                  const current = state.light === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={['dk-scard2', current ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')}
                      onClick={() => (have ? onChange({ ...state, light: item.id }, `${josa(item.name, '으로/로')} 바꿨어요`) : onBuy(shopId('lt', item.id)))}
                    >
                      <span className={`pv light-pv light-${item.kind}`} style={{ '--led': state.ledColor } as VarStyle} aria-hidden="true">
                        <i />
                        <i />
                      </span>
                      <b>{item.name}</b>
                      <small>{item.desc}</small>
                      <span className="st">{current ? '✓ 켜짐' : have ? '켜기' : <Dp value={item.price} />}</span>
                      {item.badge && !have ? <em className={`badge b-${item.badge}`}>{item.badge}</em> : null}
                    </button>
                  );
                })}
              </div>
              {light.colorable ? (
                <div className="dk-led-colors">
                  <span>LED 색</span>
                  {LED_COLORS.map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      className={state.ledColor.toLowerCase() === color.hex ? 'on' : undefined}
                      style={{ '--c': color.hex } as VarStyle}
                      onClick={() => onChange({ ...state, ledColor: color.hex })}
                      aria-label={`LED ${color.name}`}
                      title={color.name}
                    />
                  ))}
                  <label className="custom" title="직접 고르기">
                    <input type="color" value={state.ledColor} onChange={(event) => onChange({ ...state, ledColor: event.target.value })} aria-label="LED 색 직접 고르기" />
                  </label>
                </div>
              ) : (
                <p className="dk-fineprint">LED 선반 조명·RGB 네온은 LED 색을 마음대로 고를 수 있어요.</p>
              )}
            </div>
          ) : null}

          {tab === 'deco' ? (
            <div className="dk-deco">
              <p className="dk-deco-hint">
                <b>미니룸 꾸미기</b>
                소품을 눌러 방에 꺼내고, 진열실 아무 데나 끌어다 놓아요. 방에 놓은 소품을 누르면 크기·방향·진열장 앞뒤를 바꿀 수 있어요.
              </p>
              <div className="dk-deco-grid">
                {PROPS.map((def) => {
                  const sid = shopId('pr', def.id);
                  const have = owns(sid);
                  const placed = placedPropIds.has(def.id);
                  return (
                    <button
                      key={def.id}
                      type="button"
                      className={['dk-deco-card', placed ? 'placed' : '', have ? '' : 'locked', selectedProp === def.id ? 'on' : ''].filter(Boolean).join(' ')}
                      onClick={() => (have ? addProp(def.id) : onBuy(sid))}
                      aria-label={have ? (placed ? `${def.name} — 방에서 찾기` : `${def.name} 방에 꺼내기`) : `${def.name} 사기`}
                    >
                      {def.badge && !have ? <em className="badge">{def.badge}</em> : null}
                      {placed ? <em className="here">방에 있음</em> : null}
                      <span className="pv" aria-hidden="true">
                        <img src={propImageUrl(assetBasePath, def.image)} alt="" loading="lazy" draggable={false} />
                      </span>
                      <b>{def.name}</b>
                      <span className="st">{placed ? '찾기' : have ? '꺼내기' : <Dp value={SHOP_ITEM_MAP[sid]?.price ?? def.price} />}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {tab === 'wall' ? (
            <div>
              <p className="dk-label">벽</p>
              <div className="dk-shopgrid small">
                {wallpapers.map((item) => {
                  const sid = shopId('wp', item.id);
                  const have = owns(sid);
                  const current = item.id === wall.id;
                  return (
                    <button key={item.id} type="button" className={['dk-scard2', current ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')} onClick={() => (have ? onWall(item.id) : onBuy(sid))}>
                      <span className={`pv wall-pv ${item.className}`} aria-hidden="true" />
                      <b>{item.name}</b>
                      <span className="st">{current ? '✓ 적용 중' : have ? '적용' : <Dp value={SHOP_ITEM_MAP[sid]?.price ?? 0} />}</span>
                    </button>
                  );
                })}
              </div>
              <p className="dk-label">바닥</p>
              <div className="dk-shopgrid small">
                {floors.map((item) => {
                  const sid = shopId('fl', item.id);
                  const have = owns(sid);
                  const current = item.id === floor.id;
                  return (
                    <button key={item.id} type="button" className={['dk-scard2', current ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')} onClick={() => (have ? onFloor(item.id) : onBuy(sid))}>
                      <span className={`pv floor-pv ${item.className}`} aria-hidden="true" />
                      <b>{item.name}</b>
                      <span className="st">{current ? '✓ 적용 중' : have ? '적용' : <Dp value={SHOP_ITEM_MAP[sid]?.price ?? 0} />}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="dk-drawer-foot">
          <span className="tiny">진열은 바로 저장돼요</span>
          <button type="button" className="dk-btn sm main" onClick={onDone}>
            꾸미기 끝
          </button>
        </div>
      </div>

      {dragItem ? (
        <div className={`dk-drag-ghost${drag?.touch ? ' touch' : ''}`} style={{ left: drag?.x, top: drag?.y }} aria-hidden="true">
          <img src={dragItem.image} alt="" />
        </div>
      ) : null}
    </div>
  );
}
