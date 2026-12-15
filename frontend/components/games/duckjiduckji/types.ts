/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — 공용 타입 정의
 * duckji.com (Next.js App Router / React / TypeScript) 연동용
 *
 * v1 의 공개 타입(props · 콜백 페이로드 · 명령형 API · 디버그 훅)은 그대로이고,
 * v2 에서 추가된 항목에는 `v2` 표시가 붙어 있다. (모두 선택 항목이라 기존 코드는 수정할 필요 없음)
 */

import type { CSSProperties } from 'react';

/* ------------------------------------------------------------------ *
 * 기본 열거형 · 상수형
 * ------------------------------------------------------------------ */

/** 플레이어 캐릭터 */
export type DuckjiduckjiCharacter = 'duckji' | 'ducksoon';

/** 게임 진행 상태 */
export type GameMode = 'title' | 'intro' | 'play' | 'pause' | 'clear' | 'dying' | 'over' | 'ending';

/** 아이템(과일 · 황금알) 종류 */
export type ItemKind = 'peach' | 'apple' | 'cherry' | 'strawberry' | 'melon' | 'egg';

/** 졸개 종류 */
export type EnemyType = 'grunt' | 'flyer' | 'hopper';

/** 거품 종류 */
export type BubbleKind = 'normal' | 'ice' | 'whirl';
/** v2.1: 특수 거품 — 얼음(모든 졸개 꽁꽁) · 회오리(주변 졸개를 한꺼번에 가둠) */
export type SpecialKind = 'ice' | 'whirl';

/** 보스 종류 (8길 수문장 + 최종 다크 디워르) */
export type BossKind = 'blaze' | 'siren' | 'kraken' | 'peter' | 'arc' | 'nox' | 'grimo' | 'clow' | 'dewar';

/** 입력 키 */
export type InputKey = 'left' | 'right' | 'jump' | 'fire';

/** 픽셀 스프라이트 팔레트 (문자 → 색상) */
export type SpritePalette = Record<string, string>;

export interface Sprite {
  rows: string[];
  pal: SpritePalette;
}

/* ------------------------------------------------------------------ *
 * 게임 데이터 구조
 * ------------------------------------------------------------------ */

export interface ZonePalette {
  sky1: string;
  sky2: string;
  hill: string;
  hill2: string;
  plat: string;
  platD: string;
  platL: string;
  glow: string;
  wall: string;
  wall2: string;
  star: string;
}

export interface BossConfig {
  hp: number;
  spd: number;
  atk: number;
  kind: string;
}

/** 8길 수문장 구역 (1~8길) */
export interface ZoneDefinition {
  n: number;
  key: Exclude<BossKind, 'dewar'>;
  keeper: string;
  en: string;
  path: string;
  el: string;
  range: [number, number];
  boss: number;
  color: string;
  color2: string;
  minion: string;
  wisp: string;
  pal: ZonePalette;
  bossCfg: BossConfig;
}

/** 100판 최종 보스 구역 */
export interface FinalZoneDefinition {
  n: number;
  key: 'dewar';
  keeper: string;
  en: string;
  path: string;
  el: string;
  boss: number;
  color: string;
  color2: string;
  pal: ZonePalette;
  bossCfg: BossConfig;
}

export interface StagePlatform {
  row: number;
  c1: number;
  c2: number;
}

export interface StageBrick {
  row: number;
  col: number;
}

export interface StageEnemySpawn {
  c: number;
  row: number;
  type: EnemyType;
}

export interface StageBossSpec {
  kind: BossKind;
  name: string;
  hp: number;
  spd: number;
  atk: number;
  atkKind: string;
  c: number;
  row: number;
}

export interface ZoneInfo {
  zone: ZoneDefinition | FinalZoneDefinition;
  idx: number;
  isFinal: boolean;
  isBoss: boolean;
}

/** 스테이지 1개(1~100)의 완성된 레이아웃 */
export interface StageDefinition {
  stage: number;
  zoneInfo: ZoneInfo;
  zone: ZoneDefinition | FinalZoneDefinition;
  isBoss: boolean;
  isFinal: boolean;
  tplName: string;
  tplIdx: number;
  platforms: StagePlatform[];
  floor: StagePlatform[];
  pits: Array<[number, number]>;
  bricks: StageBrick[];
  enemies: StageEnemySpawn[];
  boss: StageBossSpec | null;
  time: number;
  layoutHash: string;
  spawn: { c: number; row: number };
}

export interface AuditResult {
  stage: number;
  ok: boolean;
  unreachable: StagePlatform[];
  total: number;
}

/* ------------------------------------------------------------------ *
 * 런타임 엔티티
 * ------------------------------------------------------------------ */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  row?: number;
  c1?: number;
  c2?: number;
  floor?: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  face: number;
  onGround: boolean;
  inv: number;
  animT: number;
  dead: boolean;
  coyote: number;
  jumpBuf: number;
  fireBuf: number;
  fireCd: number;
  riding: BubbleEntity | null;
  rideT: number;
  /** v2: 직전 로직 프레임 위치 (고주사율 화면 보간용, 그림에만 사용) */
  prevX?: number;
  prevY?: number;
}

export interface EnemyEntity extends Rect {
  type: EnemyType;
  sprite: string;
  vx: number;
  vy: number;
  face: number;
  angry: boolean;
  spd: number;
  jumpT: number;
  bob: number;
  hue: string;
  hue2: string;
  alive: boolean;
  keeper?: boolean;
  dead?: boolean;
  /** v2: 직전 로직 프레임 위치 (그림 보간용) */
  prevX?: number;
  prevY?: number;
}

export interface BubbleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  enemy: EnemyEntity | null;
  state: 'fly' | 'rise' | 'hover';
  age: number;
  life: number;
  owner: boolean;
  kind: BubbleKind;
  wob: number;
  flash: number;
  grace: number;
  dead?: boolean;
  rideT?: number;
}

export interface ItemEntity extends Rect {
  kind: ItemKind;
  vx: number;
  vy: number;
  life: number;
  t: number;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: string;
  col: string;
  life: number;
  t: number;
  bounce: boolean;
  homing?: boolean;
}

export interface BossEntity extends Rect {
  kind: BossKind;
  sprite: string;
  name: string;
  pad: number;
  vx: number;
  vy: number;
  hp: number;
  hpMax: number;
  spd: number;
  atk: number;
  atkT: number;
  kindAtk: string;
  face: number;
  flash: number;
  phase: number;
  minionT: number;
  dead: boolean;
  spawnT: number;
  /** v2: 직전 로직 프레임 위치 (그림 보간용) */
  prevX?: number;
  prevY?: number;
}

export interface SpecialEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: SpecialKind;
  r: number;
  age: number;
  life: number;
  wob: number;
  dead?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  t: number;
  life: number;
  col?: string;
  sz?: number;
  spr?: string;
}

export interface PopText {
  x: number;
  y: number;
  t: number;
  txt: string;
  col: string;
  big?: boolean;
}

export interface FloatText {
  x: number;
  y: number;
  t: number;
  txt: string;
  col: string;
  big?: boolean;
}

export interface BgBubble {
  x: number;
  y: number;
  r: number;
  s: number;
  a: number;
}

/** 원작 HUD 하단의 통계값 */
export interface PlayStats {
  pops: number;
  golden: number;
  items: number;
  chains: number;
  rides: number;
  bossHits: number;
  deaths: number;
  cleared: number;
  specials: number;
}

/* ------------------------------------------------------------------ *
 * 백엔드 연동 페이로드
 * ------------------------------------------------------------------ */

/** 스테이지 클리어 시 onStageClear 로 전달되는 값 */
export interface StageClearPayload {
  /** 클리어한 스테이지 1~100 */
  stage: number;
  /** 클리어 보너스(1000 + 남은 시간×10)가 이미 더해진 누적 점수 */
  score: number;
  /** 보스전(12·24·36·48·60·72·84·99·100) 여부 */
  isBossStage: boolean;
  /** 보스전일 때 보스 id (blaze/siren/…/clow/dewar) */
  bossId?: string;
  /** 몇 번째 순회인지 (1 = 1회차) */
  loop: number;
  /** 스테이지 클리어 보너스 합계 (1000 + timeBonus) */
  stageBonus: number;
  /** 남은 시간 보너스 (남은 초 × 10) */
  timeBonus: number;
  /** 남은 목숨 */
  lives: number;
  /** 이 구역 정보 */
  zone: { n: number; key: string; keeper: string; path: string };
  /** 이번 세션에서 클리어한 스테이지 수 */
  clearedStages: number;
  /** 게임 시작 후 경과 초 (서버 검증 참고값) */
  playSeconds: number;
}

/** 게임 오버 시 onGameOver 로 전달되는 값 */
export interface GameOverPayload {
  score: number;
  highScore: number;
  /** 도달(사망) 스테이지 1~100 */
  stage: number;
  /** 최고 도달 스테이지 1~100 */
  bestStage: number;
  character: DuckjiduckjiCharacter;
  loop: number;
  /** 이번 플레이가 최고점수를 갱신했는지 */
  isNewHighScore: boolean;
  /** 이번 세션에서 클리어한 스테이지 수 */
  clearedStages: number;
  playSeconds: number;
  stats: PlayStats;
}

/** 100판 클리어(해피 엔딩) 시 onGameComplete 로 전달되는 값 */
export interface GameCompletePayload {
  score: number;
  highScore: number;
  character: DuckjiduckjiCharacter;
  bestStage: number;
  clearedStages: number;
  playSeconds: number;
  stats: PlayStats;
}

/** 스테이지 진입 시 onStageChange 로 전달되는 값 */
export interface StageChangePayload {
  stage: number;
  loop: number;
  zoneName: string;
  keeper: string;
  isBossStage: boolean;
  isFinal: boolean;
}

/* ------------------------------------------------------------------ *
 * 컴포넌트 props / 노출 API
 * ------------------------------------------------------------------ */

export interface DuckjiduckjiGameProps {
  /** 로그인 사용자 ID. 최고점수/최고스테이지 저장 키를 사용자별로 분리한다. */
  userId?: string;
  /** 닉네임 (표시용, 현재 UI에는 노출하지 않고 콜백 연동용으로 보관) */
  userNickname?: string;
  /**
   * 서버에서 내려준 최고점수. localStorage 값과 비교해 큰 쪽을 HI-SCORE 로 표시한다.
   * SSR 하이드레이션 이후 값이 도착하면 다시 넘겨 주면 된다.
   */
  initialHighScore?: number;
  /** 서버에서 내려준 최고 도달 스테이지(1~100). `이어하기` 버튼의 시작 지점. */
  initialBestStage?: number;
  /** 에셋 경로. 기본값 `/images/duckjiduckji` */
  assetBasePath?: string;
  /** 시작 캐릭터. 기본값 'duckji' */
  initialCharacter?: DuckjiduckjiCharacter;
  /** 최고점수/최고스테이지 localStorage 저장 여부. 기본값 true */
  persistProgress?: boolean;
  /**
   * 게임 영역의 높이 기준.
   * - 'viewport'(기본): 화면 높이(100dvh)를 꽉 채우는 풀스크린 아케이드.
   *   사이트 헤더를 빼려면 style 로 `--dd-game-height: calc(100dvh - 64px)` 를 준다.
   * - 'container': 부모 요소의 높이(100%)를 그대로 쓴다. 부모에 높이를 지정할 것 (최소 480px 권장).
   * 어느 쪽이든 타이틀 · 메뉴 · 게임 방법은 게임 영역 안에서만 뜬다.
   */
  overlayMode?: 'viewport' | 'container';
  /** 검증/QA용 디버그 훅(window.__DUCKJIDUCKJI__) 노출. 운영에서는 켜지 말 것 */
  debug?: boolean;
  className?: string;
  style?: CSSProperties;
  /** 점수가 바뀔 때마다 호출 (stage 는 1~100) */
  onScoreChange?: (score: number, stage: number) => void;
  /** 스테이지 클리어 시 호출 — DP 지급/랭킹 반영 지점 */
  onStageClear?: (payload: StageClearPayload) => void;
  /** 100판 클리어 시 호출 — 최종 기록 제출 지점 */
  onGameComplete?: (payload: GameCompletePayload) => void;
  /** 게임 오버 시 호출 — 최종 점수 제출 지점 */
  onGameOver?: (payload: GameOverPayload) => void;
  /** 스테이지 진입 시 호출 */
  onStageChange?: (payload: StageChangePayload) => void;
  /** 마운트 완료 후 명령형 API 를 넘겨준다 */
  onReady?: (api: DuckjiduckjiGameApi) => void;
}

/** 부모 컴포넌트에서 직접 제어할 수 있는 명령형 API */
export interface DuckjiduckjiGameApi {
  /** 1스테이지부터 새로 시작 */
  start: (stage?: number) => void;
  /** 최고 도달 스테이지부터 이어하기 */
  startContinue: () => void;
  /** 즉시 재시작 (최고 도달 스테이지부터) */
  restart: () => void;
  /** 100판 클리어 후 2회차 시작 (더 빠른 수문장) */
  startSecondLoop: () => void;
  /** 타이틀 화면으로 */
  toTitle: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  setCharacter: (character: DuckjiduckjiCharacter) => void;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  /** 서버 최고점수/최고스테이지 동기화 (더 큰 값일 때만 갱신) */
  syncProgress: (highScore?: number, bestStage?: number) => void;
  /** 게임 방법 모달 열기/닫기 (열면 자동 일시정지) */
  openHelp: () => void;
  getHud: () => DuckjiduckjiHud;
  destroy: () => void;
}

/* ------------------------------------------------------------------ *
 * v2: 프레임워크 없이 붙이는 mountDuckjiduckji() 옵션 · 설정
 * ------------------------------------------------------------------ */

/** v2: `mountDuckjiduckji(host, options)` 옵션 — React props 에서 className/style/onReady 를 뺀 것 */
export type DuckjiduckjiMountOptions = Omit<DuckjiduckjiGameProps, 'className' | 'style' | 'onReady'> & {
  /** HUD 스냅샷이 바뀔 때 호출 (외부 UI 를 따로 그릴 때만 필요) */
  onHud?: (hud: DuckjiduckjiHud) => void;
};

/** v2: 사용자 설정 (localStorage `duckji_duckjiduckji_settings_v2`) */
export interface DuckjiduckjiSettings {
  bgm: boolean;
  sfx: boolean;
  vibration: boolean;
  shake: boolean;
  graphics: 'auto' | 'high' | 'low';
  /** 터치 버튼 좌우 바꾸기 */
  swap: boolean;
  /** 레트로 CRT 주사선 */
  crt: boolean;
}

/* ------------------------------------------------------------------ *
 * HUD (React 렌더용 스냅샷)
 * ------------------------------------------------------------------ */

export interface DuckjiduckjiBanner {
  main: string;
  sub: string;
  visible: boolean;
}

export interface DuckjiduckjiHud {
  mode: GameMode;
  character: DuckjiduckjiCharacter;
  score: number;
  highScore: number;
  /** 현재 스테이지 1~100 */
  stage: number;
  /** 최고 도달 스테이지 1~100 (0 = 아직 없음) */
  bestStage: number;
  /** 1부터 (두 번째 순회 = 2) */
  loop: number;
  lives: number;
  timeSec: number;
  /** 남은 시간 비율 0~100 */
  timePct: number;
  /** "1길 불꽃의 길" / "지하계 최심부" */
  zoneName: string;
  zoneColor: string;
  keeper: string;
  isBossStage: boolean;
  isFinal: boolean;
  /** 남은 적(졸개 + 거품에 갇힌 적 + 보스) */
  enemiesLeft: number;
  chain: number;
  muted: boolean;
  newHighScore: boolean;
  banner: DuckjiduckjiBanner;
  /** 게임오버/엔딩 오버레이에 표시할 문구 */
  overNote: string;
  endNote: string;
  /** 100판 클리어 후 1.5초 뒤부터 엔딩 오버레이 표시 */
  endOverlayVisible: boolean;
}

/* ------------------------------------------------------------------ *
 * 디버그 훅 (debug prop 을 켰을 때만 노출)
 * ------------------------------------------------------------------ */

export interface DuckjiduckjiDebugState {
  mode: GameMode;
  stage: number;
  score: number;
  lives: number;
  time: number;
  char: DuckjiduckjiCharacter;
  chain: number;
  stats: PlayStats;
  player: { x: number; y: number; vx: number; vy: number; onGround: boolean; riding: boolean; inv: number };
  enemies: Array<{ x: number; y: number; type: EnemyType; w: number; h: number }>;
  bubbles: Array<{ x: number; y: number; vx: number; enemy: boolean; kind: BubbleKind; state: string; r: number }>;
  items: Array<{ x: number; y: number; kind: ItemKind }>;
  specials: Array<{ x: number; y: number; kind: string }>;
  /** v2.1 에서는 다크 기운이 없어서 항상 빈 배열 (호환용) */
  wisps: Array<{ x: number; y: number }>;
  /** v2.1: 어둠의 물 수면 높이 (꺼져 있으면 null) · 얼음 남은 시간(초) */
  tideY?: number | null;
  frozen?: number;
  floats: Array<{ txt: string; t: number }>;
  boss: { x: number; y: number; hp: number; hpMax: number; name: string; w: number; h: number } | null;
  stageInfo: { isBoss: boolean; isFinal: boolean; tpl: string; zone: string; enemies: number } | null;
}

export interface DuckjiduckjiDebugApi {
  startAt: (stage: number, char?: DuckjiduckjiCharacter) => DuckjiduckjiDebugState;
  state: () => DuckjiduckjiDebugState;
  platformList: () => Array<{ x: number; y: number; w: number; h: number; row?: number; floor: boolean }>;
  setTime: (t: number) => void;
  finishStage: () => GameMode;
  giveBubbleAt: (idx?: number) => boolean;
  /** v2.1: 'ice' | 'whirl' (예전 이름 'lightning' → 얼음, 'fire' → 회오리 로 받아 준다) */
  specialNow: (kind?: SpecialKind | 'lightning' | 'fire') => boolean;
  /** QA 전용: 떠다니는 특수 거품을 즉시 터뜨린다 */
  popSpecials: () => number;
  bubbleAbove: () => number;
  hurt: () => void;
  audio: () => { has: boolean; state: string; muted: boolean; playing: boolean; gain: number };
  bossHp: () => number;
  damageBoss: (n?: number) => number;
  score: () => number;
  popAllBubbles: () => number;
  setKey: (key: InputKey, down: boolean) => void;
  api: DuckjiduckjiGameApi;
}
