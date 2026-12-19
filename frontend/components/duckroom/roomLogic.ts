/* 방 배치 계산 — 화면과 분리된 순수 함수 모음 */

import type { CatalogItem, RoomSlot, SlotKind, SlotPlacement } from '../../data/duckroomData';

export type Catalog = Record<string, CatalogItem>;

export function usedItemIds(placement: SlotPlacement): Record<string, true> {
  const used: Record<string, true> = {};
  Object.keys(placement).forEach((slotId) => {
    const itemId = placement[slotId];
    if (itemId) used[itemId] = true;
  });
  return used;
}

export function slotOfItem(placement: SlotPlacement, itemId: string): string | undefined {
  return Object.keys(placement).find((slotId) => placement[slotId] === itemId);
}

/** 빈자리 찾기 — 바닥 → 책상 → 선반 → 벽 순 */
export function findFreeSlot(
  item: CatalogItem,
  placement: SlotPlacement,
  slots: RoomSlot[],
  order: SlotKind[] = ['floor', 'desk', 'shelf', 'wall'],
): RoomSlot | undefined {
  for (const kind of order) {
    if (!item.slots.includes(kind)) continue;
    const found = slots.find((slot) => slot.kind === kind && !placement[slot.id]);
    if (found) return found;
  }
  return undefined;
}

/**
 * 저장된/서버 배치를 방 구조와 보유 목록에 맞게 정리
 * - 없는 슬롯 · 없는(=안 가진) 아이템 · 못 놓는 자리 · 중복 배치 제거
 */
export function sanitizePlacement(
  input: SlotPlacement | null | undefined,
  catalog: Catalog,
  slots: RoomSlot[],
  canUse: (itemId: string) => boolean = () => true,
): SlotPlacement {
  const result: SlotPlacement = {};
  if (!input) return result;
  const seen: Record<string, true> = {};
  slots.forEach((slot) => {
    const itemId = input[slot.id];
    if (!itemId) return;
    const item = catalog[itemId];
    if (!item || !item.slots.includes(slot.kind) || seen[itemId] || !canUse(itemId)) return;
    seen[itemId] = true;
    result[slot.id] = itemId;
  });
  return result;
}

/** 카탈로그 → 배열 (굿즈 → 미니어처 → 소품 → 캐릭터, 이름순) */
export function catalogList(catalog: Catalog): CatalogItem[] {
  const order: Record<CatalogItem['kind'], number> = { goods: 0, mini: 1, decor: 2, char: 3, badge: 4 };
  return Object.keys(catalog)
    .map((id) => catalog[id])
    .sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name, 'ko'));
}

/** 방에 놓을 아이템의 상점 id (굿즈·미니어처는 상점 상품이 아님 → null) */
export function shopIdOfRoomItem(item: CatalogItem): string | null {
  if (item.kind === 'decor') return `dc:${item.id}`;
  if (item.kind === 'char') return `ch:${item.id}`;
  return null;
}
