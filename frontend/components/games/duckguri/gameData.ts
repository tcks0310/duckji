/**
 * 덕구리(DUCKGURI) — 게임 데이터
 * 스테이지 4개, 과일/복주머니 점수표, 스프라이트, 팔레트, 사운드 악보를 모아 둔 모듈.
 * v2.2: 복주머니는 항상 좋은 것(보너스 · 멈춤 방울 · 과일 자석)만 나오고, 뱀은 없다.
 *       압정 대신 일정한 박자로 타오르는 사원 화로(불꽃)가 놓인다.
 * 렌더/엔진과 분리되어 있어 스테이지 추가·밸런스 조정은 이 파일만 고치면 된다.
 */

import type {
  DuckguriCharacter,
  FruitKind,
  SpritePalette,
} from './types';

/* ------------------------------------------------------------------ *
 * 화면 상수
 * ------------------------------------------------------------------ */

/** 논리 해상도 (캔버스 좌표계). CSS 로 확대/축소된다. */
export const CW = 640;
export const CH = 480;
/** 타일 한 칸 크기 */
export const T = 32;
/** 각 층의 바닥 y 좌표 (캔버스 px) */
export const ROWY: Record<number, number> = { 3: 72, 6: 160, 9: 248, 12: 336, 14: 448 };

/*
 * 물리 · 난이도 (v2.1 조정)
 * v1 은 캐릭터 판정 높이(PH 38)와 점프 높이(약 70px)를 합치면 층 사이 빈 공간(76px)보다 커서,
 * 위에 발판이 있는 곳에서는 점프할 때마다 머리가 천장에 부딪혀 바로 떨어졌다
 * (그래서 클로우를 뛰어넘거나 틈을 건너기가 거의 불가능했다).
 * v2.1 은 판정을 줄이고 점프 높이를 층 간격에 맞춰, 어디서 뛰어도 머리가 닿지 않는다.
 *   v1: GRAV 0.5 · JUMPV -8.6 · PW 22 · PH 38
 */
export const GRAV = 0.5;
/** 점프 초속 — 최고 높이 약 38px, 체공 약 24프레임 (PH 30 + 38 < 층 사이 76px) */
export const JUMPV = -6.4;
export const WALK = 2.6;
export const CLIMB = 1.9;
/** 플레이어 충돌 판정 (가로 × 세로) */
export const PW = 18;
export const PH = 30;

/** 적 · 함정 · 무적 시간 (v2.1 — 숫자만 바꾸면 난이도가 바뀐다. 괄호 안은 v1 값) */
export const BALANCE = {
  /** 클로우 속도 = base + 순회 × perLoop + 진행 스테이지 × perStage  (1.0 / 0.18 / 0.03) */
  clowSpeed: { base: 0.85, perLoop: 0.15, perStage: 0.02 },
  /** 충돌 판정 크기 (가로, 세로) — 그림보다 살짝 작게 잡아 억울하게 맞는 일을 줄인다 */
  clowBox: { w: 18, h: 18 }, // (26, 26)
  /** v2.2 화로 불꽃: 판정(가로, 세로)과 박자(프레임) — 꺼짐 → 깜빡 경고 → 활활 (불꽃일 때만 위험) */
  flameBox: { w: 16, h: 34 },
  brazier: { idle: 130, warn: 40, burn: 70, idlePerLoop: -12, idleMin: 80 },
  /** v2.2 복주머니: 멈춤 방울 / 과일 자석이 나올 확률과 지속 프레임, 자석 반경(px) — 나머지는 점수 보너스 */
  pouch: { bell: 0.25, magnet: 0.25, bellFrames: 300, magnetFrames: 330, magnetRadius: 150 },
  /** 맞은 뒤 무적 프레임 (60 = 1초)  (90) */
  invulnFrames: 120,
} as const;

/** localStorage 최고점수 키 (userId 가 있으면 `::userId` 가 붙는다) */
export const HISCORE_KEY = 'duckji_duckguri_highscore';
export const DEFAULT_ASSET_BASE_PATH = '/images/duckguri';
export const DEFAULT_CHARACTER: DuckguriCharacter = 'duckji';

/** 캐릭터별 이미지 파일명 (assetBasePath 뒤에 붙는다) */
export const DUCK_IMAGES: Record<DuckguriCharacter, { hero: string; face: string; label: string }> = {
  duckji: { hero: 'duckji.png', face: 'duckji_face.png', label: '덕지' },
  ducksoon: { hero: 'ducksoon.png', face: 'ducksoon_face.png', label: '덕순' },
};

/* ------------------------------------------------------------------ *
 * 스테이지 데이터
 * ------------------------------------------------------------------ */

export interface StageDef {
  name: string;
  /** 제한시간(초) */
  time: number;
  /** [행, [[시작열, 끝열], ...]] — 끝열 포함 */
  floors: Array<[number, Array<[number, number]>]>;
  /** [열, 위 행, 아래 행] */
  ladders: Array<[number, number, number]>;
  fruits: Array<{ c: number; r: number; kind: FruitKind }>;
  pots: Array<{ c: number; r: number }>;
  /** v2.2: 사원 화로 위치 (v2.1 까지는 압정 자리) */
  braziers: Array<{ c: number; r: number }>;
  clows: Array<{ c: number; r: number; a: number; b: number }>;
}

export const STAGES: StageDef[] = [
  {
    name: '밤의 사원',
    time: 100,
    floors: [[3, [[0, 7], [10, 19]]], [6, [[0, 3], [6, 14], [17, 19]]], [9, [[0, 8], [11, 19]]], [12, [[0, 4], [7, 15], [18, 19]]], [14, [[0, 9], [12, 19]]]],
    ladders: [[2, 3, 6], [11, 3, 6], [17, 3, 6], [2, 6, 9], [7, 6, 9], [12, 6, 9], [2, 9, 12], [7, 9, 12], [13, 9, 12], [2, 12, 14], [8, 12, 14], [14, 12, 14]],
    fruits: [{ c: 14, r: 6, kind: 'apple' }, { c: 18, r: 9, kind: 'cherry' }, { c: 4, r: 12, kind: 'strawberry' }, { c: 12, r: 14, kind: 'banana' }, { c: 9, r: 6, kind: 'egg' }, { c: 4, r: 9, kind: 'apple' }, { c: 18, r: 12, kind: 'cherry' }, { c: 5, r: 3, kind: 'apple' }, { c: 17, r: 14, kind: 'banana' }, { c: 5, r: 9, kind: 'strawberry' }, { c: 6, r: 3, kind: 'apple' }, { c: 5, r: 14, kind: 'egg' }, { c: 7, r: 3, kind: 'apple' }, { c: 14, r: 3, kind: 'cherry' }, { c: 18, r: 14, kind: 'strawberry' }],
    pots: [{ c: 12, r: 3 }, { c: 6, r: 6 }, { c: 11, r: 9 }, { c: 12, r: 12 }],
    braziers: [{ c: 16, r: 9 }, { c: 10, r: 12 }],
    clows: [{ c: 14, r: 3, a: 11, b: 18 }, { c: 11, r: 12, a: 8, b: 14 }],
  },
  {
    name: '금빛 회랑',
    time: 100,
    floors: [[3, [[0, 5], [8, 15], [18, 19]]], [6, [[0, 6], [9, 12], [15, 19]]], [9, [[0, 4], [7, 14], [17, 19]]], [12, [[0, 5], [8, 11], [14, 19]]], [14, [[0, 6], [9, 13], [16, 19]]]],
    ladders: [[2, 3, 6], [10, 3, 6], [15, 3, 6], [2, 6, 9], [12, 6, 9], [17, 6, 9], [2, 9, 12], [8, 9, 12], [14, 9, 12], [2, 12, 14], [9, 12, 14], [17, 12, 14]],
    fruits: [{ c: 4, r: 9, kind: 'apple' }, { c: 11, r: 12, kind: 'cherry' }, { c: 4, r: 14, kind: 'strawberry' }, { c: 13, r: 3, kind: 'banana' }, { c: 12, r: 14, kind: 'egg' }, { c: 5, r: 3, kind: 'apple' }, { c: 6, r: 14, kind: 'cherry' }, { c: 12, r: 3, kind: 'apple' }, { c: 18, r: 3, kind: 'banana' }, { c: 5, r: 14, kind: 'strawberry' }, { c: 4, r: 3, kind: 'apple' }, { c: 8, r: 3, kind: 'egg' }],
    pots: [{ c: 1, r: 3 }, { c: 11, r: 6 }, { c: 13, r: 9 }, { c: 16, r: 12 }],
    braziers: [{ c: 10, r: 9 }, { c: 4, r: 12 }, { c: 5, r: 6 }],
    clows: [{ c: 10, r: 9, a: 8, b: 13 }, { c: 11, r: 3, a: 9, b: 14 }, { c: 3, r: 6, a: 1, b: 5 }],
  },
  {
    name: '지하계 성문',
    time: 95,
    floors: [[3, [[0, 3], [6, 12], [15, 19]]], [6, [[0, 4], [7, 10], [13, 19]]], [9, [[0, 6], [9, 13], [16, 19]]], [12, [[0, 3], [6, 11], [14, 19]]], [14, [[0, 4], [7, 12], [15, 19]]]],
    ladders: [[2, 3, 6], [8, 3, 6], [15, 3, 6], [2, 6, 9], [9, 6, 9], [17, 6, 9], [2, 9, 12], [9, 9, 12], [17, 9, 12], [2, 12, 14], [9, 12, 14], [17, 12, 14]],
    fruits: [{ c: 13, r: 6, kind: 'apple' }, { c: 6, r: 9, kind: 'cherry' }, { c: 11, r: 12, kind: 'strawberry' }, { c: 7, r: 14, kind: 'banana' }, { c: 4, r: 6, kind: 'egg' }, { c: 13, r: 9, kind: 'apple' }, { c: 10, r: 3, kind: 'cherry' }, { c: 4, r: 14, kind: 'apple' }, { c: 17, r: 3, kind: 'banana' }, { c: 15, r: 14, kind: 'strawberry' }, { c: 6, r: 3, kind: 'apple' }, { c: 11, r: 3, kind: 'egg' }, { c: 11, r: 14, kind: 'apple' }, { c: 18, r: 3, kind: 'cherry' }, { c: 12, r: 14, kind: 'strawberry' }],
    pots: [{ c: 3, r: 3 }, { c: 10, r: 6 }, { c: 16, r: 9 }, { c: 3, r: 12 }, { c: 16, r: 6 }],
    braziers: [{ c: 11, r: 9 }, { c: 7, r: 12 }, { c: 4, r: 9 }, { c: 15, r: 12 }],
    clows: [{ c: 3, r: 9, a: 1, b: 5 }, { c: 16, r: 6, a: 14, b: 18 }, { c: 9, r: 3, a: 7, b: 11 }, { c: 16, r: 12, a: 15, b: 18 }],
  },
  {
    name: '덕크라운 신전',
    time: 90,
    floors: [[3, [[0, 2], [5, 9], [12, 16], [19, 19]]], [6, [[0, 5], [8, 11], [14, 19]]], [9, [[0, 3], [6, 9], [12, 17], [19, 19]]], [12, [[0, 4], [7, 12], [15, 19]]], [14, [[0, 3], [6, 9], [12, 16], [19, 19]]]],
    ladders: [[2, 3, 6], [9, 3, 6], [16, 3, 6], [2, 6, 9], [9, 6, 9], [17, 6, 9], [2, 9, 12], [9, 9, 12], [17, 9, 12], [2, 12, 14], [7, 12, 14], [16, 12, 14]],
    fruits: [{ c: 14, r: 6, kind: 'apple' }, { c: 12, r: 9, kind: 'cherry' }, { c: 4, r: 12, kind: 'strawberry' }, { c: 14, r: 14, kind: 'banana' }, { c: 11, r: 6, kind: 'egg' }, { c: 13, r: 3, kind: 'apple' }, { c: 12, r: 14, kind: 'cherry' }, { c: 12, r: 3, kind: 'apple' }, { c: 9, r: 14, kind: 'banana' }, { c: 7, r: 3, kind: 'strawberry' }, { c: 5, r: 3, kind: 'apple' }, { c: 13, r: 14, kind: 'egg' }, { c: 14, r: 3, kind: 'apple' }, { c: 6, r: 3, kind: 'cherry' }],
    pots: [{ c: 1, r: 3 }, { c: 8, r: 6 }, { c: 3, r: 9 }, { c: 15, r: 12 }, { c: 18, r: 6 }, { c: 16, r: 9 }],
    braziers: [{ c: 14, r: 9 }, { c: 11, r: 12 }, { c: 4, r: 6 }, { c: 7, r: 9 }],
    clows: [{ c: 9, r: 12, a: 8, b: 11 }, { c: 14, r: 9, a: 13, b: 16 }, { c: 16, r: 6, a: 15, b: 18 }, { c: 2, r: 6, a: 1, b: 4 }, { c: 17, r: 12, a: 16, b: 18 }],
  },
];

/* ------------------------------------------------------------------ *
 * 팔레트
 * ------------------------------------------------------------------ */

export interface StagePalette {
  sky1: string;
  sky2: string;
  hill: string;
  hill2: string;
  moon: string;
  glow: string;
  lantern: string;
  plat1: string;
  plat2: string;
  plat3: string;
  star: string;
  mist: string;
}

export const PALETTES: StagePalette[] = [
  { sky1: '#37195c', sky2: '#160a26', hill: '#2a1044', hill2: '#1d0b31', moon: '#ffe9a3', glow: 'rgba(248,201,68,.55)', lantern: '#e6533f', plat1: '#f8c944', plat2: '#a9741a', plat3: '#5c3a08', star: '#fff3d0', mist: 'rgba(140,90,220,.10)' },
  { sky1: '#3f1a44', sky2: '#1b0a1e', hill: '#341439', hill2: '#240c28', moon: '#ffe0b0', glow: 'rgba(255,190,90,.55)', lantern: '#ef8a3a', plat1: '#ffd75e', plat2: '#b8801f', plat3: '#6b4409', star: '#fff0cc', mist: 'rgba(220,140,90,.10)' },
  { sky1: '#1d1440', sky2: '#0d0720', hill: '#231448', hill2: '#170c33', moon: '#cfe3ff', glow: 'rgba(120,220,180,.45)', lantern: '#57c46a', plat1: '#9fe8c0', plat2: '#3f9a72', plat3: '#1d5c42', star: '#e2fff2', mist: 'rgba(80,200,150,.10)' },
  { sky1: '#441026', sky2: '#1a0510', hill: '#3a0d22', hill2: '#260616', moon: '#ffb8a0', glow: 'rgba(255,120,120,.5)', lantern: '#ff5540', plat1: '#ffc24c', plat2: '#b06a14', plat3: '#5e3606', star: '#ffe6d8', mist: 'rgba(255,90,90,.10)' },
];

export const DUCK_PAL: Record<DuckguriCharacter, SpritePalette> = {
  duckji: {
    R: '#b81f1f', r: '#ea4a3a', Y: '#ffd83d', y: '#e8b81e', O: '#ff9c2b', o: '#c9701a',
    K: '#241026', W: '#fff6e0', D: '#a51f2a', d: '#d93a3f', G: '#f7c33b',
  },
  ducksoon: {
    R: '#6b3a1f', r: '#8a5a2f', Y: '#ffd83d', y: '#e8b81e', O: '#ff9c2b', o: '#c9701a',
    K: '#241026', W: '#fff6e0', D: '#c0283f', d: '#e04a5a', G: '#f7c33b',
  },
};

export const CLOW_PAL: SpritePalette = { K: '#1c1226', k: '#2d1f3e', P: '#6b34a8', p: '#8a4fd0', G: '#f7c33b', M: '#ff4fa3', W: '#fff' };
export const SNAKE_PAL: SpritePalette = { G: '#57c46a', g: '#2f8a48', M: '#ff4fa3', W: '#fff', K: '#1a2a18' };

/* ------------------------------------------------------------------ *
 * 스프라이트
 * ------------------------------------------------------------------ */

export const DUCK_BODY: string[] = [
  '....RRRRRR......',
  '...RRRRRRRR.....',
  '..RRRRRRRRRR....',
  '..RRRRRRRRRRRR..',
  '..RRRRRRRRRRRRR.',
  '...YYYYYYYYYY...',
  '..YYYYKKKYYYY...',
  '..YYYYKWKYYYY...',
  '..YYYYKKKYYYY...',
  '..YYYYYYYOOYY...',
  '..YYYYYYOOOoYY..',
  '...YYYYYYYYY....',
  '..DDDDDDDDDD....',
  '.DDDDDDDDDDDD...',
  '.DDDGGGGGGDDDD..',
  '.DDDDDDDDDDDD...',
  '..DDDDDDDDDD....',
];

export const CLOW_SPRITE: string[] = [
  '...G.G.G........',
  '...GGGGGG.......',
  '..KKKKKKKK......',
  '.KKKKKKKKKK.....',
  '.KKKKKKKMMK.....',
  '.KKKKKKKMMK.....',
  '..KKKKKKKKK.....',
  '..PPKKKKKKPP....',
  '.PPPKKKKKKPPP...',
  '.PPPKKKKKKPPP...',
  '..PPKKKKKKPP....',
  '...PKKKKKKP.....',
  '...KKK..KKK.....',
  '..KKKK..KKKK....',
];

export const SNAKE_SPRITE: string[] = [
  '.....GGGGGG.....',
  '..GGGGGGGGGGGG..',
  '.GGggGGggGGMGGG.',
  '.GGGGGGGGGGGGGG.',
  '..GGGGGGGGGGGG..',
  '....GGG..GGG....',
];

export const FRUIT: Record<FruitKind, string[]> = {
  apple: ['....S...', '...SG...', '.RRRRR..', 'RRWWRRR.', 'RRWWRRR.', 'RRRRRRR.', '.RRRRR..', '..RRR...'],
  cherry: ['...S.S..', '..S.S...', '.S.S....', '.RR.RR..', 'RRRRRRR.', 'RRRRRRR.', '.RR.RR..', '........'],
  strawberry: ['...G....', '..GGG...', '.RRRRR..', 'RRWWRWR.', 'RRRRRRR.', '.RRWRR..', '..RRR...', '...R....'],
  banana: ['.....YYY', '...YYYY.', '..YYYY..', '.YYYY...', '.YYY....', 'YYY.....', 'Y.......', '........'],
  egg: ['..GGG...', '.GGGGG..', 'GGGWGGG.', 'GGWGGGG.', 'GGGGGGG.', 'GGGGGGG.', '.GGGGG..', '..GGG...'],
};

export const FRUIT_PAL: Record<FruitKind, SpritePalette> = {
  apple: { R: '#e0342b', W: '#ffd6cf', S: '#6b3a1f', G: '#57c46a' },
  cherry: { R: '#e0342b', W: '#ffd6cf', S: '#4a8a3a', G: '#57c46a' },
  strawberry: { R: '#ef4455', W: '#fff0a0', G: '#57c46a' },
  banana: { Y: '#ffd83d', G: '#b07c14' },
  egg: { G: '#f8c944', W: '#fffbe8' },
};

export const FRUIT_VALUE: Record<FruitKind, number> = { apple: 100, cherry: 200, strawberry: 300, banana: 500, egg: 1000 };

/** 과일 표기용 (HUD/게임방법) */
export const FRUIT_LABEL: Record<FruitKind, { emoji: string; name: string }> = {
  apple: { emoji: '🍎', name: '사과' },
  cherry: { emoji: '🍒', name: '체리' },
  strawberry: { emoji: '🍓', name: '딸기' },
  banana: { emoji: '🍌', name: '바나나' },
  egg: { emoji: '🥚', name: '황금알' },
};

/* ------------------------------------------------------------------ *
 * 사운드 악보 (Web Audio 칩튠)
 * ------------------------------------------------------------------ */

/** 8분음표 간격(초) */
export const MUSIC_STEP = 0.147;
/** 멜로디 (MIDI 노트 번호, null = 쉼표) */
export const MUSIC_MELODY: Array<number | null> = [
  69, null, 72, 76, 74, null, 71, 67, 69, 72, 76, 81, 79, 76, 72, 69,
  71, null, 74, 79, 77, 74, 71, 67, 69, 72, 74, 76, 72, 69, 64, null,
];
/** 베이스 */
export const MUSIC_BASS: Array<number | null> = [
  45, null, 45, 45, 41, null, 41, 41, 43, null, 43, 43, 40, null, 40, 40,
  45, null, 45, 45, 41, null, 41, 41, 43, 43, 47, 43, 45, null, 45, null,
];

/** 복주머니 보너스 점수 후보 */
export const POUCH_BONUS_VALUES: number[] = [300, 300, 500, 500, 800, 1000];
