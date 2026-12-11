"use client";

/* =============================================================================
 * 덕지 악당 팡팡 v2 — 30초 콤보 어택 · React(Next.js) 래퍼
 *
 * 게임 본체는 같은 폴더의 pangDuckjiEngine.ts (프레임워크 무관 캔버스 엔진)입니다.
 * 이 컴포넌트는 마운트/언마운트와 props 전달만 합니다.
 *   · 'use client' — App Router 에서 그대로 사용
 *   · SSR 안전: 서버에서는 빈 div 만 렌더, 마운트 후 엔진 생성
 *   · StrictMode 이중 마운트 안전 (언마운트 시 rAF·오디오·이벤트·DOM 전부 정리)
 *
 * v1 과 props 이름·기본값이 같아서 교체만 하면 됩니다. (README 참고)
 * ========================================================================== */

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { mountPangDuckji, pangDuckjiGrade } from "./pangDuckjiEngine";
import type { PangDuckjiHandle, PangDuckjiResult } from "./pangDuckjiEngine";

import "./PangDuckjiGame.css";

export type { PangDuckjiResult, PangDuckjiHandle };
export { pangDuckjiGrade };

export type PangDuckjiGameProps = {
  /**
   * 캐릭터 이미지 폴더. 기본값: "/games/pang-duckji/assets"
   *   → public/games/pang-duckji/assets/ 에 assets 폴더를 통째로 두세요 (hd/ 하위 폴더 포함).
   * 끝의 "/" 는 있어도 없어도 됩니다. CDN 절대 주소도 가능합니다.
   */
  assetBasePath?: string;
  /** 30초가 끝나 한 판이 종료될 때 1회 호출됩니다. */
  onGameEnd?: (result: PangDuckjiResult) => void;
  /** 바깥 레이아웃용 클래스 */
  className?: string;
  /** 바깥 레이아웃용 인라인 스타일 (예: { "--pdg-game-height": "calc(100dvh - 64px)" }) */
  style?: CSSProperties;
  /** 엔진 핸들이 필요할 때 (외부에서 pause/start 등) */
  onReady?: (handle: PangDuckjiHandle) => void;
};

export default function PangDuckjiGame({
  assetBasePath = "/games/pang-duckji/assets",
  onGameEnd,
  className,
  style,
  onReady,
}: PangDuckjiGameProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  /* 콜백은 바뀔 수 있으므로 항상 최신값을 엔진에 넘긴다 (엔진 재생성 없이) */
  const endRef = useRef<PangDuckjiGameProps["onGameEnd"]>(onGameEnd);
  const readyRef = useRef<PangDuckjiGameProps["onReady"]>(onReady);
  useEffect(() => {
    endRef.current = onGameEnd;
    readyRef.current = onReady;
  }, [onGameEnd, onReady]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const game = mountPangDuckji(host, {
      assetBasePath,
      onGameEnd: (result) => endRef.current?.(result),
    });
    readyRef.current?.(game);
    return () => {
      game.destroy();
    };
  }, [assetBasePath]);

  return <div ref={hostRef} className={className ? `pdg-host ${className}` : "pdg-host"} style={style} />;
}
