/* ============================================================================
 * 《덕지 황새 걷기》 — 공개 타입 정의 (duckji.com React / Next.js 탑재용)
 *
 * standalone/game.js 의 postMessage 브리지(DUCKJI_STORK_*)와 1:1 로 맞춰져 있다.
 * 이 파일은 타입만으로도 쓸 수 있고, 상수(STORK_*) 3개도 함께 export 한다.
 * ========================================================================== */

import type { CSSProperties } from 'react';

/** 브리지 프로토콜 버전 — standalone/game.js 의 BRIDGE_VERSION 과 같다. */
export const STORK_BRIDGE_VERSION = '1.0.0' as const;

/** 게임이 localStorage 에 쓰는 키 3개 (standalone/game.js 의 LS_KEYS 와 동일). */
export const STORK_STORAGE_KEYS = {
  /** 최고 거리(m) 문자열 — 예: "157.3" */
  best: 'duckji_stork_best',
  /** 누적 도전 횟수 문자열 — 예: "12" */
  plays: 'duckji_stork_plays',
  /** 마지막으로 고른 캐릭터 키 — 'duckji' | 'ducksoon' | 'ducksuri' */
  character: 'duckji_stork_char',
} as const;

/** 선택 가능한 황새 캐릭터 3종. */
export type StorkCharacter = 'duckji' | 'ducksoon' | 'ducksuri';

/** 캐릭터 메타 정보 (타이틀 카드·문서용). 게임 내부 수치는 standalone/game.js 가 원본. */
export const STORK_CHARACTER_INFO: Record<
  StorkCharacter,
  { name: string; hanja: string; role: string; difficulty: '기본' | '초보 추천' | '고수용' }
> = {
  duckji: { name: '덕지', hanja: '大吉', role: '밸런스형', difficulty: '기본' },
  ducksoon: { name: '덕순', hanja: '大利', role: '부드러운 복원력', difficulty: '초보 추천' },
  ducksuri: { name: '덕수리', hanja: '', role: '빠른 보폭·고수용', difficulty: '고수용' },
};

/** 게임 상태 머신 (title → playing → falling → over → title/playing). */
export type StorkGameState = 'title' | 'playing' | 'falling' | 'over';

/** 도달 구간 번호 1~4 (성수 순례길 → 한강 철교 → 천상계 구름길 → 수호황룡의 전당). */
export type StorkStageNumber = 1 | 2 | 3 | 4;

/** 거리 구간별 칭호 (standalone/game.js TITLES 와 동일). */
export const STORK_TITLES: ReadonlyArray<{ minDistance: number; title: string }> = [
  { minDistance: 150, title: '천상계 황새신' },
  { minDistance: 120, title: '황룡의 전당지기' },
  { minDistance: 90, title: '균형의 달인' },
  { minDistance: 70, title: '구름길 산책자' },
  { minDistance: 50, title: '한강 철교 산책꾼' },
  { minDistance: 30, title: '성수동 롱다리' },
  { minDistance: 10, title: '성수동 삐약이' },
  { minDistance: 0, title: '아기 황새' },
];

/** 거리(m)로 칭호를 계산한다 — 서버 재검증용 헬퍼. */
export function titleForDistance(distance: number): string {
  for (const tier of STORK_TITLES) {
    if (distance >= tier.minDistance) return tier.title;
  }
  return '아기 황새';
}

/* =============================== 브리지 페이로드 =============================== */

/** DUCKJI_STORK_READY — 게임이 준비됐을 때 · 부모가 sync 명령을 보냈을 때. */
export interface StorkReadyInfo {
  version: string;
  state: StorkGameState;
  best: number;
  plays: number;
  character: StorkCharacter;
  characterName: string;
  soundOn: boolean;
}

/** DUCKJI_STORK_START — '걷기 시작!' 클릭·Space 로 한 판이 시작될 때 1회. */
export interface StorkStartInfo {
  version: string;
  character: StorkCharacter;
  characterName: string;
  plays: number;
  best: number;
  /** 이번 판 고유 ID — DP/랭킹 API 멱등키로 쓰기 좋다. */
  runId: string;
  /** 판 시작 시각 ISO 8601 */
  startedAt: string | null;
}

/** DUCKJI_STORK_GAMEOVER — ±48° 를 넘어 쓰러지고 게임 오버 화면이 뜰 때 판당 1회. */
export interface StorkGameOverResult {
  version: string;
  /** 그 판에서 걸은 거리(m, 소수 첫째 자리) */
  distance: number;
  /** 거리 구간 칭호 — 예: '성수동 롱다리' */
  title: string;
  /** 선택한 캐릭터 키 */
  character: StorkCharacter;
  /** 캐릭터 이름 — '덕지' | '덕순' | '덕수리' */
  characterName: string;
  /** 이번 판이 최고 기록을 갱신했는지 */
  isNewBest: boolean;
  /** 이번 판을 포함한 누적 도전 횟수 */
  plays: number;
  /** 이번 판 반영 후 최고 기록(m) */
  best: number;
  /** 도달한 마지막 구간 (1~4) */
  stage: StorkStageNumber;
  /** 구간 이름 — 예: '천상계 구름길' */
  stageName: string;
  /** 이번 판 고유 ID — DP/랭킹 API 멱등키 */
  runId: string;
  /** 판 시작 시각 ISO 8601 (없으면 null) */
  startedAt: string | null;
  /** 게임 오버 시각 ISO 8601 */
  playedAt: string;
  /** 판 진행 시간(ms) — 시작~게임 오버. 서버의 최소 시간 검증에 쓸 수 있다. */
  durationMs: number | null;
}

/** DUCKJI_STORK_TITLE — '캐릭터 바꾸기'로 타이틀 화면에 돌아왔을 때. */
export interface StorkTitleInfo {
  version: string;
  character: StorkCharacter;
  characterName: string;
  best: number;
  plays: number;
}

/** 게임 → 부모 창으로 오는 postMessage 이벤트 (data.type 으로 구분). */
export type StorkHostMessage =
  | ({ type: 'DUCKJI_STORK_READY' } & StorkReadyInfo)
  | ({ type: 'DUCKJI_STORK_START' } & StorkStartInfo)
  | ({ type: 'DUCKJI_STORK_GAMEOVER' } & StorkGameOverResult)
  | ({ type: 'DUCKJI_STORK_TITLE' } & StorkTitleInfo);

/** 부모 창 → 게임(iframe)으로 보내는 명령. React 래퍼의 ref 핸들이 대신 보내 준다. */
export type StorkBridgeCommand =
  | {
      type: 'DUCKJI_STORK_COMMAND';
      command: 'start' | 'restart' | 'home' | 'sync' | 'openHowto' | 'closeHowto';
    }
  | { type: 'DUCKJI_STORK_COMMAND'; command: 'setCharacter'; character: StorkCharacter }
  | { type: 'DUCKJI_STORK_COMMAND'; command: 'setSound'; enabled: boolean };

/* =============================== 래퍼 콜백 =============================== */

/**
 * onScoreSubmit 이 돌려줄 수 있는 응답 (예: 게임 랭킹 POST /api/games/stork-walk/scores 의 JSON).
 * dp 가 양수이고 awarded 가 false 가 아니면 래퍼가 "덕포인트 +N 적립!" 토스트를 띄운다.
 */
export interface StorkScoreSubmitResponse {
  ok?: boolean;
  awarded?: boolean;
  dp?: number;
  rank?: number;
  message?: string;
  [key: string]: unknown;
}

/** 한 판의 점수 제출을 처리하는 콜백. Promise 를 돌려주면 끝날 때까지 '기록 저장 중…' 을 띄운다. */
export type StorkScoreSubmitHandler = (
  result: StorkGameOverResult,
) => Promise<StorkScoreSubmitResponse | void> | StorkScoreSubmitResponse | void;

/** onScoreSubmitted 로 전달되는 제출 결과 요약. */
export interface StorkSubmitOutcome {
  result: StorkGameOverResult;
  status: 'submitted' | 'error';
  response?: StorkScoreSubmitResponse;
  error?: string;
}

/** 래퍼가 onError 로 알려 주는 오류 (inline 모드 fetch 실패 등). */
export interface StorkBridgeError {
  code: 'inline_fetch_failed' | 'frame_missing';
  message: string;
}

/** 래퍼가 게임을 끼워 넣는 방식. */
export type StorkEmbedMode =
  /** (기본) 호스팅된 standalone/index.html 을 iframe src 로 불러온다. */
  | 'iframe'
  /** public 의 index.html·style.css·game.js 를 fetch 해서 srcdoc iframe 에 인라인으로 마운트한다. */
  | 'inline';

export interface DuckjiStorkWalkProps {
  /**
   * standalone/index.html 의 URL (iframe 모드).
   * 기본값: '/game-files/stork-walk/index.html'
   */
  src?: string;
  /**
   * inline 모드에서 index.html·style.css·game.js·assets/ 가 있는 폴더 경로.
   * 기본값: src 의 폴더, 또는 '/game-files/stork-walk'
   */
  basePath?: string;
  /** 게임을 끼워 넣는 방식. 기본값 'iframe' */
  mode?: StorkEmbedMode;
  /** iframe 의 title (접근성). 기본값 '덕지 황새 걷기' */
  title?: string;
  /** 바깥 래퍼 div 에 붙는 className. 높이는 --duckji-stork-height CSS 변수로 조절한다. */
  className?: string;
  /** 바깥 래퍼 div 에 덧씌우는 인라인 스타일. */
  style?: CSSProperties;
  /**
   * 부모 문서의 출처 (예: 'https://duckji.com').
   * 주면 ① iframe 주소에 ?parentOrigin=... 을 붙여 게임이 그 출처로만 postMessage 하게 하고,
   * ② 래퍼도 이 출처에서 온 메시지만 받는다. 생략하면 '*' (같은 출처 권장).
   */
  allowedOrigin?: string;
  /** 첫 READY 때 게임에 적용할 캐릭터. 생략하면 게임의 저장값(localStorage)을 그대로 쓴다. */
  initialCharacter?: StorkCharacter;
  /** 첫 READY 때 적용할 사운드. 생략하면 게임 기본값(ON). */
  initialSoundEnabled?: boolean;
  /** 점수 제출 결과 토스트 표시 여부. 기본값 true */
  showScoreToast?: boolean;
  /** 게임이 준비되면 1회 이상 호출 (sync 마다). */
  onReady?: (info: StorkReadyInfo) => void;
  /** 한 판이 시작될 때 1회. */
  onGameStart?: (info: StorkStartInfo) => void;
  /** 게임 오버(판당 1회). DP·랭킹과 무관한 후처리(사운드·분석 등)에 쓴다. */
  onGameOver?: (result: StorkGameOverResult) => void;
  /** DP·랭킹 API 제출. runId 로 중복 제출을 막아 판당 1회만 호출된다. */
  onScoreSubmit?: StorkScoreSubmitHandler;
  /** onScoreSubmit 의 성공/실패 결과. */
  onScoreSubmitted?: (outcome: StorkSubmitOutcome) => void;
  /** inline 모드 fetch 실패 등 오류. */
  onError?: (error: StorkBridgeError) => void;
  /** 모든 브리지 메시지 원본 (분석·로깅용). */
  onMessage?: (message: StorkHostMessage) => void;
}

/** ref 로 게임을 원격 조작하는 핸들. */
export interface DuckjiStorkWalkHandle {
  /** 타이틀·게임 오버 상태에서 새 판 시작 */
  start(): void;
  /** 게임 오버·타이틀 상태에서 새 판 시작 (start 와 동일) */
  restart(): void;
  /** 타이틀 화면으로 복귀 */
  goHome(): void;
  /** 캐릭터 변경 (타이틀 카드 클릭과 동일, localStorage 저장) */
  setCharacter(character: StorkCharacter): void;
  /** 사운드 ON/OFF */
  setSound(enabled: boolean): void;
  openHowto(): void;
  closeHowto(): void;
  /** 게임 상태·기록을 다시 물어본다 (READY 재수신) */
  sync(): void;
  /** 마지막 게임 오버 결과 */
  getLastResult(): StorkGameOverResult | null;
  /** 마지막 결과를 같은 runId 로 다시 제출 (실패 후 수동 재시도) */
  retrySubmit(): void;
  /** READY 를 받았는지 */
  isReady(): boolean;
  /** iframe 을 처음부터 다시 불러온다 (inline 모드는 소스도 다시 fetch) */
  reload(): void;
}
