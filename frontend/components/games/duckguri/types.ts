/**
 * 덕구리(DUCKGURI) v2 — 공용 타입 정의
 * duckji.com (Next.js App Router / React / TypeScript) 연동용
 *
 * v1 의 공개 타입(props · 콜백 페이로드 · 명령형 API · 디버그 훅)은 그대로이고,
 * v2 에서 추가된 항목에는 `v2` 표시가 붙어 있다. (모두 선택 항목이라 기존 코드는 수정할 필요 없음)
 */

import type { CSSProperties } from 'react';

/** 플레이어 캐릭터 */
export type DuckguriCharacter = 'duckji' | 'ducksoon';

/** 게임 진행 상태 */
export type GameMode = 'attract' | 'intro' | 'play' | 'pause' | 'clear' | 'dying' | 'over';

/** 과일 종류 */
export type FruitKind = 'apple' | 'cherry' | 'strawberry' | 'banana' | 'egg';

/** 픽셀 스프라이트 팔레트 (문자 → 색상) */
export type SpritePalette = Record<string, string>;

/* ------------------------------------------------------------------ *
 * 백엔드 연동 페이로드
 * ------------------------------------------------------------------ */

/** 스테이지 클리어 시 onStageClear 로 전달되는 값 */
export interface StageClearPayload {
  /** 스테이지 번호 1~4 (무한 순회에서는 다시 1부터) */
  stage: number;
  /** 클리어 시점 누적 점수 (남은 시간 보너스가 이미 더해진 값) */
  score: number;
  /** 남은 시간 × 10 으로 계산된 클리어 보너스 */
  timeBonus: number;
  /** 몇 번째 순회인지 (1 = 첫 순회) */
  loop: number;
  /** 스테이지 이름 (예: '밤의 사원') */
  stageName: string;
  /** 게임 시작 후 경과 프레임 (약 60fps) — 서버 검증 참고값 */
  playFrames: number;
}

/** 게임 오버 시 onGameOver 로 전달되는 값 */
export interface GameOverPayload {
  score: number;
  highScore: number;
  /** 스테이지 번호 1~4 (순회하면 다시 1부터) */
  stage: number;
  /** 몇 번째 순회인지 (1 = 첫 순회) */
  loop: number;
  /** 순회를 포함한 총 진행 스테이지 = (loop - 1) * 4 + stage */
  stageTotal: number;
  character: DuckguriCharacter;
  /** 이번 플레이가 최고점수를 갱신했는지 */
  isNewHighScore: boolean;
  /** 이번 세션에서 클리어한 스테이지 수 */
  clearedStages: number;
}

/** 스테이지 진입 시 onStageChange 로 전달되는 값 */
export interface StageChangePayload {
  /** 1~4 */
  stage: number;
  /** 1부터 */
  loop: number;
  name: string;
}

/* ------------------------------------------------------------------ *
 * 컴포넌트 props / 노출 API
 * ------------------------------------------------------------------ */

export interface DuckguriGameProps {
  /** 로그인 사용자 ID. 최고점수 저장 키를 사용자별로 분리하고, 콜백에 함께 넘길 수 있다. */
  userId?: string;
  /** 닉네임 (표시용, 현재 UI에는 노출하지 않고 콜백 연동용으로 보관) */
  userNickname?: string;
  /**
   * 서버에서 내려준 최고점수. localStorage 값과 비교해 큰 쪽을 HI-SCORE 로 표시한다.
   * SSR 하이드레이션 이후 값이 도착하면 다시 넘겨 주면 된다.
   */
  initialHighScore?: number;
  /** 에셋 경로. 기본값 `/images/duckguri` (props 로 CDN 경로 지정 가능) */
  assetBasePath?: string;
  /** 시작 캐릭터. 기본값 'duckji' */
  initialCharacter?: DuckguriCharacter;
  /** 최고점수 localStorage 저장 여부. 기본값 true */
  persistHighScore?: boolean;
  /**
   * 게임 영역의 높이 기준.
   * - 'viewport'(기본): 화면 높이(100dvh)를 꽉 채우는 풀스크린 아케이드.
   *   사이트 헤더를 빼고 싶으면 style 로 `--dg-game-height: calc(100dvh - 64px)` 를 주면 된다.
   * - 'container': 부모 요소의 높이(100%)를 그대로 쓴다. 부모에 높이를 지정해 줄 것 (최소 480px 권장).
   * 어느 쪽이든 타이틀·메뉴·게임방법 오버레이는 게임 영역 안에서만 뜬다.
   */
  overlayMode?: 'viewport' | 'container';
  /** 검증/QA용 디버그 훅(window.__DUCKGURI__) 노출. 운영에서는 켜지 말 것 */
  debug?: boolean;
  className?: string;
  style?: CSSProperties;
  /** 점수가 바뀔 때마다 호출 (stage 는 1~4) */
  onScoreChange?: (score: number, stage: number) => void;
  /** 스테이지 클리어 시 호출 — DP 지급/랭킹 반영 지점 */
  onStageClear?: (payload: StageClearPayload) => void;
  /** 게임 오버 시 호출 — 최종 점수 제출 지점 */
  onGameOver?: (payload: GameOverPayload) => void;
  /** 스테이지 진입 시 호출 */
  onStageChange?: (payload: StageChangePayload) => void;
  /** 마운트 완료 후 명령형 API 를 넘겨준다 (페이지 외부 버튼으로 시작/일시정지 등) */
  onReady?: (api: DuckguriGameApi) => void;
}

/** 부모 컴포넌트에서 직접 제어할 수 있는 명령형 API */
export interface DuckguriGameApi {
  start: () => void;
  restart: () => void;
  toAttract: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  setCharacter: (character: DuckguriCharacter) => void;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  /** 서버 최고점수 동기화 (더 큰 값일 때만 갱신) */
  syncHighScore: (highScore?: number) => void;
  getHud: () => DuckguriHud;
  destroy: () => void;
}

/* ------------------------------------------------------------------ *
 * HUD (React 렌더용 스냅샷)
 * ------------------------------------------------------------------ */

export interface DuckguriBanner {
  main: string;
  sub: string;
  visible: boolean;
}

export interface DuckguriHud {
  mode: GameMode;
  character: DuckguriCharacter;
  score: number;
  highScore: number;
  /** 1부터: 화면 표시용 진행 스테이지 (순회 포함, 5번째 스테이지 = 5) */
  stage: number;
  stageName: string;
  /** 1부터 (두 번째 순회 = 2) */
  loop: number;
  lives: number;
  timeSec: number;
  /** 남은 시간 비율 0~100 */
  timePct: number;
  fruitsLeft: number;
  potsLeft: number;
  muted: boolean;
  newHighScore: boolean;
  banner: DuckguriBanner;
}

/* ------------------------------------------------------------------ *
 * 게임 런타임 데이터 구조
 * ------------------------------------------------------------------ */

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
}

export interface Ladder {
  x: number;
  c: number;
  top: number;
  bot: number;
  rt: number;
  rb: number;
}

export interface StageItem {
  kind: FruitKind;
  x: number;
  row: number;
  y: number;
  taken: boolean;
  phase: number;
}

export interface StagePot {
  x: number;
  row: number;
  y: number;
  broken: boolean;
  phase: number;
}

/** v2.2: 사원 화로 — offset 프레임만큼 박자가 어긋난다 */
export interface StageBrazier {
  x: number;
  row: number;
  y: number;
  offset: number;
}

export type BrazierState = 'idle' | 'warn' | 'burn';

export interface StageClow {
  x: number;
  row: number;
  y: number;
  dir: number;
  a: number;
  b: number;
  speed: number;
  phase: number;
  /** v2: 직전 로직 프레임 x (그림 보간용) */
  prevX?: number;
}

export interface RuntimeStage {
  name: string;
  time: number;
  loop: number;
  plats: Platform[];
  ladders: Ladder[];
  items: StageItem[];
  pots: StagePot[];
  braziers: StageBrazier[];
  clows: StageClow[];
  seed: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  climbing: boolean;
  ladder: Ladder | null;
  onGround: boolean;
  facing: 1 | -1;
  invT: number;
  animT: number;
  coyote: number;
  jumpHeld: boolean;
  dead: boolean;
  /** v2: 직전 로직 프레임 위치 (고주사율 화면 보간용, 그림에만 사용) */
  prevX?: number;
  prevY?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

/** 입력 키 */
export type InputKey = 'up' | 'down' | 'left' | 'right' | 'jump';

/* ------------------------------------------------------------------ *
 * v2: 프레임워크 없이 붙이는 mountDuckguri() 옵션
 * ------------------------------------------------------------------ */

/** v2: `mountDuckguri(host, options)` 옵션 — React props 에서 className/style/onReady 를 뺀 것과 같다 */
export type DuckguriMountOptions = Omit<DuckguriGameProps, 'className' | 'style' | 'onReady'> & {
  /** HUD 스냅샷이 바뀔 때마다 호출 (외부 UI 를 따로 그릴 때만 필요) */
  onHud?: (hud: DuckguriHud) => void;
};

/** v2: 사용자 설정 (localStorage `duckji_duckguri_settings_v2`) */
export interface DuckguriSettings {
  bgm: boolean;
  sfx: boolean;
  vibration: boolean;
  shake: boolean;
  graphics: 'auto' | 'high' | 'low';
  /** 터치 버튼 좌우 바꾸기 (점프 왼쪽 · 십자키 오른쪽) */
  swap: boolean;
  /** 레트로 CRT 주사선 */
  crt: boolean;
}

/* ------------------------------------------------------------------ *
 * 디버그 훅 (debug prop 을 켰을 때만 노출)
 * ------------------------------------------------------------------ */

export interface DuckguriDebugState {
  mode: GameMode;
  score: number;
  highScore: number;
  /** 1~4 */
  stage: number;
  /** 순회 포함 총 진행 스테이지 */
  stageTotal: number;
  stageName: string;
  loop: number;
  lives: number;
  character: DuckguriCharacter;
  fruitsLeft: number;
  potsLeft: number;
  timeSec: number;
  playerX: number;
  playerY: number;
  playerRow: number;
}

export interface DuckguriDebugApi {
  getState: () => DuckguriDebugState;
  teleport: (col: number, row: number) => void;
  forceGameOver: () => void;
  forceStageClear: () => void;
  setKey: (key: InputKey, down: boolean) => void;
  setTimeLeft: (frames: number) => void;
  /** v2.2: 다음 복주머니에서 나올 것을 정한다 (QA 용) */
  nextPouch: (kind: 'bell' | 'magnet' | 'bonus') => void;
  api: DuckguriGameApi;
}
