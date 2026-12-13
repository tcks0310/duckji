'use client';

/* =====================================================================
   덕룸 진열장 쇼룸
   · ShowroomView   : 정면 진열장 벽 (벽 · 바닥 · 진열장 · 조명 · 덕캐)
   · ShowroomStudio : 쇼룸 + 꾸미기 서랍 (보관함 · 진열장 · 조명 · 벽·바닥) + 끌어 놓기
   ===================================================================== */

import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarLook, CatalogItem, FloorDef, WallpaperDef } from '../../data/duckroomData';
import type { ShowroomState, SlotRef } from '../../data/showroomCatalog';
import {
  BAY_EXPANSIONS,
  CABINETS,
  CABINET_MAP,
  LED_COLORS,
  LIGHTS,
  LIGHT_MAP,
  MAX_BAYS,
  autoArrange,
  displayedIds,
  findItem,
  firstEmpty,
  placeAt,
  removeItem,
  setCabinet,
} from '../../data/showroomCatalog';
import { SHOP_ITEM_MAP, shopId } from '../../data/shopCatalog';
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
}

export function ShowroomView({
  state,
  catalog,
  mode,
  wallClass,
  floorClass,
  avatar,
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
}: ShowroomViewProps) {
  const light = LIGHT_MAP[state.light] ?? LIGHTS[0];
  const editing = mode === 'edit';
  const [hop, setHop] = useState(0);
  const hopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (hopTimer.current) clearTimeout(hopTimer.current);
  }, []);
  const style: VarStyle = { '--ambient': light.ambient, '--led': state.ledColor, '--bays': state.bays.length };
  const isEmpty = state.bays.every((bay) => bay.items.every((id) => !id || !catalog[id]));

  return (
    <div className={`dk-show light-${light.kind} mode-${mode}${state.labels ? ' labels' : ''}`} style={style}>
      <div className="dk-show-track">
        <div className={`dk-show-wall ${wallClass}`} aria-hidden="true" />
        <div className={`dk-show-floor ${floorClass}`} aria-hidden="true" />
        <div className="dk-show-dim" aria-hidden="true" />
        {plaque ? <div className="dk-show-plaque">{plaque}</div> : null}
        {isEmpty && !editing && emptyHint ? <div className="dk-show-empty">{emptyHint}</div> : null}

        {state.bays.map((bay, bayIndex) => {
          const cabinet = CABINET_MAP[bay.cabinet] ?? CABINETS[0];
          let cursor = 0;
          return (
            <div key={bayIndex} className={`dk-bay${activeBay === bayIndex && editing ? ' active' : ''}`}>
              {light.kind === 'spot' ? <i className="beam" aria-hidden="true" /> : null}
              {light.kind === 'warm' ? <i className="downlight" aria-hidden="true" /> : null}
              {editing ? (
                <button type="button" className="dk-bay-tag" onClick={() => onBayTap?.(bayIndex)} aria-pressed={activeBay === bayIndex}>
                  {bayIndex + 1} · {cabinet.name}
                </button>
              ) : null}
              <div className={`dk-cab cab-${cabinet.kind}`}>
                {cabinet.kind === 'pedestal' ? <i className="plinth" aria-hidden="true" /> : null}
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
                              <img src={item.image} alt="" draggable={false} loading="lazy" />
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
    </div>
  );
}

/* ------------------------------ 쇼룸 + 꾸미기 서랍 ------------------------------ */

type DrawerTab = 'tray' | 'cabinet' | 'light' | 'wall';
type TrayFilter = 'all' | 'goods' | 'mini' | 'char' | 'off';

interface DragState {
  itemId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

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
}: ShowroomStudioProps) {
  const [tab, setTab] = useState<DrawerTab>('tray');
  const [filter, setFilter] = useState<TrayFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [armed, setArmed] = useState<SlotRef | null>(null);
  const [activeBay, setActiveBay] = useState<number>(0);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropTarget, setDropTarget] = useState<SlotRef | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!editing) {
      setSelectedId(null);
      setArmed(null);
    }
  }, [editing]);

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

  const nameOf = (itemId: string): string => catalog[itemId]?.name ?? '아이템';

  /* 아이템을 자리로 (자리 지정 없으면 첫 빈자리) */
  const putItem = (itemId: string, ref?: SlotRef | null): void => {
    const current = stateRef.current;
    const target = ref ?? firstEmpty(current, isBig(itemId));
    if (!target) {
      onChange(current, '빈자리가 없어요. 진열장을 바꾸거나 칸을 늘려 보세요');
      return;
    }
    const wasShown = Boolean(findItem(current, itemId));
    onChange(placeAt(current, itemId, target), wasShown ? undefined : `${josa(nameOf(itemId), '을/를')} 진열했어요`);
    setSelectedId(null);
    setArmed(null);
  };

  const onSlotTap = (ref: SlotRef): void => {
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

  /* ---------- 끌어 놓기 ---------- */
  const startDrag = (itemId: string, event: ReactPointerEvent<HTMLElement>): void => {
    if (event.button > 0) return;
    setDrag({ itemId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, active: false });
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
    const move = (event: PointerEvent): void => {
      setDrag((prev) => {
        if (!prev) return prev;
        const active = prev.active || Math.abs(event.clientX - prev.startX) + Math.abs(event.clientY - prev.startY) > 6;
        return { ...prev, x: event.clientX, y: event.clientY, active };
      });
      setDropTarget(slotAt(event.clientX, event.clientY));
    };
    const up = (event: PointerEvent): void => {
      setDrag((prev) => {
        if (prev?.active) {
          const target = slotAt(event.clientX, event.clientY);
          const overTray = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-tray]');
          if (target) putItem(prev.itemId, target);
          else if (overTray && findItem(stateRef.current, prev.itemId)) {
            onChange(removeItem(stateRef.current, prev.itemId), `${nameOf(prev.itemId)} — 진열에서 내렸어요`);
            setSelectedId(null);
          }
        }
        return null;
      });
      setDropTarget(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null]);

  const dragItem = drag?.active ? catalog[drag.itemId] : undefined;

  const view = (
    <ShowroomView
      state={state}
      catalog={catalog}
      mode={readonly ? 'readonly' : editing ? 'edit' : 'view'}
      wallClass={wall.className}
      floorClass={floor.className}
      avatar={avatar}
      emptyHint={emptyHint}
      selectedId={selectedId}
      armed={armed}
      activeBay={activeBay}
      dropTarget={drag?.active ? dropTarget : null}
      onSlotTap={onSlotTap}
      onItemPointerDown={startDrag}
      onItemTap={onItemTap}
      onBayTap={(bay) => {
        setActiveBay(bay);
        setTab('cabinet');
      }}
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
          {selectedId ? (
            <>
              <b>{nameOf(selectedId)}</b> 고름 — 옮길 자리를 누르거나 끌어 놓아요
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
              진열 {shown.size}/{totalSlots}자리 · 내 굿즈를 진열장으로 끌어다 놓거나, 빈자리를 누르고 굿즈를 고르세요
            </span>
          )}
        </div>

        <div className="dk-drawer-tabs" role="tablist" aria-label="진열 꾸미기">
          {(
            [
              ['tray', `내 굿즈 ${items.length}`],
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
                          <img src={item.image} alt="" draggable={false} loading="lazy" />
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
              <div className="dk-chips bays" role="radiogroup" aria-label="바꿀 칸">
                {state.bays.map((bay, index) => (
                  <button key={index} type="button" role="radio" aria-checked={activeBay === index} className={activeBay === index ? 'on' : undefined} onClick={() => setActiveBay(index)}>
                    {index + 1}번 칸 · {CABINET_MAP[bay.cabinet]?.name}
                  </button>
                ))}
              </div>
              <div className="dk-shopgrid">
                {CABINETS.map((cabinet) => {
                  const sid = shopId('cb', cabinet.id);
                  const have = owns(sid);
                  const current = state.bays[activeBay]?.cabinet === cabinet.id;
                  return (
                    <button
                      key={cabinet.id}
                      type="button"
                      className={['dk-scard2', current ? 'on' : '', have ? '' : 'locked'].filter(Boolean).join(' ')}
                      onClick={() => {
                        if (current) return;
                        if (!have) {
                          onBuy(sid, { bay: activeBay });
                          return;
                        }
                        const result = setCabinet(state, activeBay, cabinet.id);
                        onChange(result.state, result.returned.length > 0 ? `${activeBay + 1}번 칸을 ${josa(cabinet.name, '으로/로')} 바꿨어요 · ${result.returned.length}개는 보관함으로` : `${activeBay + 1}번 칸을 ${josa(cabinet.name, '으로/로')} 바꿨어요`);
                      }}
                    >
                      <span className={`pv cab-pv cab-${cabinet.kind}`} aria-hidden="true">
                        <i />
                      </span>
                      <b>{cabinet.name}</b>
                      <small>{cabinet.desc}</small>
                      <span className="st">{current ? '✓ 이 칸에 있음' : have ? '이 칸에 놓기' : <Dp value={cabinet.price} />}</span>
                      {cabinet.badge && !have ? <em className={`badge b-${cabinet.badge}`}>{cabinet.badge}</em> : null}
                    </button>
                  );
                })}
                {maxBays < MAX_BAYS
                  ? (() => {
                      const next = BAY_EXPANSIONS.find((item) => item.bay === maxBays + 1);
                      if (!next) return null;
                      return (
                        <button type="button" className="dk-scard2 expand" onClick={() => onBuy(shopId('ex', next.id))}>
                          <span className="pv plus" aria-hidden="true">
                            ＋
                          </span>
                          <b>진열 칸 늘리기</b>
                          <small>
                            {maxBays}칸 → {maxBays + 1}칸 (최대 {MAX_BAYS}칸)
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
        <div className="dk-drag-ghost" style={{ left: drag?.x, top: drag?.y }} aria-hidden="true">
          <img src={dragItem.image} alt="" />
        </div>
      ) : null}
    </div>
  );
}
