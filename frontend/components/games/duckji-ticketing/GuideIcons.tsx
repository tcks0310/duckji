'use client';
/* ==========================================================================
   GuideIcons.tsx — 게임 방법 아이콘 (원작 data.js 인라인 SVG 이식)
   ========================================================================== */
import React from 'react';
import type { GuideStep } from './types';

const S = {
  fill: 'none',
  stroke: '#fbbf24',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function GuideIcon({ name }: { name: GuideStep['icon'] }): React.ReactElement {
  switch (name) {
    case 'clock':
      return (
        <svg viewBox="0 0 24 24" {...S} strokeWidth={1.7} aria-hidden="true">
          <circle cx="12" cy="12" r="8.6" />
          <path d="M12 7.4V12l3.3 2.1" />
        </svg>
      );
    case 'queue':
      return (
        <svg viewBox="0 0 24 24" {...S} strokeWidth={1.6} aria-hidden="true">
          <circle cx="5.6" cy="8.6" r="1.9" />
          <path d="M2.8 18.4c0-2.4 1.4-3.9 2.8-3.9s2.8 1.5 2.8 3.9" />
          <circle cx="12" cy="7.4" r="2.3" />
          <path d="M8.6 18.4c0-2.9 1.6-4.6 3.4-4.6s3.4 1.7 3.4 4.6" />
          <circle cx="18.4" cy="8.6" r="1.9" />
          <path d="M15.6 18.4c0-2.4 1.4-3.9 2.8-3.9s2.8 1.5 2.8 3.9" />
        </svg>
      );
    case 'seat':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth={1.3} aria-hidden="true">
          <rect x="3.2" y="3.6" width="4.6" height="4.6" rx="1.4" />
          <rect x="9.7" y="3.6" width="4.6" height="4.6" rx="1.4" />
          <rect x="16.2" y="3.6" width="4.6" height="4.6" rx="1.4" />
          <rect x="3.2" y="9.7" width="4.6" height="4.6" rx="1.4" />
          <rect x="16.2" y="9.7" width="4.6" height="4.6" rx="1.4" />
          <rect x="3.2" y="15.8" width="4.6" height="4.6" rx="1.4" />
          <rect x="9.7" y="15.8" width="4.6" height="4.6" rx="1.4" />
          <rect x="16.2" y="15.8" width="4.6" height="4.6" rx="1.4" />
          <rect x="9.7" y="9.7" width="4.6" height="4.6" rx="1.4" fill="#a855f7" stroke="#e9d5ff" />
        </svg>
      );
    case 'captcha':
      return (
        <svg viewBox="0 0 24 24" {...S} strokeWidth={1.6} aria-hidden="true">
          <rect x="2.5" y="5" width="19" height="14" rx="2.6" />
          <path d="M6.4 15.4 8.2 9.6l1.8 5.8M7 13.6h2.4" />
          <path d="M13.4 9.6h3.2l-3.2 5.8h3.2" />
        </svg>
      );
    case 'ticket':
    default:
      return (
        <svg viewBox="0 0 24 24" {...S} strokeWidth={1.5} aria-hidden="true">
          <path d="M3 8h18v2.3a1.7 1.7 0 0 0 0 3.4V16H3v-2.3a1.7 1.7 0 0 0 0-3.4V8Z" />
          <path d="M8.4 8v8" strokeDasharray="1.3 1.9" />
          <path d="M11.4 11h6.2M11.4 13.4h4" />
        </svg>
      );
  }
}
