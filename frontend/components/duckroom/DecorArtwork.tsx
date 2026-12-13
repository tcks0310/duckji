'use client';

/* 방 꾸미기 소품 그림 — 외부 이미지 없이 SVG로 그립니다.
   (그라디언트 id는 useId로 인스턴스마다 고유하게 만들어 충돌을 막습니다) */

import { useId } from 'react';

interface DecorArtworkProps {
  id: string;
  className?: string;
}

export function DecorArtwork({ id, className }: DecorArtworkProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const glassId = `dk-glass-${uid}`;
  const lampId = `dk-lamp-${uid}`;
  const glowId = `dk-glow-${uid}`;

  switch (id) {
    case 'x_cabinet':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
              <stop offset=".5" stopColor="#cfe8ff" stopOpacity=".25" />
              <stop offset="1" stopColor="#ffffff" stopOpacity=".5" />
            </linearGradient>
          </defs>
          <rect x="20" y="14" width="60" height="78" rx="3" fill="#3a2350" stroke="#f2c14e" strokeWidth="2.5" />
          <rect x="25" y="19" width="50" height="66" fill={`url(#${glassId})`} stroke="#e6d3a0" strokeWidth="1" />
          <line x1="25" y1="41" x2="75" y2="41" stroke="#f2c14e" strokeWidth="1.6" opacity=".8" />
          <line x1="25" y1="63" x2="75" y2="63" stroke="#f2c14e" strokeWidth="1.6" opacity=".8" />
          <rect x="31" y="31" width="12" height="10" fill="#ff9ec4" opacity=".9" />
          <circle cx="55" cy="36" r="5" fill="#8fd3ff" opacity=".9" />
          <rect x="63" y="30" width="8" height="11" fill="#ffd76e" opacity=".9" />
          <circle cx="35" cy="53" r="5" fill="#c6a6ff" opacity=".9" />
          <rect x="47" y="50" width="9" height="13" fill="#9dffd2" opacity=".9" />
          <circle cx="64" cy="56" r="6" fill="#ffb0b0" opacity=".9" />
          <rect x="20" y="90" width="60" height="5" rx="2" fill="#2b1a3d" />
        </svg>
      );

    case 'x_lamp':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={lampId} cx=".5" cy=".3" r=".6">
              <stop offset="0" stopColor="#fff6c9" stopOpacity=".95" />
              <stop offset="1" stopColor="#ffd76e" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="50" cy="34" rx="30" ry="24" fill={`url(#${lampId})`} />
          <path d="M50 22 L34 40 L66 40 Z" fill="#f6d98c" stroke="#b8862a" strokeWidth="1.6" />
          <rect x="48" y="40" width="4" height="30" fill="#6b4a22" />
          <rect x="48" y="40" width="4" height="30" fill="#8a6530" opacity=".6" />
          <ellipse cx="50" cy="74" rx="17" ry="5" fill="#5b3d1d" />
          <ellipse cx="50" cy="72" rx="17" ry="5" fill="#7b5528" />
        </svg>
      );

    case 'x_neon':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <filter id={glowId}>
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter={`url(#${glowId})`}>
            <text x="50" y="45" textAnchor="middle" fontFamily="Jua, sans-serif" fontSize="26" fill="#ff5fd2">
              덕지
            </text>
            <path
              d="M50 84 C30 70 34 58 44 58 C48 58 50 61 50 63 C50 61 52 58 56 58 C66 58 70 70 50 84 Z"
              fill="none"
              stroke="#59e8ff"
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="78" r="3.5" fill="#ffe66e" />
          </g>
        </svg>
      );

    case 'x_poster':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect x="18" y="12" width="64" height="78" rx="2" fill="#f7f1e1" stroke="#8a6530" strokeWidth="4" />
          <rect x="24" y="18" width="52" height="66" fill="#2a0f42" />
          <path d="M50 30 L58 58 L42 58 Z" fill="#f2c14e" />
          <circle cx="50" cy="66" r="7" fill="#ff5f6d" />
          <rect x="30" y="76" width="40" height="3" fill="#f2c14e" opacity=".8" />
          <rect x="18" y="12" width="64" height="78" rx="2" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
        </svg>
      );

    case 'x_rug':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <ellipse cx="50" cy="72" rx="42" ry="20" fill="#7a3f9d" />
          <ellipse cx="50" cy="70" rx="42" ry="20" fill="#9a5cc0" />
          <ellipse cx="50" cy="70" rx="30" ry="13" fill="none" stroke="#f2c14e" strokeWidth="2" strokeDasharray="5 4" />
          <ellipse cx="50" cy="70" rx="16" ry="7" fill="#c98ee0" opacity=".8" />
        </svg>
      );

    case 'x_plant':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path d="M50 62 L34 30 q10 -6 16 6 q2 -16 12 -12 q-4 20 -12 38z" fill="#4a9e5c" />
          <path d="M50 62 L66 34 q-10 -4 -14 8 q-2 -14 -10 -10 q2 18 8 30z" fill="#67c077" />
          <path d="M50 64 L46 26 q10 -2 8 10 q8 -8 12 0 q-10 12 -16 28z" fill="#3d8a4d" />
          <path d="M38 64 h24 l-4 22 h-16 z" fill="#c96f4a" />
          <rect x="35" y="60" width="30" height="6" rx="2" fill="#e08a63" />
        </svg>
      );

    case 'x_arcade':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect x="24" y="16" width="52" height="74" rx="4" fill="#2c1550" stroke="#59e8ff" strokeWidth="2" />
          <rect x="30" y="22" width="40" height="26" rx="2" fill="#08131f" stroke="#59e8ff" strokeWidth="1" />
          <rect x="34" y="28" width="6" height="6" fill="#ffd76e" />
          <rect x="44" y="28" width="6" height="6" fill="#ff5fd2" />
          <rect x="54" y="28" width="6" height="6" fill="#59e8ff" />
          <rect x="34" y="38" width="16" height="4" fill="#9dffd2" />
          <rect x="30" y="52" width="40" height="10" rx="2" fill="#3d2470" />
          <circle cx="38" cy="57" r="3" fill="#ff5f6d" />
          <circle cx="48" cy="57" r="2.4" fill="#f2c14e" />
          <circle cx="56" cy="57" r="2.4" fill="#59e8ff" />
          <rect x="28" y="66" width="44" height="18" rx="2" fill="#1b0d31" stroke="#8a56b8" strokeWidth="1" />
        </svg>
      );

    case 'x_garland':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 22 Q50 52 96 22" stroke="#8a5a2b" strokeWidth="1.6" fill="none" />
          {[
            [10, 26, '#E63946'],
            [22, 34, '#F2C14E'],
            [35, 40, '#2fb39a'],
            [50, 42, '#3d7fd9'],
            [65, 40, '#FF7FB0'],
            [78, 34, '#F2C14E'],
            [90, 26, '#E63946'],
          ].map(([x, y, color]) => (
            <path key={String(x)} d={`M${Number(x) - 6} ${Number(y) - 2} L${Number(x) + 6} ${Number(y) - 2} L${x} ${Number(y) + 13} Z`} fill={String(color)} stroke="rgba(0,0,0,.25)" strokeWidth="0.8" />
          ))}
          <text x="50" y="74" textAnchor="middle" fontSize="11" fontWeight="900" fill="#4b1f6f" fontFamily="'Jua', sans-serif">
            DUCK ROOM
          </text>
        </svg>
      );

    case 'x_tv':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path d="M38 18 L48 30 M62 18 L52 30" stroke="#3a3346" strokeWidth="2" strokeLinecap="round" />
          <rect x="14" y="30" width="72" height="54" rx="8" fill="#8a5a3c" stroke="#4a2a14" strokeWidth="2.4" />
          <rect x="20" y="36" width="48" height="40" rx="10" fill="#1d2b3a" stroke="#0d141c" strokeWidth="2" />
          <rect x="24" y="40" width="40" height="32" rx="8" fill={`url(#${glowId})`} opacity="0.95" />
          <path d="M30 50 L42 58 L30 66 Z" fill="#ffffff" opacity="0.85" />
          <circle cx="77" cy="46" r="4" fill="#d9c08a" stroke="#4a2a14" strokeWidth="1.2" />
          <circle cx="77" cy="58" r="4" fill="#d9c08a" stroke="#4a2a14" strokeWidth="1.2" />
          <rect x="72" y="66" width="10" height="6" rx="1" fill="#4a2a14" opacity="0.6" />
          <rect x="22" y="84" width="10" height="8" rx="2" fill="#4a2a14" />
          <rect x="68" y="84" width="10" height="8" rx="2" fill="#4a2a14" />
          <defs>
            <radialGradient id={glowId} cx="0.4" cy="0.4" r="0.8">
              <stop offset="0" stopColor="#9fe8ff" />
              <stop offset="1" stopColor="#3d7fd9" />
            </radialGradient>
          </defs>
        </svg>
      );

    case 'x_beanbag':
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMax meet"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <ellipse cx="50" cy="93" rx="40" ry="5" fill="#000" opacity="0.18" />
          <path d="M12 88 C6 64 22 40 46 38 C66 36 90 52 90 74 C90 88 80 94 50 94 C26 94 14 94 12 88 Z" fill="#6B3A94" stroke="#3b1858" strokeWidth="2.2" />
          <path d="M22 70 C34 58 60 56 78 66" stroke="#8a56b8" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M30 46 C40 42 54 42 62 46" stroke="#a679d1" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
          <circle cx="50" cy="80" r="5" fill="#F2C14E" stroke="#9a6b12" strokeWidth="1.2" />
          <text x="50" y="83" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#5a3d00">덕</text>
        </svg>
      );

    /* ---- 아이소메트릭 가구 (왼쪽 벽에 붙는 선반 / 오른쪽 벽에 붙는 책상) ---- */
    case 'x_shelf': {
      /* 뒷면은 왼쪽 벽, 앞면은 (1, 0.5) 방향으로 30만큼 나옴. 판은 h = 0·75, 윗판 150 */
      const boards = [0, 75];
      const board = (h: number) => `M30 ${15 - h} L140 ${-40 - h} L110 ${-55 - h} L0 ${-h} Z`;
      return (
        <svg viewBox="0 -205 140 220" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
          {/* 안쪽(뒷판) */}
          <path d="M0 0 L110 -55 L110 -205 L0 -150 Z" fill="#6b4524" />
          <path d="M110 -55 L140 -40 L140 -190 L110 -205 Z" fill="#5a391c" />
          {boards.map((h) => (
            <g key={h}>
              <path d={board(h)} fill="#d7a466" />
              <path d={`M30 ${15 - h} L140 ${-40 - h} L140 ${-34 - h} L30 ${21 - h} Z`} fill="#a9733d" />
            </g>
          ))}
          {/* 윗판 */}
          <path d="M0 -150 L110 -205 L140 -190 L30 -135 Z" fill="#e2b273" />
          {/* 왼쪽 옆판 */}
          <path d="M0 0 L30 15 L30 -135 L0 -150 Z" fill="#9b673a" />
          {/* 앞 기둥 */}
          <path d="M30 15 L37 11.5 L37 -138.5 L30 -135 Z" fill="#b98348" />
          <path d="M133 -36.5 L140 -40 L140 -190 L133 -186.5 Z" fill="#b98348" />
          <path d="M0 0 L30 15 L140 -40 L140 -190 L110 -205 L0 -150 Z" fill="none" stroke="#4a2c12" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    }

    case 'x_desk':
      return (
        <svg viewBox="-52 -2 184 158" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
          {/* 다리 */}
          <path d="M126 70 h5 v56 h-5z" fill="#7a4d24" />
          <path d="M76 95 h6 v58 h-6z" fill="#8e5c2e" />
          <path d="M-48 30 h6 v58 h-6z" fill="#8e5c2e" />
          {/* 서랍장 */}
          <path d="M-36 37 L14 62 L14 88 L-36 63 Z" fill="#b07a45" stroke="#4a2c12" strokeWidth="1.2" />
          <path d="M-31 47 L9 67" stroke="#4a2c12" strokeWidth="1" opacity=".5" />
          <circle cx="-11" cy="61" r="2" fill="#f2c14e" />
          {/* 상판 */}
          <path d="M0 0 L130 65 L80 90 L-50 25 Z" fill="#dcaa6a" />
          <path d="M-50 25 L80 90 L80 97 L-50 32 Z" fill="#a46e38" />
          <path d="M80 90 L130 65 L130 72 L80 97 Z" fill="#8e5c2e" />
          <path d="M0 0 L130 65 L130 72 L80 97 L-50 32 L-50 25 Z" fill="none" stroke="#4a2c12" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M10 14 L100 59" stroke="#fff" strokeOpacity=".25" strokeWidth="2" />
        </svg>
      );

    default:
      return null;
  }
}
