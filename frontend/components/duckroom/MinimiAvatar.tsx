'use client';

/* =====================================================================
   덕캐 — 덕지 스타일 오리 아바타 (SVG 파츠 조합 + 파츠 색 + 스티커)
   ---------------------------------------------------------------------
   · 이미지 파일 없이 파츠 id 조합만으로 그립니다. 어떤 조합이든 몸에 맞게 맞물립니다.
   · 좌표계: viewBox 0 0 120 150, 발바닥 y≈146. 머리 중심 (60,54), 몸 중심 (60,110).
   · 새 파츠를 추가하려면 data/avatarCatalog.ts 에 항목을 넣고 아래 switch에 그림을 추가하세요.
   ===================================================================== */

import type { ReactElement } from 'react';
import { useId } from 'react';
import type { AvatarLook, AvatarSticker, TintSlot } from '../../data/duckroomData';
import { normalizeLook } from '../../data/avatarCatalog';

interface Palette {
  base: string;
  shade: string;
  belly: string;
  line: string;
}

const BODY: Record<string, Palette> = {
  body_yellow: { base: '#FFD43B', shade: '#F0B416', belly: '#FFF0A6', line: '#6b3f0c' },
  body_cream: { base: '#FFF4DC', shade: '#EBD2A2', belly: '#FFFFFF', line: '#6e532a' },
  body_mint: { base: '#9FE3C8', shade: '#6FC7A6', belly: '#E3FFF3', line: '#245e49' },
  body_pink: { base: '#FFB3CB', shade: '#F089AA', belly: '#FFE5EE', line: '#7d2c4c' },
  body_purple: { base: '#BDA5F2', shade: '#957ADB', belly: '#EEE6FF', line: '#43287f' },
  body_choco: { base: '#C08A60', shade: '#97633D', belly: '#EBCBA8', line: '#3f2410' },
  body_black: { base: '#3E3549', shade: '#241d2c', belly: '#6E6382', line: '#0f0b14' },
  body_gold: { base: '#F7CF5B', shade: '#D6A239', belly: '#FFF1BA', line: '#6d4a0b' },
};

const BEAK = '#FF9F1C';
const BEAK_DARK = '#C96A00';
const EYE = '#2a1a12';

/** 옷 색 — 팔(소매) 색을 맞추기 위해 따로 둡니다. */
const SLEEVE: Record<string, string | null> = {
  outfit_none: null,
  outfit_tee: '#FFFFFF',
  outfit_jersey: '#E63946',
  outfit_hoodie: '#6B3A94',
  outfit_cheer: '#FFC93C',
  outfit_overall: '#FFF7E0',
  outfit_sailor: '#FFFFFF',
  outfit_dobok: '#FFFFFF',
  outfit_hanbok: 'SAEKDONG',
  outfit_suit: '#2B2F4A',
};

/** 위를 덮는 모자는 머리 깃털을 숨깁니다. */
const COVERS_TUFT = new Set(['hat_cap', 'hat_beanie', 'hat_straw']);

function heartPath(cx: number, cy: number, size: number): string {
  const s = size / 2;
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.6} ${cy - s * 0.2} ${cx - s * 0.7} ${cy - s * 1.35} ${cx} ${cy - s * 0.45} C${cx + s * 0.7} ${cy - s * 1.35} ${cx + s * 1.6} ${cy - s * 0.2} ${cx} ${cy + s * 0.9} Z`;
}

function starPath(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  let d = '';
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  return `${d}Z`;
}

function sparklePath(cx: number, cy: number, r: number): string {
  const q = r * 0.28;
  return `M${cx} ${cy - r} Q${cx + q} ${cy - q} ${cx + r} ${cy} Q${cx + q} ${cy + q} ${cx} ${cy + r} Q${cx - q} ${cy + q} ${cx - r} ${cy} Q${cx - q} ${cy - q} ${cx} ${cy - r} Z`;
}

function noteGlyph(x: number, y: number, color: string, key: string): ReactElement {
  return (
    <g key={key} className="mm-float" style={{ animationDelay: `${(x % 7) * 0.2}s` }}>
      <ellipse cx={x} cy={y} rx="3.6" ry="2.8" fill={color} transform={`rotate(-20 ${x} ${y})`} />
      <path d={`M${x + 3.2} ${y - 0.5} V${y - 13} Q${x + 8} ${y - 11} ${x + 9} ${y - 7}`} stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** #rrggbb → 밝기를 살린 채 그 색으로 물들이는 색 행렬 */
function tintMatrix(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const k = 0.9;
  const o = 0.26;
  const row = (c: number) => `${(c * k * 0.2126).toFixed(4)} ${(c * k * 0.7152).toFixed(4)} ${(c * k * 0.0722).toFixed(4)} 0 ${(c * o).toFixed(4)}`;
  return `${row(r)} ${row(g)} ${row(b)} 0 0 0 1 0`;
}

/** 스티커 그림 (원점 중심, 기본 지름 약 16) */
function stickerArt(sticker: AvatarSticker, goldId: string): ReactElement | null {
  switch (sticker.id) {
    case 'st_heart':
      return <path d={heartPath(0, 0, 14)} fill="#ff4f7b" stroke="#ffffff" strokeWidth="1.4" />;
    case 'st_sparkle':
      return <path d={sparklePath(0, 0, 8)} fill="#fff6b0" stroke="#f0b72f" strokeWidth="1" />;
    case 'st_star':
      return <path d={starPath(0, 0, 8.5, 3.8)} fill="#ffd23f" stroke="#c98f1e" strokeWidth="1.2" strokeLinejoin="round" />;
    case 'st_flower':
      return (
        <g>
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle key={deg} cx={Math.cos((deg * Math.PI) / 180) * 4.6} cy={Math.sin((deg * Math.PI) / 180) * 4.6} r="3.8" fill="#ff9ac4" stroke="#ffffff" strokeWidth="0.8" />
          ))}
          <circle r="2.8" fill="#ffd23f" />
        </g>
      );
    case 'st_clover':
      return (
        <g fill="#3cb46e" stroke="#ffffff" strokeWidth="0.8">
          {[0, 90, 180, 270].map((deg) => (
            <path key={deg} d={heartPath(0, -4.2, 8)} transform={`rotate(${deg})`} />
          ))}
          <path d="M0 0 Q2 6 5 8" stroke="#2c8a52" strokeWidth="1.4" fill="none" />
        </g>
      );
    case 'st_note':
      return (
        <g fill="#6b3a94" stroke="#6b3a94">
          <ellipse cx="-2" cy="4" rx="3.6" ry="2.8" transform="rotate(-20 -2 4)" stroke="none" />
          <path d="M1.2 3.4 V-8 Q6 -6 7 -2" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'st_bolt':
      return <path d="M2 -9 L-5 1 L0 1 L-2 9 L5 -2 L0 -2 Z" fill="#ffd23f" stroke="#b37b00" strokeWidth="1.1" strokeLinejoin="round" />;
    case 'st_bandaid':
      return (
        <g transform="rotate(-30)">
          <rect x="-9" y="-3.4" width="18" height="6.8" rx="3.4" fill="#f3c69c" stroke="#c9915e" strokeWidth="0.8" />
          <rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="#e9b182" />
          <g fill="#c9915e">
            <circle cx="-1.4" cy="-1.4" r="0.6" />
            <circle cx="1.4" cy="1.4" r="0.6" />
            <circle cx="1.4" cy="-1.4" r="0.6" />
            <circle cx="-1.4" cy="1.4" r="0.6" />
          </g>
        </g>
      );
    case 'st_ribbon':
      return (
        <g fill="#e63946" stroke="#9e1b28" strokeWidth="0.9" strokeLinejoin="round">
          <path d="M0 0 L-9 -6 L-9 6 Z" />
          <path d="M0 0 L9 -6 L9 6 Z" />
          <path d="M-1 1 L-4 9 L-1 7 L1 9 Z" />
          <circle r="2.4" />
        </g>
      );
    case 'st_fire':
      return (
        <g>
          <path d="M0 9 C-7 7 -7 -1 -2 -5 C-2 -1 1 -1 1 -4 C1 -7 0 -9 2 -10 C6 -6 8 -2 7 3 C6 7 3 9 0 9 Z" fill="#ff6a1a" />
          <path d="M0 8 C-3 7 -3 3 0 0 C1 3 3 3 3 5 C3 7 2 8 0 8 Z" fill="#ffd23f" />
        </g>
      );
    case 'st_badge':
      return (
        <g>
          <circle r="8.5" fill="#631221" stroke="#e0b04a" strokeWidth="1.8" />
          <text y="3.4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#ffd15c" fontFamily="'Apple SD Gothic Neo','Malgun Gothic',sans-serif">
            덕
          </text>
        </g>
      );
    case 'st_crown':
      return (
        <g>
          <path d="M-9 5 L-9 -5 L-4.5 0 L0 -8 L4.5 0 L9 -5 L9 5 Z" fill={`url(#${goldId})`} stroke="#9a6b12" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="0" cy="1.5" r="1.6" fill="#e63946" />
          <circle cx="-5" cy="2.5" r="1.1" fill="#3dbbe8" />
          <circle cx="5" cy="2.5" r="1.1" fill="#3dbbe8" />
        </g>
      );
    case 'st_egg':
      return (
        <g>
          <ellipse rx="6.4" ry="8.2" fill={`url(#${goldId})`} stroke="#9a6b12" strokeWidth="1" />
          <path d={sparklePath(-2, -3, 2.4)} fill="#ffffff" />
        </g>
      );
    default:
      return null;
  }
}

interface MinimiAvatarProps {
  look: Partial<AvatarLook> | null | undefined;
  /** 둥실 애니메이션 (방·프로필에서 켜고, 목록 썸네일에서는 꺼도 됨) */
  animate?: boolean;
  className?: string;
  title?: string;
  /** 오른쪽을 보게 뒤집기 */
  flip?: boolean;
}

export function MinimiAvatar({ look: rawLook, animate = true, className, title, flip = false }: MinimiAvatarProps) {
  const look = normalizeLook(rawLook);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const ids = {
    body: `mm-body-${uid}`,
    saek: `mm-saek-${uid}`,
    glow: `mm-glow-${uid}`,
    gold: `mm-gold-${uid}`,
    flame: `mm-flame-${uid}`,
    stick: `mm-stick-${uid}`,
    card: `mm-card-${uid}`,
  };

  const p = BODY[look.body] ?? BODY.body_yellow;
  const tint = look.tint ?? {};
  const tintSlots = (Object.keys(tint) as TintSlot[]).filter((slot) => Boolean(tint[slot]));
  const tf = (slot: TintSlot): string | undefined => (tint[slot] ? `url(#mm-t-${slot}-${uid})` : undefined);
  const skinFill = look.body === 'body_gold' ? `url(#${ids.gold})` : p.base;
  const holding = look.hand !== 'hand_none';
  const sleeve = SLEEVE[look.outfit] ?? null;
  const armFill = sleeve === 'SAEKDONG' ? `url(#${ids.saek})` : sleeve ?? (look.body === 'body_gold' ? `url(#${ids.gold})` : p.base);
  const stroke = { stroke: p.line, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

  /* ---------------- 효과(뒤) ---------------- */
  const effectBack = (): ReactElement | null => {
    switch (look.effect) {
      case 'effect_wings':
        return (
          <g className="mm-flap">
            <path d="M44 92 C36 74 18 62 6 68 C1 72 4 79 9 81 C2 85 4 92 11 93 C6 98 10 105 17 104 C17 111 25 114 32 110 C39 107 43 101 44 92 Z" fill="#FFFFFF" stroke="#AEBEEA" strokeWidth="2" strokeLinejoin="round" />
            <path d="M 76 92 C 84 74 102 62 114 68 C 119 72 116 79 111 81 C 118 85 116 92 109 93 C 114 98 110 105 103 104 C 103 111 95 114 88 110 C 81 107 77 101 76 92 Z" fill="#FFFFFF" stroke="#AEBEEA" strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 82 C20 80 28 82 36 86 M14 94 C22 92 30 94 38 96 M20 104 C26 103 32 103 38 103" stroke="#D2DCF6" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 108 82 C 100 80 92 82 84 86 M 106 94 C 98 92 90 94 82 96 M 100 104 C 94 103 88 103 82 103" stroke="#D2DCF6" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'effect_halo':
        return <circle cx="60" cy="60" r="52" fill={`url(#${ids.glow})`} className="mm-pulse" />;
      case 'effect_flame':
        return (
          <g className="mm-flicker">
            <path d="M60 146 C20 146 10 112 22 90 C24 104 30 108 32 100 C28 80 40 64 46 58 C46 72 52 74 54 66 C56 52 62 44 66 40 C64 54 70 60 74 52 C80 64 86 70 84 84 C90 80 92 72 94 66 C104 84 104 104 98 112 C104 110 106 104 108 98 C112 122 96 146 60 146 Z" fill={`url(#${ids.flame})`} opacity="0.9" />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 다리 · 신발 ---------------- */
  const shoes = (): ReactElement => {
    const legs = (
      <g>
        <rect x="46" y="126" width="5" height="12" rx="2" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.4" />
        <rect x="69" y="126" width="5" height="12" rx="2" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.4" />
      </g>
    );
    switch (look.shoes) {
      case 'shoes_sneakers':
        return (
          <g>
            {legs}
            {[48.5, 71.5].map((x) => (
              <g key={x}>
                <path d={`M${x - 11} 141 Q${x - 11} 132 ${x - 2} 132 Q${x + 8} 132 ${x + 11} 139 L${x + 11} 142 Z`} fill="#E63946" stroke="#7a1520" strokeWidth="1.6" />
                <rect x={x - 12} y="140.5" width="24" height="5" rx="2.5" fill="#FFFFFF" stroke="#7a1520" strokeWidth="1.4" />
                <path d={`M${x - 4} 134.5 l4 2 M${x - 1} 133.5 l4 2`} stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
              </g>
            ))}
          </g>
        );
      case 'shoes_boots':
        return (
          <g>
            {[48.5, 71.5].map((x) => (
              <g key={x}>
                <path d={`M${x - 7} 124 H${x + 6} V138 Q${x + 12} 138 ${x + 12} 143 V145 H${x - 8} Q${x - 8} 141 ${x - 7} 138 Z`} fill="#FFD23F" stroke="#9c7a00" strokeWidth="1.6" strokeLinejoin="round" />
                <rect x={x - 8} y="124" width="15" height="4" rx="1.5" fill="#F5B700" />
              </g>
            ))}
          </g>
        );
      case 'shoes_loafer':
        return (
          <g>
            {legs}
            {[48.5, 71.5].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="140.5" rx="11" ry="5.2" fill="#231b22" stroke="#000" strokeWidth="1.2" />
                <path d={`M${x - 6} 137.5 Q${x} 135 ${x + 6} 137.5`} stroke="#6a5a62" strokeWidth="1.4" fill="none" />
                <ellipse cx={x - 4} cy="138.5" rx="3" ry="1.2" fill="#ffffff" opacity="0.35" />
              </g>
            ))}
          </g>
        );
      case 'shoes_slipper':
        return (
          <g>
            {legs}
            {[48.5, 71.5].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="141" rx="11.5" ry="5" fill="#FFB3CB" stroke="#c0567c" strokeWidth="1.4" />
                {[-7, -2, 3, 8].map((dx) => (
                  <circle key={dx} cx={x + dx} cy="137.5" r="3" fill="#FFD6E3" stroke="#e58aab" strokeWidth="1" />
                ))}
              </g>
            ))}
          </g>
        );
      default:
        return (
          <g>
            {legs}
            {[48.5, 71.5].map((x) => (
              <g key={x}>
                <path d={`M${x - 10} 143 Q${x - 9} 136 ${x} 136 Q${x + 9} 136 ${x + 10} 143 Q${x + 5} 145 ${x} 143 Q${x - 5} 145 ${x - 10} 143 Z`} fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" strokeLinejoin="round" />
              </g>
            ))}
          </g>
        );
    }
  };

  /* ---------------- 옷 (몸 클립 안쪽) ---------------- */
  const outfitInside = (): ReactElement | null => {
    switch (look.outfit) {
      case 'outfit_tee':
        return (
          <g>
            <rect x="30" y="86" width="60" height="40" fill="#FFFFFF" />
            {[94, 102, 110, 118].map((y) => (
              <rect key={y} x="30" y={y} width="60" height="3.6" fill="#3d5a98" />
            ))}
          </g>
        );
      case 'outfit_jersey':
        return (
          <g>
            <rect x="30" y="86" width="60" height="42" fill="#E63946" />
            <rect x="30" y="122" width="60" height="4" fill="#FFFFFF" />
            <circle cx="60" cy="107" r="4" fill="none" stroke="#FFFFFF" strokeWidth="2.6" />
            <circle cx="60" cy="116" r="5" fill="none" stroke="#FFFFFF" strokeWidth="2.6" />
          </g>
        );
      case 'outfit_hoodie':
        return (
          <g>
            <rect x="30" y="86" width="60" height="44" fill="#6B3A94" />
            <path d="M48 112 H72 Q73 124 70 125 H50 Q47 124 48 112 Z" fill="#552b78" />
            <rect x="30" y="124" width="60" height="4" fill="#552b78" />
          </g>
        );
      case 'outfit_cheer':
        return (
          <g>
            <rect x="30" y="86" width="60" height="42" fill="#FFC93C" />
            <rect x="30" y="122" width="60" height="4" fill="#4B1F6F" />
            <text x="60" y="114" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#4B1F6F" fontFamily="Arial, sans-serif">
              DUCKJI
            </text>
            <path d={starPath(60, 102, 4, 1.8)} fill="#4B1F6F" />
          </g>
        );
      case 'outfit_overall':
        return (
          <g>
            <rect x="30" y="86" width="60" height="44" fill="#FFF7E0" />
            <rect x="30" y="106" width="60" height="26" fill="#4E7AC7" />
            <rect x="48" y="100" width="24" height="10" rx="2" fill="#4E7AC7" />
            <path d="M44 88 L50 104 M76 88 L70 104" stroke="#4E7AC7" strokeWidth="4" strokeLinecap="round" />
            <rect x="54" y="110" width="12" height="7" rx="1.5" fill="#3f66ab" />
          </g>
        );
      case 'outfit_sailor':
        return (
          <g>
            <rect x="30" y="86" width="60" height="44" fill="#FFFFFF" />
            <rect x="30" y="120" width="60" height="10" fill="#26408B" />
            <rect x="30" y="118" width="60" height="1.6" fill="#FFFFFF" />
          </g>
        );
      case 'outfit_dobok':
        return (
          <g>
            <rect x="30" y="86" width="60" height="44" fill="#FFFFFF" />
            <path d="M46 88 L64 114 M74 88 L56 114" stroke="#d9dce6" strokeWidth="2" />
            <rect x="30" y="115" width="60" height="6" fill="#1b1b1f" />
          </g>
        );
      case 'outfit_hanbok':
        return (
          <g>
            <rect x="30" y="86" width="60" height="24" fill="#FFE27A" />
            <rect x="30" y="106" width="60" height="28" fill="#E84A6F" />
            <rect x="30" y="106" width="60" height="2" fill="#c4325a" />
          </g>
        );
      case 'outfit_suit':
        return (
          <g>
            <rect x="30" y="86" width="60" height="44" fill="#2B2F4A" />
            <path d="M50 88 L60 112 L70 88 Z" fill="#FFFFFF" />
            <path d="M50 88 L56 104 L52 106 Z M70 88 L64 104 L68 106 Z" fill="#3a3f63" />
            <circle cx="60" cy="118" r="1.6" fill="#d9c27a" />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 옷 (몸 밖으로 나오는 장식) ---------------- */
  const outfitOutside = (): ReactElement | null => {
    switch (look.outfit) {
      case 'outfit_jersey':
        return <path d="M50 90 L60 99 L70 90" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      case 'outfit_hoodie':
        return (
          <g>
            <path d="M55 90 L54 102 M65 90 L66 102" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="54" cy="103.5" r="1.8" fill="#FFFFFF" />
            <circle cx="66" cy="103.5" r="1.8" fill="#FFFFFF" />
          </g>
        );
      case 'outfit_overall':
        return (
          <g>
            <circle cx="50" cy="104" r="2" fill="#F2C14E" stroke="#9a6b12" strokeWidth="0.8" />
            <circle cx="70" cy="104" r="2" fill="#F2C14E" stroke="#9a6b12" strokeWidth="0.8" />
          </g>
        );
      case 'outfit_sailor':
        return (
          <g>
            <path d="M40 90 Q60 96 80 90 L74 104 Q60 100 46 104 Z" fill="#26408B" stroke="#18295c" strokeWidth="1.2" />
            <path d="M54 98 L60 110 L66 98 Z" fill="#E63946" stroke="#9a1f2a" strokeWidth="1" />
          </g>
        );
      case 'outfit_dobok':
        return (
          <g>
            <path d="M58 118 L52 128 M62 118 L68 128" stroke="#1b1b1f" strokeWidth="3.4" strokeLinecap="round" />
            <rect x="56" y="114" width="8" height="8" rx="2" fill="#1b1b1f" />
          </g>
        );
      case 'outfit_hanbok':
        return (
          <g>
            <path d="M62 100 Q70 96 72 100 Q70 104 62 101 Z" fill="#C4325A" />
            <path d="M62 101 Q58 112 60 118 M63 101 Q66 110 70 116" stroke="#C4325A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'outfit_suit':
        return <path d="M58 92 L62 92 L63 106 L60 110 L57 106 Z" fill="#D62839" stroke="#8a1424" strokeWidth="0.8" />;
      default:
        return null;
    }
  };

  /* ---------------- 팔 ---------------- */
  const arms = (): ReactElement => (
    <g>
      <ellipse cx="37" cy="108" rx="7" ry="12.5" fill={armFill} {...stroke} transform="rotate(24 37 108)" />
      {holding ? (
        <ellipse cx="88" cy="98" rx="7" ry="12.5" fill={armFill} {...stroke} transform="rotate(-58 88 98)" />
      ) : (
        <ellipse cx="83" cy="108" rx="7" ry="12.5" fill={armFill} {...stroke} transform="rotate(-24 83 108)" />
      )}
    </g>
  );

  /* ---------------- 머리 깃털 ---------------- */
  const tuft = (): ReactElement | null => {
    if (COVERS_TUFT.has(look.hat)) return null;
    return (
      <g>
        <path d="M58 22 C52 14 54 6 60 4 C58 10 60 16 62 21 Z" fill={p.base} {...stroke} strokeWidth={1.8} />
        <path d="M62 22 C64 12 70 9 75 10 C70 13 66 18 65 23 Z" fill={p.base} {...stroke} strokeWidth={1.8} />
      </g>
    );
  };

  /* ---------------- 볼 ---------------- */
  const cheeks = (): ReactElement | null => {
    switch (look.cheek) {
      case 'cheek_pink':
        return (
          <g fill="#FF7FA3" opacity="0.55">
            <ellipse cx="35" cy="66" rx="7" ry="4.3" />
            <ellipse cx="85" cy="66" rx="7" ry="4.3" />
          </g>
        );
      case 'cheek_blush':
        return (
          <g>
            <g fill="#FF5C8A" opacity="0.6">
              <ellipse cx="35" cy="66" rx="8.5" ry="5" />
              <ellipse cx="85" cy="66" rx="8.5" ry="5" />
            </g>
            <path d="M30 66 l3 -4 M35 67 l3 -4 M80 66 l3 -4 M85 67 l3 -4" stroke="#d63a67" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        );
      case 'cheek_heart':
        return (
          <g fill="#FF5C8A" opacity="0.85">
            <path d={heartPath(35, 66, 9)} />
            <path d={heartPath(85, 66, 9)} />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 눈 ---------------- */
  const eyeBasic = (cx: number): ReactElement => (
    <g key={`e${cx}`}>
      <ellipse cx={cx} cy="52" rx="6.2" ry="7.8" fill={EYE} />
      <circle cx={cx + 2} cy="48.6" r="2.6" fill="#FFFFFF" />
      <circle cx={cx - 2} cy="55.5" r="1.2" fill="#FFFFFF" />
    </g>
  );
  const eyeArc = (cx: number, down = false): ReactElement => (
    <path
      key={`a${cx}`}
      d={down ? `M${cx - 6} 51 Q${cx} 56 ${cx + 6} 51` : `M${cx - 6} 54 Q${cx} 46 ${cx + 6} 54`}
      stroke={EYE}
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
  );
  const eyes = (): ReactElement => {
    switch (look.eyes) {
      case 'eyes_smile':
        return <g>{[46, 74].map((x) => eyeArc(x))}</g>;
      case 'eyes_dot':
        return (
          <g>
            {[46, 74].map((x) => (
              <g key={x}>
                <circle cx={x} cy="52" r="3.4" fill={EYE} />
                <circle cx={x + 1} cy="51" r="0.9" fill="#FFFFFF" />
              </g>
            ))}
          </g>
        );
      case 'eyes_sleepy':
        return (
          <g>
            {[46, 74].map((x) => eyeArc(x, true))}
            <path d="M38 50 l-2 -2 M82 50 l2 -2" stroke={EYE} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'eyes_wink':
        return (
          <g>
            {eyeBasic(46)}
            <path d="M68 49 L79 52.5 L68 56" stroke={EYE} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'eyes_heart':
        return (
          <g fill="#FF3D6E" stroke="#a3133d" strokeWidth="1">
            <path d={heartPath(46, 52, 13)} />
            <path d={heartPath(74, 52, 13)} />
            <circle cx="43" cy="49" r="1.6" fill="#FFFFFF" stroke="none" />
            <circle cx="71" cy="49" r="1.6" fill="#FFFFFF" stroke="none" />
          </g>
        );
      case 'eyes_star':
        return (
          <g>
            {[46, 74].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="52" rx="6.4" ry="7.8" fill={EYE} />
                <path d={starPath(x, 52.5, 5.2, 2.2)} fill="#FFE066" />
                <circle cx={x + 2.6} cy="47.6" r="1.4" fill="#FFFFFF" />
              </g>
            ))}
          </g>
        );
      default:
        return <g>{[46, 74].map((x) => eyeBasic(x))}</g>;
    }
  };

  /* ---------------- 부리 ---------------- */
  const mouth = (): ReactElement => {
    switch (look.mouth) {
      case 'mouth_open':
        return (
          <g>
            <path d="M47 64 Q60 86 73 64 Z" fill="#8B1E2B" stroke={BEAK} strokeWidth="3.2" strokeLinejoin="round" />
            <ellipse cx="60" cy="75" rx="6.5" ry="4" fill="#FF7A8A" />
            <path d="M45 64 Q47 55 60 55 Q73 55 75 64 Q60 69 45 64 Z" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="56" cy="60" r="1" fill={BEAK_DARK} />
            <circle cx="64" cy="60" r="1" fill={BEAK_DARK} />
          </g>
        );
      case 'mouth_tongue':
        return (
          <g>
            <path d="M60 68 Q59 79 64 80 Q69 79 67 68 Z" fill="#FF7A8A" stroke="#d1476a" strokeWidth="1.2" />
            <ellipse cx="60" cy="66" rx="13" ry="6.5" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" />
            <path d="M48 66 Q60 70 72 66" stroke={BEAK_DARK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'mouth_o':
        return (
          <g>
            <ellipse cx="60" cy="67" rx="8.5" ry="8" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" />
            <ellipse cx="60" cy="68" rx="4" ry="4.2" fill="#8B1E2B" />
          </g>
        );
      case 'mouth_grin':
        return (
          <g>
            <ellipse cx="60" cy="66" rx="13" ry="6.5" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" />
            <path d="M48 65 Q62 74 73 62" stroke={BEAK_DARK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        );
      default:
        return (
          <g>
            <ellipse cx="60" cy="66" rx="13" ry="6.5" fill={BEAK} stroke={BEAK_DARK} strokeWidth="1.6" />
            <path d="M48 66 Q60 70 72 66" stroke={BEAK_DARK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <circle cx="56" cy="62.5" r="1" fill={BEAK_DARK} />
            <circle cx="64" cy="62.5" r="1" fill={BEAK_DARK} />
          </g>
        );
    }
  };

  /* ---------------- 안경 ---------------- */
  const glasses = (): ReactElement | null => {
    switch (look.glasses) {
      case 'glasses_round':
        return (
          <g fill="#ffffff" fillOpacity="0.18" stroke="#9a6b12" strokeWidth="2.2">
            <circle cx="46" cy="52" r="10" />
            <circle cx="74" cy="52" r="10" />
            <path d="M56 51 Q60 48 64 51" fill="none" />
            <path d="M36 50 L26 47 M84 50 L94 47" fill="none" />
          </g>
        );
      case 'glasses_sun':
        return (
          <g>
            <path d="M34 46 H58 Q58 60 46 60 Q34 60 34 46 Z" fill="#17131f" stroke="#000" strokeWidth="1.4" />
            <path d="M62 46 H86 Q86 60 74 60 Q62 60 62 46 Z" fill="#17131f" stroke="#000" strokeWidth="1.4" />
            <path d="M58 48 H62 M34 47 L25 44 M86 47 L95 44" stroke="#000" strokeWidth="2" />
            <path d="M38 49 l6 0" stroke="#ffffff" strokeWidth="1.6" opacity="0.6" strokeLinecap="round" />
            <path d="M66 49 l6 0" stroke="#ffffff" strokeWidth="1.6" opacity="0.6" strokeLinecap="round" />
          </g>
        );
      case 'glasses_heart':
        return (
          <g>
            <path d={heartPath(46, 52, 20)} fill="#FF5C8A" stroke="#a3133d" strokeWidth="1.6" fillOpacity="0.92" />
            <path d={heartPath(74, 52, 20)} fill="#FF5C8A" stroke="#a3133d" strokeWidth="1.6" fillOpacity="0.92" />
            <path d="M55 50 H65 M36 48 L26 45 M84 48 L94 45" stroke="#a3133d" strokeWidth="2" />
            <circle cx="41" cy="48" r="2" fill="#ffffff" opacity="0.7" />
            <circle cx="69" cy="48" r="2" fill="#ffffff" opacity="0.7" />
          </g>
        );
      case 'glasses_mono':
        return (
          <g>
            <circle cx="74" cy="52" r="10.5" fill="#ffffff" fillOpacity="0.2" stroke="#B8862A" strokeWidth="2.4" />
            <path d="M84 56 Q92 70 86 86" stroke="#B8862A" strokeWidth="1.2" fill="none" strokeDasharray="2 1.6" />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 머리 장식 ---------------- */
  const hat = (): ReactElement | null => {
    switch (look.hat) {
      case 'hat_cap':
        return (
          <g>
            <path d="M28 40 Q12 36 4 44 Q12 50 28 47 Z" fill="#C8202F" stroke="#6e0f18" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M24 46 Q24 15 60 14 Q96 15 96 46 Q60 37 24 46 Z" fill="#E63946" stroke="#6e0f18" strokeWidth="2" strokeLinejoin="round" />
            <path d="M25 45 Q60 36 95 45" stroke="#B71C2C" strokeWidth="3.4" fill="none" />
            <path d="M60 15 Q56 28 58 40 M42 20 Q42 30 44 40 M78 20 Q78 30 76 40" stroke="#c42634" strokeWidth="1.2" fill="none" />
            <circle cx="60" cy="15" r="3" fill="#B71C2C" stroke="#6e0f18" strokeWidth="1" />
            <path d="M74 30 Q78 26 82 30 Q78 34 74 30 Z" fill="#FFFFFF" opacity="0.9" />
          </g>
        );
      case 'hat_beanie':
        return (
          <g>
            <path d="M23 48 Q20 12 60 11 Q100 12 97 48 Z" fill="#4E7AC7" stroke="#24467f" strokeWidth="2" strokeLinejoin="round" />
            <rect x="22" y="38" width="76" height="12" rx="5" fill="#3c64ab" stroke="#24467f" strokeWidth="1.8" />
            {[30, 38, 46, 54, 62, 70, 78, 86].map((x) => (
              <path key={x} d={`M${x} 40 V48`} stroke="#2e528f" strokeWidth="1.4" />
            ))}
            <circle cx="60" cy="9" r="7.5" fill="#FFFFFF" stroke="#c9d3e6" strokeWidth="1.4" />
          </g>
        );
      case 'hat_bow':
        return (
          <g>
            <path d="M78 24 Q66 8 64 20 Q64 30 78 26 Z" fill="#FF7FB0" stroke="#b33a6c" strokeWidth="1.8" />
            <path d="M80 24 Q94 8 96 20 Q96 30 80 26 Z" fill="#FF7FB0" stroke="#b33a6c" strokeWidth="1.8" />
            <circle cx="79" cy="25" r="4.4" fill="#ff5c99" stroke="#b33a6c" strokeWidth="1.6" />
            <path d="M68 16 Q72 20 70 24 M90 16 Q86 20 88 24" stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.7" />
          </g>
        );
      case 'hat_headphone':
        return (
          <g>
            <path d="M22 56 Q20 14 60 13 Q100 14 98 56" stroke="#2b2b36" strokeWidth="6" fill="none" strokeLinecap="round" />
            <rect x="13" y="44" width="14" height="22" rx="6" fill="#FF5E7E" stroke="#2b2b36" strokeWidth="2" />
            <rect x="93" y="44" width="14" height="22" rx="6" fill="#FF5E7E" stroke="#2b2b36" strokeWidth="2" />
            <path d={heartPath(20, 55, 6)} fill="#ffffff" />
            <path d={heartPath(100, 55, 6)} fill="#ffffff" />
          </g>
        );
      case 'hat_bunny':
        return (
          <g>
            <ellipse cx="46" cy="8" rx="6.5" ry="17" fill="#FFFFFF" stroke="#c9b6c9" strokeWidth="1.8" transform="rotate(-14 46 8)" />
            <ellipse cx="46" cy="9" rx="3" ry="12" fill="#FFC2D6" transform="rotate(-14 46 9)" />
            <ellipse cx="74" cy="8" rx="6.5" ry="17" fill="#FFFFFF" stroke="#c9b6c9" strokeWidth="1.8" transform="rotate(14 74 8)" />
            <ellipse cx="74" cy="9" rx="3" ry="12" fill="#FFC2D6" transform="rotate(14 74 9)" />
            <path d="M28 34 Q60 14 92 34" stroke="#FF9EC0" strokeWidth="4" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'hat_cat':
        return (
          <g>
            <path d="M30 34 L34 10 L52 24 Z" fill="#4a4455" stroke="#221e29" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M34 28 L36 16 L46 24 Z" fill="#FFB3CB" />
            <path d="M90 34 L86 10 L68 24 Z" fill="#4a4455" stroke="#221e29" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M86 28 L84 16 L74 24 Z" fill="#FFB3CB" />
            <path d="M28 36 Q60 16 92 36" stroke="#221e29" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'hat_straw':
        return (
          <g>
            <ellipse cx="60" cy="38" rx="48" ry="9.5" fill="#E9C46A" stroke="#9c7a2a" strokeWidth="1.8" />
            <path d="M35 38 Q36 12 60 12 Q84 12 85 38 Z" fill="#F2D27A" stroke="#9c7a2a" strokeWidth="1.8" />
            <path d="M36 31 Q60 26 84 31 L84 36 Q60 31 36 36 Z" fill="#E63946" />
            <path d="M18 40 Q60 48 102 40" stroke="#c9a24a" strokeWidth="1.2" fill="none" />
          </g>
        );
      case 'hat_hanbok':
        return (
          <g>
            {[
              [60, 19],
              [41, 25],
              [79, 25],
            ].map(([x, y]) => (
              <g key={`${x}-${y}`}>
                {[0, 72, 144, 216, 288].map((angle) => (
                  <ellipse key={angle} cx={x} cy={y - 3.6} rx="2.4" ry="3.6" fill="#F6C445" stroke="#9a6b12" strokeWidth="0.8" transform={`rotate(${angle} ${x} ${y})`} />
                ))}
                <circle cx={x} cy={y} r="2.2" fill="#E63946" />
              </g>
            ))}
            <path d="M86 30 Q92 40 90 54 M88 30 Q96 40 96 52" stroke="#D62839" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="90" cy="55" r="2.4" fill="#D62839" />
            <circle cx="96" cy="53" r="2.4" fill="#D62839" />
          </g>
        );
      case 'hat_crown':
        return (
          <g>
            <path d="M38 26 L41 4 L51 16 L60 0 L69 16 L79 4 L82 26 Z" fill={`url(#${ids.gold})`} stroke="#8a5c0a" strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="37" y="22" width="46" height="7" rx="2" fill="#E0A82E" stroke="#8a5c0a" strokeWidth="1.6" />
            <circle cx="60" cy="25.5" r="2.4" fill="#D62839" />
            <circle cx="48" cy="25.5" r="1.8" fill="#3d7fd9" />
            <circle cx="72" cy="25.5" r="1.8" fill="#2fb39a" />
            <circle cx="60" cy="2" r="2" fill="#fff3b0" />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 손 아이템 (오른손 위 · 기준점 96,90) ---------------- */
  const handItem = (): ReactElement | null => {
    const t = 'translate(97 90)';
    switch (look.hand) {
      case 'hand_lightstick':
        return (
          <g transform={`${t} rotate(-10)`}>
            <circle cx="0" cy="-36" r="17" fill="#F2C14E" opacity="0.28" className="mm-pulse" />
            <rect x="-2.8" y="-26" width="5.6" height="30" rx="2.4" fill="#2a2340" stroke="#120d1c" strokeWidth="1.2" />
            <rect x="-3.6" y="-12" width="7.2" height="3" rx="1" fill="#F2C14E" />
            <circle cx="0" cy="-36" r="11" fill={`url(#${ids.stick})`} stroke="#4B1F6F" strokeWidth="1.8" />
            <path d={starPath(0, -36, 5.5, 2.4)} fill="#FFFFFF" />
          </g>
        );
      case 'hand_photocard':
        return (
          <g transform={`${t} rotate(10)`}>
            <rect x="-4" y="-38" width="22" height="30" rx="2.5" fill="#FFFFFF" stroke="#9b8fb8" strokeWidth="1.4" />
            <rect x="-1.5" y="-35.5" width="17" height="21" rx="1.4" fill={`url(#${ids.card})`} />
            <circle cx="7" cy="-28" r="4.4" fill="#ffe9d6" />
            <path d="M-0.5 -14.5 Q7 -24 14.5 -14.5 Z" fill="#6B3A94" />
            <path d={heartPath(13, -9, 4)} fill="#FF5C8A" />
          </g>
        );
      case 'hand_flag':
        return (
          <g transform={t}>
            <path d="M0 6 V-44" stroke="#8a5a2b" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M1 -44 L26 -36 L1 -27 Z" fill="#E63946" stroke="#8a1424" strokeWidth="1.2" strokeLinejoin="round" className="mm-wave" />
            <text x="9" y="-32.6" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="Arial, sans-serif">
              덕
            </text>
            <circle cx="0" cy="-45" r="2" fill="#F2C14E" />
          </g>
        );
      case 'hand_balloon':
        return (
          <g transform={t} className="mm-float-slow">
            <path d="M0 2 Q-6 -14 4 -26" stroke="#7d6f8f" strokeWidth="1.2" fill="none" />
            <path d={heartPath(6, -40, 26)} fill="#FF4D6D" stroke="#a3133d" strokeWidth="1.4" />
            <ellipse cx="0" cy="-44" rx="2.6" ry="4" fill="#ffffff" opacity="0.6" transform="rotate(-30 0 -44)" />
          </g>
        );
      case 'hand_icecream':
        return (
          <g transform={t}>
            <path d="M-7 -20 L7 -20 L0 2 Z" fill="#E2A866" stroke="#9a6a2e" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M-5 -14 L3 -18 M-3 -8 L5 -14 M-5 -18 L3 -6" stroke="#b57f3d" strokeWidth="0.9" />
            <circle cx="0" cy="-24" r="7.4" fill="#FFB3CB" stroke="#c0567c" strokeWidth="1.3" />
            <circle cx="0" cy="-34" r="6.8" fill="#9FE3C8" stroke="#3f9474" strokeWidth="1.3" />
            <circle cx="0" cy="-43" r="6.2" fill="#8a5a3c" stroke="#4a2a14" strokeWidth="1.3" />
            <circle cx="1" cy="-51" r="2.6" fill="#E63946" />
          </g>
        );
      case 'hand_fan':
        return (
          <g transform={`${t} rotate(-8)`}>
            <path d="M0 0 L-20 -22 A30 30 0 0 1 20 -22 Z" fill="#E63946" stroke="#F2C14E" strokeWidth="1.8" strokeLinejoin="round" />
            {[-16, -8, 0, 8, 16].map((x) => (
              <path key={x} d={`M0 0 L${x} -26`} stroke="#F2C14E" strokeWidth="0.9" opacity="0.8" />
            ))}
            <circle cx="-4" cy="-18" r="3" fill="#FFFFFF" opacity="0.9" />
            <circle cx="5" cy="-14" r="2.2" fill="#FFFFFF" opacity="0.9" />
            <circle cx="0" cy="0" r="2" fill="#8a5a2b" />
          </g>
        );
      case 'hand_robot':
        return (
          <g transform={t}>
            <path d="M0 -40 V-46" stroke="#4a4455" strokeWidth="1.6" />
            <circle cx="0" cy="-47" r="2" fill="#E63946" />
            <rect x="-8" y="-40" width="16" height="12" rx="3" fill="#dfe6f2" stroke="#3b4a6b" strokeWidth="1.4" />
            <rect x="-5" y="-36.5" width="10" height="4" rx="1" fill="#2be3ff" />
            <rect x="-10" y="-27" width="20" height="18" rx="3" fill="#3d7fd9" stroke="#1e3f72" strokeWidth="1.4" />
            <path d="M-6 -24 L0 -18 L6 -24" stroke="#E63946" strokeWidth="2.2" fill="none" strokeLinejoin="round" />
            <rect x="-9" y="-9" width="7" height="9" rx="1.5" fill="#dfe6f2" stroke="#3b4a6b" strokeWidth="1.2" />
            <rect x="2" y="-9" width="7" height="9" rx="1.5" fill="#dfe6f2" stroke="#3b4a6b" strokeWidth="1.2" />
          </g>
        );
      case 'hand_egg':
        return (
          <g transform={t}>
            <circle cx="0" cy="-16" r="17" fill="#F2C14E" opacity="0.25" className="mm-pulse" />
            <ellipse cx="0" cy="-16" rx="11" ry="14" fill={`url(#${ids.gold})`} stroke="#8a5c0a" strokeWidth="1.6" />
            <path d="M-6 -18 L-2 -14 L2 -19 L6 -14" stroke="#b07f1a" strokeWidth="1" fill="none" />
            <path d={sparklePath(-4, -24, 3.2)} fill="#ffffff" />
          </g>
        );
      default:
        return null;
    }
  };

  /* ---------------- 효과(앞) ---------------- */
  const effectFront = (): ReactElement | null => {
    switch (look.effect) {
      case 'effect_sparkle':
        return (
          <g fill="#FFE066" stroke="#d9a520" strokeWidth="0.6">
            {[
              [14, 30, 6],
              [106, 24, 5],
              [104, 118, 6.5],
              [14, 112, 5],
              [26, 70, 3.5],
            ].map(([x, y, r], index) => (
              <path key={index} d={sparklePath(x, y, r)} className="mm-twinkle" style={{ animationDelay: `${index * 0.35}s` }} />
            ))}
          </g>
        );
      case 'effect_hearts':
        return (
          <g fill="#FF5C8A">
            {[
              [14, 46, 10],
              [104, 60, 12],
              [18, 100, 8],
              [102, 26, 7],
            ].map(([x, y, s], index) => (
              <path key={index} d={heartPath(x, y, s)} className="mm-float" style={{ animationDelay: `${index * 0.4}s` }} />
            ))}
          </g>
        );
      case 'effect_notes':
        return (
          <g>
            {noteGlyph(12, 44, '#6B3A94', 'n1')}
            {noteGlyph(104, 34, '#3d7fd9', 'n2')}
            {noteGlyph(106, 104, '#E63946', 'n3')}
          </g>
        );
      case 'effect_halo':
        return (
          <g className="mm-float-slow">
            <ellipse cx="60" cy="9" rx="20" ry="5.5" fill="none" stroke="#F6C445" strokeWidth="4.2" />
            <ellipse cx="60" cy="9" rx="20" ry="5.5" fill="none" stroke="#fff6c9" strokeWidth="1.4" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      viewBox="0 0 120 150"
      xmlns="http://www.w3.org/2000/svg"
      className={['minimi', animate ? 'anim' : '', className ?? ''].filter(Boolean).join(' ')}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <clipPath id={ids.body}>
          <ellipse cx="60" cy="110" rx="24" ry="22" />
        </clipPath>
        <pattern id={ids.saek} width="6" height="15" patternUnits="userSpaceOnUse">
          <rect width="6" height="3" fill="#E63946" />
          <rect y="3" width="6" height="3" fill="#FFD23F" />
          <rect y="6" width="6" height="3" fill="#2fb39a" />
          <rect y="9" width="6" height="3" fill="#3d7fd9" />
          <rect y="12" width="6" height="3" fill="#FF7FB0" />
        </pattern>
        <radialGradient id={ids.glow}>
          <stop offset="0" stopColor="#FFE58A" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFE58A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={ids.gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF1A8" />
          <stop offset="0.5" stopColor="#F6C445" />
          <stop offset="1" stopColor="#C98F1E" />
        </linearGradient>
        <linearGradient id={ids.flame} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff3d00" />
          <stop offset="0.6" stopColor="#ff9100" />
          <stop offset="1" stopColor="#ffd54f" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={ids.stick}>
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.45" stopColor="#FFE58A" />
          <stop offset="1" stopColor="#B57BE8" />
        </radialGradient>
        {tintSlots.map((slot) => (
          <filter key={slot} id={`mm-t-${slot}-${uid}`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={tintMatrix(tint[slot] as string)} />
          </filter>
        ))}
        <linearGradient id={ids.card} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9c8ff" />
          <stop offset="1" stopColor="#ffd6e6" />
        </linearGradient>
      </defs>

      <g transform={flip ? 'translate(120 0) scale(-1 1)' : undefined}>
        <ellipse cx="60" cy="146" rx="26" ry="3.6" fill="#000000" opacity="0.18" />
        {effectBack()}
        <g className="mm-bob">
          <g filter={tf('shoes')}>{shoes()}</g>
          <g filter={tf('body')}>
            <ellipse cx="60" cy="110" rx="24" ry="22" fill={skinFill} {...stroke} />
            <ellipse cx="60" cy="114" rx="15" ry="14" fill={p.belly} />
          </g>
          <g clipPath={`url(#${ids.body})`}>
            <g filter={tf('outfit')}>{outfitInside()}</g>
          </g>
          <g filter={tf('body')}>
            <ellipse cx="60" cy="110" rx="24" ry="22" fill="none" {...stroke} />
          </g>
          <g filter={tf('outfit')}>{outfitOutside()}</g>
          <g filter={sleeve ? tf('outfit') : tf('body')}>{arms()}</g>
          <g filter={tf('body')}>
            {tuft()}
            <ellipse cx="60" cy="54" rx="37" ry="34" fill={skinFill} {...stroke} />
            <ellipse cx="50" cy="36" rx="12" ry="7" fill="#FFFFFF" opacity="0.28" transform="rotate(-20 50 36)" />
            {look.body === 'body_gold' ? (
              <g fill="#FFFFFF">
                <path d={sparklePath(30, 42, 3.4)} className="mm-twinkle" />
                <path d={sparklePath(88, 72, 2.8)} className="mm-twinkle" style={{ animationDelay: '0.6s' }} />
              </g>
            ) : null}
          </g>
          {cheeks()}
          {eyes()}
          {mouth()}
          <g filter={tf('glasses')}>{glasses()}</g>
          <g filter={tf('hat')}>{hat()}</g>
          <g filter={tf('hand')}>{handItem()}</g>
          {(look.stickers ?? []).map((sticker, index) => (
            <g key={`${sticker.id}-${index}`} transform={`translate(${sticker.x} ${sticker.y}) rotate(${sticker.r}) scale(${sticker.s})`} data-sticker={index}>
              {stickerArt(sticker, ids.gold)}
            </g>
          ))}
        </g>
        {effectFront()}
      </g>
    </svg>
  );
}

/** 스티커 하나만 그린 아이콘 (스티커 고르기 목록용) */
export function StickerIcon({ id }: { id: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const goldId = `st-gold-${uid}`;
  return (
    <svg viewBox="-12 -12 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="sticker-icon">
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF1A8" />
          <stop offset="0.5" stopColor="#F6C445" />
          <stop offset="1" stopColor="#C98F1E" />
        </linearGradient>
      </defs>
      {stickerArt({ id, x: 0, y: 0, s: 1, r: 0 }, goldId)}
    </svg>
  );
}

export default MinimiAvatar;
