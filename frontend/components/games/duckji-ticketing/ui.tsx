/* ==========================================================================
   덕지 광클 티켓팅 — ui.tsx
   화면들이 공유하는 UI 헬퍼(토스트/플래시/셰이크/사운드) 타입과 경량 마크업
   ========================================================================== */
import React from 'react';
import type { TicketingSound } from './sound';

export type ToastKind = '' | 'warn' | 'danger' | 'good';

export interface ToastItem {
  id: number;
  msg: string;
  kind: ToastKind;
}

export type FlashKind = '' | 'red' | 'green';

/** 모든 스테이지 컴포넌트가 받는 공용 UI 핸들 */
export interface Ui {
  sound: TicketingSound;
  toast: (msg: string, kind?: ToastKind, ms?: number) => void;
  flash: (kind?: FlashKind) => void;
  shake: () => void;
  /** v2: 휴대폰 진동 (지원하는 기기에서만, 효과음이 꺼져 있으면 함께 꺼짐) */
  buzz: (pattern: number | number[]) => void;
}

/** `<b>` 만 허용하는 경량 마크업 렌더러 (dangerouslySetInnerHTML 미사용) */
export function RichText({ html }: { html: string }): React.ReactElement {
  const parts = html.split(/(<b>[\s\S]*?<\/b>)/g).filter((p) => p !== '');
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('<b>') && part.endsWith('</b>') ? (
          <b key={i}>{part.slice(3, -4)}</b>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

/** 공연 포스터 경로 */
export function assetUrl(base: string, file: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${b}/${file}`;
}
