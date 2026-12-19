/* =====================================================================
   선물가게 카탈로그 — 덕포인트 상품 · 충전 상품 · BGM · 스킨 · 말풍선
   ---------------------------------------------------------------------
   · 1 덕포인트 = DP_KRW_RATE 원 (기본 1원). 가격표는 전부 포인트 단위입니다.
   · 상점 아이템 id 규칙: av: 덕캐 파츠·스티커 / cb: 진열장 / lt: 조명 / ex: 진열 칸 늘리기 /
     wp: 진열실 벽 / fl: 진열실 바닥 / ch: 캐릭터 피규어 / pr: 룸 소품 / bgm: 배경음악 / skin: 덕룸 스킨 / bb: 말풍선
   · 시즌 상품은 season 필드가 붙어 원래 탭과 '시즌 한정' 탭에 함께 나옵니다 (기간은 SEASONAL_INFO).
   · 가격이 0인 아이템은 기본 지급 — 보유 목록에 없어도 보유로 칩니다.
   ===================================================================== */

import { AVATAR_PARTS, AVATAR_STICKERS } from './avatarCatalog';
import { AUDIO_FURNITURE } from './audioFurniture';
import { BAYS_PER_PAGE, CABINETS, LIGHTS, PAGE_EXPANSIONS } from './showroomCatalog';
import { PROPS } from './propCatalog';
import type {
  BgmTrack,
  BubbleStyle,
  ChargePack,
  HompySkin,
  MiniatureStyle,
  OwnedMap,
  ShopItem,
} from './duckroomData';
import { DEMO_CHARACTERS, FLOORS, SEASONAL_INFO, WALLPAPERS } from './duckroomData';

/** 1 덕포인트가 몇 원인지 */
export const DP_KRW_RATE = 1;

export type ShopPrefix = 'av' | 'cb' | 'lt' | 'ex' | 'wp' | 'fl' | 'dc' | 'ch' | 'pr' | 'bgm' | 'skin' | 'bb' | 'af' | 'bd';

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
    mood: '기본 · 무료',
  },
  {
    id: 'seongsu',
    title: '성수동 골목길',
    artist: '덕룸 사운드',
    melody: [62, 66, 69, 71, 69, 66, 64, 0, 62, 64, 66, 69, 71, 69, 66, 0],
    bass: [50, 50, 47, 47, 43, 43, 45, 45],
    stepMs: 340,
    wave: 'sine',
    mood: '어쿠스틱 · 카페',
  },
  {
    id: 'lofi_night',
    title: '피규어와 함께하는 심야 Lo-Fi',
    artist: '덕룸 로파이 룸',
    melody: [57, 0, 60, 64, 0, 62, 60, 0, 57, 0, 55, 59, 62, 0, 64, 0, 60, 0, 57, 55, 0, 57, 60, 0],
    bass: [45, 45, 41, 41, 43, 43, 40, 40],
    stepMs: 380,
    wave: 'sine',
    mood: '☕ Lo-Fi · 심야',
  },
  {
    id: 'arcade',
    title: '네온 아케이드 칩튠',
    artist: '8비트 덕후',
    melody: [
      72, 0, 72, 74, 76, 0, 79, 0, 76, 74, 72, 0, 67, 0, 72, 0,
      72, 0, 72, 74, 76, 0, 79, 81, 79, 76, 74, 72, 74, 0, 72, 0,
    ],
    bass: [48, 55, 48, 55, 53, 60, 55, 62, 48, 55, 48, 55, 53, 60, 55, 48],
    stepMs: 160,
    wave: 'square',
    mood: '👾 8-bit · 오락실',
  },
  {
    id: 'synth_cyber',
    title: '사이버펑크 네온 신스웨이브',
    artist: '덕크라운 신스',
    melody: [69, 72, 76, 79, 76, 72, 74, 0, 69, 72, 77, 81, 79, 76, 74, 72, 0, 76, 79, 84, 81, 79, 76, 0],
    bass: [41, 41, 45, 45, 48, 48, 43, 43],
    stepMs: 210,
    wave: 'sawtooth',
    mood: '🌌 신스웨이브 · 네온',
  },
  {
    id: 'epic_duck',
    title: '에픽 오케스트라 — 덕후의 진군',
    artist: '덕지 필하모닉',
    melody: [60, 64, 67, 72, 71, 67, 64, 60, 62, 65, 69, 74, 72, 69, 65, 62, 64, 67, 71, 76, 74, 71, 67, 64],
    bass: [36, 36, 43, 43, 41, 41, 38, 38],
    stepMs: 250,
    wave: 'triangle',
    mood: '⚔️ 에픽 · 오케스트라',
  },
  {
    id: 'xmas_lofi',
    title: '크리스마스 캐롤 로파이',
    artist: '덕지 산타 합창단',
    melody: [64, 64, 64, 0, 64, 67, 64, 0, 69, 0, 64, 62, 60, 0, 0, 0, 62, 62, 62, 0, 62, 65, 62, 0, 67, 0, 62, 60, 59, 0, 0, 0],
    bass: [40, 45, 43, 43, 40, 45, 47, 47],
    stepMs: 320,
    wave: 'sine',
    mood: '🎄 시즌 · 크리스마스',
    season: 'winter2026',
  },
  {
    id: 'xmas_deck',
    title: '덱 더 홀스 8비트',
    artist: '덕룸 사운드 (전통 캐럴 편곡)',
    melody: [
      67, 0, 65, 64, 62, 0, 60, 0, 62, 0, 64, 0, 60, 0, 0, 0, 62, 64, 65, 62, 64, 0, 62, 60, 59, 0, 60, 0, 0, 0, 0, 0,
      67, 0, 65, 64, 62, 0, 60, 0, 62, 0, 64, 0, 60, 0, 0, 0, 62, 64, 65, 62, 64, 0, 62, 60, 59, 0, 60, 0, 0, 0, 0, 0,
    ],
    bass: [48, 43, 48, 43, 50, 43, 48, 48],
    stepMs: 190,
    wave: 'square',
    mood: '🎄 시즌 · 신나는 캐럴',
    season: 'winter2026',
  },
  {
    id: 'newyear_orgel',
    title: '새해 축전 오르골',
    artist: '덕룸 오르골',
    melody: [72, 76, 79, 84, 83, 79, 76, 72, 74, 77, 81, 86, 84, 81, 77, 74],
    bass: [48, 48, 55, 55, 50, 50, 53, 53],
    stepMs: 290,
    wave: 'triangle',
    mood: '🎆 시즌 · 새해 오르골',
    season: 'newyear2027',
  },
  {
    id: 'waltz',
    title: '황금알 왈츠',
    artist: '수문장 악단',
    melody: [67, 71, 74, 72, 71, 69, 67, 0, 74, 71, 0, 0, 69, 72, 76, 74, 72, 71, 69, 71, 72, 71, 0, 0],
    bass: [43, 50, 48, 45, 43, 50, 45, 50, 48, 43, 45, 43],
    stepMs: 280,
    wave: 'triangle',
    mood: '🎼 왈츠',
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
    mood: '🥾 행진곡',
  },
];

/** BGM 가격 — 덕포인트로 사는 음악 상품 (500P ~ 1,500P) */
export const BGM_PRICE: Record<string, number> = {
  walk: 0,
  seongsu: 500,
  lofi_night: 700,
  arcade: 900,
  synth_cyber: 1200,
  epic_duck: 1500,
  xmas_lofi: 900,
  xmas_deck: 900,
  newyear_orgel: 900,
  waltz: 500,
  march: 500,
};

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
  {
    id: 'retro',
    name: '레트로 도트',
    desc: '8비트 오락실 감성 픽셀 스킨',
    tokens: {
      bg: '#1b1030', bgImage: 'repeating-linear-gradient(0deg,rgba(255,255,255,.045) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(255,255,255,.045) 0 1px,transparent 1px 4px)', bgSize: '4px 4px',
      surface: '#241543', surface2: '#2e1b52', line: '#463273',
      ink: '#f6f0ff', ink2: '#c2b4e6', ink3: '#8f80b8',
      brand: '#6d2fb1', brand2: '#3a1166', brandInk: '#7dfcd2',
      accent: '#7dfcd2', accentInk: '#08231b',
    },
    dark: true,
  },
  {
    id: 'cyber',
    name: '사이버 네온',
    desc: '핑크·시안 네온이 흐르는 사이버 스킨',
    dark: true,
    tokens: {
      bg: '#07030f', bgImage: 'radial-gradient(circle at 12% 18%,rgba(255,60,200,.35),transparent 38%),radial-gradient(circle at 82% 62%,rgba(60,240,255,.3),transparent 42%),repeating-linear-gradient(90deg,rgba(120,80,255,.12) 0 1px,transparent 1px 48px)', bgSize: 'auto,auto,48px 48px',
      surface: '#120a20', surface2: '#1b1030', line: '#33205a',
      ink: '#f4f0ff', ink2: '#c0b3e6', ink3: '#8b7cb5',
      brand: '#ff3cc8', brand2: '#7a0a63', brandInk: '#ffffff',
      accent: '#3cf0ff', accentInk: '#04202a',
    },
  },
  {
    id: 'xmas',
    name: '메리 덕스마스',
    desc: '레드·그린 체크 위에 금빛 리본 — 크리스마스 시즌 스킨',
    season: 'winter2026',
    art: 'duckji.png',
    tokens: {
      bg: '#f7efe2',
      bgImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Cg opacity='.55'%3E%3Cpath d='M20 22c-5-6-11-4-10 2 3-1 4 3 7 2 0 2 2 2 3-4zm2 0c5-6 11-4 10 2-3-1-4 3-7 2 0 2-2 2-3-4z' fill='%232e8b57'/%3E%3Ccircle cx='19' cy='20' r='2.4' fill='%23d62839'/%3E%3Ccircle cx='23' cy='19.4' r='2.4' fill='%23d62839'/%3E%3C/g%3E%3Cg fill='none' stroke='%23d9b45a' stroke-width='1.3' opacity='.7'%3E%3Cpath d='M70 62v16M62 70h16M64.5 64.5l11 11M75.5 64.5l-11 11'/%3E%3C/g%3E%3C/svg%3E"), repeating-linear-gradient(90deg, rgba(198,40,40,.05) 0 12px, transparent 12px 24px), repeating-linear-gradient(0deg, rgba(46,139,87,.05) 0 12px, transparent 12px 24px)`,
      bgSize: '96px 96px, auto, auto',
      surface: '#fffdf7', surface2: '#f8efe1', line: '#ead8bd',
      ink: '#2a1614', ink2: '#6b5450', ink3: '#9b8580',
      brand: '#b3202e', brand2: '#1f5e3a', brandInk: '#fff4d6',
      accent: '#d9a92e', accentInk: '#2a1a00',
    },
  },
  {
    id: 'whitexmas',
    name: '화이트 크리스마스',
    desc: '화면 가득 함박눈이 내리는 하얀 겨울 스킨',
    season: 'winter2026',
    fx: 'snow',
    art: 'ducksoon.png',
    tokens: {
      bg: '#eaf3fb',
      bgImage: 'radial-gradient(circle at 20% 30%,rgba(255,255,255,.95) 0 2px,transparent 2.6px),radial-gradient(circle at 70% 75%,rgba(255,255,255,.9) 0 1.4px,transparent 2px),linear-gradient(#e4effa,#f4f8fc)',
      bgSize: '64px 64px, 42px 42px, auto',
      surface: '#ffffff', surface2: '#f1f6fb', line: '#d6e3ef',
      ink: '#1c2a3a', ink2: '#52647a', ink3: '#8796a8',
      brand: '#2d5d8f', brand2: '#183a5e', brandInk: '#ffffff',
      accent: '#f0c75e', accentInk: '#2a1a00',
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
  retro: { price: 4000, badge: 'NEW' },
  cyber: { price: 4500, badge: 'HOT' },
  xmas: { price: 3500, badge: '시즌' },
  whitexmas: { price: 3500, badge: '시즌' },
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

const WALLPAPER_PRICE: Record<string, number> = {
  burgundy: 0,
  gallery: 2000,
  concrete: 2000,
  walnut: 2500,
  night: 3000,
  space: 3500,
  retro: 3000,
  cyber: 4000,
  hanji: 2500,
  aurora: 3500,
  xmas: 3000,
  snowwin: 3500,
};
const FLOOR_PRICE: Record<string, number> = {
  oak: 0,
  marble: 2000,
  black: 2500,
  carpet: 2000,
  terrazzo: 2500,
  neon: 3500,
  sand: 2000,
  xmasrug: 2500,
  snow: 2500,
};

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
      season: part.season,
      name: part.season ? `${part.name} (${SEASONAL_INFO[part.season].name})` : part.name,
      desc: part.season ? `시즌 한정 · ${SEASONAL_INFO[part.season].desc}` : '덕캐 파츠',
      price: part.price,
      badge: part.badge,
    });
  });
  AVATAR_STICKERS.forEach((sticker) => {
    items.push({
      id: shopId('av', sticker.id),
      category: 'minimi',
      name: `${sticker.name} 스티커`,
      desc: '덕캐 스티커 · 원하는 곳에 붙여요',
      price: sticker.price,
      badge: sticker.badge,
      season: sticker.season,
    });
  });

  const SHOWCASE_KINDS = new Set(['pedestal', 'turn360', 'dome', 'neon', 'float', 'astep']);
  CABINETS.forEach((cabinet) => {
    items.push({
      id: shopId('cb', cabinet.id),
      category: SHOWCASE_KINDS.has(cabinet.kind) ? 'showcase' : 'room',
      name: cabinet.name,
      desc: `${SHOWCASE_KINDS.has(cabinet.kind) ? '단독 진열대' : '진열장'} · ${cabinet.desc}`,
      price: cabinet.price,
      badge: cabinet.badge,
    });
  });
  PAGE_EXPANSIONS.forEach((expansion) => {
    items.push({
      id: shopId('ex', expansion.id),
      category: 'room',
      name: expansion.name,
      desc: `옆으로 넘기는 화면이 하나 더 생겨요 · 진열장 ${BAYS_PER_PAGE}칸`,
      price: expansion.price,
      giftable: false,
    });
  });
  LIGHTS.forEach((light) => {
    items.push({ id: shopId('lt', light.id), category: 'light', name: light.name, desc: `조명 · ${light.desc}`, price: light.price, badge: light.badge, season: light.season });
  });
  WALLPAPERS.forEach((wp) => {
    items.push({ id: shopId('wp', wp.id), category: 'wall', name: wp.name, desc: `진열실 벽 · ${wp.desc}`, price: WALLPAPER_PRICE[wp.id] ?? 3000, season: wp.season, badge: wp.season ? '시즌' : undefined });
  });
  FLOORS.forEach((fl) => {
    items.push({ id: shopId('fl', fl.id), category: 'wall', name: fl.name, desc: `진열실 바닥 · ${fl.desc}`, price: FLOOR_PRICE[fl.id] ?? 2000, season: fl.season, badge: fl.season ? '시즌' : undefined });
  });
  PROPS.forEach((prop) => {
    items.push({ id: shopId('pr', prop.id), category: 'prop', name: prop.name, desc: `룸 소품 · ${prop.desc}`, price: prop.price, badge: prop.badge, season: prop.season });
  });
  DEMO_CHARACTERS.forEach((ch) => {
    items.push({ id: shopId('ch', ch.id), category: 'figure', name: `${ch.name} 피규어`, desc: '덕지 프렌즈 · 진열장에 세우는 피규어', price: FIGURE_PRICE[ch.id] ?? 1500 });
  });
  BGM_TRACKS.forEach((track) => {
    items.push({
      id: shopId('bgm', track.id),
      category: 'bgm',
      name: track.title,
      desc: `BGM · ${track.artist}`,
      price: BGM_PRICE[track.id] ?? 500,
      badge: track.season ? '시즌' : undefined,
      season: track.season,
    });
  });

  /* 오디오 가구 — 유튜브 연동 재생을 여는 유료 가구 */
  AUDIO_FURNITURE.forEach((furniture) => {
    items.push({
      id: shopId('af', furniture.id),
      category: 'audio',
      name: furniture.name,
      desc: `오디오 가구 · ${furniture.desc}`,
      price: furniture.price,
      badge: furniture.id === 'jukebox' ? 'HOT' : undefined,
      giftable: true,
    });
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
      season: skin.season,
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
  { id: 'showcase', label: '단독 진열대' },
  { id: 'light', label: '조명' },
  { id: 'wall', label: '벽·바닥' },
  { id: 'minimi', label: '덕캐' },
  { id: 'season', label: '시즌 한정' },
  { id: 'prop', label: '룸 소품' },
  { id: 'figure', label: '피규어' },
  { id: 'bgm', label: 'BGM' },
  { id: 'audio', label: '음악 가구' },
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
  'av:aura_sparkle': { acquiredAt: 1764000000000, source: 'reward' },
  'av:title_master': { acquiredAt: 1764000000000, source: 'reward' },
  'pr:p_bigtree': { acquiredAt: 1765600000000, source: 'purchase' },
  'pr:p_gifttower': { acquiredAt: 1765600000000, source: 'purchase' },
  'pr:p_candles': { acquiredAt: 1765600000000, source: 'gift' },
  'pr:p_snowduck': { acquiredAt: 1765600000000, source: 'purchase' },
  'pr:p_wreath': { acquiredAt: 1765600000000, source: 'purchase' },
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
