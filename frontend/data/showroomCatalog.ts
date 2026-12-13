/* =====================================================================
   덕룸 진열장 쇼룸 — 진열장 · 조명 · 칸 늘리기 · 배치 규칙
   ---------------------------------------------------------------------
   · 쇼룸 = 정면에서 보는 진열장 벽. 칸(bay)마다 진열장 하나, 진열장마다 선반·자리.
   · 기본 원목 선반 3칸은 무료. 진열장·조명·벽·바닥·칸 늘리기는 덕포인트 상품.
   · 상점 id: cb:<진열장> · lt:<조명> · ex:<칸> · wp:<벽> · fl:<바닥>
   ===================================================================== */

import type { ShopBadge } from './duckroomData';

export type CabinetKind = 'wood' | 'glass' | 'black' | 'pedestal' | 'stage' | 'acrylic';

export interface CabinetDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  badge?: ShopBadge;
  kind: CabinetKind;
  /** 위 → 아래 선반마다 자리 수 */
  shelves: number[];
  /** 큰 피규어용 자리인지 (자동 진열이 큰 굿즈부터 여기에 놓음) */
  big?: boolean;
}

export const CABINETS: CabinetDef[] = [
  { id: 'wood', name: '원목 오픈 선반', desc: '기본 지급 · 3단 9자리', price: 0, kind: 'wood', shelves: [3, 3, 3] },
  { id: 'glass', name: '유리 장식장', desc: '먼지 걱정 없는 4단 유리장 · 12자리', price: 3000, kind: 'glass', shelves: [3, 3, 3, 3], badge: 'HOT' },
  { id: 'black', name: '블랙 미러 진열장', desc: '거울 뒷판 + 블랙 프레임 · 4단 12자리', price: 4500, kind: 'black', shelves: [3, 3, 3, 3], badge: 'NEW' },
  { id: 'acrylic', name: '아크릴 벽선반', desc: '키링·뱃지·미니 굿즈용 5단 20자리', price: 2500, kind: 'acrylic', shelves: [4, 4, 4, 4, 4] },
  { id: 'stage', name: '대형 피규어 스테이지', desc: '큰 피규어 3개를 계단식으로', price: 4000, kind: 'stage', shelves: [1, 2], big: true },
  { id: 'pedestal', name: '뮤지엄 좌대 + 유리돔', desc: '최애 하나만 주인공으로', price: 3500, kind: 'pedestal', shelves: [1], big: true },
];

export const CABINET_MAP: Record<string, CabinetDef> = Object.fromEntries(CABINETS.map((item) => [item.id, item]));

export type LightKind = 'basic' | 'warm' | 'led' | 'spot' | 'rgb';

export interface LightDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  badge?: ShopBadge;
  kind: LightKind;
  /** 방 전체를 어둡게 하는 정도 0~1 (조명이 돋보이게) */
  ambient: number;
  /** LED 색을 고를 수 있는지 */
  colorable?: boolean;
}

export const LIGHTS: LightDef[] = [
  { id: 'basic', name: '기본 실내등', desc: '밝고 평평한 기본 조명', price: 0, kind: 'basic', ambient: 0 },
  { id: 'warm', name: '웜 다운라이트', desc: '천장에서 내려오는 따뜻한 빛', price: 3000, kind: 'warm', ambient: 0.32 },
  { id: 'led', name: 'LED 선반 조명', desc: '선반마다 LED 바 · 색 고르기', price: 4000, kind: 'led', ambient: 0.5, colorable: true, badge: 'HOT' },
  { id: 'spot', name: '갤러리 스포트라이트', desc: '어두운 방, 굿즈에만 빛 기둥', price: 5000, kind: 'spot', ambient: 0.72 },
  { id: 'rgb', name: 'RGB 네온 쇼케이스', desc: '색이 흐르는 네온 + LED', price: 6000, kind: 'rgb', ambient: 0.62, colorable: true, badge: 'NEW' },
];

export const LIGHT_MAP: Record<string, LightDef> = Object.fromEntries(LIGHTS.map((item) => [item.id, item]));

export const LED_COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'white', name: '화이트', hex: '#f2f7ff' },
  { id: 'warm', name: '웜', hex: '#ffcf8a' },
  { id: 'gold', name: '덕지 골드', hex: '#ffd15c' },
  { id: 'ice', name: '아이스', hex: '#7fd6ff' },
  { id: 'pink', name: '핑크', hex: '#ff86c4' },
  { id: 'violet', name: '바이올렛', hex: '#b58cff' },
  { id: 'red', name: '레드', hex: '#ff5d5d' },
  { id: 'mint', name: '민트', hex: '#5ef2c2' },
];

/** 기본 칸 수 · 최대 칸 수 · 칸 늘리기 상품 */
export const BASE_BAYS = 3;
export const MAX_BAYS = 6;
export const BAY_EXPANSIONS: { id: string; bay: number; name: string; price: number }[] = [
  { id: 'bay4', bay: 4, name: '진열 칸 늘리기 (4번째 칸)', price: 5000 },
  { id: 'bay5', bay: 5, name: '진열 칸 늘리기 (5번째 칸)', price: 5000 },
  { id: 'bay6', bay: 6, name: '진열 칸 늘리기 (6번째 칸)', price: 7000 },
];

/* ------------------------------ 배치 상태 ------------------------------ */

export interface ShowroomBay {
  /** 진열장 id */
  cabinet: string;
  /** 자리마다 아이템 id (빈자리는 null). 길이 = 진열장 자리 수 */
  items: (string | null)[];
}

export interface ShowroomState {
  bays: ShowroomBay[];
  light: string;
  /** LED 색 (hex) */
  ledColor: string;
  /** 전시 라벨(이름표) 보이기 */
  labels?: boolean;
}

export interface SlotRef {
  bay: number;
  slot: number;
}

export function capacityOf(cabinetId: string): number {
  const cabinet = CABINET_MAP[cabinetId] ?? CABINETS[0];
  return cabinet.shelves.reduce((sum, count) => sum + count, 0);
}

/** 새 덕룸 — 무료 원목 선반 3칸, 진열한 것 없음. 실제 사용자는 모두 여기서 시작합니다. */
export const EMPTY_SHOWROOM: ShowroomState = {
  bays: [
    { cabinet: 'wood', items: [null, null, null, null, null, null, null, null, null] },
    { cabinet: 'wood', items: [null, null, null, null, null, null, null, null, null] },
    { cabinet: 'wood', items: [null, null, null, null, null, null, null, null, null] },
  ],
  light: 'basic',
  ledColor: '#ffd15c',
  labels: false,
};

/** 기본값 = 빈 덕룸 */
export const DEFAULT_SHOWROOM: ShowroomState = EMPTY_SHOWROOM;

/** 데모 주인(임성철)의 진열장 — 데모 데이터로 띄울 때만 씁니다. */
export const DEMO_SHOWROOM: ShowroomState = {
  bays: [
    { cabinet: 'glass', items: ['g994', 'c_ducksoon', 'g1384', 'g2471', null, 'c_duckji', 'g3125', null, null, null, null, null] },
    { cabinet: 'pedestal', items: ['g594'] },
    { cabinet: 'wood', items: ['g2890', null, null, 'g2005', null, null, 'g3513', null, null] },
  ],
  light: 'warm',
  ledColor: '#ffd15c',
  labels: false,
};

export interface NormalizeOptions {
  maxBays: number;
  ownsCabinet: (cabinetId: string) => boolean;
  ownsLight: (lightId: string) => boolean;
  /** 진열할 수 있는(=가진) 아이템인지 */
  canShow: (itemId: string) => boolean;
}

/**
 * 저장값·서버값 정리: 칸 수를 보유한 만큼 맞추고, 안 가진 진열장·조명은 기본으로,
 * 자리 수를 진열장에 맞추고, 없는 아이템·중복은 빼냅니다.
 */
export function normalizeShowroom(input: ShowroomState | null | undefined, options: NormalizeOptions): ShowroomState {
  const source = input && Array.isArray(input.bays) ? input : EMPTY_SHOWROOM;
  const seen: Record<string, true> = {};
  const bays: ShowroomBay[] = [];
  for (let index = 0; index < options.maxBays; index += 1) {
    const raw = source.bays[index];
    const cabinet = raw && CABINET_MAP[raw.cabinet] && options.ownsCabinet(raw.cabinet) ? raw.cabinet : 'wood';
    const size = capacityOf(cabinet);
    const items: (string | null)[] = [];
    for (let slot = 0; slot < size; slot += 1) {
      const id = raw?.items?.[slot];
      if (typeof id === 'string' && !seen[id] && options.canShow(id)) {
        seen[id] = true;
        items.push(id);
      } else {
        items.push(null);
      }
    }
    bays.push({ cabinet, items });
  }
  const light = LIGHT_MAP[source.light] && options.ownsLight(source.light) ? source.light : 'basic';
  const ledColor = /^#[0-9a-fA-F]{6}$/.test(source.ledColor ?? '') ? source.ledColor : LED_COLORS[2].hex;
  return { bays, light, ledColor, labels: Boolean(source.labels) };
}

export function displayedIds(state: ShowroomState): Set<string> {
  const set = new Set<string>();
  state.bays.forEach((bay) => bay.items.forEach((id) => id && set.add(id)));
  return set;
}

export function findItem(state: ShowroomState, itemId: string): SlotRef | null {
  for (let bay = 0; bay < state.bays.length; bay += 1) {
    const slot = state.bays[bay].items.indexOf(itemId);
    if (slot >= 0) return { bay, slot };
  }
  return null;
}

function clone(state: ShowroomState): ShowroomState {
  return { ...state, bays: state.bays.map((bay) => ({ ...bay, items: bay.items.slice() })) };
}

/** 아이템을 자리로 — 이미 진열된 아이템이면 자리를 맞바꿉니다 */
export function placeAt(state: ShowroomState, itemId: string, to: SlotRef): ShowroomState {
  const next = clone(state);
  const target = next.bays[to.bay];
  if (!target || to.slot < 0 || to.slot >= target.items.length) return state;
  const from = findItem(next, itemId);
  const occupant = target.items[to.slot];
  if (from) next.bays[from.bay].items[from.slot] = occupant ?? null;
  target.items[to.slot] = itemId;
  return next;
}

export function removeItem(state: ShowroomState, itemId: string): ShowroomState {
  const from = findItem(state, itemId);
  if (!from) return state;
  const next = clone(state);
  next.bays[from.bay].items[from.slot] = null;
  return next;
}

/** 첫 빈자리 (큰 자리를 원하면 큰 진열장부터) */
export function firstEmpty(state: ShowroomState, preferBig = false): SlotRef | null {
  const order = state.bays.map((bay, index) => ({ bay, index }));
  if (preferBig) order.sort((a, b) => Number(Boolean(CABINET_MAP[b.bay.cabinet]?.big)) - Number(Boolean(CABINET_MAP[a.bay.cabinet]?.big)));
  for (const { bay, index } of order) {
    const slot = bay.items.indexOf(null);
    if (slot >= 0) return { bay: index, slot };
  }
  return null;
}

/** 진열장 바꾸기 — 자리 수가 줄면 넘치는 아이템은 보관함으로 */
export function setCabinet(state: ShowroomState, bayIndex: number, cabinetId: string): { state: ShowroomState; returned: string[] } {
  const next = clone(state);
  const bay = next.bays[bayIndex];
  if (!bay) return { state, returned: [] };
  const size = capacityOf(cabinetId);
  const kept = bay.items.filter((id): id is string => Boolean(id));
  const items: (string | null)[] = Array.from({ length: size }, (_, index) => kept[index] ?? null);
  next.bays[bayIndex] = { cabinet: cabinetId, items };
  return { state: next, returned: kept.slice(size) };
}

/**
 * 보관함과 진열 중인 굿즈를 한 번에 정리합니다.
 * - 좌대·스테이지(큰 자리)에 이미 올라간 굿즈는 그대로 둡니다 (대표작은 사용자가 고른 것).
 * - 빈 큰 자리는 큰 굿즈 중 rank(가격 등)가 높은 순으로 채웁니다.
 * - 나머지는 모든 진열장의 아래 선반부터 고르게 채우고, 큰 굿즈가 먼저 아래 칸을 가져갑니다.
 */
export function autoArrange(
  state: ShowroomState,
  itemIds: string[],
  isBig: (itemId: string) => boolean,
  rank: (itemId: string) => number = () => 0,
): ShowroomState {
  const next = clone(state);
  const wanted = new Set(itemIds);
  const kept = new Set<string>();
  const bigSlots: SlotRef[] = [];
  const shelfSlots: SlotRef[] = [];
  const shelfLevels: SlotRef[][][] = [];
  next.bays.forEach((bay, bayIndex) => {
    const cabinet = CABINET_MAP[bay.cabinet] ?? CABINETS[0];
    if (cabinet.big) {
      bay.items = bay.items.map((id, slot) => {
        if (id && wanted.has(id) && !kept.has(id)) {
          kept.add(id);
          return id;
        }
        bigSlots.push({ bay: bayIndex, slot });
        return null;
      });
      return;
    }
    bay.items = bay.items.map(() => null);
    /* 아래 선반부터 (무거운 건 아래) */
    const levels: SlotRef[][] = [];
    let shelfStart = capacityOf(cabinet.id);
    for (let shelf = cabinet.shelves.length - 1; shelf >= 0; shelf -= 1) {
      shelfStart -= cabinet.shelves[shelf];
      const row: SlotRef[] = [];
      for (let i = 0; i < cabinet.shelves[shelf]; i += 1) row.push({ bay: bayIndex, slot: shelfStart + i });
      levels.push(row);
    }
    shelfLevels.push(levels);
  });
  /* 진열장 여러 개에 고르게: 모든 진열장의 맨 아래 선반 → 그 위 선반 … 순서 */
  const depth = Math.max(0, ...shelfLevels.map((levels) => levels.length));
  for (let level = 0; level < depth; level += 1) {
    shelfLevels.forEach((levels) => {
      if (levels[level]) shelfSlots.push(...levels[level]);
    });
  }
  const rest = itemIds.filter((id, index) => !kept.has(id) && itemIds.indexOf(id) === index);
  const byRank = (a: string, b: string): number => rank(b) - rank(a);
  const big = rest.filter(isBig).sort(byRank);
  const small = rest.filter((id) => !isBig(id));
  const put = (ref: SlotRef | undefined, id: string): boolean => {
    if (!ref) return false;
    next.bays[ref.bay].items[ref.slot] = id;
    return true;
  };
  const leftovers: string[] = [];
  [...big, ...small].forEach((id) => {
    if (isBig(id) && bigSlots.length > 0) put(bigSlots.shift(), id);
    else if (!put(shelfSlots.shift(), id)) leftovers.push(id);
  });
  leftovers.forEach((id) => {
    put(bigSlots.shift(), id);
  });
  return next;
}
