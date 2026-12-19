/* =====================================================================
   룸 소품 — 싸이월드 미니룸처럼 진열실 아무 데나 놓는 장식
   ---------------------------------------------------------------------
   · 상점 id: pr:<소품 id>  (예: pr:p_snowglobe)
   · 진열장 칸에 들어가지 않아요. 꾸미기 › 룸 소품 탭에서 꺼내 끌어다 놓습니다.
     놓은 자리는 ShowroomState.props 에 저장 (data/showroomCatalog.ts 의 RoomProp).
   · 그림: assetBasePath/props/<image> (SVG, 반짝임 애니메이션 포함).
     새 소품 = 여기에 한 줄 + SVG 파일 하나.
   ===================================================================== */

import type { SeasonalKey, ShopBadge } from './duckroomData';
import { normalizeBasePath } from './duckroomData';

export interface PropDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  /** props/ 폴더 파일명 */
  image: string;
  /** 기본 크기 — 진열실 높이의 % (크기 배율 1일 때) */
  h: number;
  /** 처음 꺼냈을 때 놓이는 곳 — floor: 바닥 앞쪽, wall: 벽 */
  place: 'floor' | 'wall';
  badge?: ShopBadge;
  season?: SeasonalKey;
}

export const PROPS: PropDef[] = [
  { id: 'p_bigtree', name: '반짝반짝 크리스마스 트리', desc: '전구가 깜빡이는 커다란 트리 · 방의 주인공', price: 3000, image: 'bigtree.svg', h: 58, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_minitree', name: '미니 트리 화분', desc: '어디에 둬도 귀여운 작은 트리', price: 800, image: 'minitree.svg', h: 22, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_snowglobe', name: '덕 스노우볼', desc: '유리 돔 안에 눈이 펑펑 내려요', price: 1200, image: 'snowglobe.svg', h: 18, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_gifttower', name: '선물상자 탑', desc: '반짝 리본 묶은 선물 3단 탑', price: 700, image: 'gifttower.svg', h: 20, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_gingerhouse', name: '진저브레드 하우스', desc: '창문에 불이 켜진 과자집', price: 1000, image: 'gingerhouse.svg', h: 21, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_snowduck', name: '눈사람 덕', desc: '목도리 두른 오리 눈사람', price: 900, image: 'snowduck.svg', h: 26, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_nutcracker', name: '호두까기 덕 병정', desc: '금빛 견장의 호두까기 인형', price: 1100, image: 'nutcracker.svg', h: 30, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_candles', name: '홀리 캔들', desc: '촛불이 살랑살랑 일렁이는 촛대', price: 600, image: 'candles.svg', h: 16, place: 'floor', badge: '시즌', season: 'winter2026' },
  { id: 'p_wreath', name: '크리스마스 리스', desc: '벽에 거는 방울 리스', price: 900, image: 'wreath.svg', h: 20, place: 'wall', badge: '시즌', season: 'winter2026' },
  { id: 'p_stocking', name: '선물 양말', desc: '벽에 거는 털양말 · 사탕이 쏙', price: 500, image: 'stocking.svg', h: 18, place: 'wall', badge: '시즌', season: 'winter2026' },
];

export const PROP_MAP: Record<string, PropDef> = Object.fromEntries(PROPS.map((item) => [item.id, item]));

export function propImageUrl(base: string, file: string): string {
  return /^(https?:|data:|blob:|\/)/.test(file) ? file : `${normalizeBasePath(base)}/props/${file}`;
}
