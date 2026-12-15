/**
 * 덕지덕지(DUCKJI DUCKJI) — 게임 데이터
 *
 * 세계관: 8길 수문장 + 다크 디워르 / 전 100판
 * 원작 `duckjiduckji/js/data.js` 를 그대로 옮긴 모듈입니다.
 * (스테이지 밸런스·좌표·스프라이트는 기획 확정값이므로 수정하지 마세요)
 */

import type {
  FinalZoneDefinition,
  ItemKind,
  StageDefinition,
  StagePlatform,
  Sprite,
  SpritePalette,
  ZoneDefinition,
  ZoneInfo,
} from './types';

export const MAX_STAGE = 100;
export const CW = 640;
export const CH = 448;
export const T = 32;
export const FLOOR_ROW = 13;

/** 기본 에셋 경로 (props `assetBasePath` 로 교체 가능) */
export const DEFAULT_ASSET_BASE_PATH = '/images/duckjiduckji';

/** localStorage 키 접두사 — userId 가 있으면 `::<userId>` 가 붙는다 */
export const STORAGE_KEYS = {
  highScore: 'duckji_duckjiduckji_highscore',
  bestStage: 'duckji_duckjiduckji_beststage',
  character: 'duckji_duckjiduckji_character',
  muted: 'duckji_duckjiduckji_muted',
} as const;

/* ------------------------------------------------------------------ *
 * 캐릭터 · 에셋
 * ------------------------------------------------------------------ */

export const DUCK_IMAGES: Record<
  'duckji' | 'ducksoon',
  { label: string; en: string; face: string; hero: string }
> = {
  duckji: { label: '덕지', en: 'DUCKJI', face: 'av_duckji.png', hero: 'duckji.png' },
  ducksoon: { label: '덕순', en: 'DUCKSOON', face: 'av_ducksoon.png', hero: 'ducksoon.png' },
};

/** 게임 방법 모달에 쓰는 키보드 안내 */
export const KEY_GUIDE = [
  ['←', '→', 'A', 'D', '이동'],
  ['↑', 'SPACE', 'W', '점프'],
  ['Z', 'X', 'Ctrl', 'Enter', '거품 발사'],
  ['P', '일시정지'],
  ['M', '음소거'],
  ['?', '게임 방법'],
] as const;

export const ITEM_VALUE: Record<ItemKind, number> = {
  peach: 100,
  apple: 200,
  cherry: 300,
  strawberry: 500,
  melon: 700,
  egg: 1000,
};

export const ITEM_LABEL: Record<ItemKind, { emoji: string; name: string }> = {
  peach: { emoji: '🍑', name: '복숭아' },
  apple: { emoji: '🍎', name: '사과' },
  cherry: { emoji: '🍒', name: '체리' },
  strawberry: { emoji: '🍓', name: '딸기' },
  melon: { emoji: '🍈', name: '멜론' },
  egg: { emoji: '🥚', name: '황금알' },
};

/* ------------------------------------------------------------------ *
 * 8길 + 최종
 * ------------------------------------------------------------------ */

export const ZONES: ZoneDefinition[] = [
  {
    n: 1, key: 'blaze', keeper: '블레이즈', en: 'BLAZE', path: '불꽃의 길', el: '불', range: [1, 12], boss: 12,
    color: '#ff7a2b', color2: '#a8301a', minion: '불티 졸개', wisp: '화염 위습',
    pal: { sky1: '#3d1220', sky2: '#150509', hill: '#4e1728', hill2: '#2c0b16', plat: '#f0a44c', platD: '#a2602a', platL: '#ffe3ad', glow: '#ff7a2b', wall: '#4a1c2a', wall2: '#29101a', star: '#ffd9b0' },
    bossCfg: { hp: 10, spd: 1.5, atk: 2.3, kind: 'fire' },
  },
  {
    n: 2, key: 'siren', keeper: '사이렌', en: 'SIREN', path: '물결의 길', el: '물', range: [13, 24], boss: 24,
    color: '#5ad8f0', color2: '#1d7fc4', minion: '물방울 졸개', wisp: '물안개 위습',
    pal: { sky1: '#0d2c4c', sky2: '#03101d', hill: '#123a5c', hill2: '#08203a', plat: '#5ad8f0', platD: '#1d7fa8', platL: '#c8f6ff', glow: '#6ee7ff', wall: '#12324a', wall2: '#081c2c', star: '#cfeeff' },
    bossCfg: { hp: 12, spd: 1.7, atk: 2.1, kind: 'water' },
  },
  {
    n: 3, key: 'kraken', keeper: '크라켄', en: 'KRAKEN', path: '심해의 길', el: '심해', range: [25, 36], boss: 36,
    color: '#18c0a8', color2: '#0a5f78', minion: '촉수 졸개', wisp: '심연 위습',
    pal: { sky1: '#062a34', sky2: '#020f14', hill: '#0a3a44', hill2: '#041f26', plat: '#18c0a8', platD: '#0a6f66', platL: '#a6fff0', glow: '#37e0c8', wall: '#0a3238', wall2: '#041d22', star: '#c6fff6' },
    bossCfg: { hp: 14, spd: 1.4, atk: 2.0, kind: 'ink' },
  },
  {
    n: 4, key: 'peter', keeper: '피터', en: 'PETER', path: '숲의 길', el: '숲', range: [37, 48], boss: 48,
    color: '#7fd26a', color2: '#3f8a4a', minion: '잎새 졸개', wisp: '숲그림자 위습',
    pal: { sky1: '#12301e', sky2: '#05120c', hill: '#1a4229', hill2: '#0c2417', plat: '#7fd26a', platD: '#3f8a4a', platL: '#d8ffc4', glow: '#a4ee8a', wall: '#1a3826', wall2: '#0c2016', star: '#e0ffd4' },
    bossCfg: { hp: 16, spd: 2.0, atk: 1.9, kind: 'leaf' },
  },
  {
    n: 5, key: 'arc', keeper: '아크', en: 'ARC', path: '천공의 길', el: '천공', range: [49, 60], boss: 60,
    color: '#ffd75e', color2: '#d4761c', minion: '깃털 졸개', wisp: '바람 위습',
    pal: { sky1: '#2f2258', sky2: '#0b0722', hill: '#3a2a6e', hill2: '#1e1644', plat: '#ffd75e', platD: '#c08a1c', platL: '#fff4c0', glow: '#ffe58a', wall: '#3a2a5e', wall2: '#1d1436', star: '#fff6cf' },
    bossCfg: { hp: 18, spd: 2.2, atk: 1.8, kind: 'feather' },
  },
  {
    n: 6, key: 'nox', keeper: '녹스', en: 'NOX', path: '뇌전의 길', el: '뇌전', range: [61, 72], boss: 72,
    color: '#8ab6ff', color2: '#2a4aa8', minion: '번개 졸개', wisp: '뇌운 위습',
    pal: { sky1: '#161a3a', sky2: '#05060f', hill: '#20264e', hill2: '#101430', plat: '#8ab6ff', platD: '#3a5aa8', platL: '#dceaff', glow: '#a8c8ff', wall: '#20264a', wall2: '#101428', star: '#dceaff' },
    bossCfg: { hp: 20, spd: 2.3, atk: 1.7, kind: 'bolt' },
  },
  {
    n: 7, key: 'grimo', keeper: '그리모', en: 'GRIMO', path: '황금의 길', el: '황금', range: [73, 84], boss: 84,
    color: '#ffc93d', color2: '#8a5a12', minion: '황금 졸개', wisp: '금빛 위습',
    pal: { sky1: '#33240c', sky2: '#120a03', hill: '#412f10', hill2: '#241a06', plat: '#ffc93d', platD: '#a5741a', platL: '#fff0b8', glow: '#ffd75e', wall: '#3d2c10', wall2: '#231806', star: '#ffeec0' },
    bossCfg: { hp: 22, spd: 1.8, atk: 1.6, kind: 'rock' },
  },
  {
    n: 8, key: 'clow', keeper: '클로우', en: 'CLOW', path: '그림자의 길', el: '그림자', range: [85, 99], boss: 99,
    color: '#b06bff', color2: '#5b2e8f', minion: '그림자 졸개', wisp: '어둠 위습',
    pal: { sky1: '#1d1330', sky2: '#070310', hill: '#281a42', hill2: '#140b24', plat: '#b06bff', platD: '#63349a', platL: '#e6ccff', glow: '#c78bff', wall: '#291a44', wall2: '#150c26', star: '#e2ccff' },
    bossCfg: { hp: 26, spd: 2.5, atk: 1.5, kind: 'joker' },
  },
];

export const FINAL: FinalZoneDefinition = {
  n: 9, key: 'dewar', keeper: '다크 디워르', en: 'DARK DEWAR', path: '지하계 최심부', el: '어둠',
  color: '#b06bff', color2: '#3a2352', boss: 100,
  pal: { sky1: '#1a0a24', sky2: '#000005', hill: '#24102e', hill2: '#110618', plat: '#8a5ad0', platD: '#4a2a78', platL: '#d6b4ff', glow: '#b06bff', wall: '#241030', wall2: '#0e0516', star: '#c8a0ff' },
  bossCfg: { hp: 44, spd: 1.9, atk: 1.35, kind: 'dark' },
};

/** 보스전 스테이지 (8길 마지막 판) */
export const BOSS_STAGES = [12, 24, 36, 48, 60, 72, 84, 99];

export function zoneOf(stage: number): ZoneInfo {
  if (stage >= 100) return { zone: FINAL, idx: 8, isFinal: true, isBoss: true };
  for (let i = 0; i < ZONES.length; i++) {
    const z = ZONES[i];
    if (stage >= z.range[0] && stage <= z.range[1]) {
      return { zone: z, idx: i, isFinal: false, isBoss: BOSS_STAGES.indexOf(stage) >= 0 };
    }
  }
  return { zone: ZONES[0], idx: 0, isFinal: false, isBoss: false };
}

/** 구역 표기용 (8길 + 최종) */
export function zoneLabel(zone: ZoneDefinition | FinalZoneDefinition): string {
  return zone.n === FINAL.n ? zone.path : `${zone.n}길 ${zone.path}`;
}

/* ------------------------------------------------------------------ *
 * 발판 템플릿 26종
 * rows = 3 · 5 · 7 · 9 · 11 행의 18칸(안쪽 열 1~18)
 * '#' = 발판, '.' = 빈칸 / pits = 바닥 낙하 구멍 사용 여부
 * ------------------------------------------------------------------ */

export interface StageTemplate {
  n: string;
  pits?: boolean;
  rows: string[];
}

export const TEMPLATES: StageTemplate[] = [
  { n: '계단', rows: ['..............####', '..........#####...', '......#####.......', '..#####...........', '####......####....'] },
  { n: '쌍둥이 탑', rows: ['..####....####....', '..####....####....', '.######..######...', '....####...####...', '####........####..'] },
  { n: '다리', rows: ['####..........####', '..####......####..', '....##########....', '..####......####..', '####..........####'] },
  { n: '미로', rows: ['...####..####.....', '.####......####...', '....########......', '.####....####.....', '....####....####..'] },
  { n: '기둥 숲', rows: ['..##..##..##..##..', '.##..##..##..##...', '..##..##..##..##..', '.##..##..##..##...', '..##..##..##..##..'] },
  { n: '발코니', rows: ['#####........#####', '.....########.....', '..###........###..', '#####........#####', '....##########....'] },
  { n: '갈림길', rows: ['...####...####....', '..######..#####...', '.......######.....', '..####......####..', '......######......'] },
  { n: '구멍 바닥', pits: true, rows: ['....######........', '..####....######..', '######....######..', '....######....####', '..####....######..'] },
  { n: '거꾸로 계단', rows: ['####..............', '...#####..........', '.......#####......', '..........#####...', '....####.....####.'] },
  { n: '십자', rows: ['....##########....', '..###......###....', '#####......####...', '..###......###....', '....##########....'] },
  { n: '성벽', rows: ['..##############..', '..##..........##..', '..##..######..##..', '..##..........##..', '..##############..'] },
  { n: '지그재그', rows: ['..........########', '......######......', '..######..........', '......######......', '..########........'] },
  { n: '중앙 섬', rows: ['....##########....', '........##........', '..##############..', '........##........', '..####..####..####'] },
  { n: '터널', rows: ['..##############..', '..##..........##..', '..##############..', '..##..........##..', '..##############..'] },
  { n: 'V자', rows: ['####........####..', '...####..####.....', '......####........', '...####..####.....', '####........####..'] },
  { n: '우물', rows: ['####..........####', '..##..........##..', '..##..######..##..', '..##..........##..', '####..........####'] },
  { n: '돌계단', rows: ['####..............', '....####..........', '........####......', '............####..', '####....####....##'] },
  { n: '발판 다리', rows: ['....####....####..', '..####....####....', '....####....####..', '..####....####....', '##..####..####..##'] },
  { n: '좁은 다리', rows: ['..###....###......', '.....###....###...', '..###....###......', '.....###....###...', '..###....###......'] },
  { n: '쌍 아치', rows: ['.####......####...', '...####..####.....', '.####......####...', '...####..####.....', '.####......####...'] },
  { n: '긴 상단', rows: ['..################', '.##....##....##...', '..################', '.##....##....##...', '..################'] },
  { n: '분수대', rows: ['..####..####..###.', '....##########....', '..####......####..', '......####........', '..######..######..'] },
  { n: '삼층 탑', rows: ['.....######.......', '..####....####....', '.....######.......', '..####....####....', '.....######.......'] },
  { n: '복도', rows: ['####..####..####..', '..####..####..####', '####..####..####..', '..####..####..####', '####..####..####..'] },
  { n: '왕관', rows: ['..##....##....##..', '.####..####..####.', '..##....##....##..', '.####..####..####.', '..##....##....##..'] },
  { n: '대성당', pits: true, rows: ['....########......', '..##........##....', '##..########..##..', '..##........##....', '....########......'] },
];

/** 행 → 구간 */
export const ROWS = [3, 5, 7, 9, 11];

function parseRows(rows: string[], mirror: boolean, shift: number): StagePlatform[] {
  const out: StagePlatform[] = [];
  rows.forEach((s, ri) => {
    const row = ROWS[ri];
    let line = s;
    if (mirror) line = line.split('').reverse().join('');
    let i = 0;
    while (i < line.length) {
      if (line[i] !== '#') {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < line.length && line[j + 1] === '#') j++;
      let c1 = i + 1 + shift;
      let c2 = j + 1 + shift;
      c1 = Math.max(1, Math.min(18, c1));
      c2 = Math.max(1, Math.min(18, c2));
      if (c2 >= c1) out.push({ row, c1, c2 });
      i = j + 1;
    }
  });
  return out;
}

/** 시드 기반 난수 (스테이지 레이아웃 재현용) */
export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return function next(): number {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 * 스테이지 생성
 * ------------------------------------------------------------------ */

export function build(stageInput: number): StageDefinition {
  const stage = Math.max(1, Math.min(MAX_STAGE, stageInput | 0));
  const info = zoneOf(stage);
  const tplIdx = (stage - 1) % TEMPLATES.length;
  const tpl = TEMPLATES[tplIdx];
  const cycle = Math.floor((stage - 1) / TEMPLATES.length);
  const mirror = cycle % 2 === 1;
  const shift = [0, 0, 1, -1][Math.min(3, cycle)];
  const plats = parseRows(tpl.rows, mirror, shift);

  /* 바닥 (구멍 포함) */
  const pits: Array<[number, number]> = [];
  if (tpl.pits) {
    const r = rng(stage * 7 + 13);
    const spots: Array<[number, number]> = [
      [4, 5], [7, 8], [11, 12], [14, 15],
    ];
    const p = spots[Math.floor(r() * spots.length)];
    pits.push(p);
  }
  const floorSegs: StagePlatform[] = [];
  let cur = 1;
  const pitCols = new Set<number>();
  pits.forEach((p) => {
    for (let c = p[0]; c <= p[1]; c++) pitCols.add(c);
  });
  for (let c = 1; c <= 18; c++) {
    if (pitCols.has(c)) {
      if (cur <= c - 1) floorSegs.push({ row: FLOOR_ROW, c1: cur, c2: c - 1 });
      cur = c + 1;
    }
  }
  if (cur <= 18) floorSegs.push({ row: FLOOR_ROW, c1: cur, c2: 18 });

  /* 허공 벽돌 */
  const rr = rng(stage * 31 + 7);
  const bricks: Array<{ row: number; col: number }> = [];
  const brickN = 1 + (stage % 3 === 0 ? 1 : 0) + (stage > 40 ? 1 : 0);
  const occupied = new Set<string>();
  plats.forEach((p) => {
    for (let c = p.c1; c <= p.c2; c++) occupied.add(p.row + ':' + c);
  });
  let guard = 0;
  while (bricks.length < brickN && guard++ < 80) {
    const row = [4, 6, 8, 10][Math.floor(rr() * 4)];
    const col = 2 + Math.floor(rr() * 16);
    const key = row + ':' + col;
    if (occupied.has(key)) continue;
    if (occupied.has(row + ':' + (col - 1)) || occupied.has(row + ':' + (col + 1))) continue;
    if (col <= 4) continue;
    occupied.add(key);
    bricks.push({ row, col });
  }

  /* 시작 지점: 머리 위가 트인 바닥 */
  let spawnC = 3;
  const row11 = plats.filter((p) => p.row === 11);
  for (let c = 2; c <= 16; c++) {
    const solidFloor =
      floorSegs.some((f) => c >= f.c1 && c <= f.c2) && floorSegs.some((f) => c + 1 >= f.c1 && c + 1 <= f.c2);
    const blocked = row11.some((p) => c >= p.c1 - 1 && c <= p.c2 + 1);
    if (solidFloor && !blocked) {
      spawnC = c;
      break;
    }
  }

  /* 적 배치 */
  const enemies: Array<{ c: number; row: number; type: 'grunt' | 'flyer' | 'hopper' }> = [];
  const pool = plats.filter((p) => p.row >= 5 && p.row <= 11);
  const used: Array<{ c: number; row: number }> = [];
  const nEnemy = info.isBoss ? 2 : Math.min(5, 3 + Math.floor(stage / 26));
  let g2 = 0;
  while (enemies.length < nEnemy && g2++ < 120) {
    const p = pool[Math.floor(rr() * pool.length)];
    if (!p) break;
    const c = p.c1 + Math.floor(rr() * (p.c2 - p.c1 + 1));
    if (used.some((u) => Math.abs(u.c - c) < 2 && u.row === p.row)) continue;
    used.push({ c, row: p.row });
    const type = rr() < 0.26 ? 'flyer' : rr() < 0.35 ? 'hopper' : 'grunt';
    enemies.push({ c, row: p.row, type });
  }
  if (!enemies.length) enemies.push({ c: 14, row: 9, type: 'grunt' });

  /* 보스 */
  let boss: StageDefinition['boss'] = null;
  if (info.isBoss) {
    const cfg = info.zone.bossCfg;
    boss = {
      kind: info.isFinal ? 'dewar' : info.zone.key,
      name: info.zone.keeper,
      hp: cfg.hp,
      spd: cfg.spd,
      atk: cfg.atk,
      atkKind: cfg.kind,
      c: info.isFinal ? 10 : 9,
      row: 3,
    };
  }

  const time = info.isFinal ? 150 : info.isBoss ? 120 : 100;
  const layoutHash = [
    plats.map((p) => p.row + ':' + p.c1 + '-' + p.c2).join('|'),
    bricks.map((b) => b.row + ':' + b.col).join('|'),
    pits.map((p) => p.join('-')).join('|'),
  ].join('#');

  return {
    stage,
    zoneInfo: info,
    zone: info.zone,
    isBoss: info.isBoss,
    isFinal: info.isFinal,
    tplName: tpl.n,
    tplIdx,
    platforms: plats,
    floor: floorSegs,
    pits,
    bricks,
    enemies,
    boss,
    time,
    layoutHash,
    spawn: { c: spawnC, row: FLOOR_ROW },
  };
}

/* ------------------------------------------------------------------ *
 * 도달 가능성 검사 (점프만으로 모든 발판에 닿는지)
 * ------------------------------------------------------------------ */

export function audit(stage: number): { stage: number; ok: boolean; unreachable: StagePlatform[]; total: number } {
  const s = build(stage);
  const all: StagePlatform[] = s.platforms.concat(s.floor);
  const reachable = new Array<boolean>(all.length).fill(false);
  const startC = s.spawn.c;
  let startIdx = -1;
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p.row === FLOOR_ROW && p.c1 <= startC && p.c2 >= startC) {
      startIdx = i;
      break;
    }
  }
  if (startIdx < 0) {
    for (let i = 0; i < all.length; i++) {
      if (all[i].row === FLOOR_ROW) {
        startIdx = i;
        break;
      }
    }
  }
  reachable[startIdx] = true;
  const q: number[] = [startIdx];
  while (q.length) {
    const a = all[q.shift() as number];
    for (let i = 0; i < all.length; i++) {
      if (reachable[i]) continue;
      const b = all[i];
      const rise = (a.row - b.row) * T;
      if (rise > 78) continue; /* 점프 높이 한계 */
      const dist = b.c1 > a.c2 ? b.c1 - a.c2 : a.c1 > b.c2 ? a.c1 - b.c2 : 0;
      const maxGap = rise <= 0 ? 3 : rise <= 34 ? 2 : 1;
      if (dist > maxGap) continue;
      reachable[i] = true;
      q.push(i);
    }
  }
  const bad: StagePlatform[] = [];
  all.forEach((p, i) => {
    if (!reachable[i]) bad.push(p);
  });
  return { stage, ok: bad.length === 0, unreachable: bad, total: all.length };
}

export function auditAll(): {
  fails: Array<{ stage: number; ok: boolean; unreachable: StagePlatform[]; total: number }>;
  dup: number[][];
  count: number;
} {
  const out: Array<{ stage: number; ok: boolean; unreachable: StagePlatform[]; total: number }> = [];
  for (let i = 1; i <= MAX_STAGE; i++) out.push(audit(i));
  const hashes: Record<string, number[]> = {};
  for (let i = 1; i <= MAX_STAGE; i++) {
    const h = build(i).layoutHash;
    (hashes[h] = hashes[h] || []).push(i);
  }
  const dup = Object.keys(hashes)
    .filter((k) => hashes[k].length > 1)
    .map((k) => hashes[k]);
  return { fails: out.filter((r) => !r.ok), dup, count: out.length };
}

/* ------------------------------------------------------------------ *
 * 픽셀 스프라이트
 * rows: 문자열, pal: 문자 → 색
 * ------------------------------------------------------------------ */

const P_DUCKJI: SpritePalette = {
  R: '#d4242a', r: '#8f1418', W: '#fff6e2', Y: '#ffd23d', y: '#e0a01e', K: '#2a1018', O: '#ff8a2b',
  D: '#e23a34', d: '#a51a1f', G: '#ffcf4d', L: '#2b2340', S: '#fff6e2', P: '#ff8a96',
};
const P_DUCKSOON: SpritePalette = {
  R: '#ff6f9c', r: '#c2416f', W: '#fffaf0', Y: '#fdf3df', y: '#e8d6b8', K: '#2a1018', O: '#e8455e',
  D: '#f7ecd8', d: '#d9c9ab', G: '#ffcf4d', L: '#b98f6a', S: '#fffaf0', P: '#ffb3c4', M: '#ff6f9c', m: '#d24a7c',
};

export const SPRITES: Record<string, Sprite> = {
  duckji: {
    pal: P_DUCKJI,
    rows: [
      '....RRRRR.......',
      '...RRRRRRRR.....',
      '..RRRRRRRRRR....',
      '..RRRWWWWRRR....',
      '.rRRRRRRRRRRr...',
      '...YYYYYYYYY....',
      '...YKKYYYKKY....',
      '...YKKYYYKKY....',
      '..PYYYYYYYYYP...',
      '...YYYOOOYYY....',
      '....YYYYYYY.....',
      '...DDDGGGDDD....',
      '..DDDDDGGDDDDD..',
      '..DDDDDDDDDDD...',
      '...DDDDDDDDD....',
      '....LLLLLLL.....',
      '....LL..LL......',
      '...SSS..SSS.....',
    ],
  },
  duckji_walk: {
    pal: P_DUCKJI,
    rows: [
      '....RRRRR.......',
      '...RRRRRRRR.....',
      '..RRRRRRRRRR....',
      '..RRRWWWWRRR....',
      '.rRRRRRRRRRRr...',
      '...YYYYYYYYY....',
      '...YKKYYYKKY....',
      '...YKKYYYKKY....',
      '..PYYYYYYYYYP...',
      '...YYYOOOYYY....',
      '....YYYYYYY.....',
      '...DDDGGGDDD....',
      '..DDDDDGGDDDDD..',
      '..DDDDDDDDDDD...',
      '...DDDDDDDDD....',
      '....LLLLLLL.....',
      '...LLL...LLL....',
      '..SSS.....SSS...',
    ],
  },
  duckji_jump: {
    pal: P_DUCKJI,
    rows: [
      '....RRRRR.......',
      '...RRRRRRRR.....',
      '..RRRRRRRRRR....',
      '..RRRWWWWRRR....',
      '.rRRRRRRRRRRr...',
      '...YYYYYYYYY....',
      '...YKKYYYKKY....',
      '...YKKYYYKKY....',
      '..PYYYYYYYYYP...',
      '...YYYOOOYYY....',
      '....YYYYYYY.....',
      '...DDDGGGDDD....',
      '..DDDDDGGDDDDD..',
      '..DDDDDDDDDDD...',
      '...DDDDDDDDD....',
      '....LLLLLLL.....',
      '...LLL..LLL.....',
      '..SSS....SSS....',
    ],
  },
  ducksoon: {
    pal: P_DUCKSOON,
    rows: [
      '.....MMM........',
      '....MMMMM.......',
      '..MMYYYYYYMM....',
      '...YYYYYYYYY....',
      '...YKKYYYKKY....',
      '...YKKYYYKKY....',
      '..PYYYYYYYYYP...',
      '.....YRROY......',
      '.....YYYYY......',
      '....DDDDDDD.....',
      '...DDDGGGDDD....',
      '..DDDDDDDDDDD...',
      '..DDDDDDDDDDD...',
      '...DDDDDDDDD....',
      '....DDDDDDD.....',
      '....LLLLLLL.....',
      '....LL..LL......',
      '...SSS..SSS.....',
    ],
  },
  blaze: {
    pal: { R: '#d4231a', r: '#8c120c', o: '#ff8a2b', Y: '#ffd23d', y: '#e0a01e', K: '#30100c', W: '#fff3d0', G: '#ffcf4d', g: '#c08a12' },
    rows: [
      '....o.......o.....',
      '...ooo.....ooo....',
      '...oYo.....oYo....',
      '...oYo.RRR.oYo....',
      '....RRRRRRRRRR....',
      '...RRRRRRRRRRRR...',
      '...RRWWRRRRWWRR...',
      '...RRWKRRRRWKRR...',
      '...RRRRROORRRRR...',
      '....RRRRRRRRRR....',
      '...RRRRGGGGRRRR...',
      '..RRRRGGGGGGRRRR..',
      '..RRRRGGGGGGRRRR..',
      '...RRRRGGGGRRRR...',
      '....RRR..RRR......',
      '...RRRR..RRRR.....',
    ],
  },
  siren: {
    pal: { C: '#7ee6ff', c: '#2aa8d8', B: '#1268b0', W: '#f2ffff', K: '#08243a', G: '#ffd23d', Y: '#ffe9a3' },
    rows: [
      '......cCcCc.......',
      '....cCCCCCCc......',
      '...cCCCCCCCCc.....',
      '..cCCCWWWWCCCc....',
      '..cCCWKKWKKWCCc...',
      '..cCCWKKWKKWCCc...',
      '..cCCCCCCCCCCCc...',
      '...cCCCBBBBCCCc...',
      '....cCCCCCCCC.....',
      '...cCCCCCCCCCC....',
      '..cCCCGGGGGGCCC...',
      '..cCCGGGGGGGGCC...',
      '..cCCGGGGGGGGCC...',
      '...cCCGGGGGGCC....',
      '....cCC..CCc......',
      '...cCCC..CCCc.....',
    ],
  },
  kraken: {
    pal: { T: '#12b9a2', t: '#0a6b78', D: '#08505c', W: '#f2fffd', K: '#04262c', P: '#ff9a6a', G: '#ffcf4d', g: '#b8860b' },
    rows: [
      '.....TTTTTT.......',
      '...TTTTTTTTTT.....',
      '..TTTTTTTTTTTT....',
      '..TTWWTTTTWWTT....',
      '..TTWKTTTTWKTT....',
      '..TTTTTTTTTTTT....',
      '..TTTTTPPTTTTTT...',
      '...TTTTTTTTTTT....',
      '....TTTTTTTTT.....',
      '..TTTTTTTTTTTTT...',
      '..TTTGGGGGGGTTT...',
      '..tTTGGGGGGGTTt...',
      '..ttTTGGGGGTTtt...',
      '...tTTTTTTTTTt....',
      '..tTtTt..tTtTt....',
      '.tTtTtT..tTtTtT...',
    ],
  },
  peter: {
    pal: { W: '#f4f0e2', w: '#cfc5aa', G: '#4fa05a', g: '#2f7040', K: '#1c2a1c', Y: '#ffd23d', P: '#ff9ab0' },
    rows: [
      '...W.....W........',
      '...WW...WW........',
      '..WWWWWWWWW.......',
      '.WWWWWWWWWWW......',
      '.WWKKWWWKKWW......',
      '.WWKKWWWKKWW......',
      '.WWWWYWYWGWW......',
      '..WWWWWWWWW.......',
      '..WWWWWWWWWw......',
      '.WWWWWWWWWWWW.....',
      '.WWWGGGGGGGWW.....',
      'WWWWGGGGGGGWWW....',
      'WWWWWGGGGGWWWW....',
      '.WWWWWWWWWWW......',
      '..WWW...WWW.......',
      '..wwWW...WWww.....',
    ],
  },
  arc: {
    pal: { R: '#d0201c', r: '#8c0e0c', W: '#fbf3e4', Y: '#ffc93d', y: '#c08a12', K: '#301410', G: '#ffcf4d' },
    rows: [
      '...Y..Y..Y........',
      '..YY.YY.YY.Y......',
      '..RRRRRRRRRR......',
      '.RRRRRRRRRRRR.....',
      '.RRWWKRRRKWWRR....',
      '.RRWWKRRRKWWRR....',
      '.RRRRRYYYRRRRR....',
      '..RRRRYYYRRRR.....',
      '...RRRRRRRRR......',
      '..RRRRYYYYRRR.....',
      '.RRRRYYYYYYRRR....',
      '.RRRGGGGGGGGRR....',
      '.RRRGGGGGGGGRR....',
      '..RRRRRRRRRR......',
      '...RR....RR.......',
      '..rrr....rrr......',
    ],
  },
  nox: {
    pal: { B: '#3a58b8', b: '#1b2a68', D: '#0f1840', W: '#e6f4ff', C: '#7ee8ff', Y: '#ffe45e', G: '#ffcf4d' },
    rows: [
      '..C...........C...',
      '..CC.........CC...',
      '..BBB.......BBB...',
      '.BBBBB.....BBBBB..',
      '.BBBBBBBBBBBBBBB..',
      'BBBCCBBBBBBBCCBBB.',
      'BBBCYBBBBBBBYCBB..',
      'BBBBBBBBBBBBBBBB..',
      'BBBBBBCCCCBBBBBB..',
      '.BBBBBBBBBBBBBB...',
      '..BBBBGGGGBBBB....',
      '.BBBBGGGGGGBBBB...',
      '.BBBBGGGGGGBBBB...',
      '..BBBBGGGGBBBB....',
      '...CCB..BCC.......',
      '..CCC....CCC......',
    ],
  },
  grimo: {
    pal: { K: '#3a2a12', Y: '#ffc93d', y: '#a5741a', G: '#ffe9a3', W: '#fff8de', R: '#c03a1a', r: '#7a2410' },
    rows: [
      '...Y.........Y....',
      '..YYY.......YYY...',
      '..YYRRRRRRRRRYY...',
      '.RRRRRRRRRRRRRR...',
      '.RRYYKRRRRKYYRR...',
      '.RRYYKRRRRKYYRR...',
      '.RRRRRRRRRRRRRR...',
      '..RRRYYYYYYRRR....',
      '...RRRRRRRRRR.....',
      '..RRRRGGGGRRRRR...',
      '.RRRRGGGGGGRRRR...',
      '.RRRGGGGGGGGRRR...',
      '.RRRGGGGGGGGRRR...',
      '..RRRRGGGGRRRR....',
      '...yrr....rry.....',
      '..yyy......yyy....',
    ],
  },
  clow: {
    pal: { P: '#8a4fd0', p: '#5b2e8f', D: '#2a1546', M: '#ff4fa3', G: '#ffcf4d', W: '#f6e7ff', K: '#160a24' },
    rows: [
      '...M.........M....',
      '...MM.......MM....',
      '..PPPPPPPPP.PPPP..',
      '.PPPPPPPPPPPPPPP..',
      '.PPWWKPPPPPKWWPP..',
      '.PPWWKPPPPPKWWPP..',
      '.PPPPPMMMMMPPPPP..',
      '..PPPPPPPPPPPPP...',
      '...PPPPPPPPPPP....',
      '..PPPPGGGGPPPP....',
      '.PPPPGGGGGGPPPP...',
      '.PPPGGGGGGGGPPP...',
      '.DDPGGGGGGGGPDD...',
      '..DDDPGGGGPDDD....',
      '...pDD....DDp.....',
      '..ppDD....DDpp....',
    ],
  },
  dewar: {
    pal: { H: '#4a2a70', h: '#c78bff', W: '#2f1850', w: '#5b3488', C: '#8ef0ff', K: '#08030f', R: '#ff3b6b', M: '#b06bff' },
    rows: [
      '.........h......h.........',
      '........hhh....hhh........',
      '........hhhh..hhhh........',
      '.......HHHHHHHHHHHH.......',
      '..WWW..HHHHHHHHHHHH..WWW..',
      '..WWWW.HHHHHHHHHHHH.WWWW..',
      '..WWWWWHHCCHHHHCCHHWWWWW..',
      '..WWWWWHHKKHHHHKKHHWWWWW..',
      '..WWWWWHHHHHHHHHHHHWWWWW..',
      '..WWWWWHRRRRRRRRRRHWWWWW..',
      '...WWWWHHRWWRWWRWRHHWWWW..',
      '...WWWWHHHHHHHHHHHHHWWW...',
      '....WW.WHHHHHHHHHHW.WW....',
      '........HHHHHHHHHH........',
      '.........HHHHHHHH.........',
      '..........hH..Hh..........',
    ],
  },

  /* 졸개 */
  grunt: {
    pal: { B: '#ff7a2b', b: '#a8301a', W: '#fff6e2', K: '#1a0a10', G: '#ffd23d' },
    rows: [
      '...BBBBBB...',
      '..BBBBBBBB..',
      '.BBWWBBWWBB.',
      '.BBWKBBWKBB.',
      '.BBBBBBBBBB.',
      '..BBGGGGBB..',
      '.BBBBBBBBBB.',
      'BBBBBBBBBBBB',
      'BBBBBBBBBBBB',
      '.BBB....BBB.',
      '.bBb....bBb.',
      '..b......b..',
    ],
  },
  flyer: {
    pal: { B: '#ff7a2b', b: '#a8301a', W: '#fff6e2', K: '#1a0a10', M: '#ffe9a3' },
    rows: [
      '....BBBB....',
      'B..BBBBBB..B',
      'BB.BWBBWB.BB',
      'BBB.BBBB.BBB',
      '.BBBKBBKBBB.',
      '..BBBBBBBB..',
      '...BBMMBB...',
      '....BBBB....',
      '...B.bb.B...',
      '..B...b...B.',
      '......b.....',
      '............',
    ],
  },
  wisp: {
    pal: { B: '#7a4fd0', b: '#3a1c66', W: '#fff6ff', K: '#12081f' },
    rows: [
      '....BBBB....',
      '..BBBBBBBB..',
      '.BBWBBBBWBB.',
      '.BBKBBBBKBB.',
      '.BBBBBBBBBB.',
      'BBBBBBBBBBBB',
      'BBBBBBBBBBBB',
      '.BBBBBBBBBB.',
      '..BBBBBBBB..',
      '..B.BB.BB...',
      '.B...B...B..',
      '............',
    ],
  },
  dewarMinion: {
    pal: { P: '#6b3fa0', p: '#2a1440', M: '#c78bff', W: '#fff', K: '#12081f' },
    rows: [
      '...PPPPPP...',
      '..PPPPPPPP..',
      '.PPWPPPPWPP.',
      '.PPKPPPPKPP.',
      '.PPPPPPPPPP.',
      'PPPPPPPPPPPP',
      'PPPPPPPPPPPP',
      '.PPPPPPPPPP.',
      '..PPppppPP..',
      '..pP....Pp..',
      '.p........p.',
      '............',
    ],
  },
};

/* 아이템 */
export const ITEMS: Record<ItemKind, Sprite & { v: number }> = {
  peach: {
    v: 100,
    pal: { P: '#ff9a7a', p: '#e05a3a', G: '#5aa84a', W: '#ffe8d8' },
    rows: ['....G...', '...GG...', '.PGGGP..', 'PPWPPPPP', 'PPWPPPPP', 'PPPPPPPP', '.PPPPPP.', '..PPPP..'],
  },
  apple: {
    v: 200,
    pal: { R: '#e0342b', r: '#a01a14', G: '#5aa84a', W: '#ffd6cf' },
    rows: ['...G....', '..GGG...', '.RRRRR..', 'RRWRRRR.', 'RRRRRRR.', 'RRrrrRR.', '.RRRRR..', '..RRR...'],
  },
  cherry: {
    v: 300,
    pal: { R: '#e0243b', r: '#9a1024', G: '#5aa84a', W: '#ffd0d8' },
    rows: ['..G..G..', '.G..G...', 'G..G....', '..G.....', '.RR.RR..', 'RRWRRRR.', 'RRRRRR..', '.RR.RR..'],
  },
  strawberry: {
    v: 500,
    pal: { R: '#ef4455', r: '#a01a2a', G: '#5aa84a', W: '#fff0a0' },
    rows: ['...G....', '..GGG...', '.RRRRR..', 'RRWRWRR.', 'RRRRRRR.', '.RRWRR..', '..RRR...', '...R....'],
  },
  melon: {
    v: 700,
    pal: { G: '#6fce4a', g: '#3a8a2a', W: '#e8ffd0' },
    rows: ['..GGGG..', '.GGGGGG.', 'GGgGGgGG', 'GGGWWGGG', 'GGGGGGGG', 'GGgGGgGG', '.GGGGGG.', '..GGGG..'],
  },
  egg: {
    v: 1000,
    pal: { G: '#ffcf4d', g: '#b8860b', W: '#fffbe8', Y: '#ffe9a3' },
    rows: ['..GGGG..', '.GGGGGG.', 'GGWGGGG.', 'GGWGGGG.', 'GGGGGGG.', 'GGgGGgG.', '.GGGGGG.', '..GGGG..'],
  },
};

/* ------------------------------------------------------------------ *
 * 타이틀 8길 지도 (존재하는 13개 PNG 순서)
 * ------------------------------------------------------------------ */

export const ZONE_STRIP: Array<{
  key: string;
  keeper: string;
  en: string;
  range: string;
  tag: string;
  color: string;
  final?: boolean;
}> = [
  ...ZONES.map((z) => ({
    key: z.key,
    keeper: z.keeper,
    en: z.en,
    range: `${z.n}길 · 보스 ${String(z.boss).padStart(2, '0')}`,
    tag: `${String(z.range[0]).padStart(2, '0')}-${String(z.range[1]).padStart(2, '0')}`,
    color: z.color,
  })),
  {
    key: 'dark_dewar',
    keeper: '다크 디워르',
    en: 'DARK DEWAR',
    range: '최종 결전',
    tag: '100',
    color: '#b06bff',
    final: true,
  },
];

/** public/images/duckjiduckji/ 에 포함된 13장 (검증·문서용) */
export const ASSET_FILES = [
  'arc.png', 'av_duckji.png', 'av_ducksoon.png', 'blaze.png', 'clow.png', 'dark_dewar.png',
  'duckji.png', 'ducksoon.png', 'grimo.png', 'kraken.png', 'nox.png', 'peter.png', 'siren.png',
] as const;
