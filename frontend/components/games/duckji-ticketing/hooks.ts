'use client';
/* ==========================================================================
   hooks.ts — 브라우저 전용 타이머 훅 (SSR 안전)
   useRaf        : requestAnimationFrame 루프
   useTimers     : 마운트 중 setTimeout 관리(언마운트 시 자동 해제)
   useMounted    : 하이드레이션 이후 true (날짜 표기 등 불일치 방지)
   ========================================================================== */
import { useEffect, useRef, useState } from 'react';

export function useRaf(callback: (now: number) => void, active = true): void {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!active) return undefined;
    if (typeof window === 'undefined') return undefined;
    let id = 0;
    const loop = (t: number): void => {
      cbRef.current(t);
      id = window.requestAnimationFrame(loop);
    };
    id = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(id);
  }, [active]);
}

export interface TimerBag {
  later: (fn: () => void, ms: number) => number;
  clear: (id: number) => void;
  clearAll: () => void;
}

export function useTimers(): TimerBag {
  const ids = useRef<number[]>([]);
  useEffect(
    () => () => {
      ids.current.forEach((id) => window.clearTimeout(id));
      ids.current = [];
    },
    [],
  );
  const bag = useRef<TimerBag | null>(null);
  if (!bag.current) {
    bag.current = {
      later(fn, ms) {
        const id = window.setTimeout(() => {
          ids.current = ids.current.filter((x) => x !== id);
          fn();
        }, ms);
        ids.current.push(id);
        return id;
      },
      clear(id) {
        window.clearTimeout(id);
        ids.current = ids.current.filter((x) => x !== id);
      },
      clearAll() {
        ids.current.forEach((id) => window.clearTimeout(id));
        ids.current = [];
      },
    };
  }
  return bag.current;
}

export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
