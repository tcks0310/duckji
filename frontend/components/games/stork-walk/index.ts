/* ============================================================================
 * 《덕지 황새 걷기》 — 공개 엔트리 (배럴)
 *
 *   import { DuckjiStorkWalk, type StorkGameOverResult } from '@/components/games/stork-walk';
 * ========================================================================== */

export { DuckjiStorkWalk, default } from './DuckjiStorkWalk';
export {
  STORK_BRIDGE_VERSION,
  STORK_CHARACTER_INFO,
  STORK_STORAGE_KEYS,
  STORK_TITLES,
  titleForDistance,
} from './types';
export type {
  DuckjiStorkWalkHandle,
  DuckjiStorkWalkProps,
  StorkBridgeCommand,
  StorkBridgeError,
  StorkCharacter,
  StorkEmbedMode,
  StorkGameOverResult,
  StorkGameState,
  StorkHostMessage,
  StorkReadyInfo,
  StorkScoreSubmitHandler,
  StorkScoreSubmitResponse,
  StorkStageNumber,
  StorkStartInfo,
  StorkSubmitOutcome,
  StorkTitleInfo,
} from './types';
