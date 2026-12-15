'use client';
/* ==========================================================================
   Overlays.tsx — 토스트 · 플래시 · 콘페티 (모두 스코프 안에서만 렌더)
   ========================================================================== */
import React from 'react';
import type { FlashKind, ToastItem } from './ui';

export function Toasts({ items }: { items: ToastItem[] }): React.ReactElement {
  return (
    <div className="toasts" aria-live="polite" data-testid="toasts">
      {items.map((t) => (
        <div className={`toast ${t.kind}`.trim()} key={t.id}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export function Flash({ state }: { state: { kind: FlashKind; id: number } | null }): React.ReactElement | null {
  if (!state) return null;
  return <div className={`flash ${state.kind} go`.trim()} key={state.id} aria-hidden="true" />;
}

const COLORS = ['#fbbf24', '#f59e0b', '#ffe6a3', '#e8384f', '#4ade80', '#c084fc'];

export function Confetti({ token }: { token: number }): React.ReactElement | null {
  if (!token) return null;
  return (
    <div className="confetti on" key={token} aria-hidden="true" data-testid="confetti">
      {Array.from({ length: 46 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${Math.random() * 100}%`,
            background: COLORS[i % COLORS.length],
            animationDuration: `${(1.5 + Math.random() * 1.6).toFixed(2)}s`,
            animationDelay: `${(Math.random() * 0.5).toFixed(2)}s`,
            width: `${(5 + Math.random() * 6).toFixed(1)}px`,
            height: `${(8 + Math.random() * 10).toFixed(1)}px`,
            opacity: 0.65 + Math.random() * 0.35,
          }}
        />
      ))}
    </div>
  );
}
