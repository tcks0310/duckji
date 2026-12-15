/* ==========================================================================
   덕지 광클 티켓팅 — 공개 엔트리
   ========================================================================== */
export { DuckjiTicketingGame, default } from './DuckjiTicketingGame';
export type {
  Concert,
  ConcertRules,
  DuckjiTicketingGameHandle,
  DuckjiTicketingGameProps,
  FailReason,
  RankingEntry,
  RunStats,
  ScreenName,
  SeatSectionKey,
  StageId,
  StageNumber,
  TicketGrade,
  TicketResult,
} from './types';
export { computeDpReward } from './scoring';
export { CONCERTS, GRADES, GUIDE_STEPS, TIPS } from './gameData';
