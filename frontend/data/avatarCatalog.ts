/* =====================================================================
   덕캐 파츠 카탈로그 — 덕지 스타일 오리 덕캐
   ---------------------------------------------------------------------
   · 파츠 그림은 components/duckroom/MinimiAvatar.tsx 가 id로 그립니다.
   · 가격 0 = 기본 지급. 나머지는 선물가게에서 덕포인트로 삽니다.
   · 상점 아이템 id는 `av:<파츠id>` 입니다. (shopCatalog.ts 가 자동 생성)
   ===================================================================== */

import type { AvatarLook, AvatarPart, AvatarSlot, AvatarSticker, ShopBadge, TintSlot } from './duckroomData';

export const AVATAR_SLOTS: { slot: AvatarSlot; label: string; icon: string }[] = [
  { slot: 'body', label: '몸 색', icon: '🐥' },
  { slot: 'eyes', label: '눈', icon: '👀' },
  { slot: 'mouth', label: '부리', icon: '👄' },
  { slot: 'cheek', label: '볼', icon: '🌸' },
  { slot: 'hat', label: '머리', icon: '🧢' },
  { slot: 'outfit', label: '옷', icon: '👕' },
  { slot: 'shoes', label: '신발', icon: '👟' },
  { slot: 'glasses', label: '안경', icon: '🕶️' },
  { slot: 'hand', label: '손 아이템', icon: '🪄' },
  { slot: 'effect', label: '효과', icon: '✨' },
];

export const AVATAR_PARTS: AvatarPart[] = [
  /* 몸 색 */
  { id: 'body_yellow', slot: 'body', name: '덕지 노랑', price: 0 },
  { id: 'body_cream', slot: 'body', name: '우유 크림', price: 0 },
  { id: 'body_mint', slot: 'body', name: '민트초코', price: 800 },
  { id: 'body_pink', slot: 'body', name: '딸기우유', price: 800 },
  { id: 'body_purple', slot: 'body', name: '블루베리', price: 800 },
  { id: 'body_choco', slot: 'body', name: '구운 초코', price: 800 },
  { id: 'body_black', slot: 'body', name: '블레이즈 블랙', price: 1500, badge: 'HOT' },
  { id: 'body_gold', slot: 'body', name: '황금알 골드', price: 5000, badge: '한정' },

  /* 눈 */
  { id: 'eyes_basic', slot: 'eyes', name: '초롱초롱', price: 0 },
  { id: 'eyes_smile', slot: 'eyes', name: '눈웃음 ^^', price: 0 },
  { id: 'eyes_dot', slot: 'eyes', name: '똘망 점눈', price: 300 },
  { id: 'eyes_sleepy', slot: 'eyes', name: '졸린 눈', price: 300 },
  { id: 'eyes_wink', slot: 'eyes', name: '윙크', price: 500 },
  { id: 'eyes_heart', slot: 'eyes', name: '하트 뿅', price: 700, badge: 'HOT' },
  { id: 'eyes_star', slot: 'eyes', name: '별빛 덕심', price: 700 },

  /* 부리 */
  { id: 'mouth_basic', slot: 'mouth', name: '기본 부리', price: 0 },
  { id: 'mouth_open', slot: 'mouth', name: '덕지 함성', price: 0 },
  { id: 'mouth_tongue', slot: 'mouth', name: '메롱', price: 300 },
  { id: 'mouth_o', slot: 'mouth', name: '오!', price: 300 },
  { id: 'mouth_grin', slot: 'mouth', name: '히죽', price: 300 },

  /* 볼 */
  { id: 'cheek_none', slot: 'cheek', name: '없음', price: 0 },
  { id: 'cheek_pink', slot: 'cheek', name: '분홍 볼터치', price: 0 },
  { id: 'cheek_blush', slot: 'cheek', name: '부끄부끄', price: 300 },
  { id: 'cheek_heart', slot: 'cheek', name: '하트 볼', price: 500 },

  /* 머리 */
  { id: 'hat_none', slot: 'hat', name: '없음 (깃털)', price: 0 },
  { id: 'hat_cap', slot: 'hat', name: '덕지 빨간 캡', price: 1200, badge: 'HOT' },
  { id: 'hat_beanie', slot: 'hat', name: '꽈배기 비니', price: 900 },
  { id: 'hat_bow', slot: 'hat', name: '왕리본', price: 700 },
  { id: 'hat_headphone', slot: 'hat', name: '덕질 헤드폰', price: 1500 },
  { id: 'hat_bunny', slot: 'hat', name: '토끼 머리띠', price: 900 },
  { id: 'hat_cat', slot: 'hat', name: '고양이 귀', price: 900 },
  { id: 'hat_straw', slot: 'hat', name: '밀짚모자', price: 1000 },
  { id: 'hat_hanbok', slot: 'hat', name: '덕순 떨잠', price: 1800, badge: 'NEW' },
  { id: 'hat_crown', slot: 'hat', name: '수문장 왕관', price: 3000, badge: '한정' },

  /* 옷 */
  { id: 'outfit_none', slot: 'outfit', name: '없음', price: 0 },
  { id: 'outfit_tee', slot: 'outfit', name: '줄무늬 티', price: 0 },
  { id: 'outfit_jersey', slot: 'outfit', name: '덕지 #8 저지', price: 2000, badge: 'HOT' },
  { id: 'outfit_hoodie', slot: 'outfit', name: '자주 후드티', price: 1500 },
  { id: 'outfit_cheer', slot: 'outfit', name: '응원단 티셔츠', price: 1200 },
  { id: 'outfit_overall', slot: 'outfit', name: '멜빵바지', price: 1200 },
  { id: 'outfit_sailor', slot: 'outfit', name: '세일러복', price: 1500 },
  { id: 'outfit_dobok', slot: 'outfit', name: '태권 도복', price: 1800, badge: 'NEW' },
  { id: 'outfit_hanbok', slot: 'outfit', name: '색동 한복', price: 2500 },
  { id: 'outfit_suit', slot: 'outfit', name: '덕후 정장', price: 2200 },

  /* 신발 */
  { id: 'shoes_feet', slot: 'shoes', name: '맨발 (물갈퀴)', price: 0 },
  { id: 'shoes_sneakers', slot: 'shoes', name: '빨간 운동화', price: 900 },
  { id: 'shoes_boots', slot: 'shoes', name: '노란 장화', price: 700 },
  { id: 'shoes_loafer', slot: 'shoes', name: '검정 로퍼', price: 900 },
  { id: 'shoes_slipper', slot: 'shoes', name: '뽀글 슬리퍼', price: 600 },

  /* 안경 */
  { id: 'glasses_none', slot: 'glasses', name: '없음', price: 0 },
  { id: 'glasses_round', slot: 'glasses', name: '동글 안경', price: 500 },
  { id: 'glasses_sun', slot: 'glasses', name: '선글라스', price: 800 },
  { id: 'glasses_heart', slot: 'glasses', name: '하트 선글라스', price: 900 },
  { id: 'glasses_mono', slot: 'glasses', name: '모노클', price: 1200 },

  /* 손 아이템 */
  { id: 'hand_none', slot: 'hand', name: '없음', price: 0 },
  { id: 'hand_lightstick', slot: 'hand', name: '덕지 응원봉', price: 1500, badge: 'HOT' },
  { id: 'hand_photocard', slot: 'hand', name: '포토카드', price: 800 },
  { id: 'hand_flag', slot: 'hand', name: '덕 깃발', price: 600 },
  { id: 'hand_balloon', slot: 'hand', name: '하트 풍선', price: 700 },
  { id: 'hand_icecream', slot: 'hand', name: '3단 아이스크림', price: 600 },
  { id: 'hand_fan', slot: 'hand', name: '덕순 부채', price: 900 },
  { id: 'hand_robot', slot: 'hand', name: '미니 로봇', price: 1200 },
  { id: 'hand_egg', slot: 'hand', name: '황금알', price: 3000, badge: '한정' },

  /* 효과 */
  { id: 'effect_none', slot: 'effect', name: '없음', price: 0 },
  { id: 'effect_sparkle', slot: 'effect', name: '반짝반짝', price: 1000 },
  { id: 'effect_hearts', slot: 'effect', name: '하트 뿅뿅', price: 1000 },
  { id: 'effect_notes', slot: 'effect', name: '음표 둥실', price: 800 },
  { id: 'effect_wings', slot: 'effect', name: '천사 날개', price: 2500, badge: 'NEW' },
  { id: 'effect_halo', slot: 'effect', name: '황금 후광', price: 2000 },
  { id: 'effect_flame', slot: 'effect', name: '불꽃 오라', price: 2500 },
];

export const AVATAR_PART_MAP: Record<string, AvatarPart> = AVATAR_PARTS.reduce<Record<string, AvatarPart>>(
  (map, part) => {
    map[part.id] = part;
    return map;
  },
  {},
);

/** 신규 회원 기본 덕캐 */
export const DEFAULT_LOOK: AvatarLook = {
  body: 'body_yellow',
  eyes: 'eyes_basic',
  mouth: 'mouth_open',
  cheek: 'cheek_pink',
  hat: 'hat_none',
  outfit: 'outfit_tee',
  shoes: 'shoes_feet',
  glasses: 'glasses_none',
  hand: 'hand_none',
  effect: 'effect_none',
};

/** 데모 방 주인의 덕캐 (덕지 코스프레) */
export const DEMO_OWNER_LOOK: AvatarLook = {
  body: 'body_yellow',
  eyes: 'eyes_basic',
  mouth: 'mouth_open',
  cheek: 'cheek_pink',
  hat: 'hat_cap',
  outfit: 'outfit_jersey',
  shoes: 'shoes_sneakers',
  glasses: 'glasses_none',
  hand: 'hand_lightstick',
  effect: 'effect_none',
};

/** 받은 데이터에 빠진 슬롯·없는 파츠를 기본값으로 메웁니다. */
export const TINT_SLOTS: { slot: TintSlot; label: string }[] = [
  { slot: 'body', label: '몸' },
  { slot: 'hat', label: '머리' },
  { slot: 'outfit', label: '옷' },
  { slot: 'shoes', label: '신발' },
  { slot: 'glasses', label: '안경' },
  { slot: 'hand', label: '손 아이템' },
];

/** 색 팔레트 (직접 고르기도 가능) */
export const TINT_PALETTE = ['#631221', '#e63946', '#ff7a1a', '#ffd23f', '#9bd65b', '#2bb58c', '#3dbbe8', '#2f5fd0', '#7b4fd6', '#ff86c4', '#8a5a3c', '#f4efe6', '#9a9aa3', '#2b2b33'];

export interface StickerDef {
  id: string;
  name: string;
  price: number;
  badge?: ShopBadge;
}

export const AVATAR_STICKERS: StickerDef[] = [
  { id: 'st_heart', name: '하트', price: 0 },
  { id: 'st_sparkle', name: '반짝', price: 0 },
  { id: 'st_star', name: '별', price: 300 },
  { id: 'st_flower', name: '꽃', price: 300 },
  { id: 'st_clover', name: '네잎클로버', price: 300 },
  { id: 'st_note', name: '음표', price: 300 },
  { id: 'st_bolt', name: '번개', price: 300 },
  { id: 'st_bandaid', name: '반창고', price: 300 },
  { id: 'st_ribbon', name: '리본', price: 500 },
  { id: 'st_fire', name: '불꽃', price: 500, badge: 'HOT' },
  { id: 'st_badge', name: '덕 배지', price: 500, badge: 'NEW' },
  { id: 'st_crown', name: '왕관', price: 1000, badge: '한정' },
  { id: 'st_egg', name: '황금알', price: 1000, badge: '한정' },
];

export const STICKER_MAP: Record<string, StickerDef> = Object.fromEntries(AVATAR_STICKERS.map((item) => [item.id, item]));
export const MAX_STICKERS = 8;

const HEX = /^#[0-9a-fA-F]{6}$/;

export function normalizeLook(look: Partial<AvatarLook> | null | undefined): AvatarLook {
  const result: AvatarLook = { ...DEFAULT_LOOK };
  if (!look) return result;
  (Object.keys(DEFAULT_LOOK) as AvatarSlot[]).forEach((slot) => {
    const id = look[slot];
    if (typeof id === 'string' && AVATAR_PART_MAP[id] && AVATAR_PART_MAP[id].slot === slot) result[slot] = id;
  });
  if (look.tint && typeof look.tint === 'object') {
    const tint: Partial<Record<TintSlot, string>> = {};
    TINT_SLOTS.forEach(({ slot }) => {
      const value = look.tint?.[slot];
      if (typeof value === 'string' && HEX.test(value)) tint[slot] = value.toLowerCase();
    });
    if (Object.keys(tint).length > 0) result.tint = tint;
  }
  if (Array.isArray(look.stickers)) {
    const stickers: AvatarSticker[] = look.stickers
      .filter((item) => item && STICKER_MAP[item.id] && Number.isFinite(item.x) && Number.isFinite(item.y))
      .slice(0, MAX_STICKERS)
      .map((item) => ({
        id: item.id,
        x: Math.min(120, Math.max(0, item.x)),
        y: Math.min(150, Math.max(0, item.y)),
        s: Math.min(2.5, Math.max(0.5, Number(item.s) || 1)),
        r: Math.round(Number(item.r) || 0) % 360,
      }));
    if (stickers.length > 0) result.stickers = stickers;
  }
  return result;
}

/** 덕캐에 쓰인 상점 아이템 id 전부 (파츠 + 스티커) */
export function lookItemIds(look: AvatarLook): string[] {
  const ids = (Object.keys(DEFAULT_LOOK) as AvatarSlot[]).map((slot) => `av:${look[slot]}`);
  (look.stickers ?? []).forEach((sticker) => ids.push(`av:${sticker.id}`));
  return Array.from(new Set(ids));
}

export function partsOfSlot(slot: AvatarSlot): AvatarPart[] {
  return AVATAR_PARTS.filter((part) => part.slot === slot);
}
