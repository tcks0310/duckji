/* =====================================================================
   덕룸 진열장 쇼룸 — 진열장 · 조명 · 칸 늘리기 · 배치 규칙
   ---------------------------------------------------------------------
   · 쇼룸 = 정면에서 보는 진열장 벽. 칸(bay)마다 진열장 하나, 진열장마다 선반·자리.
   · 기본 원목 선반 3칸은 무료. 진열장·조명·벽·바닥·칸 늘리기는 덕포인트 상품.
   · 상점 id: cb:<진열장> · lt:<조명> · ex:<칸> · wp:<벽> · fl:<바닥>
   ===================================================================== */

import type { SeasonalKey, ShopBadge } from './duckroomData';
import { josa } from './duckroomData';
import { AUDIO_FURNITURE_MAP } from './audioFurniture';
import { PROP_MAP } from './propCatalog';

export type CabinetKind = 'wood' | 'glass' | 'black' | 'pedestal' | 'stage' | 'acrylic' | 'turn360' | 'dome' | 'neon' | 'float' | 'astep';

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
  /* -------------------- 단독 진열대 (쇼케이스) 라인업 -------------------- */
  { id: 'pedestal', name: '뮤지엄 좌대 + 유리돔', desc: '최애 하나만 주인공으로', price: 3500, kind: 'pedestal', shelves: [1], big: true },
  { id: 'turn360', name: '360° 회전 턴테이블 좌대', desc: '조명을 받으며 천천히 도는 회전 좌대', price: 5500, badge: 'HOT', kind: 'turn360', shelves: [1], big: true },
  { id: 'dome', name: '뮤지엄 프리미엄 원형 유리돔', desc: '황금 테두리 원형 돔 + 대리석 좌대', price: 6500, badge: 'NEW', kind: 'dome', shelves: [1], big: true },
  { id: 'neon', name: 'LED 네온 엣지 단독 쇼케이스', desc: '네온 테두리가 빛나는 1점 전용 쇼케이스', price: 6000, badge: 'NEW', kind: 'neon', shelves: [1], big: true },
  { id: 'float', name: '플로팅 반중력 거치대', desc: '공중에 떠 있는 듯한 마그네틱 단독 거치대', price: 7000, badge: '한정', kind: 'float', shelves: [1], big: true },
  { id: 'astep', name: '아크릴 계단형 3단 스탠드', desc: '뱃지·키링을 계단처럼 쌓는 투명 스탠드', price: 4000, kind: 'astep', shelves: [1, 1, 1] },
];

export const CABINET_MAP: Record<string, CabinetDef> = Object.fromEntries(CABINETS.map((item) => [item.id, item]));

export type LightKind = 'basic' | 'warm' | 'led' | 'spot' | 'rgb' | 'dawn' | 'moon' | 'crystal' | 'fairy' | 'snowfall';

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
  season?: SeasonalKey;
}

export const LIGHTS: LightDef[] = [
  { id: 'basic', name: '기본 실내등', desc: '밝고 평평한 기본 조명', price: 0, kind: 'basic', ambient: 0 },
  { id: 'warm', name: '웜 다운라이트', desc: '천장에서 내려오는 따뜻한 빛', price: 3000, kind: 'warm', ambient: 0.32 },
  { id: 'led', name: 'LED 선반 조명', desc: '선반마다 LED 바 · 색 고르기', price: 4000, kind: 'led', ambient: 0.5, colorable: true, badge: 'HOT' },
  { id: 'spot', name: '갤러리 스포트라이트', desc: '어두운 방, 굿즈에만 빛 기둥', price: 5000, kind: 'spot', ambient: 0.72 },
  { id: 'rgb', name: 'RGB 네온 쇼케이스', desc: '색이 흐르는 네온 + LED', price: 6000, kind: 'rgb', ambient: 0.62, colorable: true, badge: 'NEW' },
  { id: 'dawn', name: '빈티지 스탠드 램프', desc: '성수 카페 감성 황동 스탠드 · 색 고르기', price: 3500, kind: 'dawn', ambient: 0.38, colorable: true },
  { id: 'moon', name: '달빛 루나 조명', desc: '푸른 달빛이 내려앉는 밤 진열실', price: 4500, kind: 'moon', ambient: 0.56 },
  { id: 'crystal', name: '크리스탈 샹들리에', desc: '반짝반짝 빛 조각이 흩어지는 프리미엄 샹들리에', price: 5500, badge: '한정', kind: 'crystal', ambient: 0.46 },
  { id: 'fairy', name: '트리 전구 가랜드', desc: '진열장마다 알전구 줄이 반짝 · 색 고르기', price: 3500, badge: '시즌', kind: 'fairy', ambient: 0.44, colorable: true, season: 'winter2026' },
  { id: 'snowfall', name: '눈 내리는 조명', desc: '푸른 겨울빛 아래 진열실에 함박눈', price: 4500, badge: '시즌', kind: 'snowfall', ambient: 0.5, season: 'winter2026' },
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
/** 한 화면에 들어가는 진열장 칸 수 — 화면 단위로 사고 넘깁니다 (휴대폰 홈 화면처럼) */
export const BAYS_PER_PAGE = 3;
/** 최대 화면 수 (기본 1화면 + 유료 3화면) */
export const MAX_PAGES = 4;
export const MAX_BAYS = BAYS_PER_PAGE * MAX_PAGES;

/**
 * 화면 늘리기 — 한 번 사면 진열장 3칸짜리 화면이 통째로 하나 더 생깁니다.
 * 가격은 여기서만 바꾸면 상점·서버 검증에 함께 반영돼요.
 */
export const PAGE_EXPANSIONS: { id: string; page: number; name: string; price: number }[] = [
  { id: 'page2', page: 2, name: '진열실 화면 늘리기 (2번째 화면)', price: 12000 },
  { id: 'page3', page: 3, name: '진열실 화면 늘리기 (3번째 화면)', price: 15000 },
  { id: 'page4', page: 4, name: '진열실 화면 늘리기 (4번째 화면)', price: 18000 },
];

/** v4·v5에서 한 칸씩 팔던 칸 늘리기 — 더는 팔지 않지만, 산 사람은 그대로 1칸씩 인정 */
export const LEGACY_BAY_EXPANSIONS: { id: string; bay: number; name: string; price: number }[] = [
  { id: 'bay4', bay: 4, name: '진열 칸 늘리기 (4번째 칸)', price: 5000 },
  { id: 'bay5', bay: 5, name: '진열 칸 늘리기 (5번째 칸)', price: 5000 },
  { id: 'bay6', bay: 6, name: '진열 칸 늘리기 (6번째 칸)', price: 7000 },
];

/** 보유한 화면·칸 늘리기로 계산한 칸 수 (ownsShopItem: 'ex:page2' 같은 상점 id를 받음) */
export function maxBaysFor(ownsShopItem: (shopItemId: string) => boolean): number {
  const pages = PAGE_EXPANSIONS.filter((item) => ownsShopItem(`ex:${item.id}`)).length;
  const legacy = LEGACY_BAY_EXPANSIONS.filter((item) => ownsShopItem(`ex:${item.id}`)).length;
  return Math.min(MAX_BAYS, BASE_BAYS + pages * BAYS_PER_PAGE + legacy);
}

/** 지금 칸 수에서 다음으로 살 수 있는 화면 (없으면 undefined) — 화면은 순서대로만 삽니다 */
export function nextPageExpansion(ownsShopItem: (shopItemId: string) => boolean): (typeof PAGE_EXPANSIONS)[number] | undefined {
  return PAGE_EXPANSIONS.find((item) => !ownsShopItem(`ex:${item.id}`));
}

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
  /** 진열한 굿즈별 미세 조절 — 크기(s) · 좌우 반전(f) · 좌우 위치(dx %) */
  mods?: Record<string, ItemMod>;
  /** 진열실 오디오 가구 — 보유한 가구만 배치, 유튜브 ID로 재생 */
  audio?: ShowroomAudio;
  /** 룸 소품 — 싸이월드 미니룸처럼 진열실 아무 데나 놓는 장식 (뒤에 있을수록 앞에 그려짐) */
  props?: RoomProp[];
}

/** 오디오 가구 배치 상태 */
export interface ShowroomAudio {
  furniture: string;
  youtubeId?: string;
  /** 방 안에 보이기 */
  visible?: boolean;
}

/**
 * 진열실에 놓은 룸 소품 하나.
 * x = 칸 단위 가로 위치 (0 = 1번 칸 왼쪽 끝, 1.5 = 2번 칸 가운데) — 화면을 늘려도, 휴대폰에서도 같은 자리.
 * y = 진열실 위에서부터 % (소품 발끝 기준) · s = 크기 배율 · f = 좌우 반전 · back = 진열장 뒤로
 */
export interface RoomProp {
  id: string;
  x: number;
  y: number;
  s: number;
  f?: boolean;
  back?: boolean;
}

/** 한 방에 놓을 수 있는 룸 소품 수 */
export const MAX_ROOM_PROPS = 24;
export const PROP_SCALE_MIN = 0.6;
export const PROP_SCALE_MAX = 1.8;

/** 소품 위치·크기를 진열실 안으로 정리 (바깥 값·이상한 값 방어) */
export function clampRoomProp(prop: RoomProp, bays: number): RoomProp {
  const num = (value: unknown, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
  return {
    id: prop.id,
    x: Math.round(Math.min(Math.max(0.04, bays - 0.04), Math.max(0.04, num(prop.x, 0.5))) * 1000) / 1000,
    y: Math.round(Math.min(100, Math.max(12, num(prop.y, 92))) * 10) / 10,
    s: Math.round(Math.min(PROP_SCALE_MAX, Math.max(PROP_SCALE_MIN, num(prop.s, 1))) * 100) / 100,
    ...(prop.f ? { f: true } : {}),
    ...(prop.back ? { back: true } : {}),
  };
}

/** 진열장 안 아이템 하나의 미세 조절값 */
export interface ItemMod {
  /** 크기 0.6 ~ 1.8 */
  s: number;
  /** 좌우 반전 */
  f: boolean;
  /** 좌우 미세 이동 (-18 ~ 18 %) */
  dx: number;
}

export const DEFAULT_MOD: ItemMod = { s: 1, f: false, dx: 0 };

export function itemMod(state: ShowroomState, itemId: string): ItemMod {
  const mod = state.mods?.[itemId];
  if (!mod) return DEFAULT_MOD;
  return {
    s: Math.min(1.8, Math.max(0.6, Number(mod.s) || 1)),
    f: Boolean(mod.f),
    dx: Math.min(18, Math.max(-18, Number(mod.dx) || 0)),
  };
}

/** 아이템 미세 조절 — 진열 중인 아이템만 보관 */
export function setItemMod(state: ShowroomState, itemId: string, patch: Partial<ItemMod>): ShowroomState {
  if (!findItem(state, itemId)) return state;
  const current = itemMod(state, itemId);
  const next: ItemMod = {
    s: Math.min(1.8, Math.max(0.6, Math.round((patch.s ?? current.s) * 100) / 100)),
    f: patch.f ?? current.f,
    dx: Math.min(18, Math.max(-18, Math.round((patch.dx ?? current.dx) * 10) / 10)),
  };
  return { ...state, mods: { ...(state.mods ?? {}), [itemId]: next } };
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
  /* 크리스마스 룸 소품 — 진열장 앞 바닥에 */
  props: [
    { id: 'p_bigtree', x: 0.24, y: 100, s: 0.72 },
    { id: 'p_gifttower', x: 0.99, y: 99.5, s: 0.8 },
    { id: 'p_candles', x: 1.5, y: 99.6, s: 0.8 },
    { id: 'p_snowduck', x: 2.02, y: 99.5, s: 0.82 },
  ],
};

export interface NormalizeOptions {
  maxBays: number;
  ownsCabinet: (cabinetId: string) => boolean;
  ownsLight: (lightId: string) => boolean;
  /** 진열할 수 있는(=가진) 아이템인지 */
  canShow: (itemId: string) => boolean;
  /** 오디오 가구 보유 여부 (없으면 허용) */
  ownsFurniture?: (furnitureId: string) => boolean;
  /** 룸 소품 보유 여부 (없으면 모르는 소품만 걸러요) */
  ownsProp?: (propId: string) => boolean;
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
  /* 미세 조절(크기·반전·위치)은 실제로 진열 중인 아이템만 남깁니다 */
  const mods: Record<string, ItemMod> = {};
  if (source.mods && typeof source.mods === 'object') {
    Object.keys(source.mods).forEach((itemId) => {
      if (!seen[itemId]) return;
      const mod = source.mods?.[itemId];
      if (!mod || typeof mod !== 'object') return;
      mods[itemId] = {
        s: Math.min(1.8, Math.max(0.6, Number(mod.s) || 1)),
        f: Boolean(mod.f),
        dx: Math.min(18, Math.max(-18, Number(mod.dx) || 0)),
      };
    });
  }
  /* 룸 소품 — 아는 소품 · 가진 소품 · 한 종류에 하나 · 최대 개수 */
  const props: RoomProp[] = [];
  if (Array.isArray(source.props)) {
    const seenProps: Record<string, true> = {};
    source.props.forEach((raw) => {
      if (props.length >= MAX_ROOM_PROPS || !raw || typeof raw !== 'object' || typeof raw.id !== 'string') return;
      if (seenProps[raw.id] || !PROP_MAP[raw.id] || (options.ownsProp && !options.ownsProp(raw.id))) return;
      seenProps[raw.id] = true;
      props.push(clampRoomProp(raw, bays.length));
    });
  }
  return {
    bays,
    light,
    ledColor,
    labels: Boolean(source.labels),
    mods: Object.keys(mods).length > 0 ? mods : undefined,
    audio: normalizeAudio(source.audio, options),
    ...(props.length > 0 ? { props } : {}),
  };
}

/** 오디오 가구 상태 정리 — 모르는 가구·미보유 가구는 버립니다 */
function normalizeAudio(input: ShowroomAudio | undefined, options: NormalizeOptions): ShowroomAudio | undefined {
  if (!input || typeof input !== 'object' || typeof input.furniture !== 'string') return undefined;
  if (!AUDIO_FURNITURE_MAP[input.furniture]) return undefined;
  if (options.ownsFurniture && !options.ownsFurniture(input.furniture)) return undefined;
  const youtubeId = typeof input.youtubeId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(input.youtubeId) ? input.youtubeId : undefined;
  return { furniture: input.furniture, youtubeId, visible: input.visible !== false };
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
  return { ...state, bays: state.bays.map((bay) => ({ ...bay, items: bay.items.slice() })), mods: state.mods ? { ...state.mods } : undefined };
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
/** 칸에 진열된 굿즈 수 */
export function bayItemCount(state: ShowroomState, bayIndex: number): number {
  return state.bays[bayIndex]?.items.filter(Boolean).length ?? 0;
}

/** 아무것도 안 바뀌는 '빈 칸' — 무료 원목 선반이면서 진열한 굿즈가 없는 첫 칸 (없으면 -1) */
export function freeBay(state: ShowroomState): number {
  return state.bays.findIndex((bay) => bay.cabinet === 'wood' && bay.items.every((id) => !id));
}

/** 진열장을 놓을 때 추천 칸: 빈 칸 → 굿즈가 없는 칸 → 굿즈가 가장 적은 원목 칸 (모두 아니면 -1) */
export function recommendedBay(state: ShowroomState, cabinetId: string): number {
  const free = freeBay(state);
  if (free >= 0) return free;
  const empty = state.bays.findIndex((bay) => bay.cabinet !== cabinetId && bay.items.every((id) => !id));
  if (empty >= 0) return empty;
  let best = -1;
  state.bays.forEach((bay, index) => {
    if (bay.cabinet !== 'wood') return;
    if (best < 0 || bayItemCount(state, index) < bayItemCount(state, best)) best = index;
  });
  return best;
}

/** 진열장을 칸에 세운 결과를 사람이 읽는 문장으로 */
export function cabinetSwapMessage(before: ShowroomState, bayIndex: number, cabinetId: string, returned: string[]): string {
  const next = CABINET_MAP[cabinetId];
  const prev = CABINET_MAP[before.bays[bayIndex]?.cabinet ?? ''];
  const parts = [`${bayIndex + 1}번 칸에 ${josa(next?.name ?? '진열장', '을/를')} 세웠어요`];
  if (prev && prev.id !== cabinetId && prev.price > 0) parts.push(`원래 있던 ${josa(prev.name, '은/는')} 가진 진열장에 그대로 있어요`);
  const moved = bayItemCount(before, bayIndex) - returned.length;
  if (moved > 0 && prev && prev.id !== cabinetId) parts.push(`굿즈 ${moved}개는 새 진열장으로 옮겼어요`);
  if (returned.length > 0) parts.push(`${returned.length}개는 자리가 모자라 내 굿즈로 돌아갔어요`);
  return parts.join(' · ');
}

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
