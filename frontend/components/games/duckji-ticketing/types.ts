/* ==========================================================================
   덕지 광클 티켓팅 — types.ts
   duckji.com 연동을 위한 공개 타입 정의 (props / 콜백 / 결과 페이로드)
   ========================================================================== */

/** 티켓 등급 — S(신이 내린 금손) → F(매진) */
export type TicketGrade = 'S' | 'A' | 'B' | 'C' | 'F';

/** 5단계 진행 키 */
export type StageId = 'clock' | 'queue' | 'seat' | 'captcha';

/** onStageComplete의 stage 번호: 1 광클 · 2 대기열 · 3 좌석 · 4 보안문자 · 5 발권 */
export type StageNumber = 1 | 2 | 3 | 4 | 5;

/** 화면 이름 */
export type ScreenName = 'title' | StageId | 'result' | 'ranking';

/** 좌석 구역 키 */
export type SeatSectionKey = 'VIP' | 'R' | 'S' | 'VIEW';

/** 예매 실패 사유 */
export type FailReason = 'queue' | 'seattime' | 'captcha' | 'seatmiss';

/** 게임 방법 시트 탭 */
export type GuideTab = 'steps' | 'grades' | 'tips';

/** 가상 공연 정보 */
export interface Concert {
  id: string;
  badge: string;
  kicker: string;
  title: string;
  sub: string;
  date: string;
  venue: string;
  price: string;
  priceFull: string;
  /** 1~5 — 등급 점수에 (difficulty - 3) * 3 보너스 */
  difficulty: number;
  diffLabel: string;
  heat: string;
  /** 오픈 직후 대기열 기준 인원 (반응속도에 따라 0.55~1.9배) */
  queueBase: number;
  /** public 이미지 파일명 (assetBasePath 기준) */
  posters: string[];
  accent: string;
  /** 좌석이 회색으로 식는 간격(ms) */
  steal: number;
  /** 좌석 선택 제한(초) */
  seatTime: number;
  /** 보안문자 제한(초) */
  capTime: number;
  /** 대기열 강제 이탈(ms) */
  queueTimeout: number;
  tagline: string;
  /** v2: 난이도별 규칙 — 공연마다 체감 난이도가 확실히 다르게 */
  rules: ConcertRules;
}

/** v2: 난이도별 규칙 */
export interface ConcertRules {
  /** 1단계: 실제 오픈이 서버시계 00.00 보다 늦게 오는 최대 오차(ms). 0 이면 시계와 정확히 같다 */
  openJitterMs: number;
  /** 2단계: 대기열이 멈추는 간격(ms) [최소, 최대] */
  freezeGap: [number, number];
  /** 2단계: 한 번 멈출 때 길이(ms) */
  freezeMs: number;
  /** 2단계: 탭 한 번에 줄어드는 양 배율 */
  tapPower: number;
  /** 3단계: 한 번에 사라지는 좌석 수 [최소, 최대] */
  stealBurst: [number, number];
  /** 3단계: 빈 VIP 좌석을 눌러도 동시 클릭으로 놓칠 확률 (0~1) */
  raceLoss: number;
  /** 4단계: 보안문자 왜곡 단계 (1 깨끗 · 2 보통 · 3 심함) */
  captchaNoise: 1 | 2 | 3;
  /** 공연 카드에 보여 줄 난이도 특징 (2~3줄) */
  traits: string[];
}

/** 좌석 구역 정의 */
export interface SeatSection {
  key: SeatSectionKey;
  label: string;
  note: string;
  rows: number;
  cols: number;
  cls: 'vip' | 'r' | 's' | 'view';
  grade: number;
}

/** 등급표 한 줄 */
export interface GradeSpec {
  key: TicketGrade;
  className: string;
  title: string;
  cond: string;
  sample: string;
}

/** 결과 문구 */
export interface Verdict {
  headline: string;
  desc: string;
}

/** 게임 방법 스텝 */
export interface GuideStep {
  n: string;
  title: string;
  /** <b> 만 허용하는 경량 마크업 */
  body: string;
  warn: string;
  icon: 'clock' | 'queue' | 'seat' | 'captcha' | 'ticket';
}

/** 랭킹 한 줄 — 서버 DB 연동 시 externalRankings 로 그대로 전달 */
export interface RankingEntry {
  id?: string;
  name: string;
  grade: TicketGrade;
  score: number;
  totalMs: number;
  seat?: string;
  concertTitle?: string;
  avatarUrl?: string;
  /** 내 기록 표시 */
  isMe?: boolean;
  /** 서버가 계산한 순위 (없으면 정렬 순서로 표시) */
  rank?: number;
  at?: string;
}

/** 한 판의 상세 기록 (엔진 내부 + 결과 화면 공용) */
export interface RunStats {
  concertId: string;
  reactionMs: number;
  earlyClicks: number;
  queueMs: number;
  queueTaps: number;
  refreshCount: number;
  seatMs: number;
  seatSection: SeatSectionKey | null;
  seatLabel: string | null;
  seatMiss: number;
  captchaMs: number;
  captchaErrors: number;
  demoted: boolean;
}

/** 발권 결과 — onTicketIssued 로 전달되는 최종 페이로드 */
export interface TicketResult {
  /** 공연 */
  concertId: string;
  concertTitle: string;
  concertDate: string;
  venue: string;
  difficulty: number;
  diffLabel: string;

  /** 판정 */
  grade: TicketGrade;
  score: number;
  headline: string;
  desc: string;
  failReason: FailReason | null;

  /** 시간(ms) */
  totalMs: number;
  reactionMs: number;
  queueMs: number;
  seatMs: number;
  captchaMs: number;

  /** 좌석 */
  seatSection: SeatSectionKey | null;
  seatSectionLabel: string | null;
  seatLabel: string | null;
  seatZone: string | null;

  /** 실수/패널티 */
  seatMiss: number;
  earlyClicks: number;
  refreshCount: number;
  captchaErrors: number;
  queueTaps: number;
  demoted: boolean;

  /** 발권 정보 */
  ticketNo: string;
  issuedAt: string;

  /** 덕포인트 보상 (서버에서 재검증 후 지급 권장) */
  dpReward: number;
  /** 이번 판에 적용된 금손 기운(1~5). null 이면 미연동 */
  fortuneLuck: number | null;
  /** 랭킹 정렬용 점수(소수 1자리) — 서버 랭킹 키로 그대로 사용 가능 */
  rankScore: number;
}

/** onStageComplete 로 전달되는 스테이지 완료 정보 (2번째 인자 호환용) */
export interface StageCompletion {
  stage: StageNumber;
  stageId: StageId | 'result';
  elapsedMs: number;
  totalElapsedMs: number;
}

/** 컴포넌트 props — duckji.com 페이지가 그대로 넘기는 값 */
export interface DuckjiTicketingGameProps {
  /** 처음 보여줄 공연 id (기본: 목록의 첫 공연) */
  initialConcertId?: string;
  /**
   * duckji.com 운세/금손 기운(1~5). 넣으면 타이틀의 금손 기운 카드가
   * 사이트 데이터로 표시되고 결과 페이로드에도 실려 DP/운세 연동에 쓰입니다.
   * (게임 난이도에는 영향을 주지 않습니다 — 조작 방지)
   */
  initialFortuneLuck?: number;
  /** 금손 기운 카드 기준일 표기 (예: '12월 15일'). 없으면 마운트 후 오늘 날짜 */
  fortuneDateLabel?: string;
  /** 서버 랭킹. 넘기면 NPC 가상 랭킹 대신 이 목록이 기준이 됩니다 */
  externalRankings?: RankingEntry[];
  /** 랭킹 참가자 수 표기 (기본 2491) */
  totalParticipants?: number;
  /** 내 기록 표시 이름 (기본 '내 기록') */
  myNickname?: string;
  /** 이미지 경로 prefix (기본 '/images/ticketing') */
  assetBasePath?: string;
  /** localStorage 저장 여부 (기본 true — 최고기록/판 기록/효과음) */
  persistProgress?: boolean;
  /** 효과음 초기 상태 (기본 true, 저장값이 있으면 저장값 우선) */
  initialSoundEnabled?: boolean;
  /** 스테이지가 바뀔 때 창을 맨 위로 올릴지 (기본 true) */
  scrollOnStageChange?: boolean;
  /** 랭킹 열기 — 서버 랭킹을 새로 받고 싶을 때 사용 */
  onRankingOpen?: () => void;
  /** QA 훅 노출 (window.__duckjiTicketing) — 운영에서는 끄세요 */
  debug?: boolean;
  className?: string;
  style?: React.CSSProperties;

  /** 예매 시작 (공연 카드 클릭) */
  onGameStart?: (concertId: string) => void;
  /** 스테이지 완료 — stage: 1~5, elapsedMs: 해당 스테이지 소요 시간 */
  onStageComplete?: (stage: number, elapsedMs: number, detail?: StageCompletion) => void;
  /** 발권 완료/실패 — 랭킹 API·DP 보상·운세 연동 지점 */
  onTicketIssued?: (result: TicketResult) => void;
}

/** 명령형 API (ref 로 제어) */
export interface DuckjiTicketingGameHandle {
  goHome(): void;
  openGuide(): void;
  openRanking(): void;
  startConcert(concertId: string): void;
  setSoundEnabled(on: boolean): void;
  getScreen(): ScreenName;
}
