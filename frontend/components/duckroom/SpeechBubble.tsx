'use client';

import { BUBBLE_STYLES } from '../../data/shopCatalog';

interface SpeechBubbleProps {
  text: string;
  styleId: string;
  className?: string;
}

/** 덕캐 말풍선 — 상점에서 산 스타일(bb-*)로 그립니다. */
export function SpeechBubble({ text, styleId, className }: SpeechBubbleProps) {
  const style = BUBBLE_STYLES.find((item) => item.id === styleId) ?? BUBBLE_STYLES[0];
  if (!text) return null;
  return <div className={['dk-bubble', style.className, className ?? ''].filter(Boolean).join(' ')}>{text}</div>;
}
