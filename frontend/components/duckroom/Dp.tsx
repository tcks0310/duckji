'use client';

import { formatWon } from '../../data/duckroomData';

/** 덕포인트 동전 아이콘 */
export function DpCoin({ size = 16 }: { size?: number }) {
  return (
    <svg className="dk-coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#F6C445" stroke="#9A6B12" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="8" fill="none" stroke="#FFE9A8" strokeWidth="1.2" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="11" fontWeight="900" fill="#7a4f06" fontFamily="'Jua', 'Apple SD Gothic Neo', sans-serif">
        덕
      </text>
    </svg>
  );
}

/** 덕포인트 금액 표시 (예: ◎ 1,200P). value가 0이면 '무료' */
export function Dp({ value, free = false, size = 14 }: { value: number; free?: boolean; size?: number }) {
  if (free && value === 0) return <span className="dk-dp free">기본</span>;
  return (
    <span className="dk-dp">
      <DpCoin size={size} />
      <b>{formatWon(value)}</b>P
    </span>
  );
}
