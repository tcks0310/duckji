'use client';

/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — React 컴포넌트 (얇은 래퍼)
 *
 * - `'use client'` 클라이언트 컴포넌트. SSR 에서는 빈 <div class="duckjiduckji-root"> 만 그리고,
 *   마운트 후에 엔진(gameEngine.ts)이 캔버스 · HUD · 메뉴 · 터치 버튼을 그 안에 만든다.
 * - props / 콜백 / onReady 로 받는 명령형 API 는 v1 과 같다. 기존 페이지 코드는 그대로 동작한다.
 * - 스타일은 duckjiduckji.css 에서 `.duckjiduckji-root` 아래로만 적용된다 (사이트 전역 CSS 와 충돌 없음).
 * - React StrictMode(개발 모드 이중 마운트)에서도 엔진은 항상 하나만 살아 있다.
 */

import { useEffect, useRef, type CSSProperties } from 'react';

import { DuckjiduckjiEngine } from './gameEngine';
import { DEFAULT_ASSET_BASE_PATH } from './gameData';
import './duckjiduckji.css';
import type {
  DuckjiduckjiGameProps,
  GameCompletePayload,
  GameOverPayload,
  StageChangePayload,
  StageClearPayload,
} from './types';

export default function DuckjiduckjiGame(props: DuckjiduckjiGameProps) {
  const {
    assetBasePath = DEFAULT_ASSET_BASE_PATH,
    initialCharacter = 'duckji',
    initialHighScore,
    initialBestStage,
    userId,
    userNickname,
    persistProgress = true,
    overlayMode = 'viewport',
    debug = false,
    className,
    style,
  } = props;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DuckjiduckjiEngine | null>(null);
  /* 콜백은 항상 최신 props 를 부르도록 ref 로 들고 있는다 (엔진을 다시 만들지 않기 위해) */
  const propsRef = useRef<DuckjiduckjiGameProps>(props);
  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const engine = new DuckjiduckjiEngine(host, {
      assetBasePath,
      initialCharacter,
      initialHighScore: propsRef.current.initialHighScore,
      initialBestStage: propsRef.current.initialBestStage,
      userId,
      userNickname,
      persistProgress,
      overlayMode,
      debug,
      onScoreChange: (score: number, stage: number) => propsRef.current.onScoreChange?.(score, stage),
      onStageClear: (payload: StageClearPayload) => propsRef.current.onStageClear?.(payload),
      onGameComplete: (payload: GameCompletePayload) => propsRef.current.onGameComplete?.(payload),
      onGameOver: (payload: GameOverPayload) => propsRef.current.onGameOver?.(payload),
      onStageChange: (payload: StageChangePayload) => propsRef.current.onStageChange?.(payload),
    });
    engineRef.current = engine;
    propsRef.current.onReady?.(engine);
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [assetBasePath, initialCharacter, userId, userNickname, persistProgress, overlayMode, debug]);

  /* 서버 최고점수 · 최고 스테이지가 늦게 도착하는 경우 */
  useEffect(() => {
    engineRef.current?.syncProgress(initialHighScore, initialBestStage);
  }, [initialHighScore, initialBestStage]);

  const rootClass = ['duckjiduckji-root', overlayMode === 'container' ? 'dd-overlay-container' : 'dd-overlay-viewport', className || '']
    .filter(Boolean)
    .join(' ');

  return <div ref={hostRef} className={rootClass} style={style as CSSProperties} />;
}
