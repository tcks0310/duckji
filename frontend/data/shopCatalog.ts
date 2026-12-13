/* =====================================================================
   선물가게 카탈로그 — 덕포인트 상품 · 충전 상품 · BGM · 스킨 · 말풍선
   ---------------------------------------------------------------------
   · 1 덕포인트 = DP_KRW_RATE 원 (기본 1원). 가격표는 전부 포인트 단위입니다.
   · 상점 아이템 id 규칙: av: 덕캐 파츠·스티커 / cb: 진열장 / lt: 조명 / ex: 진열 칸 늘리기 /
     wp: 진열실 벽 / fl: 진열실 바닥 / ch: 캐릭터 피규어 / bgm: 배경음악 / skin: 덕룸 스킨 / bb: 말풍선
   · 가격이 0인 아이템은 기본 지급 — 보유 목록에 없어도 보유로 칩니다.
   ===================================================================== */

import { AVATAR_PARTS, AVATAR_STICKERS } from './avatarCatalog';
import { BAY_EXPANSIONS, CABINETS, LIGHTS } from './showroomCatalog';
import type {
  BgmTrack,
  BubbleStyle,
  ChargePack,
  HompySkin,
  MiniatureStyle,
  OwnedMap,
  ShopItem,
} from './duckroomData';
import { DEMO_CHARACTERS, FLOORS, WALLPAPERS } from './duckroomData';

/** 1 덕포인트가 몇 원인지 */
export const DP_KRW_RATE = 1;

export type ShopPrefix = 'av' | 'cb' | 'lt' | 'ex' | 'wp' | 'fl' | 'dc' | 'ch' | 'bgm' | 'skin' | 'bb';

export function shopId(prefix: ShopPrefix, id: string): string {
  return `${prefix}:${id}`;
}

export function splitShopId(itemId: string): { prefix: ShopPrefix; id: string } {
  const index = itemId.indexOf(':');
  return { prefix: itemId.slice(0, index) as ShopPrefix, id: itemId.slice(index + 1) };
}

/* ------------------------------ 충전 상품 ------------------------------ */

export const CHARGE_PACKS: ChargePack[] = [
  { id: 'p1000', krw: 1000, points: 1000, bonus: 0 },
  { id: 'p5000', krw: 5000, points: 5000, bonus: 0 },
  { id: 'p10000', krw: 10000, points: 10000, bonus: 300, tag: '+3%' },
  { id: 'p30000', krw: 30000, points: 30000, bonus: 1500, tag: '+5% 인기' },
  { id: 'p50000', krw: 50000, points: 50000, bonus: 3000, tag: '+6%' },
];

/* ------------------------------ 미니어처 변환 ------------------------------ */

export const MINIATURE_STYLE_INFO: Record<
  MiniatureStyle,
  { name: string; desc: string; price: number; needsServer: boolean }
> = {
  sticker: { name: '스티커', desc: '흰 테두리 스티커 느낌', price: 0, needsServer: false },
  pixel: { name: '도트 미니어처', desc: '레트로 게임 감성 도트', price: 300, needsServer: false },
  acrylic: { name: '아크릴 스탠드', desc: '투명 받침에 세운 아크릴', price: 500, needsServer: false },
  figure3d: { name: '3D 피규어', desc: 'AI가 입체로 만들어요 (서버 연결 필요)', price: 1500, needsServer: true },
};

/* ------------------------------ BGM ------------------------------ */

export const BGM_TRACKS: BgmTrack[] = [
  {
    id: 'walk',
    title: '덕지의 산책',
    artist: '덕룸 사운드',
    melody: [72, 76, 79, 81, 79, 76, 74, 76, 72, 76, 79, 84, 81, 79, 76, 74],
    bass: [48, 48, 53, 53, 55, 55, 52, 52],
    stepMs: 300,
    wave: 'triangle',
  },
  {
    id: 'seongsu',
    title: '성수동 골목길',
    artist: '덕룸 사운드',
    melody: [62, 66, 69, 71, 69, 66, 64, 0, 62, 64, 66, 69, 71, 69, 66, 0],
    bass: [50, 50, 47, 47, 43, 43, 45, 45],
    stepMs: 340,
    wave: 'sine',
  },
  {
    id: 'arcade',
    title: '네온 아케이드',
    artist: '8비트 덕후',
    melody: [
      72, 0, 72, 74, 76, 0, 79, 0, 76, 74, 72, 0, 67, 0, 72, 0,
      72, 0, 72, 74, 76, 0, 79, 81, 79, 76, 74, 72, 74, 0, 72, 0,
    ],
    bass: [48, 55, 48, 55, 53, 60, 55, 62, 48, 55, 48, 55, 53, 60, 55, 48],
    stepMs: 160,
    wave: 'square',
  },
  {
    id: 'waltz',
    title: '황금알 왈츠',
    artist: '수문장 악단',
    melody: [67, 71, 74, 72, 71, 69, 67, 0, 74, 71, 0, 0, 69, 72, 76, 74, 72, 71, 69, 71, 72, 71, 0, 0],
    bass: [43, 50, 48, 45, 43, 50, 45, 50, 48, 43, 45, 43],
    stepMs: 280,
    wave: 'triangle',
  },
  {
    id: 'rain',
    title: '비 오는 날 덕룸',
    artist: '새벽 감성',
    melody: [69, 72, 76, 74, 72, 71, 69, 0, 67, 69, 71, 72, 71, 67, 64, 0],
    bass: [45, 45, 41, 41, 43, 43, 40, 40],
    stepMs: 420,
    wave: 'sine',
  },
  {
    id: 'march',
    title: '순례길 행진곡',
    artist: '덕지순례단',
    melody: [
      60, 64, 67, 72, 67, 64, 60, 0, 62, 65, 69, 74, 69, 65, 62, 0,
      64, 67, 71, 76, 74, 72, 71, 69, 67, 0, 67, 0, 72, 0, 0, 0,
    ],
    bass: [48, 55, 50, 57, 52, 59, 55, 48, 48, 55, 50, 57, 52, 59, 55, 48],
    stepMs: 220,
    wave: 'triangle',
  },
];

const BGM_PRICE: Record<string, number> = { walk: 0, seongsu: 500, arcade: 500, waltz: 500, rain: 500, march: 500 };

/* ------------------------------ 스킨 · 말풍선 ------------------------------ */

/* 스킨 = 색·무늬 토큰. 새 스킨은 여기에 객체 하나만 추가하면 됩니다 (CSS 수정 불필요). */
export const HOMPY_SKINS: HompySkin[] = [
  {
    id: 'duckji',
    name: '덕지 버건디',
    desc: '덕지 대표 버건디 + 골드 (기본)',
    art: 'duckji.png',
    tokens: {
      bg: '#f6efe5', bgImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36'%3E%3Cpath d='M18 2l16 16-16 16L2 18z' fill='none' stroke='%23e8d9bf' stroke-width='1'/%3E%3Ccircle cx='18' cy='18' r='1.6' fill='%23d9c08f'/%3E%3C/svg%3E")`, bgSize: '36px 36px',
      surface: '#fffdf8', surface2: '#f7f0e6', line: '#e6d8c4',
      ink: '#2b1a1e', ink2: '#6a585b', ink3: '#9a8a8b',
      brand: '#631221', brand2: '#3d0a14', brandInk: '#fff3d6',
      accent: '#c9a24a', accentInk: '#2b1c00',
    },
  },
  {
    id: 'gallery',
    name: '화이트 갤러리',
    desc: '미술관처럼 하얗고 담백하게',
    tokens: {
      bg: '#f2f2ef', surface: '#ffffff', surface2: '#f6f6f3', line: '#e2e2dd',
      ink: '#1b1b1b', ink2: '#5c5c58', ink3: '#93938d',
      brand: '#1b1b1b', brand2: '#000000', brandInk: '#ffffff',
      accent: '#b08d57', accentInk: '#ffffff',
    },
  },
  {
    id: 'midnight',
    name: '미드나잇 컬렉터',
    desc: '밤샘 덕질용 어두운 남색 + 녹스',
    dark: true,
    art: 'nox.png',
    tokens: {
      bg: '#0c1020', bgImage: 'radial-gradient(circle at 20% 30%,rgba(255,255,255,.8) 0 1px,transparent 1.6px),radial-gradient(circle at 70% 80%,rgba(255,215,120,.7) 0 1.2px,transparent 2px)', bgSize: '46px 46px',
      surface: '#151a2e', surface2: '#1c2240', line: '#2b3258',
      ink: '#eef1ff', ink2: '#aab2d8', ink3: '#7a83ad',
      brand: '#1d2550', brand2: '#0a0f2c', brandInk: '#ffd15c',
      accent: '#ffd15c', accentInk: '#1a1400',
    },
  },
  {
    id: 'cherry',
    name: '체리 블라썸',
    desc: '흩날리는 꽃잎 + 덕순',
    art: 'ducksoon.png',
    tokens: {
      bg: '#fdebf1', bgImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cellipse cx='20' cy='22' rx='6' ry='3.4' transform='rotate(-30 20 22)' fill='%23f7b6cc'/%3E%3Cellipse cx='60' cy='58' rx='5' ry='3' transform='rotate(25 60 58)' fill='%23fbd0de'/%3E%3C/svg%3E")`, bgSize: '80px 80px',
      surface: '#fffafc', surface2: '#fdf0f5', line: '#f3d3df',
      ink: '#3a1b26', ink2: '#7a5462', ink3: '#a98794',
      brand: '#c9416f', brand2: '#8e2047', brandInk: '#ffffff',
      accent: '#ffb347', accentInk: '#3a1b00',
    },
  },
  {
    id: 'mint',
    name: '민트 초코',
    desc: '민트 줄무늬 + 초코 헤더',
    tokens: {
      bg: '#e2f4ee', bgImage: 'repeating-linear-gradient(90deg,#d3eee5 0 16px,transparent 16px 32px)',
      surface: '#ffffff', surface2: '#eef8f4', line: '#cfe7de',
      ink: '#24302c', ink2: '#56665f', ink3: '#86958e',
      brand: '#4b2e22', brand2: '#2c1912', brandInk: '#bff0dd',
      accent: '#2bb58c', accentInk: '#ffffff',
    },
  },
  {
    id: 'space',
    name: '스페이스 히어로',
    desc: '외계에서 온 로봇 수집가를 위한 우주 스킨',
    dark: true,
    tokens: {
      bg: '#130b28', bgImage: 'radial-gradient(circle at 20% 30%,rgba(255,255,255,.8) 0 1px,transparent 1.6px),radial-gradient(circle at 70% 80%,rgba(255,215,120,.7) 0 1.2px,transparent 2px)', bgSize: '38px 38px',
      surface: '#1b1236', surface2: '#251a47', line: '#3a2c66',
      ink: '#f4efff', ink2: '#bdb0e3', ink3: '#8a7db5',
      brand: '#c8102e', brand2: '#6e0818', brandInk: '#ffe27a',
      accent: '#ffd23f', accentInk: '#1c1300',
    },
  },
  {
    id: 'gold',
    name: '황금알 VIP',
    desc: '번쩍이는 골드 다마스크',
    tokens: {
      bg: '#f4e4b4', bgImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Cpath d='M24 4l20 20-20 20L4 24z' fill='none' stroke='%23d6b155' stroke-width='1.4'/%3E%3Ccircle cx='24' cy='24' r='3' fill='%23c89a2e'/%3E%3C/svg%3E")`, bgSize: '48px 48px',
      surface: '#fffaf0', surface2: '#fbf0d6', line: '#ead39a',
      ink: '#3a2a08', ink2: '#6e5a2c', ink3: '#9c8a5c',
      brand: '#7a5410', brand2: '#4a3206', brandInk: '#fff3c4',
      accent: '#e0a91f', accentInk: '#2a1c00',
    },
  },
];

const SKIN_PRICE: Record<string, { price: number; days?: number; badge?: ShopItem['badge'] }> = {
  duckji: { price: 0 },
  gallery: { price: 2000 },
  midnight: { price: 4500, badge: 'HOT' },
  cherry: { price: 3000 },
  mint: { price: 3000 },
  space: { price: 3500, badge: 'NEW' },
  gold: { price: 2000, days: 30, badge: '기간제' },
};

export const BUBBLE_STYLES: BubbleStyle[] = [
  { id: 'basic', name: '기본 말풍선', className: 'bb-basic' },
  { id: 'cloud', name: '뭉게구름', className: 'bb-cloud' },
  { id: 'heart', name: '하트 핑크', className: 'bb-heart' },
  { id: 'pixel', name: '도트 말풍선', className: 'bb-pixel' },
  { id: 'gold', name: '황금 말풍선', className: 'bb-gold' },
];

const BUBBLE_PRICE: Record<string, number> = { basic: 0, cloud: 500, heart: 700, pixel: 500, gold: 1000 };

/* ------------------------------ 방 꾸미기 가격 ------------------------------ */

const WALLPAPER_PRICE: Record<string, number> = { burgundy: 0, gallery: 2000, concrete: 2000, walnut: 2500, night: 3000, space: 3500 };
const FLOOR_PRICE: Record<string, number> = { oak: 0, marble: 2000, black: 2500, carpet: 2000 };

/** 덕지·덕순은 기본, 수문장 8종은 황금알을 얻으면 자동 해금되고 아니면 구매 */
const FIGURE_PRICE: Record<string, number> = {
  c_duckji: 0,
  c_ducksoon: 0,
  c_blaze: 1500,
  c_siren: 1500,
  c_kraken: 1500,
  c_peter: 1500,
  c_arc: 1500,
  c_nox: 1500,
  c_grimo: 1500,
  c_clow: 1500,
};

/* ------------------------------ 전체 상품 목록 ------------------------------ */

function buildShopItems(): ShopItem[] {
  const items: ShopItem[] = [];

  AVATAR_PARTS.forEach((part) => {
    items.push({
      id: shopId('av', part.id),
      category: 'minimi',
      name: part.name,
      desc: '덕캐 파츠',
      price: part.price,
      badge: part.badge,
    });
  });
  AVATAR_STICKERS.forEach((sticker) => {
    items.push({ id: shopId('av', sticker.id), category: 'minimi', name: `${sticker.name} 스티커`, desc: '덕캐 스티커 · 원하는 곳에 붙여요', price: sticker.price, badge: sticker.badge });
  });

  CABINETS.forEach((cabinet) => {
    items.push({ id: shopId('cb', cabinet.id), category: 'room', name: cabinet.name, desc: `진열장 · ${cabinet.desc}`, price: cabinet.price, badge: cabinet.badge });
  });
  BAY_EXPANSIONS.forEach((expansion) => {
    items.push({ id: shopId('ex', expansion.id), category: 'room', name: expansion.name, desc: '진열장을 하나 더 세울 수 있어요', price: expansion.price, giftable: false });
  });
  LIGHTS.forEach((light) => {
    items.push({ id: shopId('lt', light.id), category: 'light', name: light.name, desc: `조명 · ${light.desc}`, price: light.price, badge: light.badge });
  });
  WALLPAPERS.forEach((wp) => {
    items.push({ id: shopId('wp', wp.id), category: 'wall', name: wp.name, desc: `진열실 벽 · ${wp.desc}`, price: WALLPAPER_PRICE[wp.id] ?? 3000 });
  });
  FLOORS.forEach((fl) => {
    items.push({ id: shopId('fl', fl.id), category: 'wall', name: fl.name, desc: `진열실 바닥 · ${fl.desc}`, price: FLOOR_PRICE[fl.id] ?? 2000 });
  });
  DEMO_CHARACTERS.forEach((ch) => {
    items.push({ id: shopId('ch', ch.id), category: 'figure', name: `${ch.name} 피규어`, desc: '덕지 프렌즈 · 진열장에 세우는 피규어', price: FIGURE_PRICE[ch.id] ?? 1500 });
  });
  BGM_TRACKS.forEach((track) => {
    items.push({ id: shopId('bgm', track.id), category: 'bgm', name: track.title, desc: `BGM · ${track.artist}`, price: BGM_PRICE[track.id] ?? 500 });
  });
  HOMPY_SKINS.forEach((skin) => {
    const info = SKIN_PRICE[skin.id] ?? { price: 3000 };
    items.push({
      id: shopId('skin', skin.id),
      category: 'skin',
      name: info.days ? `${skin.name} (${info.days}일)` : skin.name,
      desc: `덕룸 스킨 · ${skin.desc}`,
      price: info.price,
      durationDays: info.days,
      badge: info.badge,
    });
  });
  BUBBLE_STYLES.forEach((bubble) => {
    items.push({ id: shopId('bb', bubble.id), category: 'bubble', name: bubble.name, desc: '덕캐 말풍선', price: BUBBLE_PRICE[bubble.id] ?? 500 });
  });

  return items;
}

export const SHOP_ITEMS: ShopItem[] = buildShopItems();

export const SHOP_ITEM_MAP: Record<string, ShopItem> = SHOP_ITEMS.reduce<Record<string, ShopItem>>((map, item) => {
  map[item.id] = item;
  return map;
}, {});

export const SHOP_CATEGORIES: { id: ShopItem['category'] | 'all'; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'room', label: '진열장' },
  { id: 'light', label: '조명' },
  { id: 'wall', label: '벽·바닥' },
  { id: 'minimi', label: '덕캐' },
  { id: 'figure', label: '피규어' },
  { id: 'bgm', label: 'BGM' },
  { id: 'skin', label: '스킨' },
  { id: 'bubble', label: '말풍선' },
];

/** 보유 여부 — 가격 0은 항상 보유, 기간제는 만료 전까지만 */
export function isOwned(owned: OwnedMap, itemId: string, now: number): boolean {
  const item = SHOP_ITEM_MAP[itemId];
  if (item && item.price === 0) return true;
  const entry = owned[itemId];
  if (!entry) return false;
  if (entry.expiresAt && now > 0 && entry.expiresAt < now) return false;
  return true;
}

/** 데모 방 주인이 이미 가진 아이템 */
export const DEMO_OWNED: OwnedMap = {
  'av:hat_cap': { acquiredAt: 1764000000000, source: 'purchase' },
  'av:outfit_jersey': { acquiredAt: 1764000000000, source: 'purchase' },
  'av:shoes_sneakers': { acquiredAt: 1764000000000, source: 'purchase' },
  'av:hand_lightstick': { acquiredAt: 1764000000000, source: 'gift' },
  'av:eyes_heart': { acquiredAt: 1764000000000, source: 'purchase' },
  'av:glasses_sun': { acquiredAt: 1764000000000, source: 'purchase' },
  'cb:glass': { acquiredAt: 1764000000000, source: 'purchase' },
  'cb:pedestal': { acquiredAt: 1764000000000, source: 'purchase' },
  'lt:warm': { acquiredAt: 1764000000000, source: 'purchase' },
  'av:st_star': { acquiredAt: 1764000000000, source: 'purchase' },
  'bgm:seongsu': { acquiredAt: 1764000000000, source: 'purchase' },
  'bb:cloud': { acquiredAt: 1764000000000, source: 'purchase' },
};

/** 스킨 토큰 → 루트에 거는 CSS 변수 */
export function skinStyle(skin: HompySkin): Record<string, string> {
  const t = skin.tokens;
  return {
    '--bg': t.bg,
    '--bg-img': t.bgImage ?? 'none',
    '--bg-size': t.bgSize ?? 'auto',
    '--paper': t.surface,
    '--paper-2': t.surface2,
    '--paper-3': t.surface2,
    '--line': t.line,
    '--line-2': t.line,
    '--ink': t.ink,
    '--ink-2': t.ink2,
    '--ink-3': t.ink3,
    '--brand': t.brand,
    '--brand-2': t.brand2,
    '--brand-ink': t.brandInk,
    '--accent': t.brand,
    '--accent-ink': t.brandInk,
    '--gold': t.accent,
    '--gold-ink': t.accentInk,
    'colorScheme': skin.dark ? 'dark' : 'light',
  };
}
