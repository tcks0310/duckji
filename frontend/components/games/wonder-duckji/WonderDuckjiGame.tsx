"use client";

/* =============================================================================
 * 덕지 팡팡 v2 — 여덟 황금알 대모험 · React(Next.js) 래퍼
 *
 * 게임 본체는 같은 폴더의 wonderDuckjiEngine.ts (프레임워크 무관 캔버스 엔진)입니다.
 * 이 컴포넌트는 마운트/언마운트와 props 전달만 합니다.
 *   · 'use client' — App Router 에서 그대로 사용
 *   · SSR 안전: 서버에서는 빈 div 만 렌더, 마운트 후 엔진 생성
 *   · StrictMode 이중 마운트 안전 (언마운트 시 rAF·오디오·이벤트·DOM 전부 정리)
 *
 * v1 과 props 이름·기본값이 같아서 파일만 바꾸면 됩니다. (README 참고)
 * ========================================================================== */

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { mountWonderDuckji } from "./wonderDuckjiEngine";
import type { WonderDuckjiHandle, WonderDuckjiResult } from "./wonderDuckjiEngine";

import "./WonderDuckjiGame.css";

export type { WonderDuckjiHandle, WonderDuckjiResult };

export type WonderDuckjiGameProps = {
  /**
   * 캐릭터 이미지 폴더. 기본값: "/game-files/wonder-duckji/assets"
   *   → public/game-files/wonder-duckji/assets/ 에 assets 폴더를 통째로 두세요 (hd/ 하위 폴더 포함).
   * 끝의 "/" 는 있어도 없어도 됩니다. CDN 절대 주소도 가능합니다.
   */
  imgBasePath?: string;
  /** v1 과 동일: 런 종료(게임오버 또는 8길 완전 정복) 시 1회 — (점수, 도달한 길 1~8) */
  onScoreSubmit?: (score: number, stage: number) => void;
  /** v2: 런 종료 시 1회 — 상세 결과(처치·과일·황금알·플레이 시간 등) */
  onRunEnd?: (result: WonderDuckjiResult) => void;
  /** 바깥 레이아웃용 클래스 */
  className?: string;
  /** 바깥 레이아웃용 인라인 스타일 (예: { "--wdj-game-height": "calc(100dvh - 64px)" }) */
  style?: CSSProperties;
  /** 엔진 핸들이 필요할 때 (외부에서 pause/start 등) */
  onReady?: (handle: WonderDuckjiHandle) => void;
};

export default function WonderDuckjiGame({
  imgBasePath = "/game-files/wonder-duckji/assets",
  onScoreSubmit,
  onRunEnd,
  className,
  style,
  onReady,
}: WonderDuckjiGameProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  /* 콜백은 바뀔 수 있으므로 항상 최신값을 엔진에 넘긴다 (엔진 재생성 없이) */
  const submitRef = useRef<WonderDuckjiGameProps["onScoreSubmit"]>(onScoreSubmit);
  const endRef = useRef<WonderDuckjiGameProps["onRunEnd"]>(onRunEnd);
  const readyRef = useRef<WonderDuckjiGameProps["onReady"]>(onReady);
  useEffect(() => {
    submitRef.current = onScoreSubmit;
    endRef.current = onRunEnd;
    readyRef.current = onReady;
  }, [onScoreSubmit, onRunEnd, onReady]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const game = mountWonderDuckji(host, {
      imgBasePath,
      onScoreSubmit: (score, stage) => submitRef.current?.(score, stage),
      onRunEnd: (result) => endRef.current?.(result),
    });
    readyRef.current?.(game);
    return () => {
      game.destroy();
    };
  }, [imgBasePath]);

  return <div ref={hostRef} className={className ? `wdj-host ${className}` : "wdj-host"} style={style} />;
}
